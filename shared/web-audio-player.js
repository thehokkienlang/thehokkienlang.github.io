const TangliengimWebAudio = (() => {
  const MULTI_SYLLABLE_SPEED = 1.10;
  const TONE4_SPEED = 1.03;
  // Tone 4 only rises at the very end, so before another syllable it is cut
  // where the voice stops instead of by the fixed end trim, and is shortened by
  // speed. Mirrors the AUDIO_TONE4_JOINED_ rules in the desktop IME Pad.
  const TONE4_JOINED_SPEED = 1.20;
  const VOICE_END_WINDOW_SECONDS = 0.01;
  const VOICE_END_LEVEL = 0.05;
  const AUDIO_JOIN_TIMING = Object.freeze({
    normalOverlapSeconds: 0.12,
    checkedOverlapSeconds: 0.06,
    tone4OverlapSeconds: 0.05,
    englishClusterOverlapSeconds: 0.04,
    maxClipFraction: 0.25,
  });
  let sharedAudioContext = null;
  const decodedAudioCache = new Map();
  const processedAudioCache = new Map();

  function audioContext() {
    if (!sharedAudioContext) {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) throw new Error("Web Audio is not available");
      sharedAudioContext = new Context();
    }
    return sharedAudioContext;
  }

  // Filled in by tools/build_site.py ("opus") when every WAV on the built site
  // has a compressed copy beside it. Empty in unbuilt checkouts: WAV only.
  const COMPRESSED_AUDIO_EXTENSION = "";
  // null until the first compressed copy is tried; false if this browser can't
  // decode the format, after which the session uses the WAV masters.
  let compressedAudioDecodes = null;

  function fetchAndDecode(url) {
    return fetch(url)
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.arrayBuffer();
      })
      .then((arrayBuffer) => audioContext().decodeAudioData(arrayBuffer));
  }

  async function loadAudioBuffer(url) {
    if (COMPRESSED_AUDIO_EXTENSION && compressedAudioDecodes !== false && /\.wav$/i.test(url)) {
      try {
        const buffer = await fetchAndDecode(url.replace(/\.wav$/i, `.${COMPRESSED_AUDIO_EXTENSION}`));
        compressedAudioDecodes = true;
        return buffer;
      } catch (error) {
        // The first failure means the format is unsupported; a later one means
        // only this copy is unavailable, so just this file falls back.
        if (compressedAudioDecodes === null) compressedAudioDecodes = false;
      }
    }
    return fetchAndDecode(url);
  }

  async function decodedAudioBuffer(file) {
    const url = encodeURI(file);
    if (decodedAudioCache.has(url)) return decodedAudioCache.get(url);
    let bufferPromise;
    bufferPromise = loadAudioBuffer(url)
      .catch((error) => {
        if (decodedAudioCache.get(url) === bufferPromise) decodedAudioCache.delete(url);
        throw error;
      });
    decodedAudioCache.set(url, bufferPromise);
    return bufferPromise;
  }

  function normalizeAudioSegments(audio) {
    if (Array.isArray(audio)) return audio;
    if (audio?.segments?.length) return audio.segments;
    return (audio?.files || []).map((file) => ({
      file,
      trimStart: false,
      trimEnd: false,
      speed: 1,
      shortOverlapFinal: false,
      englishClusterHelper: false,
    }));
  }

  function legacyPlaybackSegments(audio) {
    const segments = normalizeAudioSegments(audio).map((segment) => ({ ...segment }));
    if (segments.length <= 1) {
      if (segments[0]) segments[0].speed = 1;
      return segments;
    }
    return segments.map((segment, index) => {
      const tone4Joined = String(segment.tone || "") === "4"
        && Boolean(segment.trimEnd) && !segment.englishClusterHelper;
      let speed = MULTI_SYLLABLE_SPEED;
      if (segment.englishClusterHelper) speed = 1;
      else if (tone4Joined) speed = TONE4_JOINED_SPEED;
      else if (String(segment.tone || "") === "4") speed = TONE4_SPEED;
      return { ...segment, speed, tone4Joined };
    });
  }

  function copyBufferChannels(buffer, startFrame, endFrame) {
    const length = Math.max(1, endFrame - startFrame);
    const channels = [];
    for (let channel = 0; channel < buffer.numberOfChannels; channel += 1) {
      channels.push(buffer.getChannelData(channel).slice(startFrame, startFrame + length));
    }
    return channels;
  }

  function crossfadeSamples(previous, next) {
    const length = Math.min(previous.length, next.length);
    const output = new Float32Array(length);
    if (length <= 1) {
      output.set(next.subarray(0, length));
      return output;
    }
    for (let index = 0; index < length; index += 1) {
      const alpha = index / (length - 1);
      output[index] = previous[index] * (1 - alpha) + next[index] * alpha;
    }
    return output;
  }

  function speedUpChannels(channels, sampleRate, speedFactor) {
    if (speedFactor <= 1 || !channels.length || !sampleRate) return channels;
    const totalFrames = channels[0].length;
    if (totalFrames <= sampleRate / 20) return channels;

    const keepFrames = Math.max(1, Math.floor(sampleRate * 0.1));
    const removeFrames = Math.max(1, Math.floor(keepFrames * (speedFactor - 1)));
    const fadeFrames = Math.max(1, Math.floor(sampleRate * 0.01));
    const output = channels.map(() => []);
    let position = 0;

    while (position < totalFrames) {
      const keepEnd = Math.min(position + keepFrames, totalFrames);
      for (let channel = 0; channel < channels.length; channel += 1) {
        const source = channels[channel];
        const target = output[channel];
        for (let sample = position; sample < keepEnd; sample += 1) target.push(source[sample]);
      }
      position = keepEnd;
      if (position >= totalFrames) break;

      const skipEnd = Math.min(position + removeFrames, totalFrames);
      const canCrossfade = output[0].length >= fadeFrames && skipEnd + fadeFrames < totalFrames;
      if (canCrossfade) {
        for (let channel = 0; channel < channels.length; channel += 1) {
          const target = output[channel];
          const source = channels[channel];
          const targetStart = target.length - fadeFrames;
          for (let sample = 0; sample < fadeFrames; sample += 1) {
            const alpha = sample / Math.max(1, fadeFrames - 1);
            target[targetStart + sample] =
              target[targetStart + sample] * (1 - alpha) + source[skipEnd + sample] * alpha;
          }
        }
        position = skipEnd + fadeFrames;
      } else {
        position = skipEnd;
      }
    }
    return output.map((channel) => Float32Array.from(channel));
  }

  function fadeOutChannels(channels, sampleRate, fadeSeconds) {
    const fadeFrames = Math.min(
      channels[0]?.length || 0,
      Math.max(1, Math.floor(sampleRate * fadeSeconds))
    );
    if (fadeFrames <= 1) return channels;
    for (const channel of channels) {
      const start = channel.length - fadeFrames;
      for (let index = 0; index < fadeFrames; index += 1) {
        channel[start + index] *= (fadeFrames - index - 1) / (fadeFrames - 1);
      }
    }
    return channels;
  }

  // The frame just after the last 10 ms window above 5% of the loudest window's
  // RMS level, plus one window of margin.
  function voiceEndFrame(buffer) {
    const windowFrames = Math.max(1, Math.floor(buffer.sampleRate * VOICE_END_WINDOW_SECONDS));
    const energies = new Float64Array(Math.floor(buffer.length / windowFrames));
    for (let channel = 0; channel < buffer.numberOfChannels; channel += 1) {
      const samples = buffer.getChannelData(channel);
      for (let index = 0; index < energies.length; index += 1) {
        const start = index * windowFrames;
        for (let frame = start; frame < start + windowFrames; frame += 1) {
          energies[index] += samples[frame] * samples[frame];
        }
      }
    }
    const threshold = energies.reduce((peak, energy) => Math.max(peak, energy), 0) * VOICE_END_LEVEL ** 2;
    for (let index = energies.length - 1; index >= 0; index -= 1) {
      if (energies[index] > threshold) return Math.min(buffer.length, (index + 2) * windowFrames);
    }
    return buffer.length;
  }

  function audioTrimFrames(buffer, segment) {
    let startSeconds = 0;
    if (segment.englishClusterHelper) startSeconds = 0.24;
    else if (segment.trimStart) startSeconds = 0.2;
    const endSeconds = segment.trimEnd ? 0.15 : 0;
    let startFrame = Math.floor(buffer.sampleRate * startSeconds);
    let endFrame = segment.tone4Joined
      ? voiceEndFrame(buffer)
      : buffer.length - Math.floor(buffer.sampleRate * endSeconds);

    if (startFrame >= endFrame) {
      const overflow = startFrame - endFrame + 1;
      const endTrimFrames = buffer.length - endFrame;
      if (endTrimFrames >= overflow) endFrame += overflow;
      else {
        startFrame = Math.max(0, startFrame - (overflow - endTrimFrames));
        endFrame = buffer.length;
      }
    }
    return {
      startFrame: Math.max(0, Math.min(startFrame, buffer.length - 1)),
      endFrame: Math.max(1, Math.min(endFrame, buffer.length)),
    };
  }

  function processedAudioKey(segment) {
    return JSON.stringify([
      encodeURI(segment.file),
      Boolean(segment.trimStart),
      Boolean(segment.trimEnd),
      Number(segment.speed) || 1,
      Boolean(segment.shortOverlapFinal),
      Boolean(segment.englishClusterHelper),
      Boolean(segment.tone4Joined),
    ]);
  }

  async function processedAudioSegment(segment) {
    const key = processedAudioKey(segment);
    if (processedAudioCache.has(key)) return processedAudioCache.get(key);

    let processedPromise;
    processedPromise = (async () => {
      const buffer = await decodedAudioBuffer(segment.file);
      const { startFrame, endFrame } = audioTrimFrames(buffer, segment);
      let channels = copyBufferChannels(buffer, startFrame, endFrame);
      channels = speedUpChannels(channels, buffer.sampleRate, Number(segment.speed) || 1);
      if (segment.englishClusterHelper && channels[0]?.length) {
        const maxFrames = Math.max(1, Math.floor(buffer.sampleRate * 0.24));
        channels = channels.map((channel) => channel.slice(0, Math.min(channel.length, maxFrames)));
        fadeOutChannels(channels, buffer.sampleRate, 0.015);
      }
      return {
        channels,
        sampleRate: buffer.sampleRate,
        channelCount: buffer.numberOfChannels,
        canOverlapPrevious: Boolean(segment.trimStart),
        shortOverlapFinal: Boolean(segment.shortOverlapFinal),
        englishClusterHelper: Boolean(segment.englishClusterHelper),
        tone4Joined: Boolean(segment.tone4Joined),
      };
    })().catch((error) => {
      if (processedAudioCache.get(key) === processedPromise) processedAudioCache.delete(key);
      throw error;
    });
    processedAudioCache.set(key, processedPromise);
    return processedPromise;
  }

  function overlapSeconds(previous, current) {
    if (previous.shortOverlapFinal) return AUDIO_JOIN_TIMING.checkedOverlapSeconds;
    if (current.englishClusterHelper || previous.englishClusterHelper) {
      return AUDIO_JOIN_TIMING.englishClusterOverlapSeconds;
    }
    if (previous.tone4Joined) return AUDIO_JOIN_TIMING.tone4OverlapSeconds;
    return AUDIO_JOIN_TIMING.normalOverlapSeconds;
  }

  function overlapFrames(previous, current, sampleRate) {
    if (!previous || !current.canOverlapPrevious) return 0;
    const shorterClipFrames = Math.min(previous.channels[0].length, current.channels[0].length);
    return Math.min(
      Math.floor(sampleRate * overlapSeconds(previous, current)),
      Math.floor(shorterClipFrames * AUDIO_JOIN_TIMING.maxClipFraction)
    );
  }

  function appendChannels(previousChannels, nextChannels, overlapFrames) {
    const channelCount = previousChannels.length;
    const previousLength = previousChannels[0].length;
    const nextLength = nextChannels[0].length;
    const overlap = Math.max(0, Math.min(overlapFrames, previousLength, nextLength));
    const outputLength = previousLength + nextLength - overlap;
    const outputChannels = [];
    for (let channel = 0; channel < channelCount; channel += 1) {
      const previous = previousChannels[channel];
      const next = nextChannels[Math.min(channel, nextChannels.length - 1)];
      const output = new Float32Array(outputLength);
      output.set(previous.subarray(0, previousLength - overlap), 0);
      if (overlap > 0) {
        output.set(
          crossfadeSamples(previous.subarray(previousLength - overlap), next.subarray(0, overlap)),
          previousLength - overlap
        );
      }
      output.set(next.subarray(overlap), previousLength);
      outputChannels.push(output);
    }
    return outputChannels;
  }

  async function buildAudioBuffer(segments) {
    const context = audioContext();
    const processed = await Promise.all(
      legacyPlaybackSegments(segments).map(processedAudioSegment)
    );
    if (!processed.length) throw new Error("No playable audio");

    const sampleRate = processed[0].sampleRate;
    const channelCount = processed[0].channelCount;
    const leadFrames = Math.max(0, Math.floor(sampleRate * 0.25));
    let combined = Array.from({ length: channelCount }, () => new Float32Array(leadFrames));
    let previousSegment = null;
    for (const segment of processed) {
      if (segment.sampleRate !== sampleRate || segment.channelCount !== channelCount) {
        throw new Error("Audio files use different formats");
      }
      const overlap = overlapFrames(previousSegment, segment, sampleRate);
      combined = appendChannels(combined, segment.channels, overlap);
      previousSegment = segment;
    }

    const output = context.createBuffer(channelCount, combined[0].length, sampleRate);
    for (let channel = 0; channel < channelCount; channel += 1) {
      output.copyToChannel(combined[channel], channel);
    }
    return output;
  }

  function createPlayer() {
    let runId = 0;
    let currentSource = null;
    let active = false;

    function stop() {
      runId += 1;
      active = false;
      if (!currentSource) return;
      try {
        currentSource.stop();
      } catch {
        // The source may already have ended.
      }
      currentSource = null;
    }

    async function play(audio) {
      stop();
      const thisRun = runId;
      active = true;
      try {
        const context = audioContext();
        await context.resume();
        const buffer = await buildAudioBuffer(normalizeAudioSegments(audio));
        if (thisRun !== runId) return false;
        await new Promise((resolve) => {
          const source = context.createBufferSource();
          source.buffer = buffer;
          source.connect(context.destination);
          source.addEventListener("ended", resolve, { once: true });
          currentSource = source;
          source.start();
        });
        return thisRun === runId;
      } finally {
        if (thisRun === runId) {
          currentSource = null;
          active = false;
        }
      }
    }

    return {
      isPlaying: () => active,
      play,
      stop,
    };
  }

  return {
    createPlayer,
    legacyPlaybackSegments,
    normalizeAudioSegments,
  };
})();

window.TangliengimWebAudio = TangliengimWebAudio;

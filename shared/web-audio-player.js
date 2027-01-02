const TangliengimWebAudio = (() => {
  const MULTI_SYLLABLE_SPEED = 1.10;
  const TONE4_SPEED = 1.03;
  const TONE4_JOINED_SPEED = 1.20;
  let sharedAudioContext = null;
  const decodedAudioCache = new Map();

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

  // ---- Joining syllables. desktop/tangliengim_audio_joins.py has the same steps and must match
  // sample for sample (tools/check_audio_pcm.py); the reasons are explained there. ----
  const LEAD_SECONDS = 0.25;
  const TAIL_SECONDS = 0.1;
  const PHRASE_PAUSE_SECONDS = 0.4;
  const STOPS = new Set("ㄱㄷㅂㅈㅋㅌㅍㅊ");
  const HISSES = new Set("ㅅㅎ");
  const MARK_RATE = 48000;

  function percentile(values, share) {
    const ordered = Float64Array.from(values).sort();
    const place = (ordered.length - 1) * share;
    const below = Math.floor(place);
    const above = Math.min(below + 1, ordered.length - 1);
    return ordered[below] + (ordered[above] - ordered[below]) * (place - below);
  }

  function levels(x, start, end, frame) {
    const result = [];
    const stop = start + Math.floor((end - start) / frame) * frame;
    for (let at = start; at < stop; at += frame) {
      let total = 0;
      for (let index = at; index < at + frame; index += 1) total += x[index] * x[index];
      result.push(Math.sqrt(total / frame + 1e-12));
    }
    return result.length ? result : [0];
  }

  // How long the earlier speed-up left a clip. The pace of joined words still follows it.
  function spedLength(length, speed, rate) {
    if (speed <= 1 || length <= Math.floor(rate / 20)) return length;
    const keep = Math.trunc(rate * 0.1);
    const remove = Math.max(1, Math.trunc(keep * (speed - 1)));
    const fade = Math.trunc(rate * 0.01);
    let made = 0;
    let place = 0;
    while (place < length) {
      const end = Math.min(place + keep, length);
      made += end - place;
      place = end;
      if (place >= length) break;
      const skip = Math.min(place + remove, length);
      place = made >= fade && skip + fade < length ? skip + fade : skip;
    }
    return made;
  }

  function prepareClip(segment, rate) {
    const { x, voice } = segment;
    const frame = Math.trunc(rate * 0.01);
    const fine = Math.trunc(rate * 0.005);
    const coarse = levels(x, 0, x.length, frame);
    const floor = 0.05 * coarse.reduce((most, level) => Math.max(most, level), 0);
    const first = Math.max(0, coarse.findIndex((level) => level > floor));
    let last = first;
    coarse.forEach((level, index) => { if (level > floor) last = index; });
    const start = Math.max(0, first - 1) * frame;
    const end = Math.min(x.length, (last + 2) * frame);
    let voiceStart = start;
    let voiceEnd = end;
    const marks = [];
    if (voice) {
      const scale = rate / MARK_RATE;
      voiceStart = Math.min(end, Math.max(start, Math.trunc(voice[1] * 480 * scale)));
      voiceEnd = Math.min(end, Math.max(voiceStart, Math.trunc(voice[2] * 480 * scale)));
      let place = voice[3];
      marks.push(Math.trunc(place * scale));
      for (let index = 0; index < voice[4].length; index += 1) {
        place += (voice[4].charCodeAt(index) - 40) * 4;
        marks.push(Math.trunc(place * scale));
      }
    }
    return { ...segment, start, end, voiceStart, voiceEnd, marks, fine, levels: levels(x, start, end, fine) };
  }

  function clipEnding(clip, share, loudness) {
    const values = clip.levels;
    const faint = 0.08 * Math.max(...values);
    let last = 0;
    values.forEach((level, index) => { if (level >= faint) last = index + 1; });
    const first = Math.floor((clip.voiceStart - clip.start) / clip.fine);
    const span = Math.max(4, Math.trunc((last - first) * 0.4));
    const usual = percentile(values.slice(Math.max(0, last - span), Math.max(1, last - 3)), 0.5);
    const floor = Math.max(share * usual, 0.04 * loudness);
    let kept = -1;
    values.forEach((level, index) => { if (level > floor) kept = index; });
    return kept < 0 ? clip.end : Math.min(clip.end, clip.start + (kept + 1) * clip.fine);
  }

  function quietStart(clip, loudness) {
    const index = clip.levels.findIndex((level) => level > 0.04 * loudness);
    return index < 0 ? 0 : index * 0.005;
  }

  // The voice murmurs behind closed lips before ㅃ opens, for up to a tenth of a second and far more quietly than in ㅁ or ㄹ.
  // That time is not the vowel's, so it doesn't count towards the syllable's length, or the vowel sounds rushed.
  function murmurSeconds(clip) {
    if (clip.initial !== "ㅃ") return 0;
    const loud = 0.25 * Math.max(...clip.levels);
    return Math.max(0, clip.levels.findIndex((level) => level > loud) * 0.005 - 0.03);
  }

  function hasWeakEnding(clip) {
    const values = clip.levels;
    const voiced = Math.floor((clip.voiceEnd - clip.voiceStart) / clip.fine);
    return voiced < 0.6 * values.length
      && percentile(values.slice(Math.trunc(values.length * 0.65)), 0.5) < 0.355 * percentile(values, 0.85);
  }

  // Samples being joined. It grows as needed, so a long passage is not copied at every syllable.
  function createTrack() {
    let data = new Float64Array(1 << 16);
    let length = 0;
    const need = (extra) => {
      if (length + extra <= data.length) return;
      const larger = new Float64Array(Math.max(data.length * 2, length + extra));
      larger.set(data.subarray(0, length));
      data = larger;
    };
    return {
      get length() { return length; },
      view: (from = 0) => data.subarray(from, length),
      silence(count) { need(count); data.fill(0, length, length + count); length += count; },
      // Append y, crossfading the last `count` samples.
      blend(y, count, smooth = false) {
        need(y.length);
        const start = length - count;
        for (let index = 0; index < count; index += 1) {
          let share = index / Math.max(1, count - 1);
          if (smooth) share = Math.sin(share * Math.PI / 2) ** 2;
          data[start + index] = data[start + index] * (1 - share) + y[index] * share;
        }
        data.set(y.subarray(count), length);
        length += y.length - count;
      },
      fade(count) {
        const size = Math.min(count, length);
        for (let index = 0; index < size; index += 1) {
          data[length - size + index] *= Math.cos(index / Math.max(1, size - 1) * Math.PI / 2) ** 2;
        }
      },
    };
  }

  function resizeClip(clip, seconds, cut, rate) {
    const { x, start, voiceStart, marks } = clip;
    const voiceEnd = Math.min(clip.voiceEnd, cut);
    const full = (cut - start) / rate;
    const voiced = (voiceEnd - voiceStart) / rate;
    const y = createTrack();
    if (seconds >= 0.97 * full || voiced < 0.06 || marks.length < 3) {
      y.blend(x.subarray(start, cut), 0);
    } else {
      const target = Math.max(0.06, voiced * (voiced > 0.6 * full ? 0.45 : 0.7), voiced - (full - seconds));
      const length = Math.trunc(target * rate);
      const room = length + Math.trunc(rate * 0.05);
      const made = new Float64Array(room);
      const weight = new Float64Array(room);
      const head = Math.min(0.06, target * 0.3);
      const tail = Math.min(0.08, target * 0.35);
      let nearest = 0;
      for (let at = 0; at < length + rate * 0.01;) {
        const now = at / rate;
        let from;
        if (now < head) from = now;
        else if (now > target - tail) from = voiced - (target - now);
        else from = head + (now - head) / Math.max(1e-6, target - head - tail) * (voiced - head - tail);
        const place = voiceStart + from * rate;
        while (nearest > 0 && Math.abs(marks[nearest - 1] - place) <= Math.abs(marks[nearest] - place)) nearest -= 1;
        while (nearest + 1 < marks.length && Math.abs(marks[nearest + 1] - place) < Math.abs(marks[nearest] - place)) nearest += 1;
        const before = Math.max(nearest - 1, 0);
        const after = Math.min(nearest + 1, marks.length - 1);
        const period = (marks[after] - marks[before]) / Math.max(1, after - before);
        const half = Math.trunc(period);
        const left = marks[nearest] - half;
        if (left >= 0 && marks[nearest] + half <= x.length) {
          const offset = Math.trunc(at) - half;
          const turn = 2 * Math.PI / (2 * half - 1);
          for (let index = Math.max(0, -offset); index < Math.min(2 * half, room - offset); index += 1) {
            const share = 0.5 - 0.5 * Math.cos(turn * index);
            made[offset + index] += x[left + index] * share;
            weight[offset + index] += share;
          }
        }
        at += period;
      }
      const vowel = made.subarray(0, length).map((sample, index) => sample / Math.max(weight[index], 0.4));
      const short = Math.trunc(rate * 0.004);
      y.blend(x.subarray(start, voiceStart), 0);
      y.blend(vowel, Math.min(short, y.length, Math.floor(length / 4)));
      const rest = x.subarray(voiceEnd, cut);
      y.blend(rest, Math.min(short, rest.length, y.length));
    }
    const samples = y.view();
    const soft = Math.min(Math.trunc(rate * 0.002), Math.floor(samples.length / 8));
    for (let index = 0; index < soft; index += 1) samples[index] *= index / Math.max(1, soft - 1);
    return y;
  }

  function bestOverlap(out, y, length, rate) {
    const end = out.view(out.length - length);
    const step = Math.max(1, Math.floor(rate / 8000));
    const limit = Math.min(Math.trunc(rate * 0.01), Math.floor(y.length / 6));
    let best = 0;
    let score = null;
    for (let offset = 0; offset < limit; offset += step) {
      let product = 0;
      let energy = 0;
      for (let index = 0; index < length; index += 1) {
        const sample = y[offset + index];
        product += end[index] * sample;
        energy += sample * sample;
      }
      const match = product / Math.sqrt(energy + 1e-9);
      if (score === null || match > score) {
        best = offset;
        score = match;
      }
    }
    return best;
  }

  function pacedLength(clip, rate) {
    const start = clip.trimStart ? Math.trunc(rate * 0.2) : 0;
    const end = clip.tone4Joined ? clip.end : clip.x.length - (clip.trimEnd ? Math.trunc(rate * 0.15) : 0);
    return spedLength(Math.max(1, end - start), clip.speed, rate);
  }

  function beatSeconds(clip, following, rate) {
    const length = pacedLength(clip, rate);
    const nextLength = pacedLength(following, rate);
    const overlap = clip.checked ? 0.06 : clip.tone === "4" ? 0.05 : 0.12;
    return (length - Math.min(Math.trunc(rate * overlap), Math.trunc(Math.min(length, nextLength) * 0.25))) / rate;
  }

  function clusterHelper(clip, rate) {
    const start = Math.min(Math.trunc(rate * 0.24), Math.max(0, clip.x.length - 1));
    const y = clip.x.slice(start, start + Math.trunc(rate * 0.24));
    const length = Math.min(y.length, Math.trunc(rate * 0.015));
    for (let index = 0; index < length; index += 1) {
      y[y.length - length + index] *= (length - index - 1) / Math.max(1, length - 1);
    }
    return y;
  }

  function joinSyllables(segments, rate) {
    const clips = segments.map((segment) => prepareClip(segment, rate));
    const loudness = Math.max(...clips.filter((clip) => !clip.cluster).map((clip) => percentile(clip.levels, 0.85)), 1e-6);
    const flowing = (clip) => !clip.cluster && !STOPS.has(clip.initial) && !HISSES.has(clip.initial);
    const out = createTrack();
    let began = 0;
    let wasHeld = false;
    clips.forEach((clip, position) => {
      const previous = clips[position - 1];
      const following = clips[position + 1];
      const opens = !clip.trimStart;
      const closes = !clip.trimEnd || !following;
      let held = false;
      let y;
      if (clip.cluster) y = clusterHelper(clip, rate);
      else {
        let cut = clip.end;
        if (!closes) {
          cut = clipEnding(clip, clip.checked ? 0.25 : flowing(following) ? 0.6 : 0.35, loudness);
          if (!clip.checked && cut - clip.start < 0.32 * rate) cut = Math.max(cut, clipEnding(clip, 0.25, loudness));
          if (opens && clip.tone === "3" && !clip.checked) {
            held = hasWeakEnding(clip);
            if (held || cut - clip.start < 0.32 * rate) cut = clip.end;
          }
        }
        let seconds = (cut - clip.start) / rate;
        if (!closes && !clip.checked && !following.cluster) {
          let beat = beatSeconds(clip, following, rate);
          if (position) beat -= (Math.max(0, clip.start / rate - 0.2) - Math.max(0, following.start / rate - 0.2)) / 1.1;
          seconds = Math.min(seconds, beat + murmurSeconds(clip));
        }
        const sized = resizeClip(clip, seconds, cut, rate);
        if (closes) sized.fade(Math.trunc(rate * 0.02));
        y = sized.view();
      }
      if (!previous) {
        began = out.length;
        out.blend(y, 0);
      } else if (opens) {
        out.silence(Math.trunc(rate * PHRASE_PAUSE_SECONDS));
        began = out.length;
        out.blend(y, 0);
      } else if (clip.cluster || previous.cluster) {
        const length = Math.min(Math.trunc(rate * 0.04), Math.floor(y.length / 4), Math.floor((out.length - began) / 4));
        began = out.length - length;
        out.blend(y, length);
      } else if (STOPS.has(clip.initial) || previous.checked) {
        const stop = STOPS.has(clip.initial);
        const { checked } = previous;
        const quiet = quietStart(clip, loudness);
        const wanted = checked ? (stop ? 0.085 : 0.035) : 0.045;
        const sound = out.length - began;
        out.fade(Math.min(sound, Math.trunc(rate * (checked ? 0.012 : wasHeld ? 0.06 : 0.035))));
        let gap = Math.max(0, wanted - quiet - (checked ? 0 : 0.012));
        if (checked) gap = Math.max(gap, Math.min((stop ? 0.14 : 0.09) - quiet, 0.3 - sound / rate));
        out.silence(Math.trunc(rate * gap));
        began = out.length;
        out.blend(y.subarray(Math.trunc(rate * Math.min(0.03, Math.max(0, quiet - wanted)))), 0);
      } else {
        const hiss = HISSES.has(clip.initial);
        const length = Math.min(Math.trunc(rate * (wasHeld ? 0.1 : hiss ? 0.02 : 0.045)),
          Math.floor(y.length / 3), Math.floor((out.length - began) / 3));
        if (!hiss && !wasHeld) y = y.subarray(bestOverlap(out, y, length, rate));
        began = out.length - length;
        out.blend(y, length, true);
      }
      wasHeld = held;
    });
    return out.view();
  }
  // ---- End of joining. ----

  const voiceFiles = new Map();

  // The voice periods tools/build_audio_voice.py found in a folder's recordings. Without them a
  // word still plays; its long syllables just aren't shortened.
  function folderVoice(folder) {
    if (!voiceFiles.has(folder)) {
      voiceFiles.set(folder, fetch(encodeURI(`${folder}/voice.json`))
        .then((response) => (response.ok ? response.json() : Promise.reject(new Error(`HTTP ${response.status}`))))
        .catch(() => { voiceFiles.delete(folder); return {}; }));
    }
    return voiceFiles.get(folder);
  }

  async function loadClip(segment, _index, { length }) {
    const [, folder, stem] = segment.file.match(/^(.*)\/([^/]+)\.\w+$/u) || [null, "", ""];
    const [buffer, voice] = await Promise.all([decodedAudioBuffer(segment.file), folder && length > 1 ? folderVoice(folder) : {}]);
    const x = new Float64Array(buffer.length);
    for (let channel = 0; channel < buffer.numberOfChannels; channel += 1) {
      buffer.getChannelData(channel).forEach((sample, index) => { x[index] += sample / buffer.numberOfChannels; });
    }
    return {
      rate: buffer.sampleRate,
      x,
      voice: voice[stem],
      initial: folder.split("/").pop(),
      tone: String(segment.tone || ""),
      speed: Number(segment.speed) || 1,
      checked: Boolean(segment.shortOverlapFinal),
      trimStart: Boolean(segment.trimStart),
      trimEnd: Boolean(segment.trimEnd),
      cluster: Boolean(segment.englishClusterHelper),
      tone4Joined: Boolean(segment.tone4Joined),
    };
  }

  const PHRASE_FOLDER = "/public/audio/phrases";
  let phraseList = null;

  // Whole phrases with a clip of their own, by their syllables' recordings ("su5 liam5").
  function recordedPhrases() {
    phraseList ||= fetch(`${PHRASE_FOLDER}/phrases.json`)
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error(`HTTP ${response.status}`))))
      .catch(() => { phraseList = null; return {}; });
    return phraseList;
  }

  // Segments as parts: the file of a recorded phrase, or a list of segments to join. Only whole
  // phrases count, and the longest wins. Words inside a recorded sentence are still joined.
  function splitRecordedPhrases(segments, phrases) {
    const groups = [];
    segments.forEach((segment, index) => {
      if (!index || !segment.trimStart) groups.push([]);
      groups.at(-1).push(segment);
    });
    const names = groups.map((group) => group.map(({ file }) => file.replace(/^.*\/|\.\w+$/gu, "")).join(" "));
    const parts = [];
    for (let at = 0; at < groups.length;) {
      let to = groups.length;
      while (to > at && !Object.hasOwn(phrases, names.slice(at, to).join(", "))) to -= 1;
      if (to > at) {
        parts.push(phrases[names.slice(at, to).join(", ")]);
        at = to;
      } else {
        if (Array.isArray(parts.at(-1))) parts.at(-1).push(...groups[at]);
        else parts.push([...groups[at]]);
        at += 1;
      }
    }
    return parts;
  }

  async function buildAudioBuffer(segments) {
    const context = audioContext();
    const all = legacyPlaybackSegments(segments);
    if (!all.length) throw new Error("No playable audio");
    const parts = all.length > 1 ? splitRecordedPhrases(all, await recordedPhrases()) : [all];
    const loaded = await Promise.all(parts.map((part) => Promise.all(
      (Array.isArray(part) ? part : [{ file: `${PHRASE_FOLDER}/${part}` }]).map(loadClip)
    )));
    const { rate } = loaded[0][0];
    if (loaded.flat().some((clip) => clip.rate !== rate)) throw new Error("Audio files use different formats");
    const joined = createTrack();
    joined.silence(Math.trunc(rate * LEAD_SECONDS));
    loaded.forEach((clips, index) => {
      if (index) joined.silence(Math.trunc(rate * PHRASE_PAUSE_SECONDS));
      // A recorded phrase or a lone syllable plays exactly as recorded.
      joined.blend(clips.length === 1 ? clips[0].x : joinSyllables(clips, rate), 0);
    });
    joined.silence(Math.trunc(rate * TAIL_SECONDS));
    const output = context.createBuffer(1, joined.length, rate);
    output.copyToChannel(Float32Array.from(joined.view()), 0);
    return output;
  }

  function createPlayer() {
    let runId = 0;
    let currentSource = null;
    let currentGain = null;
    let volume = null; // until setVolume is used, which only the game does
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
          if (volume === null) source.connect(context.destination);
          else {
            currentGain = context.createGain();
            currentGain.gain.value = volume;
            source.connect(currentGain).connect(context.destination);
          }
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
      // From 0 to 1, also while something is playing.
      setVolume: (value) => {
        volume = value;
        if (currentGain) currentGain.gain.value = value;
      },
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

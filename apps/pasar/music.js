// Scene tunes, two arrangements of 望春風 and field recordings.
const PASAR_MUSIC = (() => {
  "use strict";
  const KEY = "tli-game-music", LOUD = "tli-game-volume", VOLUME = .4;
  // How loud the whole game is, the speech included: a level from 0 to 1, and whether it is muted. Both are kept in the browser.
  let level = 1, muted = false, changed = () => {};
  try { const saved = JSON.parse(localStorage.getItem(LOUD)); if (saved && saved.level >= 0 && saved.level <= 1) ({ level, muted } = saved); } catch { /* as loud as it can be */ }
  const loudness = () => muted ? 0 : level ** 2; // the ear hears half of this as much more than half
  function keepSound() { try { localStorage.setItem(LOUD, JSON.stringify({ level, muted })); } catch { /* It lasts until the page is closed. */ } changed(); }
  const setLevel = value => { level = Math.max(0, Math.min(1, value)); muted = false; keepSound(); };
  const mute = value => { muted = value; if (!muted && !level) level = .5; keepSound(); };
  // Tunes use the five notes do re mi so la: 0 to 4, then 5 to 9 an octave higher. One character is a quaver, - holds
  // the note and . is a rest. Each bar has a chord: 1, 2, 4, 5 or 6 of the key. `root` is do, as a MIDI note number.
  const SCALE = [0, 2, 4, 7, 9];
  const CHORDS = { 1: [0, 4, 7], 2: [2, 5, 9], 4: [5, 9, 12], 5: [7, 11, 14], 6: [-3, 0, 4] };
  const TUNES = {
    title: { bpm: 88, root: 60, voice: "guitar", backing: "offbeat", drums: "k...k.h.", chords: "1645162545162511",
      tune: "2-3-5--- 5-4-2--- 4---5-4- 3-----1- 2-3-5-6- 7---5--- 6---4--- 3------. 5---4-5- 6---3--- 7---5-3- 4-----2- 4---1-4- 3---1-3- 2---0--- 0-----.." },
    platform: { bpm: 88, root: 60, voice: "keys", backing: "pad", drums: "k.......", chords: "1465146514625151",
      tune: "0---2--- 3---4--- 5---3--- 4-----.. 2---3--- 4---5--- 3---2--- 1-----.. 0---3--- 2---4--- 5---4--- 3-----.. 2---1--- 3---2--- 1---2--- 0-----.." },
    flat: { bpm: 76, root: 60, voice: "guitar", backing: "pad", drums: "", chords: "1645164541256451",
      tune: "3---2--- 4---3--- 5---4--- 2-----.. 3---5--- 4---2--- 3---4--- 5-----.. 4---5--- 3---1--- 2---4--- 5---4--- 3---1--- 2---4--- 3---1--- 0-----.." },
    bedroom: { bpm: 66, root: 60, voice: "soft", backing: "pad", drums: "", chords: "1641564116451451",
      tune: "3---4--- 2---3--- 4------- 2-----.. 5---4--- 3---2--- 4---1--- 3-----.. 2---0--- 3---5--- 4---2--- 1-----.. 3---2--- 4---1--- 2---1--- 0-----.." },
    corridor: { bpm: 84, root: 62, voice: "guitar", backing: "pad", drums: "", chords: "1451641514526451",
      tune: "0---2-3- 4---3--- 4---1--- 3-----.. 5---3--- 4---5--- 3---2--- 4-----.. 3---5-3- 4---3--- 1---4--- 1-----.. 3---5--- 4---1--- 4---1--- 0-----.." },
    deck: { bpm: 82, root: 60, voice: "flute", backing: "pad", drums: "", chords: "1615416254161451",
      tune: "0---2--- 4---3--- 2---3--- 4-----.. 5---4--- 3---2--- 1---4--- 3-----.. 4---5--- 5---3--- 4---2--- 1-----.. 3---5--- 4---2--- 4---1--- 0-----.." },
    onBus: { bpm: 98, root: 60, voice: "guitar", backing: "offbeat", drums: "k...k.h.", chords: "1541641515426451",
      tune: "3-2-3-5- 2---0--- 4-3-1--- 3-----.. 5-3-5-6- 4---1--- 3---5--- 2-----.. 3-5-3--- 2---4--- 1---4--- 4-----.. 3-1-3-5- 4---1--- 2---0--- 0-----.." },
    onPlane: { bpm: 84, root: 62, voice: "soft", backing: "pad", drums: "", chords: "1564145515641451",
      tune: "2---4--- 4---1--- 5---2--- 3-----.. 4---2--- 5---3--- 1---4--- 1-----.. 2---4--- 6---4--- 7---5--- 5-----.. 4---2--- 3---5--- 4---1--- 0-----.." },
    busStop: { bpm: 100, root: 62, voice: "guitar", backing: "offbeat", drums: "k...k.h.", chords: "1541645115416451",
      tune: "0-2-3-5- 6---4--- 5-4-3-1- 3-----.. 3-5-3-1- 4---5--- 6---4--- 0-----.. 2-3-5--- 4---6--- 5-3-5-7- 3-----.. 5---3-1- 4---2-4- 3---1--- 0-----.." },
    clinicStop: { bpm: 96, root: 60, voice: "guitar", backing: "offbeat", drums: "k...k.h.", chords: "1645165115416451",
      tune: "2-3-5--- 4---2--- 4-5-4-2- 3-----.. 5-3-2-0- 4---5--- 3---1--- 2-----.. 0-2-3-5- 5---3--- 6-5-4-3- 2-----.. 5---4-2- 4---6--- 3---1--- 0-----.." },
    mart: { bpm: 92, root: 60, voice: "soft", backing: "pad", drums: "k...h...", chords: "1645126416451451",
      tune: "3---5--- 4---1--- 3---5--- 6-----.. 5---3--- 4---3--- 1---4--- 3-----.. 2---4--- 3---5--- 4---2--- 1-----.. 3---5--- 4---1--- 6---4--- 0-----.." },
    lift: { bpm: 92, root: 60, voice: "keys", backing: "pad", drums: "k...h...", chords: "1625162514251451",
      tune: "2-3-5--- 5---3--- 1---4--- 4-----.. 2-3-5--- 3---5--- 4---1--- 1-----.. 0-2-3--- 5---4--- 1---4--- 4-----.. 3---2--- 4-5-4--- 4---1--- 0-----.." },
    stuck: { bpm: 132, root: 57, voice: "string", backing: "low", drums: "k.h.k.hh", chords: "6626645666264556",
      tune: "4.4.2.4. 5.4.2--- 6.6.5.4. 4-----.. 7.7.6.5. 5.6.5.4. 3.1.3.6. 4-----.. 4.2.4.5. 7.6.5--- 6.5.4.2. 4-----.. 7.6.5.4. 5.4.3.1. 2.3.4.3. 4-----.." },
    market: { bpm: 96, root: 60, voice: "guitar", backing: "offbeat", drums: "k...k.h.", chords: "1645165141254561",
      tune: "3-2-3-5- 4---2-4- 5-4-5-4- 3------. 3-2-3-5- 7-6-5-4- 3-1-3-1- 0------. 5---5-6- 7-5-3--- 4---4-5- 6-3-1--- 5-4-5-6- 6-5-3-1- 4-5-4-2- 0------." },
    wet: { bpm: 106, root: 62, voice: "guitar", backing: "offbeat", drums: "k...k..w", chords: "1145115166412551",
      tune: "0.2.3.2. 3.5.3--- 4.5.4.2. 1.3.1--- 0.2.3.2. 3.5.7--- 6.5.3.1. 0---.... 4.4.2.4. 5-4-2--- 4.5.6.5. 3-2-0--- 1.1.4.1. 3-1-3--- 6.3.1.3. 0---...." },
    clinic: { bpm: 72, root: 60, voice: "keys", backing: "pad", drums: "", chords: "1645165141254151",
      tune: "3----- 4---2- 5----- 3----- 2----- 4---2- 1----- 0----- 4----- 3---2- 1----- 3----- 5---4- 3----- 1----- 0-----" },
    changi: { bpm: 78, root: 60, voice: "flute", backing: "pad", drums: "", chords: "1415645141526451",
      tune: "3---5--- 4-5-4--- 3---2--- 1-----.. 2---4--- 5-4-5-6- 3---1-3- 0-----.. 5---4-5- 3---5--- 1---3--- 4---1-4- 4-5-4-2- 5---4--- 3---1--- 0-----.." },
    changiStop: { bpm: 88, root: 60, voice: "guitar", backing: "offbeat", drums: "k...h...", chords: "1415641514516451",
      tune: "2---0--- 4---2--- 3---4-3- 2-----.. 5---3--- 4---5--- 2---1--- 3-----.. 2---3--- 4---2--- 5---4--- 3-----.. 5---2--- 4---5--- 3---1--- 0-----.." },
    changiGates: { bpm: 74, root: 62, voice: "flute", backing: "pad", drums: "", chords: "1645141516451451",
      tune: "3---2--- 5---3--- 4------- 3-----.. 2---3--- 4---2--- 3---5--- 4-----.. 0---2--- 5---4--- 5------- 3-----.. 2---3--- 4---5--- 3---1--- 0-----.." },
    airport: { bpm: 80, root: 60, voice: "keys", backing: "pad", drums: "", chords: "1141665146254151",
      tune: "0---2--- 3------- 4---5--- 3-----.. 4---2--- 4------- 3---1--- 0-----.. 5---4--- 2------- 1---4--- 3-----.. 4---5--- 3---2--- 1------- 0-----.." },
    airportEntry: { bpm: 76, root: 60, voice: "keys", backing: "pad", drums: "", chords: "1645114516541451",
      tune: "2---3--- 4------- 3---2--- 4-----.. 0---2--- 3---4--- 5------- 4-----.. 3---5--- 4---2--- 5---4--- 3-----.. 2---4--- 5---3--- 1------- 0-----.." },
    airportBags: { bpm: 86, root: 60, voice: "guitar", backing: "offbeat", drums: "k...h...", chords: "1416451451641451",
      tune: "2---3--- 4---2--- 3---5--- 4-----.. 3---2--- 4---5--- 2---1--- 3-----.. 5---4--- 3---2--- 4---5--- 3-----.. 2---4--- 5---3--- 1---2--- 0-----.." },
    airportDepart: { bpm: 84, root: 62, voice: "flute", backing: "pad", drums: "k.......", chords: "1451641516451451",
      tune: "0---3--- 5---4--- 4------- 3-----.. 2---5--- 4---2--- 3---5--- 2-----.. 5---3--- 2---4--- 5---4--- 4-----.. 3---2--- 4---5--- 3---1--- 0-----.." },
    airportGate: { bpm: 78, root: 62, voice: "keys", backing: "pad", drums: "", chords: "1416451416541451",
      tune: "3---4--- 5------- 4---3--- 2-----.. 3---2--- 4---5--- 3---1--- 2-----.. 4---5--- 3------- 5---4--- 3-----.. 2---4--- 5---4--- 3---1--- 0-----.." },
    taipeiStation: { bpm: 90, root: 60, voice: "keys", backing: "pad", drums: "k...k...", chords: "1645164514256451",
      tune: "0---3--- 4---2--- 5---4--- 3-----.. 2---3--- 4---5--- 4------- 1-----.. 3---2--- 4---5--- 1---4--- 3-----.. 2---4--- 5---4--- 3---1--- 0-----.." },
    shuanglian: { bpm: 84, root: 60, voice: "keys", backing: "pad", drums: "k.......", chords: "1641516416425451",
      tune: "2---0--- 4---2--- 5------- 3-----.. 1---3--- 2---5--- 4------- 4-----.. 3---5--- 2---4--- 5---4--- 1-----.. 3---1--- 4---5--- 3---1--- 0-----.." },
    ximen: { bpm: 96, root: 60, voice: "keys", backing: "offbeat", drums: "k...k.h.", chords: "1645145616452451",
      tune: "0---4--- 3---5--- 2---4--- 3-----.. 5---3--- 4---2--- 3---5--- 1-----.. 4---5--- 3---1--- 2---3--- 4-----.. 2---5--- 4---3--- 1---2--- 0-----.." },
    ximending: { bpm: 108, root: 62, voice: "guitar", backing: "offbeat", drums: "k.h.w.h.", chords: "1564156416542451",
      tune: "3---5--- 4---3--- 2---4--- 1-----.. 0---3--- 5---4--- 3---2--- 4-----.. 3---4--- 5---2--- 4---1--- 3-----.. 2---4--- 3---5--- 2---1--- 0-----.." },
    longshan: { bpm: 80, root: 62, voice: "flute", backing: "pad", drums: "k.......", chords: "1451641524516451",
      tune: "0---2--- 3---5--- 4------- 2-----.. 3---4--- 5---2--- 3------- 3-----.. 4---3--- 2---5--- 4---2--- 1-----.. 2---4--- 5---3--- 1---2--- 0-----.." },
    tainanStation: { bpm: 74, root: 62, voice: "guitar", backing: "pad", drums: "", chords: "1416145114265451",
      tune: "3---2--- 4------- 3---5--- 4-----.. 2---3--- 5---4--- 3------- 0-----.. 2------- 4---3--- 1---4--- 4-----.. 3---1--- 4---5--- 3---1--- 0-----.." },
    onMrt: { bpm: 90, root: 60, voice: "guitar", backing: "pad", drums: "k...k...", chords: "1415641514256451",
      tune: "0---2--- 4---2--- 3------- 1-----.. 2---4--- 5---4--- 3---2--- 3-----.. 3---5--- 4------- 4---1--- 3-----.. 4---2--- 4---5--- 3---1--- 0-----.." },
    onHsr: { bpm: 102, root: 62, voice: "guitar", backing: "pad", drums: "k...k...", chords: "1145164564156251",
      tune: "0---3--- 5------- 4---5--- 3-----.. 3---2--- 4------- 5---4--- 3-----.. 4---5--- 5---4--- 3---2--- 3-----.. 4---2--- 1---4--- 3---1--- 0-----.." },
    night: { bpm: 100, root: 60, voice: "guitar", backing: "offbeat", drums: "k.h.k...", chords: "6626645645162456",
      tune: "4.4-2-4- 5-4-2--- 6.6-5-4- 4-----.. 7.7-6-5- 5-6-5-4- 3-1-3-6- 4-----.. 5-5-7-5- 6-3-6--- 7-5-3-5- 4-2-4--- 6-5-4-1- 5-4-5--- 6-7-6-3- 4-----.." },
    gong: { bpm: 70, root: 60, voice: "guitar", backing: "pad", drums: "", chords: "1645141516451451",
      tune: "2---4--- 3---1--- 4---3-2- 4-----.. 0---2--- 4---2--- 3---1--- 2-----.. 5---4--- 3---5--- 4---2--- 1-----.. 2---3--- 4---2--- 1---0--- 0-----.." },
    morning: { bpm: 112, root: 62, voice: "guitar", backing: "offbeat", drums: "k.h.k.hh", chords: "1451145114516451",
      tune: "0.2.3.5. 4.5.4.2. 2.5.4.2. 3-----.. 3.2.3.5. 5-4-2-4- 5.4.2.1. 0-----.. 3.3.5.3. 4-2-4-5- 5.5.4.2. 3-1-3--- 1.3.4.3. 4.2.4.5. 2.4.5.4. 3-----.." },
    opera: { bpm: 92, root: 57, voice: "string", backing: "low", drums: "k.h.k.hh", chords: "1154115411541551",
      tune: "3-4-5--- 5.4.3.2. 2---4-5- 4-----.. 0-2-3--- 3.4.5.3. 5-4-2--- 1-----.. 5-5-3-5- 7---5--- 4.5.4.2. 4-1---.. 3-2-0-2- 2-4-5-4- 2---4-2- 0-----.." },
    temple: { bpm: 62, root: 62, voice: "string", backing: "low", drums: "", chords: "1141515141154511",
      tune: "3-----2- 3---5--- 4-----3- 2------- 1---2-3- 2---0--- 1------- 0------- 5-----4- 3---4--- 2-----1- 3------- 4---3-2- 1---2--- 0------- ........" },
  };
  // Real recordings by Wu Tsan-Cheng (吳燦政), CC BY 3.0, cut and looped. Settings credits them, as the licence requires. Their
  // tunes above are only played if the recording can't be. Each file is a 40-second loop with half a second more at both ends.
  const RECORDINGS = {
    taipeiStation: { file: "hsr-station.mp3", title: "HSR Taoyuan station hall", source: "https://archive.org/details/aporee_39359_44987" },
    onHsr: { file: "hsr-train.mp3", title: "High-speed rail to Taoyuan", source: "https://archive.org/details/aporee_21441_24917" },
    onMrt: { file: "mrt-train.mp3", title: "Taipei MRT train", source: "https://archive.org/details/aporee_16156_18742" },
  };
  // Two arrangements of 《望春風》 (Spring Breeze), made for the game: a calm one for the title screen and a cheery one for the markets.
  // Each starts at `begin` and then repeats the seconds in `loop`, so the calm one's soft opening is heard once. `level` brings it near the
  // tunes of the other scenes. The joins are where the two copies of the music in the MP3 match best, so keep them if the files stay.
  const CALM = { track: "calm-spring-breeze.mp3", begin: 0, loop: [16.52, 136.52], level: .5 }, CHEERY = { track: "cheery-spring-breeze.mp3", begin: .5, loop: [2.33, 62.33], level: .38 };
  const ARRANGEMENTS = { title: CALM, market: CHEERY, wet: CHEERY, morning: CHEERY, night: CHEERY };
  const FIELD = { begin: .5, loop: [.5, 40.5], level: 1 };
  // How each instrument sounds: its waves (shape, multiple of the pitch, loudness), and how it starts and dies away. `held` notes last as
  // long as they are written, and take that many seconds to fade.
  const VOICES = {
    guitar: { waves: [["triangle", 1, .9], ["sine", 2, .12]], attack: .012, decay: .9 },
    keys: { waves: [["sine", 1, 1], ["sine", 2, .14]], attack: .03, decay: 1.7 },
    pad: { waves: [["sine", 1, 1], ["triangle", 1, .15]], attack: .35, held: .6 },
    string: { waves: [["triangle", 1, .9], ["sawtooth", 1, .12], ["sine", 2, .3]], attack: .004, decay: 1.8 },
    flute: { waves: [["sine", 1, 1], ["sine", 2, .12]], attack: .07, held: .15, loud: .4 },
    soft: { waves: [["sine", 1, 1], ["triangle", 2, .12]], attack: .02, decay: .7 },
  };

  function sound(context, out, { waves, attack, decay, held, loud = 1 }, note, at, length, volume) {
    const loudness = volume * loud, gain = context.createGain(), end = at + (held ? length + held : decay);
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(loudness, at + attack);
    if (held) gain.gain.setValueAtTime(loudness, Math.max(at + attack, at + length - .05));
    gain.gain.exponentialRampToValueAtTime(.0004, end);
    gain.connect(out);
    for (const [type, multiple, share] of waves) {
      const wave = context.createOscillator(), level = context.createGain();
      wave.type = type;
      wave.frequency.value = 440 * 2 ** ((note - 69) / 12) * multiple;
      level.gain.value = share;
      wave.connect(level).connect(gain);
      wave.start(at); wave.stop(end + .02);
    }
  }
  const noises = new WeakMap();
  function drum(context, out, kind, at) {
    const gain = context.createGain();
    gain.connect(out);
    const fade = (loudness, length) => { gain.gain.setValueAtTime(loudness, at); gain.gain.exponentialRampToValueAtTime(.0004, at + length); return at + length; };
    if (kind === "h") {
      if (!noises.has(context)) {
        const noise = context.createBuffer(1, context.sampleRate / 10, context.sampleRate), samples = noise.getChannelData(0);
        for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
        noises.set(context, noise);
      }
      const hiss = context.createBufferSource(), filter = context.createBiquadFilter();
      hiss.buffer = noises.get(context); filter.type = "highpass"; filter.frequency.value = 6500;
      hiss.connect(filter).connect(gain);
      hiss.start(at); hiss.stop(fade(.02, .04));
    } else {
      const wave = context.createOscillator(), [from, to, loudness, length] = kind === "k" ? [120, 48, .3, .16] : [900, 760, .06, .05];
      wave.frequency.setValueAtTime(from, at); wave.frequency.exponentialRampToValueAtTime(to, at + length);
      wave.connect(gain);
      wave.start(at); wave.stop(fade(loudness, length));
    }
  }
  // Everything that starts on one quaver. Returns how long the quaver lasts.
  function playStep(context, out, { bpm, root, voice, backing, drums, chords, tune }, step, at) {
    const bars = tune.split(" "), size = bars[0].length, notes = bars.join(""), quaver = 30 / bpm;
    const now = step % notes.length, beat = now % size, chord = CHORDS[chords[Math.floor(now / size)]];
    const resting = Math.floor(step / notes.length) % 2 && now < notes.length / 2; // every other time round, the tune joins in halfway
    if (/\d/.test(notes[now]) && !resting) {
      let held = 1;
      while (notes[now + held] === "-") held++;
      const degree = Number(notes[now]);
      sound(context, out, VOICES[voice], root + SCALE[degree % 5] + 12 * Math.floor(degree / 5), at, held * quaver, .2);
    }
    if (beat === 0 || backing === "offbeat" && beat === 4) sound(context, out, VOICES.soft, root - 24 + chord[beat ? 2 : 0], at, 0, .2);
    if (backing === "offbeat" && beat % 4 === 2) for (const note of chord) sound(context, out, VOICES.soft, root - 12 + note, at, 0, .045);
    if (backing === "pad" && beat === 0) for (const note of chord) sound(context, out, VOICES.pad, root - 12 + note, at, size * quaver * .92, .035);
    if (backing === "low" && beat === 4) for (const note of chord) sound(context, out, VOICES.string, root - 12 + note, at, 0, .035);
    if (/[khw]/.test(drums[beat] || "")) drum(context, out, drums[beat], at);
    return quaver;
  }

  let context = null, master = null, wanted = null, playing = null, on = true, quiet = () => 1;
  // Original game signals, independent of the ducked carriage loop. Return the
  // wait before speech starts, in milliseconds. No operator melodies are sampled.
  function signal(kind) {
    if (!on || context?.state !== "running" || document.hidden) return 0;
    const now = context.currentTime;
    function pulse(offset, hz, endHz, duration, strength, ring = false) {
      const level = strength * loudness();
      if (!level) return;
      const osc = context.createOscillator(), gain = context.createGain(), at = now + offset;
      osc.frequency.setValueAtTime(hz, at);
      osc.frequency.exponentialRampToValueAtTime(endHz, at + duration);
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(level, at + .008);
      if (!ring) gain.gain.setValueAtTime(level, at + duration * .7);
      gain.gain.exponentialRampToValueAtTime(.0001, at + duration);
      osc.connect(gain).connect(context.destination);
      osc.start(at); osc.stop(at + duration);
    }
    if (kind === "airport") {
      for (let i = 0; i < 4; i++) pulse(i * .28, 1060, 1060, .19, .075);
      return 1100;
    }
    if (kind === "horn") { // two short honks from a car
      for (const offset of [0, .24]) for (const [hz, level] of [[415, .07], [523, .06], [830, .025], [1046, .02]]) pulse(offset, hz, hz, .17, level);
      return 600;
    }
    if (kind === "scan") return pulse(0, 1760, 1760, .12, .06), 0; // the self-checkout
    if (kind === "shot") return pulse(0, 900, 420, .09, .03), 0; // the small game in the lift
    if (kind === "pop") return pulse(0, 320, 960, .14, .06), 0;
    if (kind === "fright") return pulse(0, 190, 80, .35, .09), 0;
    if (kind === "bus") { // the bell on a bus: ding, dong
      for (const [offset, hz] of [[0, 1175], [.34, 932]]) for (const [ratio, duration, gain] of [[1, 1.1, .15], [2, .7, .05], [3.01, .35, .02]]) pulse(offset, hz * ratio, hz * ratio, duration, gain, true);
      return 1500;
    }
    // A resonant bell with a brighter strike on arrival.
    const hz = kind === "arrival" ? 830 : 620;
    for (const [ratio, duration, gain] of [[1, 1.55, .14], [2.03, .85, .045], [3.81, .42, .018]]) {
      pulse(0, hz * ratio, hz * ratio, duration, gain, true);
    }
    return 1150;
  }
  try { on = localStorage.getItem(KEY) !== "no"; } catch { /* on until the page is closed */ }

  function change() {
    // The same music goes on from one market to the next.
    if (playing?.recording && ARRANGEMENTS[wanted] && ARRANGEMENTS[wanted] === ARRANGEMENTS[playing.scene]) { playing.scene = playing.track = wanted; return; }
    if (playing) {
      const old = playing;
      old.out.gain.setTargetAtTime(0, context.currentTime, .25);
      setTimeout(() => { old.recording?.stop(); old.out.disconnect(); }, 2500);
    }
    const out = context.createGain();
    out.connect(master);
    const track = wanted === "airportTrain" ? "onMrt" : wanted;
    playing = { scene: wanted, track, out, step: 0, next: context.currentTime + (playing ? .7 : .1), waiting: Boolean(ARRANGEMENTS[track] || RECORDINGS[track]) };
    if (playing.waiting) playRecording(playing);
  }
  const loaded = {};
  async function playRecording(now) {
    const arrangement = ARRANGEMENTS[now.track], file = arrangement ? arrangement.track : RECORDINGS[now.track].file;
    const { begin, loop, level } = arrangement || FIELD;
    try {
      loaded[file] ||= fetch(file).then(response => { if (!response.ok) throw new Error(`${file}: HTTP ${response.status}`); return response.arrayBuffer(); }).then(bytes => context.decodeAudioData(bytes));
      const buffer = await loaded[file];
      if (playing !== now) return; // already somewhere else
      const source = now.recording = context.createBufferSource();
      source.buffer = buffer; source.loop = true;
      [source.loopStart, source.loopEnd] = loop;
      // The airport train uses a softened, lower-pitched mix of the MRT ambience.
      if (now.scene === "airportTrain") {
        const filter = context.createBiquadFilter();
        filter.type = "lowpass"; filter.frequency.value = 1150;
        source.playbackRate.value = .89;
        source.connect(filter).connect(now.out);
      } else source.connect(now.out);
      now.out.gain.setValueAtTime(0, context.currentTime);
      now.out.gain.linearRampToValueAtTime(level, context.currentTime + 1.5);
      source.start(0, begin);
    } catch (error) {
      console.warn(error);
      delete loaded[file];
      now.waiting = false; // play the tune instead
    }
  }
  function tick() {
    if (!on || !wanted || context?.state !== "running") return;
    if (playing?.scene !== wanted) change();
    master.gain.setTargetAtTime(VOLUME * quiet() * loudness(), context.currentTime, .12);
    if (playing.waiting) return; // a recording plays by itself
    if (playing.next < context.currentTime) playing.next = context.currentTime + .05; // the page was held up
    while (playing.next < context.currentTime + .3) playing.next += playStep(context, playing.out, TUNES[playing.track], playing.step++, playing.next);
  }
  // Browsers allow sound only after the visitor has pressed something, and it must stop when the page is out of sight.
  function wake() {
    if (!on || document.hidden || !(navigator.userActivation?.hasBeenActive ?? true)) return;
    if (!context) {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return;
      context = new Context();
      master = context.createGain();
      master.gain.value = 0;
      master.connect(context.destination);
      setInterval(tick, 80);
    }
    if (context.state !== "running") context.resume().catch(() => { /* the next press tries again */ });
  }
  function rest() { if (context?.state === "running") context.suspend(); }
  // `level` says how loud the music may be just now, from 0 to 1.
  function start(level) {
    quiet = level;
    for (const type of ["pointerup", "keydown", "click"]) addEventListener(type, wake, true);
    document.addEventListener("visibilitychange", () => document.hidden ? rest() : wake());
    wake();
  }
  function turn(value) {
    on = value;
    try { localStorage.setItem(KEY, on ? "yes" : "no"); } catch { /* It lasts until the page is closed. */ }
    if (on) wake(); else rest();
  }
  return { RECORDINGS, start, turn, signal, isOn: () => on, level: () => level, muted: () => muted, loudness, setLevel, mute, onChange: then => { changed = then; }, play: scene => { wanted = scene; } };
})();

// The Android keyboard's page. It runs inside the keyboard's WebView and reuses the web IME
// unchanged: the on-screen keys feed the same text-control IME the website uses, and the
// buffer it edits is sent to the focused app as composing text.
(() => {
  "use strict";
  // In a desktop browser (for layout work) there is no host; log instead.
  const host = window.TliHost || {
    setComposing: text => console.log("composing:", text),
    commit: text => console.log("commit:", JSON.stringify(text)),
    deleteBackward: () => console.log("delete"),
    enter: () => console.log("enter"),
    showKeyboardPicker: () => console.log("keyboard picker"),
  };
  const core = window.TangliengimImeCore;
  const hangul = window.TangliengimHangulIme;
  const buffer = document.querySelector("#buffer");
  const candidates = document.querySelector("#candidates");
  const keys = document.querySelector("#keys");
  const toolbar = document.querySelector("#toolbar");
  const clipboardButton = document.querySelector("#clipboard-button");
  const backButton = document.querySelector("#back-button");

  // TLI writes the apostrophe as part of its spelling (食飽’쀄), so it has its own key at the end
  // of the home row, where ' sits on a physical QWERTY keyboard.
  const APOSTROPHE = "’";
  // The bottom row and the symbol pages follow Gboard's English layout.
  const BOTTOM = [",", "Emoji", "Space", ".", "Enter"];
  const LAYERS = {
    tli: [
      [..."qwertyuiop"],
      [..."asdfghjkl", APOSTROPHE],
      ["Shift", ..."zxcvbnm", "Backspace"],
      ["Symbols", ...BOTTOM],
    ],
    symbols: [
      [..."1234567890"],
      [..."@#$_&-+()/"],
      ["Symbols2", ..."*\"':;!?", "Backspace"],
      ["Letters", ...BOTTOM],
    ],
    symbols2: [
      [..."~`|•√π÷×§∆"],
      [..."£¢€¥^°={}\\"],
      ["Symbols", ..."%©®™✓[]", "Backspace"],
      ["Letters", "<", "Emoji", "Space", ">", "Enter"],
    ],
  };
  const CONTROL_LABELS = {
    Shift: "⇧", Backspace: "⌫", Enter: "⏎", Emoji: "☺", Symbols: "?123", Symbols2: "=\\<",
    Letters: "ㄱㄴㄷ", Space: "閩南語",
  };
  const EMOJI = [..."😀😃😄😁😆😅😂🤣😊😇🙂🙃😉😌😍🥰😘😗😙😚😋😛😝😜🤪🤨🧐🤓😎🤩🥳😏😒😞😔😟😕🙁😣😖😫😩🥺😢😭😤😠😡🤬🤯😳🥵🥶😱😨😰😥😓🤗🤔🤭🤫🤥😶😐😑😬🙄😯😦😧😮😲🥱😴🤤😪😵🤐🥴🤢🤮🤧😷🤒🤕🤑🤠😈👿👻💀👽🤖💩😺😸😹😻😼😽🙀😿😾👍👎👌🤌🤏🤞🤟🤘🤙👈👉👆👇👋🤚🖐✋🖖👏🙌👐🤲🙏💪🫶💖💗💓💞💕💘💝💔🧡💛💚💙💜🖤🤍🤎💯💢💥💫💦💨🔥⭐🌟✨🎉🎊🎁🎂🍰🍜🍚🍵🍺🍻🥂☕🌸🌺🌻🌹🍀🌈☀🌙⛅🌧⚡❄🐶🐱🐭🐹🐰🦊🐻🐼🐯🦁🐮🐷🐸🐵🐔🐧🐦🦆🦉🐴🦄🐝🦋🐢🐍🐙🐠🐬🐳"];
  let layer = "tli";
  let shifted = false;
  let lastSent = "";
  let passwordField = Boolean(window.TliHost);
  let learningAllowed = !passwordField;

  // In candidates a tone sits above its Hangul in the lower form (ꞈ ˎ ˏ ˍ), as on the website.
  // A tone key shows its mark alone, with no Hangul to sit above, so it uses the upper form (ˆ ˋ ˊ ˉ).
  const UPPER_TONES = TangliengimEngine.UPPER_HANGUL_TONE_MARKS;
  const upperTone = mark => UPPER_TONES[mark] || mark;

  // Some Hanri are missing from most fonts, so the receiving app would show an empty box. Those
  // characters are written in Hangul instead: anything beyond the Basic Multilingual Plane
  // (CJK Extension B and later), and anything this phone's own fonts cannot draw.
  const HAN = /\p{Script=Han}/u;
  const fontSupport = new Map();
  const probe = document.createElement("canvas").getContext?.("2d", { willReadFrequently: true });
  function drawn(char) {
    probe.clearRect(0, 0, 32, 32);
    probe.fillText(char, 2, 2);
    return probe.getImageData(0, 0, 32, 32).data.join("");
  }
  let missingGlyph = null;
  if (probe) {
    probe.canvas.width = probe.canvas.height = 32;
    probe.font = "24px sans-serif"; // the system fonts only, not the keyboard's own web fonts
    probe.textBaseline = "top";
    missingGlyph = drawn("\u{10FFFD}");
  }
  function widelySupported(char) {
    if (!HAN.test(char)) return true;
    if (char.codePointAt(0) > 0xFFFF) return false;
    if (!probe) return true;
    if (!fontSupport.has(char)) fontSupport.set(char, drawn(char) !== missingGlyph);
    return fontSupport.get(char);
  }
  // 到𦤾 becomes 到달: each unsupported character is replaced by its own syllable. Returns the
  // pieces, each marked as Hanri or Hangul, or null when every character is widely supported.
  function writtenParts(entry) {
    const chars = [...entry.hanri];
    if (chars.every(widelySupported)) return null;
    const base = entry.readingBase || hangul.normalizeReadingBase(entry.reading || "");
    const units = [];
    for (let index = 0; index < base.length;) {
      const unit = core.readingUnitAt(base, index);
      if (!unit) break;
      units.push(unit.text);
      index = unit.end;
    }
    if (units.length !== chars.length) return base ? [{ text: base, hangul: true }] : null;
    return chars.map((char, index) => (widelySupported(char)
      ? { text: char, hangul: false }
      : { text: units[index], hangul: true }));
  }
  // The pieces of a candidate that need Hangul standing in for a rare Hanri, or null.
  function candidateParts(candidate) {
    if (candidate.entry.kind !== "phrase") return writtenParts(candidate.entry);
    const words = candidate.segments.map(segment => (segment.hangul ? null : writtenParts(segment.entry)));
    if (!words.some(Boolean)) return null;
    return candidate.segments.flatMap((segment, index) =>
      words[index] || [{ text: segment.output, hangul: segment.hangul }]);
  }
  // A Hanri this phone may draw as an empty box keeps its candidate, and a second candidate
  // right after it offers the same word with those characters in Hangul (到𦤾, then 到달).
  // The user picks whichever reads correctly on their screen.
  function offerHangulForRareHanri() {
    [...candidates.querySelectorAll(".ime-candidate")].forEach((button, index) => {
      const candidate = controller.activeCandidates[index];
      if (!candidate || ["hangul_override", "hangul_plain"].includes(candidate.entry.kind)) return;
      const parts = candidateParts(candidate);
      if (!parts) return;
      const written = parts.map(part => part.text).join("");
      const option = button.cloneNode(true);
      option.classList.remove("selected");
      option.classList.add("candidate-written");
      option.setAttribute("aria-selected", "false");
      option.dataset.start = candidate.start;
      option.dataset.hanri = candidate.entry.hanri;
      option.dataset.written = written;
      // The Hangul goes in the Hangul font, which joins old-style jamo such as ᄁᅷ into one
      // syllable; the Hanri font beside it would draw them as loose letters.
      option.querySelector(".candidate-hanri").replaceChildren(...parts.map(part => {
        if (!part.hangul) return part.text;
        const span = document.createElement("span");
        span.className = "written-hangul candidate-hangul";
        span.textContent = part.text;
        return span;
      }));
      // The IME applies the candidate (its tones and learning); the click below swaps the text.
      option.addEventListener("click", () => controller.applyCandidate(candidate, true));
      button.after(option);
    });
  }

  const controller = core.createTextImeController({
    control: buffer,
    candidateContainer: candidates,
    enabled: () => !passwordField,
    canLearn: () => learningAllowed,
    onUpdate: sync,
    onCandidatesChanged: () => { offerHangulForRareHanri(); candidates.scrollLeft = 0; },
    enterBehavior: "none",
    candidateLimit: 24,
    precedingText: () => preceding,
    // Autocorrect assumes this keyboard's neighbouring keys.
    typoLayout: "touch",
  });

  // After a typed apostrophe everything up to the next space stays in Hangul, even once part of
  // it has been handed to the app (a tapped candidate or punctuation), so the IME needs the text
  // before the composition. It is read as a composition starts, while none of it is composing.
  // An app that cannot say leaves what this keyboard itself has sent.
  const CONTEXT_LENGTH = 200;
  var sent = "";
  var preceding = "";

  // The last text handed to the app, and the autocorrection that Space or Enter just made,
  // until the next key: Backspace takes it back (docs/ime-autocorrect-plan.md, 3.7).
  let lastCommit = "";
  let autocorrection = null;

  function send(text) {
    if (!passwordField) {
      sent = (sent + text).slice(-CONTEXT_LENGTH);
      lastCommit = text;
    }
    host.commit(text);
  }

  function startComposition() {
    if (passwordField || buffer.value) return;
    const known = host.textBeforeCursor?.();
    preceding = typeof known === "string" ? known : sent;
  }

  // A typed tone is kept out of the buffer's text: the IME holds it beside its syllable, where
  // it picks the candidates. The app only receives text, so wherever a toned syllable reaches
  // the app as Hangul, its mark is written after it (랑ˊ). A syllable replaced by Hanri drops
  // its mark with it. Returns buffer offset → tone digit, the mark going after that character.
  function typedTones() {
    const text = buffer.value;
    const tones = new Map();
    if (!text) return tones;
    controller.syncRememberedReadings(text);
    for (const span of controller.rememberedHangulReadings) {
      if (!span.explicit || text.slice(span.start, span.end) !== span.hangul) continue;
      const { tones: byBase } = core.tonesByBasePosition(span.reading);
      for (const [position, digit] of byBase) {
        if (UPPER_TONES[digit] && span.start + position < span.end) tones.set(span.start + position, digit);
      }
    }
    return tones;
  }

  // Rare Hanri picked as "written in Hangul" while text after them is still being typed. They
  // stay Hanri in the buffer, where the IME knows them, and are swapped as the buffer is sent.
  let pendingWritten = [];

  // The buffer as the app should see it: tone marks added, and rare Hanri swapped for Hangul.
  // Also returns where the buffer's `cursor` falls in that text.
  function written(text, tones, replacements = pendingWritten, cursor = text.length) {
    let output = "";
    let displayCursor = 0;
    for (let index = 0; index < text.length;) {
      if (index === cursor) displayCursor = output.length;
      const swap = replacements.find(item => item.start === index && text.startsWith(item.hanri, index));
      if (swap) {
        output += swap.written;
        index += swap.hanri.length;
        continue;
      }
      output += text[index];
      if (tones.has(index)) output += UPPER_TONES[tones.get(index)];
      index += 1;
    }
    if (cursor >= text.length) displayCursor = output.length;
    return { text: output, cursor: displayCursor };
  }

  const bufferCursor = () => buffer.selectionStart ?? buffer.value.length;

  // The app shows the composing text with the cursor where the buffer has it, so text typed
  // after moving back lands in the middle.
  function sync() {
    const shown = written(buffer.value, typedTones(), pendingWritten, bufferCursor());
    document.body.classList.toggle("composing", Boolean(buffer.value));
    const key = shown.text ? `${shown.text}\u0000${shown.cursor}` : "";
    if (key === lastSent) return;
    lastSent = key;
    if (host.setComposingAt && shown.text) host.setComposingAt(shown.text, shown.cursor);
    else host.setComposing(shown.text);
  }

  // Hand the buffer to the app as finished text, followed by `suffix` in the same commit.
  // `tones` are the typed tones to write, by offset in the buffer as it is now.
  function commitBuffer(replacement = null, suffix = "", tones = typedTones()) {
    const text = buffer.value;
    if (!text) return false;
    send(written(text, tones, replacement ? [...pendingWritten, replacement] : pendingWritten).text + suffix);
    lastSent = "";
    pendingWritten = [];
    controller.clear();
    return true;
  }

  // The user moved the cursor inside the composing text (the app reports it as an offset into
  // what it shows). The menu then offers what comes before the new position. `length` is what
  // the app holds as composing text; a report about older text is ignored.
  function moveCursor(offset, length) {
    const text = buffer.value;
    if (!text) return false;
    const tones = typedTones();
    if (written(text, tones).text.length !== length) return false;
    let target = text.length;
    for (let index = 0; index <= text.length; index += 1) {
      if (written(text, tones, pendingWritten, index).cursor >= offset) { target = index; break; }
    }
    if (target === bufferCursor() && buffer.selectionEnd === target) return true;
    buffer.setSelectionRange(target, target);
    const shown = written(text, tones, pendingWritten, target);
    lastSent = `${shown.text}\u0000${shown.cursor}`;
    showMenuAtCursor();
    return true;
  }

  function showMenuAtCursor() {
    controller.syncComposerFromControl();
    controller.unresolvedCandidateContext = controller.candidateContextKey();
    controller.renderCandidates();
  }

  // Space and Enter first convert to the strip's first candidate, as if it had been taken
  // without choosing it, so nothing is learned. To keep Hangul, tap the Hangul candidate.
  // A typed tone asks for the syllable as written, so with one in the buffer they keep the
  // text as typed, tone marks included; a tap on a candidate still converts it.
  // When the first candidate corrects a typing slip, returns what it would take to undo it.
  function convertFirst() {
    if (typedTones().size) return null;
    const [first] = controller.activeCandidates;
    if (!first) return null;
    const typed = { shown: written(buffer.value, new Map()).text, pendingWritten: [...pendingWritten], sent, preceding };
    controller.applyCandidate(first, false);
    const state = controller.autocorrection?.before;
    return state ? { ...typed, state } : null;
  }

  // Put the typed text back where the autocorrected text went, composing again with its menu.
  // False, changing nothing, if the app no longer has that text before its cursor.
  function takeBack({ commit, shown, state, pendingWritten: pending, sent: sentBefore, preceding: precedingBefore }) {
    if (!host.revertLastCommit?.(commit, shown)) return false;
    sent = sentBefore;
    preceding = precedingBefore;
    pendingWritten = pending;
    // The app already shows this as its composing text.
    lastSent = `${shown}\u0000${shown.length}`;
    controller.restoreTyping(state);
    return true;
  }

  // Where each typed tone lands once `candidate` replaces part of the buffer. A tone stays on a
  // syllable that remains as typed Hangul; a syllable turned into Hanri loses it. Offsets after
  // the candidate move with the change in length.
  function tonesAfterPick(candidate, tones) {
    const pieces = candidate.entry.kind === "phrase"
      ? candidate.segments.map(({ start, end, output, hangul }) => ({ start, end, output, hangul }))
      : [{
        start: candidate.start,
        end: candidate.end,
        hangul: ["hangul_override", "hangul_plain"].includes(candidate.entry.kind),
        output: ["hangul_override", "hangul_plain"].includes(candidate.entry.kind) ? null : candidate.entry.hanri,
      }];
    const moved = new Map();
    for (const [offset, digit] of tones) {
      let shift = 0;
      let kept = true;
      for (const piece of pieces) {
        const length = piece.output === null
          ? piece.end - piece.start // a single Hangul candidate rewrites its syllables in place
          : piece.output.length;
        if (offset >= piece.end) { shift += length - (piece.end - piece.start); continue; }
        if (offset >= piece.start) {
          kept = piece.hangul && length === piece.end - piece.start;
        }
        break;
      }
      if (kept) moved.set(offset + shift, digit);
    }
    return moved;
  }

  // The app moved on (new field, cursor moved away): drop the buffer without touching its text.
  function reset() {
    cancelPending();
    stopRepeat();
    lastCommit = "";
    autocorrection = null;
    lastSent = "";
    sent = "";
    preceding = "";
    pendingWritten = [];
    if (buffer.value) controller.clear();
    setShift(false);
  }

  // Tones have no row of their own. Shift (or a hold) on ㅛ ㅕ ㅑ ㅐ types tones 1 2 4 5: none of
  // those keys has a shifted Hangul that TLI uses.
  const TONE_KEYS = { y: "1", u: "2", i: "4", o: "5" };
  const toneLabel = key => upperTone(hangul.keyboardGuideOutput(TONE_KEYS[key]));

  // Send key input to the IME. A tone after a syllable stays hidden in the text and only picks
  // the candidates, which show its mark (가ꞈ). With no syllable before it, the IME would type
  // the digit instead, so the mark itself is typed.
  function insertInput(input) {
    if (Object.values(TONE_KEYS).includes(input)) {
      const cursor = buffer.selectionStart ?? buffer.value.length;
      if (!controller.previousHangulUnit(buffer.value, cursor)) {
        commitBuffer();
        send(hangul.keyboardGuideOutput(input));
        return;
      }
    }
    startComposition();
    controller.insertText(input);
  }

  function inputFor(key) {
    if (!shifted) return key;
    return TONE_KEYS[key] || key.toUpperCase();
  }

  function setShift(next) {
    if (shifted === next) return;
    shifted = next;
    render();
  }

  function press(key) {
    const undoable = autocorrection;
    autocorrection = null;
    if (key === "Backspace" && undoable && !buffer.value && takeBack(undoable)) return;
    switch (key) {
      case "Shift": setShift(!shifted); return;
      case "Symbols": layer = "symbols"; shifted = false; render(); return;
      case "Symbols2": layer = "symbols2"; render(); return;
      case "Emoji": layer = "emoji"; shifted = false; render(); return;
      case "Letters": layer = "tli"; render(); return;
      case "Backspace":
        if (buffer.value) {
          controller.backspace();
        } else {
          sent = sent.slice(0, -1);
          host.deleteBackward();
        }
        return;
      case "Space": {
        // One press finishes the composition and types the space, as on Gboard's Korean keyboard.
        const corrected = convertFirst();
        if (!commitBuffer(null, " ")) send(" ");
        else if (corrected) autocorrection = { ...corrected, commit: lastCommit };
        return;
      }
      case "Enter": {
        const corrected = convertFirst();
        if (!commitBuffer()) {
          sent = ""; // a line break, or the field's action: either ends the stretch
          host.enter();
        } else if (corrected) autocorrection = { ...corrected, commit: lastCommit };
        return;
      }
    }
    if (layer === "tli" && key === APOSTROPHE) {
      startComposition();
      controller.insertText(APOSTROPHE);
      if (shifted) setShift(false);
      return;
    }
    if (layer !== "tli" || key === "," || key === ".") {
      commitBuffer();
      send(key);
      return;
    }
    insertInput(inputFor(key));
    if (shifted) setShift(false);
  }

  function makeKey(key) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "key";
    button.dataset.key = key;
    if (key in CONTROL_LABELS) {
      button.classList.add("control", "key-" + key.toLowerCase());
      button.textContent = CONTROL_LABELS[key];
      if (key === "Shift") button.classList.toggle("active", shifted);
    } else if (layer === "tli" && /^[a-z]$/.test(key)) {
      const output = document.createElement("span");
      output.className = "key-output";
      output.textContent = upperTone(hangul.keyboardGuideOutput(inputFor(key)) || key);
      const input = document.createElement("span");
      input.className = "key-input";
      // The corner shows what Shift or a hold gives on a tone key, and the Latin letter elsewhere.
      input.textContent = TONE_KEYS[key] && !shifted ? toneLabel(key) : inputFor(key);
      if (TONE_KEYS[key]) {
        button.classList.toggle("tone", shifted);
        input.classList.add("key-hint-tone");
      }
      button.append(output);
      if (!(TONE_KEYS[key] && shifted)) button.append(input);
    } else {
      button.textContent = key;
    }
    return button;
  }

  // The clipboard panel lists texts copied while the keyboard runs, newest first; the host keeps
  // them in memory only. Tapping one types it.
  function clipboardItems() {
    try {
      const items = JSON.parse(host.clipboardItems?.() || "[]");
      return Array.isArray(items) ? items.filter(item => typeof item === "string" && item) : [];
    } catch {
      return [];
    }
  }

  function renderClipboard() {
    const panel = document.createElement("div");
    panel.className = "clipboard-panel";
    const items = clipboardItems();
    if (!items.length) {
      const empty = document.createElement("p");
      empty.className = "clipboard-empty";
      empty.textContent = "Copied text appears here";
      panel.append(empty);
    }
    for (const text of items) {
      const clip = document.createElement("button");
      clip.type = "button";
      clip.className = "clip";
      clip.textContent = text;
      clip.dataset.clip = text;
      panel.append(clip);
    }
    const bottom = document.createElement("div");
    bottom.className = "row row-clipboard-bottom";
    const clear = document.createElement("button");
    clear.type = "button";
    clear.className = "clipboard-clear";
    clear.textContent = "Clear";
    clear.disabled = !items.length;
    bottom.append(makeKey("Letters"), clear, ...["Space", "Backspace", "Enter"].map(makeKey));
    keys.replaceChildren(panel, bottom);
  }

  function render() {
    cancelPending();
    keys.dataset.layer = layer;
    clipboardButton.setAttribute("aria-pressed", String(layer === "clipboard"));
    backButton.hidden = layer !== "clipboard";
    if (layer === "clipboard") {
      renderClipboard();
      return;
    }
    if (layer === "emoji") {
      const grid = document.createElement("div");
      grid.className = "emoji-grid";
      grid.append(...EMOJI.map(emoji => {
        const button = makeKey(emoji);
        button.classList.add("emoji");
        return button;
      }));
      const bottom = document.createElement("div");
      bottom.className = "row row-emoji-bottom";
      bottom.append(...["Letters", "Space", "Backspace", "Enter"].map(makeKey));
      keys.replaceChildren(grid, bottom);
      return;
    }
    keys.replaceChildren(...LAYERS[layer].map((row, index) => {
      const element = document.createElement("div");
      element.className = `row row-${layer}-${index}`;
      element.append(...row.map(makeKey));
      return element;
    }));
  }

  // Holding a key offers more characters, as on Gboard's English keyboard. A letter offers its
  // shifted Hangul (ㄱ gives ㄲ) and the digit or symbol Gboard puts on that key (q 1, a @, s #,
  // d $ ...); a key on the symbol pages offers Gboard's related symbols.
  const LETTER_SYMBOLS = {
    q: "1", w: "2", e: "3", r: "4", t: "5", y: "6", u: "7", i: "8", o: "9", p: "0",
    a: "@", s: "#", d: "$", f: "_", g: "&", h: "-", j: "+", k: "(", l: ")",
    z: "*", x: "\"", c: "'", v: ":", b: ";", n: "!", m: "?",
  };
  const SYMBOL_ALTERNATES = {
    "1": "¹½⅓¼⅛", "2": "²⅔", "3": "³¾⅜", "4": "⁴", "5": "⅝", "7": "⅞", "0": "ⁿ∅",
    "#": "№", "$": "¢£€¥₱", "-": "_–—·", "+": "±", "(": "<{[", ")": ">}]",
    "*": "†‡★", "\"": "„“”«»", "'": "‚‘’‹›", "!": "¡", "?": "¿‽",
    "•": "♪♥♠♦♣", "π": "Π", "§": "¶", "^": "←↑↓→", "°": "′″", "=": "≠≈∞",
    "%": "‰℅", "<": "≤«‹", ">": "≥»›",
    ".": "?!:;'\"-@",
  };
  function alternatesFor(key) {
    const text = chars => [...chars].map(char => ({ label: char, text: char }));
    if (layer === "tli" && /^[a-z]$/.test(key)) {
      const alternates = [];
      const upper = key.toUpperCase();
      const output = hangul.keyboardGuideOutput(upper);
      if (!shifted && TONE_KEYS[key]) {
        alternates.push({ label: toneLabel(key), input: TONE_KEYS[key] });
      } else if (!shifted && output && output !== hangul.keyboardGuideOutput(key)) {
        alternates.push({ label: output, input: upper });
      }
      return [...alternates, ...text(LETTER_SYMBOLS[key] || "")];
    }
    if (layer === "tli" && key !== ".") return [];
    return text(SYMBOL_ALTERNATES[key] || "");
  }

  // Character keys type on release, so a hold can be told from a tap. Controls act on touch-down.
  const HOLD_MS = 320;
  let repeatTimer = null;
  let spaceHeld = false;
  let pending = null; // { button, key, timer, popup, choice }

  function closePopup() {
    pending?.popup?.remove();
    if (pending) pending.popup = null;
  }

  function openPopup() {
    const alternates = alternatesFor(pending.key);
    if (!alternates.length) return;
    const popup = document.createElement("div");
    popup.className = "key-popup";
    popup.append(...alternates.map((alternate, index) => {
      const option = document.createElement("span");
      option.className = "key-popup-option";
      option.textContent = alternate.label;
      option.dataset.index = index;
      return option;
    }));
    document.body.append(popup);
    const key = pending.button.getBoundingClientRect();
    const box = popup.getBoundingClientRect();
    const left = Math.min(Math.max(4, key.left + key.width / 2 - box.width / 2), innerWidth - box.width - 4);
    popup.style.left = `${left}px`;
    popup.style.top = `${Math.max(2, key.top - box.height - 6)}px`;
    pending.popup = popup;
    pending.alternates = alternates;
    choose(0);
  }

  function choose(index) {
    pending.choice = index;
    pending.popup.querySelectorAll(".key-popup-option").forEach((option, position) => {
      option.classList.toggle("selected", position === index);
    });
  }

  function typeAlternate(alternate) {
    autocorrection = null;
    if (alternate.input) {
      insertInput(alternate.input);
    } else {
      commitBuffer();
      send(alternate.text);
    }
  }

  // Type the key that is waiting: its chosen alternate after a hold, itself after a tap.
  function finishPending() {
    if (!pending) return;
    const { key, timer, popup, alternates, choice, button } = pending;
    clearTimeout(timer);
    popup?.remove();
    button.classList.remove("pressed");
    pending = null;
    if (popup) typeAlternate(alternates[choice]);
    else press(key);
  }

  function cancelPending() {
    if (!pending) return;
    clearTimeout(pending.timer);
    pending.popup?.remove();
    pending.button.classList.remove("pressed");
    pending = null;
  }

  function stopRepeat() {
    clearTimeout(repeatTimer);
    repeatTimer = null;
    keys.querySelectorAll(".pressed").forEach(button => {
      if (button !== pending?.button) button.classList.remove("pressed");
    });
  }

  keys.addEventListener("pointerdown", event => {
    const button = event.target.closest(".key");
    if (!button) return;
    event.preventDefault();
    // The web IME closes its candidates on any outside tap; a key press is not one.
    event.stopPropagation();
    const key = button.dataset.key;
    // The emoji grid scrolls, so its keys act on a tap (click), not on touch-down.
    if (button.classList.contains("emoji")) return;
    // A second finger landing means the first key is done (fast two-thumb typing).
    finishPending();
    button.classList.add("pressed");
    if (key === "Space") {
      // A tap types a space; holding the space bar opens the system keyboard picker.
      spaceHeld = false;
      repeatTimer = setTimeout(() => {
        spaceHeld = true;
        autocorrection = null;
        commitBuffer();
        host.showKeyboardPicker();
      }, 500);
      return;
    }
    if (key in CONTROL_LABELS) {
      press(key);
      if (key === "Backspace") {
        const repeat = () => { press("Backspace"); repeatTimer = setTimeout(repeat, 60); };
        repeatTimer = setTimeout(repeat, 400);
      }
      return;
    }
    // Keep the rest of the gesture on this key, wherever the finger slides.
    try { button.setPointerCapture(event.pointerId); } catch { /* the pointer is already gone */ }
    pending = { button, key, popup: null, choice: null, timer: setTimeout(openPopup, HOLD_MS) };
  });
  // As on Gboard, sliding sideways picks an alternate: only the finger's horizontal position
  // counts, so it need not reach the popup's row. Past either end, the end option stays chosen.
  keys.addEventListener("pointermove", event => {
    if (!pending?.popup) return;
    const options = [...pending.popup.querySelectorAll(".key-popup-option")];
    let index = options.findIndex(option => event.clientX < option.getBoundingClientRect().right);
    if (index < 0) index = options.length - 1;
    if (index !== pending.choice) choose(index);
  });
  keys.addEventListener("pointerup", event => {
    const button = event.target.closest(".key");
    if (pending && button === pending.button) finishPending();
    else if (button?.dataset.key === "Space" && button.classList.contains("pressed") && !spaceHeld) press("Space");
  });
  keys.addEventListener("pointercancel", cancelPending);
  for (const type of ["pointerup", "pointercancel", "pointerleave"]) keys.addEventListener(type, stopRepeat);
  keys.addEventListener("click", event => {
    const button = event.target.closest(".key.emoji");
    if (button) press(button.dataset.key);
    // The clipboard list scrolls, so it acts on a tap (click), as the emoji grid does.
    const clip = event.target.closest(".clip");
    if (clip) {
      autocorrection = null;
      commitBuffer();
      send(clip.dataset.clip);
      layer = "tli";
      render();
    }
    if (event.target.closest(".clipboard-clear")) {
      host.clearClipboardHistory?.();
      render();
    }
  });
  document.addEventListener("contextmenu", event => event.preventDefault());

  // The IME applies the tapped candidate to the buffer first; then the buffer is finished.
  // The typed tones are read before the IME rewrites the buffer (this listener captures), since
  // the rewrite no longer marks them as typed.
  let tonesBeforePick = null;
  candidates.addEventListener("click", event => {
    const button = event.target.closest(".ime-candidate");
    tonesBeforePick = null;
    if (!button) return;
    // A "written in Hangul" copy sits right after the candidate it copies, so it shares its index.
    let index = -1;
    for (const child of candidates.children) {
      if (!child.classList?.contains("ime-candidate")) continue;
      if (!child.classList.contains("candidate-written")) index += 1;
      if (child === button) break;
    }
    const candidate = controller.activeCandidates[index];
    tonesBeforePick = candidate ? tonesAfterPick(candidate, typedTones()) : null;
  }, true);
  candidates.addEventListener("click", event => {
    const button = event.target.closest(".ime-candidate");
    if (!button) return;
    autocorrection = null; // a tapped candidate is a choice
    const replacement = button.dataset.written
      ? { start: Number(button.dataset.start), hanri: button.dataset.hanri, written: button.dataset.written }
      : null;
    const tones = tonesBeforePick || new Map();
    tonesBeforePick = null;
    queueMicrotask(() => {
      // Picked at the end: the composition is finished.
      if (bufferCursor() >= buffer.value.length) {
        commitBuffer(replacement, "", tones);
        return;
      }
      // Picked with text still after the cursor (the user had moved back): keep composing, and
      // step forward one syllable, offering that syllable alone (Haru, 2026-11-30).
      // 당|롕걱 → 東롕|걱 with 롕's menu; then 東寧걱| with 걱's.
      if (replacement) pendingWritten.push(replacement);
      keepTypedTones(tones);
      const next = nextSyllableEnd(buffer.value, bufferCursor());
      buffer.setSelectionRange(next, next);
      showMenuAtCursor();
      sync();
    });
  });

  // The end of the first Hangul syllable at or after `index`, passing over Hanri and other
  // text already written; the end of the text if none is left.
  function nextSyllableEnd(text, index) {
    for (let at = index; at < text.length;) {
      const unit = core.readingUnitAt(text, at);
      if (!unit) break;
      if (unit.canCarryTone) return unit.end;
      at = unit.end;
    }
    return text.length;
  }

  // After a pick, a syllable that stayed as typed Hangul is still marked as typed with its tone,
  // so the tone keeps filtering its candidates and is written when it is sent.
  function keepTypedTones(tones) {
    const text = buffer.value;
    controller.syncRememberedReadings(text);
    for (const span of controller.rememberedHangulReadings) {
      for (const offset of tones.keys()) {
        if (offset >= span.start && offset < span.end) span.explicit = true;
      }
    }
  }

  // The toolbar, shown while nothing is being typed (as on Gboard): the phone's keyboard settings,
  // and the clipboard panel in place of the keys, with a back button to the letters while it is
  // open. A tap must not take focus from the app.
  toolbar.addEventListener("pointerdown", event => event.preventDefault());
  document.querySelector("#settings-button").addEventListener("click", () => host.openSettings?.());
  function showLayer(next) {
    layer = next;
    shifted = false;
    render();
  }
  clipboardButton.addEventListener("click", () => showLayer(layer === "clipboard" ? "tli" : "clipboard"));
  backButton.addEventListener("click", () => showLayer("tli"));

  render();
  fetch("/public/data/hokkien-hanri-dict.json")
    .then(response => response.json())
    .then(data => {
      const index = core.createDictionaryIndex(data.entries || []);
      controller.setEntries(index.entries, index);
    })
    .catch(() => document.body.classList.add("no-dictionary"));

  // Asked for from the app's setup screen: forget which candidates this keyboard has learned.
  function resetLearned() {
    controller.preferences.reset();
    return true;
  }

  function startField(password, learn, pin) {
    passwordField = password;
    learningAllowed = learn && !password;
    document.body.classList.toggle("password-field", password);
    reset();
    layer = pin ? "symbols" : "tli";
    render();
    return true;
  }

  window.TliKeyboard = { startField, reset, commitBuffer, resetLearned, moveCursor };
})();

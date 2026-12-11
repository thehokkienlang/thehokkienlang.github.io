// What a system keyboard needs on top of the web IME, shared by the Android keyboard and the
// Windows input method (docs/windows-pime-ime-plan.md, 4.1). The IME edits a buffer the app
// never sees; this session turns it into the app's composing text and committed text.
//
// The session talks to its host through:
//   setComposing(text, cursor)   the composing text, with the cursor as an offset into it
//   commit(text)                 finished text
//   showCandidates(items, index, controller)   the menu changed; `items` is data (see items())
//   canDraw(char)                whether the app's fonts have this Hanri
//   fieldCorrects()              whether the focused field wants autocorrect
//   synced(composing)            optional: the buffer was looked at, whether or not it changed
//   textBeforeCursor()           optional: the app's text before the composition
//   revertLastCommit(commit, shown)   optional: put composing text back where a commit went
//
// privateField() is true in a password field: keys go to the app as typed, nothing is
// learned, and nothing typed is kept. canLearn() says whether a picked word may be learned.
//
// Keys, layers and drawing belong to each host.
const TangliengimKeyboardSession = (() => {
  "use strict";

  const APOSTROPHE = "’";
  const HAN = /\p{Script=Han}/u;
  const HANGUL_KINDS = ["hangul_override", "hangul_plain"];
  const CONTEXT_LENGTH = 200;

  function createKeyboardSession({
    core,
    hangul,
    toneMarks,
    control: buffer,
    candidateContainer,
    host,
    typoLayout = "physical",
    candidateLimit = 24,
    privateField = () => false,
    canLearn = () => true,
  }) {
    let controller = null;
    let lastSent = "";

    // After a typed apostrophe everything up to the next space stays in Hangul, even once part
    // of it has been handed to the app (a picked candidate or punctuation), so the IME needs
    // the text before the composition. It is read as a composition starts, while none of it is
    // composing. An app that cannot say leaves what this keyboard itself has sent.
    let sent = "";
    let preceding = "";

    // The last text handed to the app, and the autocorrection that Space or Enter just made,
    // until the next key: Backspace takes it back (docs/ime-autocorrect-plan.md, 3.7).
    let lastCommit = "";
    let autocorrection = null;

    // Rare Hanri picked as "written in Hangul" while text after them is still being typed. They
    // stay Hanri in the buffer, where the IME knows them, and are swapped as the buffer is sent.
    let pendingWritten = [];

    // The menu item the host's highlight is on, when it is not simply the IME's own choice.
    let highlightedItem = null;

    const isHangulCandidate = candidate => HANGUL_KINDS.includes(candidate.entry.kind);
    const drawable = char => !HAN.test(char) || host.canDraw(char);

    // 到𦤾 becomes 到달: each unsupported character is replaced by its own syllable. Returns the
    // pieces, each marked as Hanri or Hangul, or null when every character is widely supported.
    function writtenParts(entry) {
      const chars = [...entry.hanri];
      if (chars.every(drawable)) return null;
      const base = entry.readingBase || hangul.normalizeReadingBase(entry.reading || "");
      const units = [];
      for (let index = 0; index < base.length;) {
        const unit = core.readingUnitAt(base, index);
        if (!unit) break;
        units.push(unit.text);
        index = unit.end;
      }
      if (units.length !== chars.length) return base ? [{ text: base, hangul: true }] : null;
      return chars.map((char, index) => (drawable(char)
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

    // The menu as data. A Hanri the app may draw as an empty box keeps its candidate, and a
    // second item right after it offers the same word with those characters in Hangul (到𦤾,
    // then 到달). The user picks whichever reads correctly on their screen. `index` is the
    // candidate's place among the IME's own candidates; a written item shares it.
    function items(source = controller) {
      return source.activeCandidates.flatMap((candidate, index) => {
        const own = { index, candidate, written: null, parts: null };
        if (isHangulCandidate(candidate)) return [own];
        const parts = candidateParts(candidate);
        if (!parts) return [own];
        return [own, { index, candidate, written: parts.map(part => part.text).join(""), parts }];
      });
    }

    function highlightedIndex(list = items()) {
      if (highlightedItem !== null && list[highlightedItem]?.index === controller.activeCandidateIndex) {
        return highlightedItem;
      }
      return Math.max(0, list.findIndex(item => item.index === controller.activeCandidateIndex && !item.written));
    }

    function showMenu(source = controller) {
      const list = items(source);
      let index = 0;
      if (list.length) {
        index = source === controller
          ? highlightedIndex(list)
          : Math.max(0, list.findIndex(item => item.index === source.activeCandidateIndex && !item.written));
      }
      host.showCandidates(list, index, source);
    }

    function send(text) {
      if (!privateField()) {
        sent = (sent + text).slice(-CONTEXT_LENGTH);
        lastCommit = text;
      }
      host.commit(text);
    }

    function startComposition() {
      if (privateField() || buffer.value) return;
      const known = host.textBeforeCursor?.();
      preceding = typeof known === "string" ? known : sent;
      controller.typoLayout = host.fieldCorrects() ? typoLayout : null;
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
          if (toneMarks[digit] && span.start + position < span.end) tones.set(span.start + position, digit);
        }
      }
      return tones;
    }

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
        if (tones.has(index)) output += toneMarks[tones.get(index)];
        index += 1;
      }
      if (cursor >= text.length) displayCursor = output.length;
      return { text: output, cursor: displayCursor };
    }

    const bufferCursor = () => buffer.selectionStart ?? buffer.value.length;

    // The composing text as the app should show it now.
    const composing = () => written(buffer.value, typedTones(), pendingWritten, bufferCursor());

    // The app shows the composing text with the cursor where the buffer has it, so text typed
    // after moving back lands in the middle.
    function sync() {
      const shown = composing();
      host.synced?.(Boolean(buffer.value));
      const key = shown.text ? `${shown.text}\u0000${shown.cursor}` : "";
      if (key === lastSent) return;
      lastSent = key;
      host.setComposing(shown.text, shown.cursor);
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

    // A physical arrow, Home or End inside the composition, moved as the web IME moves it. The
    // menu follows the cursor.
    function cursorKey(key) {
      if (!buffer.value) return false;
      controller.handleKeydown({ key, preventDefault() {} });
      showMenuAtCursor();
      sync();
      return true;
    }

    // Space and Enter first convert to the menu's first candidate, as if it had been taken
    // without choosing it, so nothing is learned. To keep Hangul, pick the Hangul candidate.
    // A typed tone asks for the syllable as written, so with one in the buffer they keep the
    // text as typed, tone marks included; picking a candidate still converts it.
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

    // Only the next key can take an autocorrection back: a key takes it, whether or not it
    // uses it.
    function takeUndo() {
      const undoable = autocorrection;
      autocorrection = null;
      return undoable;
    }

    // One press finishes the composition and types the space, as on Gboard's Korean keyboard.
    function space() {
      const corrected = convertFirst();
      if (!commitBuffer(null, " ")) send(" ");
      else if (corrected) autocorrection = { ...corrected, commit: lastCommit };
    }

    // Finish the composition with no line break. False if there was none, so the key is the
    // app's.
    function enter() {
      const corrected = convertFirst();
      if (!commitBuffer()) {
        forgetContext(); // a line break, or the field's action: either ends the stretch
        return false;
      }
      if (corrected) autocorrection = { ...corrected, commit: lastCommit };
      return true;
    }

    // Delete inside the composition. False if there is none, so the key is the app's.
    function backspace() {
      if (!buffer.value) {
        noteDeleted();
        return false;
      }
      controller.backspace();
      return true;
    }

    function type(input) {
      startComposition();
      controller.insertText(input);
    }

    // Text that ends the composition as typed, such as a pasted clip: both reach the app.
    function insertAfterComposition(text) {
      commitBuffer();
      send(text);
    }

    // Punctuation typed after a word, such as ? or a comma, finishes it as Space does: first
    // converted to the menu's first candidate (a typed tone keeps it as typed), then the
    // punctuation, both in one commit. Windows uses this; the Android keyboard's punctuation
    // keys still keep the text as typed (insertAfterComposition).
    function punctuate(text) {
      const corrected = convertFirst();
      if (!commitBuffer(null, text)) send(text);
      else if (corrected) autocorrection = { ...corrected, commit: lastCommit };
    }

    // What the app got or lost without this session sending it.
    function noteTyped(text) {
      if (privateField()) return;
      sent = (sent + text).slice(-CONTEXT_LENGTH);
    }
    function noteDeleted() {
      sent = sent.slice(0, -1);
    }
    // The cursor may be somewhere else now, so what was sent says nothing about it.
    function forgetContext() {
      sent = "";
    }

    // Move the host's highlight to a menu item. Moving it is a choice, which teaches.
    function highlight(position) {
      const list = items();
      if (!list.length) return;
      const next = ((position % list.length) + list.length) % list.length;
      controller.setCandidateIndex(list[next].index, true);
      highlightedItem = next;
      showMenu();
    }
    const moveHighlight = delta => highlight(highlightedIndex() + delta);

    // The replacement a written item asks for when the buffer is sent.
    const replacementFor = item => (item.written
      ? { start: item.candidate.start, hanri: item.candidate.entry.hanri, written: item.written }
      : null);

    // Take the highlighted item and end the composition (Enter on a physical keyboard). Left
    // where the IME put it, it behaves as Enter does; once moved it is the user's choice, as a
    // tapped candidate is.
    function acceptHighlighted() {
      const list = items();
      if (!list.length) return commitBuffer();
      const item = list[highlightedIndex(list)];
      const chosen = controller.candidateSelectionExplicit;
      const typed = typedTones();
      // Enter takes the highlighted candidate even after a typed tone, which Space keeps as
      // typed (Haru, 2026-12-06: Enter on 박ˆ헝ˆ gave Hangul, not 北風). Untouched, it teaches
      // nothing.
      if (!chosen && item.index === 0 && !item.written && !typed.size) return enter();
      const tones = tonesAfterPick(item.candidate, typed);
      controller.applyCandidate(item.candidate, chosen);
      return commitBuffer(replacementFor(item), "", tones);
    }

    // Close the menu; with none open, drop the composition.
    function escape() {
      if (!buffer.value) return false;
      if (controller.activeCandidates.length) controller.dismissCandidates();
      else {
        pendingWritten = [];
        controller.clear();
      }
      return true;
    }

    // The app ended the composition and kept its text (a click elsewhere, a focus change).
    function appTookComposition() {
      autocorrection = null;
      if (!buffer.value) return;
      noteTyped(composing().text);
      pendingWritten = [];
      controller.clear();
      lastSent = "";
    }

    // Where each typed tone lands once `candidate` replaces part of the buffer. A tone stays on
    // a syllable that remains as typed Hangul; a syllable turned into Hanri loses it. Offsets
    // after the candidate move with the change in length.
    function tonesAfterPick(candidate, tones) {
      const pieces = candidate.entry.kind === "phrase"
        ? candidate.segments.map(({ start, end, output, hangul }) => ({ start, end, output, hangul }))
        : [{
          start: candidate.start,
          end: candidate.end,
          hangul: isHangulCandidate(candidate),
          output: isHangulCandidate(candidate) ? null : candidate.entry.hanri,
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

    // After the IME has applied a picked candidate. `tones` are where the typed tones landed.
    function finishPick(replacement, tones) {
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
    }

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

    // After a pick, a syllable that stayed as typed Hangul is still marked as typed with its
    // tone, so the tone keeps filtering its candidates and is written when it is sent.
    function keepTypedTones(tones) {
      const text = buffer.value;
      controller.syncRememberedReadings(text);
      for (const span of controller.rememberedHangulReadings) {
        for (const offset of tones.keys()) {
          if (offset >= span.start && offset < span.end) span.explicit = true;
        }
      }
    }

    // The app moved on (new field, cursor moved away): drop the buffer without touching its text.
    function reset() {
      lastCommit = "";
      autocorrection = null;
      lastSent = "";
      sent = "";
      preceding = "";
      pendingWritten = [];
      if (buffer.value) controller.clear();
    }

    controller = core.createTextImeController({
      control: buffer,
      candidateContainer,
      enabled: () => !privateField(),
      canLearn: () => canLearn() && !privateField(),
      onUpdate: sync,
      // The IME calls this while it is still being constructed, so it passes itself.
      onCandidatesChanged: source => {
        highlightedItem = null;
        showMenu(source);
      },
      enterBehavior: "none",
      candidateLimit,
      precedingText: () => preceding,
      typoLayout,
    });

    return {
      controller,
      acceptHighlighted,
      appTookComposition,
      backspace,
      commitBuffer,
      composing,
      cursorKey,
      enter,
      escape,
      finishPick,
      forgetContext,
      highlight,
      highlightedIndex: () => highlightedIndex(),
      insertAfterComposition,
      items: () => items(),
      moveCursor,
      moveHighlight,
      noteDeleted,
      noteTyped,
      punctuate,
      reset,
      send,
      space,
      takeBack,
      takeUndo,
      type,
      typeApostrophe: () => type(APOSTROPHE),
      tonesForPick: candidate => tonesAfterPick(candidate, typedTones()),
    };
  }

  return { APOSTROPHE, createKeyboardSession };
})();

if (typeof window === "object") window.TangliengimKeyboardSession = TangliengimKeyboardSession;

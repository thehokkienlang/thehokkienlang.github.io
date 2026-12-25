// TLI engine: dictionary lookup, candidate ranking, tone sandhi and learned preferences.
// This section uses no browser APIs, so the same code can run inside a mobile keyboard or any
// other JavaScript host (tests/check_engine_headless.cjs runs it with no DOM). It needs only
// TangliengimHangulIme from web-hangul-ime.js. Keep document/window code in the section below.
const TangliengimEngine = (() => {
  const HANGUL_TONE_MARKS = {
    1: "ꞈ",
    "ˆ": "ꞈ",
    "ꞈ": "ꞈ",
    2: "ˎ",
    "ˋ": "ˎ",
    "`": "ˎ",
    "ˎ": "ˎ",
    4: "ˏ",
    "ˊ": "ˏ",
    "ˏ": "ˏ",
    5: "ˍ",
    "ˉ": "ˍ",
    "ˍ": "ˍ",
  };

  const UPPER_HANGUL_TONE_MARKS = {
    1: "ˆ",
    "ˆ": "ˆ",
    "ꞈ": "ˆ",
    2: "ˋ",
    "ˋ": "ˋ",
    "`": "ˋ",
    "ˎ": "ˋ",
    3: "",
    4: "ˊ",
    "ˊ": "ˊ",
    "ˏ": "ˊ",
    5: "ˉ",
    "ˉ": "ˉ",
    "ˍ": "ˉ",
  };

  const HANGUL_TONE_CHARS = new Set([...Object.keys(HANGUL_TONE_MARKS), "3"]);

  const INPUT_TONE_DIGITS = Object.freeze({
    1: "1", "ˆ": "1", "ꞈ": "1",
    2: "2", "ˋ": "2", "`": "2", "ˎ": "2",
    3: "3",
    4: "4", "ˊ": "4", "ˏ": "4",
    5: "5", "ˉ": "5", "ˍ": "5",
  });

  const LEGACY_INLINE_TONE_MARKS = /[ˆˋ`ˊˉꞈˎˏˍ]/gu;

  const COMMITTED_INPUT_TYPES = new Set([
    "insertFromPaste",
    "insertFromDrop",
    "deleteByCut",
    "historyUndo",
    "historyRedo",
  ]);

  // Tone sandhi (Taipei): the browser copy of shared/tli-sandhi.json, which the
  // Python engines read. tests/test_dictionary_orthography_spec.py keeps them equal;
  // other browser scripts use TAIPEI_SANDHI below instead of their own copy.
  const CHECKED_FINAL_JAMO = new Set(["ᆨ", "ᆮ", "ᆸ", "ᇂ", "ᆭ", "ᆶ"]);

  const OPEN_TAIPEI_SANDHI = Object.freeze({ 1: "5", 2: "1", 3: "2", 4: "3", 5: "3" });

  const CHECKED_TAIPEI_SANDHI = Object.freeze({ 1: "3", 3: "1" });

  const LATIN_WIDTH_APOSTROPHES = new Set(["’", "‘"]);

  const AMERICAN_TO_BRITISH_ENGLISH = Object.freeze({
    airplane: "aeroplane",
    airplanes: "aeroplanes",
    apologize: "apologise",
    apologized: "apologised",
    apologizes: "apologises",
    apologizing: "apologising",
    behavior: "behaviour",
    behaviors: "behaviours",
    center: "centre",
    centers: "centres",
    color: "colour",
    colored: "coloured",
    coloring: "colouring",
    colors: "colours",
    favor: "favour",
    favorable: "favourable",
    favored: "favoured",
    favoring: "favouring",
    favors: "favours",
    gray: "grey",
    harbor: "harbour",
    harbors: "harbours",
    honor: "honour",
    honorable: "honourable",
    honors: "honours",
    kilometer: "kilometre",
    kilometers: "kilometres",
    labor: "labour",
    labors: "labours",
    neighbor: "neighbour",
    neighbors: "neighbours",
    organization: "organisation",
    organizations: "organisations",
    organize: "organise",
    organized: "organised",
    organizes: "organises",
    organizing: "organising",
    rancor: "rancour",
    realize: "realise",
    realized: "realised",
    realizes: "realises",
    realizing: "realising",
    realization: "realisation",
    realizations: "realisations",
    recognize: "recognise",
    recognized: "recognised",
    recognizes: "recognises",
    recognizing: "recognising",
    romanization: "romanisation",
    shriveled: "shrivelled",
    socialize: "socialise",
    socialized: "socialised",
    socializes: "socialises",
    socializing: "socialising",
    theater: "theatre",
    theaters: "theatres",
    traveler: "traveller",
    travelers: "travellers",
    traveling: "travelling",
  });

  // Also reads the initial /ŋ/ letters retired in v3.6 as yesieung, as modernizeLetters() in
  // web-hangul-ime.js does; this file renders text without that one.
  function normalizeApostrophes(value) {
    return String(value ?? "").replaceAll("\u1159", "\u114c").replaceAll("\u3186", "\u3181").replaceAll("'", "’");
  }

  function normalizeText(value) {
    return normalizeApostrophes(value)
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^\p{Letter}\p{Number}\u1100-\u11FF\u3130-\u318F\u3400-\u4DBF\u4E00-\u9FFF\u{20000}-\u{2EBEF}]+/gu, "")
      .toLowerCase();
  }

  function normalizeEnglishSearch(value) {
    const british = String(value || "").replace(/[A-Za-z]+/g, (word) =>
      AMERICAN_TO_BRITISH_ENGLISH[word.toLowerCase()] || word
    );
    return normalizeText(british);
  }

  function normalizeNasalAlias(value, nasalMarker) {
    let output = "";
    let canMarkPrevious = false;
    for (const char of [...String(value || "").normalize("NFKD").toLowerCase()]) {
      if (char === "\u0330" || char === "~") {
        if (canMarkPrevious && !output.endsWith(nasalMarker)) {
          output += nasalMarker;
        }
      } else if (/[\u0300-\u036f]/u.test(char)) {
        continue;
      } else if (/[\p{Letter}\p{Number}\u1100-\u11FF\u3130-\u318F\u3400-\u4DBF\u4E00-\u9FFF\u{20000}-\u{2EBEF}]/u.test(char)) {
        output += char;
        canMarkPrevious = true;
      } else {
        canMarkPrevious = false;
      }
    }
    return output;
  }

  function normalizeLomariSearchAliases(value) {
    const aliases = new Set([
      normalizeText(value),
      normalizeNasalAlias(value, "l"),
      normalizeNasalAlias(value, "~"),
    ].filter(Boolean));
    return [...aliases].join(" ");
  }

  function queryVariants(rawQuery) {
    const variants = new Set([
      normalizeText(rawQuery),
      normalizeEnglishSearch(rawQuery),
      normalizeNasalAlias(rawQuery, "l"),
      normalizeNasalAlias(rawQuery, "~"),
    ].filter(Boolean));

    if (String(rawQuery || "").includes("~")) {
      variants.delete(normalizeText(rawQuery));
    }

    return [...variants];
  }

  function searchableEntry(entry) {
    return entry.active && entry.kind !== "numeric_override";
  }

  function stripLegacyInlineToneMarks(value) {
    return String(value || "").replace(LEGACY_INLINE_TONE_MARKS, "");
  }

  function isToneMark(char) {
    return HANGUL_TONE_CHARS.has(char);
  }

  function inputToneDigit(char) {
    return INPUT_TONE_DIGITS[char] || "";
  }

  function isPrecomposedHangul(char) {
    if (!char) return false;
    const code = char.codePointAt(0);
    return code >= 0xac00 && code <= 0xd7a3;
  }

  function isInitialJamo(char) {
    if (!char) return false;
    const code = char.codePointAt(0);
    return (code >= 0x1100 && code <= 0x1112) || char === "ᅌ" || char === "\u1159";
  }

  function isVowelJamo(char) {
    if (!char) return false;
    const code = char.codePointAt(0);
    return (code >= 0x1161 && code <= 0x1175) || char === "ᅷ" || char === "ᆤ" || char === "ힻ";
  }

  function isFinalJamo(char) {
    if (!char || isVowelJamo(char)) return false;
    const code = char.codePointAt(0);
    return code >= 0x11a8 && code <= 0x11ff;
  }

  function hangulFinalJamo(unit) {
    const text = String(unit || "");
    const code = text.codePointAt(0);
    if (text.length === 1 && code >= 0xac00 && code <= 0xd7a3) {
      const finalIndex = (code - 0xac00) % 28;
      return finalIndex ? String.fromCodePoint(0x11a7 + finalIndex) : "";
    }
    const final = text.at(-1);
    return isFinalJamo(final) ? final : "";
  }

  function citationToTaipeiSandhiTone(unit, tone) {
    const value = String(tone || "3");
    const table = isCheckedFinalUnit(unit)
      ? CHECKED_TAIPEI_SANDHI
      : OPEN_TAIPEI_SANDHI;
    return table[value] || value;
  }

  function citationReadingToTaipeiSandhi(reading) {
    const source = normalizeApostrophes(String(reading || ""));
    let finalUnit = null;
    for (let index = 0; index < source.length;) {
      const unit = readingUnitAt(source, index);
      if (!unit) break;
      if (unit.canCarryTone) finalUnit = unit;
      index = Math.max(unit.end, index + 1) + (isToneMark(source[unit.end]) ? 1 : 0);
    }
    if (!finalUnit) return source;
    const toneMark = source[finalUnit.end];
    const explicitTone = inputToneDigit(toneMark);
    const citationTone = explicitTone || "3";
    const surfaceTone = citationToTaipeiSandhiTone(finalUnit.text, citationTone);
    const replacement = surfaceTone === "3" ? "" : (!explicitTone || /^[1-5]$/u.test(toneMark)
      ? surfaceTone
      : UPPER_HANGUL_TONE_MARKS[surfaceTone] || surfaceTone);
    return source.slice(0, finalUnit.end) + replacement + source.slice(finalUnit.end + (explicitTone ? 1 : 0));
  }

  function isCheckedFinalUnit(unit) {
    return CHECKED_FINAL_JAMO.has(hangulFinalJamo(unit));
  }

  // Singapore sandhi is regular: 1 -> 5 -> 3 -> 2 -> 4 -> 3. It differs from Taipei (2 -> 1)
  // in one step, so an open sandhi tone 1 linked to the next syllable is always tone 4.
  // Mirrors singapore_tone1_audio_replacement() in desktop/tangliengim_engine.py; the
  // arguments are kept for existing callers.
  function singaporeTone1AudioReplacement(_nextUnit, _nextTone, _nextIsCitationFinal = false) {
    return "4";
  }

  // A Singapore speaker types tone 4 where Taipei has 1 on an open syllable that is joined to the
  // next one (정4래5 for 정1래5). Stored readings never hold that form, so lookup reads a typed
  // non-final open 4 as 1 (docs/sandhi-toggle-plan.md, step 7). A syllable before a space,
  // separator or the end is a citation syllable, where 4 is correct, and checked syllables keep
  // theirs. Mirrors typed_sandhi_to_taipei() in desktop/tangliengim_engine.py.
  const TYPED_TONE4_TO_TAIPEI = Object.freeze({ 4: "1", "ˊ": "ˆ", "ˏ": "ꞈ" });
  // The same open sandhi syllables the other way, for showing a Taipei reading as Singapore says it.
  const TAIPEI_TONE1_TO_SINGAPORE = Object.freeze({ 1: "4", "ˆ": "ˊ", "ꞈ": "ˏ" });

  // Calls visit(unit, tone) for every open (not checked) syllable that carries a tone mark and is
  // joined to the next syllable: the only place Taipei and Singapore sandhi differ. visit returns
  // the tone to write there (the text is rebuilt from the results).
  function mapOpenJoinedTones(text, visit) {
    const source = String(text ?? "");
    let output = "";
    let index = 0;
    while (index < source.length) {
      const unit = readingUnitAt(source, index);
      if (!unit) break;
      const next = Math.max(unit.end, index + 1);
      if (!unit.canCarryTone || !isToneMark(source[unit.end] || "")) {
        output += source.slice(index, next);
        index = next;
        continue;
      }
      const tone = source[unit.end];
      const joined = readingUnitAt(source, unit.end + 1)?.canCarryTone;
      output += unit.text + (joined && !isCheckedFinalUnit(unit.text) ? visit(unit, tone) : tone);
      index = unit.end + 1;
    }
    return output + source.slice(index);
  }

  function typedSandhiToTaipei(text) {
    return mapOpenJoinedTones(text, (_unit, tone) => TYPED_TONE4_TO_TAIPEI[tone] ?? tone);
  }

  // A Taipei reading as Singapore shows it: an open sandhi tone 1 joined to the next syllable is
  // tone 4 (ˆ becomes ˊ, ꞈ becomes ˏ, a digit stays a digit). Checked syllables and the last
  // syllable keep their tone. Mirrors taipei_sandhi_to_singapore() in desktop/tangliengim_engine.py,
  // and shared/web-sandhi-display.js does the same for the finished pages.
  function taipeiSandhiToSingapore(text) {
    return mapOpenJoinedTones(text, (_unit, tone) => TAIPEI_TONE1_TO_SINGAPORE[tone] ?? tone);
  }

  // Which sandhi a typed run is written in (Haru, 2026-12-01). Sandhi on an open syllable joined to
  // the next one is where Taipei (tone 1, ˆ) and Singapore (tone 4, ˊ) differ, so those marks say
  // which the typist means. A run with only Singapore ones is "singapore"; one with only Taipei
  // ones, none at all, or a mix of both is "taipei", the form every reading is stored in. A menu
  // shows its readings in this dialect, so a Singapore run stays Singapore in it. Mirrors
  // typed_sandhi_dialect() in desktop/tangliengim_engine.py.
  function typedSandhiDialect(text) {
    let taipei = false;
    let singapore = false;
    mapOpenJoinedTones(text, (_unit, tone) => {
      if (tone in TYPED_TONE4_TO_TAIPEI) singapore = true;
      else if (tone in TAIPEI_TONE1_TO_SINGAPORE) taipei = true;
      return tone;
    });
    return singapore && !taipei ? "singapore" : "taipei";
  }

  // A reading as a menu shows it in a dialect. Readings are stored in Taipei, so only Singapore
  // changes them.
  function readingInSandhiDialect(reading, dialect) {
    return dialect === "singapore" ? taipeiSandhiToSingapore(reading) : String(reading ?? "");
  }

  function codePointAtInfo(text, index) {
    const code = text.codePointAt(index);
    if (code === undefined) return null;
    const char = String.fromCodePoint(code);
    return { char, code, end: index + char.length };
  }

  function isHanriChar(char) {
    const code = char?.codePointAt(0);
    if (code === undefined) return false;
    return (
      (code >= 0x3400 && code <= 0x4dbf) ||
      (code >= 0x4e00 && code <= 0x9fff) ||
      (code >= 0x20000 && code <= 0x2ebef)
    );
  }

  function readingUnitAt(text, index) {
    const point = codePointAtInfo(text, index);
    if (!point) return null;
    const char = point.char;

    if (isPrecomposedHangul(char)) {
      return { text: char, end: index + 1, canCarryTone: true };
    }

    if (char === "\u115f" && isVowelJamo(text[index + 1])) {
      return { text: text.slice(index, index + 2), end: index + 2, canCarryTone: true };
    }

    if (isInitialJamo(char) && isVowelJamo(text[index + 1])) {
      let end = index + 2;
      if (isFinalJamo(text[end])) {
        end += 1;
      }
      return { text: text.slice(index, end), end, canCarryTone: true };
    }

    return { text: char, end: point.end, canCarryTone: false };
  }

  function headwordUnitAt(text, index) {
    const hangulUnit = readingUnitAt(text, index);
    if (hangulUnit?.canCarryTone) {
      const tone = text[hangulUnit.end];
      const end = isToneMark(tone) ? hangulUnit.end + 1 : hangulUnit.end;
      return {
        kind: "hangul",
        text: hangulUnit.text,
        raw: text.slice(index, end),
        end,
      };
    }

    const first = codePointAtInfo(text, index);
    if (!first) return null;

    if (isHanriChar(first.char)) {
      let end = first.end;
      while (end < text.length) {
        const next = codePointAtInfo(text, end);
        if (!next || !isHanriChar(next.char)) break;
        end = next.end;
      }
      return { kind: "hanri", text: text.slice(index, end), end };
    }

    return { kind: "literal", text: first.char, end: first.end };
  }

  function readingUnitToneEnd(text, unit) {
    const tone = text[unit.end];
    return unit.canCarryTone && isToneMark(tone) ? unit.end + 1 : unit.end;
  }

  function toneOverlaySpansFromReading(reading, text, start) {
    const source = normalizeApostrophes(String(reading || ""));
    let readingIndex = 0;
    let textIndex = start;
    const spans = [];

    while (readingIndex < source.length) {
      const readingUnit = readingUnitAt(source, readingIndex);
      const textUnit = readingUnitAt(text, textIndex);
      if (!readingUnit?.canCarryTone || !textUnit?.canCarryTone || readingUnit.text !== textUnit.text) {
        return null;
      }

      const tone = source[readingUnit.end];
      if (tone && isToneMark(tone)) {
        spans.push({
          start: textIndex,
          end: textUnit.end,
          hangul: textUnit.text,
          reading: `${textUnit.text}${tone}`,
        });
      }

      readingIndex = readingUnit.end + (tone && isToneMark(tone) ? 1 : 0);
      textIndex = textUnit.end;
    }

    return { spans, end: textIndex };
  }

  function compareCanonicalValue(left, right) {
    if (Array.isArray(left) && Array.isArray(right)) {
      for (let i = 0; i < Math.min(left.length, right.length); i++) {
        const difference = compareCanonicalValue(left[i], right[i]);
        if (difference) return difference;
      }
      return left.length - right.length;
    }
    return left < right ? -1 : left > right ? 1 : 0;
  }

  function compareCanonicalEntries(left, right) {
    const key = entry => entry.canonicalKey || [
      ["hangul_override", "lexical", "correction_alias", "number_pronunciation"].indexOf(entry.entryType || "lexical"),
      [...(entry.raw?.reading || entry.reading || "")].map(c => c.codePointAt(0)),
      [...(entry.raw?.hanri || entry.hanri || "")].map(c => c.codePointAt(0)),
      entry.raw?.entry_id || entry.id || "",
    ];
    return compareCanonicalValue(key(left), key(right)) ||
      Number(Boolean(left.autoSandhi)) - Number(Boolean(right.autoSandhi));
  }

  function rankingLookupKey(value) {
    return normalizeText(value).normalize("NFC");
  }

  function sourceEntryId(entry) {
    return entry.raw?.entry_id || entry.entry_id || String(entry.id || "").replace(/-sandhi$/, "");
  }

  function sameCandidateRecord(left, right) {
    const leftId = sourceEntryId(left || {});
    const rightId = sourceEntryId(right || {});
    if (leftId || rightId) {
      return Boolean(leftId && leftId === rightId) &&
        Boolean(left?.autoSandhi) === Boolean(right?.autoSandhi);
    }
    // Anonymous fallback options describe output, not dictionary records.
    return left?.hanri === right?.hanri && left?.reading === right?.reading;
  }

  function rankEntries(entries, key, presorted = false) {
    const normalized = rankingLookupKey(key);
    const ordered = presorted ? [...entries] : [...entries].sort(compareCanonicalEntries);
    if (!presorted && ordered.some(e => e.staticOrder?.[normalized] !== undefined)) {
      return ordered.sort((a, b) =>
        (a.staticOrder?.[normalized] ?? Number.MAX_SAFE_INTEGER) -
        (b.staticOrder?.[normalized] ?? Number.MAX_SAFE_INTEGER) || compareCanonicalEntries(a, b));
    }
    const ids = [...new Set(ordered.map(sourceEntryId))];
    const pins = new Map();
    for (const entry of ordered) {
      const rank = entry.staticRanks?.[normalized];
      if (rank !== undefined) pins.set(sourceEntryId(entry), rank);
    }
    const slots = Array(ids.length).fill(null);
    for (const [id, rank] of [...pins].sort((a, b) => a[1] - b[1])) {
      if (!Number.isInteger(rank) || rank < 1 || rank > slots.length) {
        throw new Error(`${normalized}: absolute rank ${rank} is outside the complete candidate group`);
      }
      const position = rank - 1;
      if (slots[position] !== null) throw new Error(`${normalized}: conflicting absolute rank ${rank}`);
      slots[position] = id;
    }
    const remaining = ids.filter(id => !pins.has(id));
    let cursor = 0;
    const positions = new Map(slots.map((id, i) => [id === null ? remaining[cursor++] : id, i]));
    return ordered.sort((a, b) => positions.get(sourceEntryId(a)) - positions.get(sourceEntryId(b)) ||
      Number(Boolean(a.autoSandhi)) - Number(Boolean(b.autoSandhi)));
  }

  const MAX_SELECTION_COUNT = 255;

  const PREFERENCE_STORAGE_KEY = "tangliengim.candidatePreferences.v1";

  function adaptiveLookupKey(value) {
    // Preserve tone, punctuation and unresolved shorthand/alias distinctions.
    return TangliengimHangulIme.normalizeReadingToneKey(normalizeApostrophes(String(value || "")))
      .normalize("NFC");
  }

  function adaptiveScore(staticIndex, selectionCount) {
    return staticIndex * 2 - selectionCount;
  }

  function sanitizeCandidatePreferences(payload, activeIds) {
    const selections = Object.create(null);
    const object = value => value !== null && typeof value === "object" && !Array.isArray(value);
    if (!object(payload) || payload.version !== 1 || !object(payload.selections)) return { version: 1, selections };
    for (const [stored, values] of Object.entries(payload.selections)) {
      // Choices learned under a retired letter carry over to yesieung.
      const key = TangliengimHangulIme.modernizeLetters(stored);
      if (!key || key !== adaptiveLookupKey(key) || !object(values)) continue;
      const valid = selections[key] || Object.create(null);
      for (const [id, count] of Object.entries(values)) {
        if (activeIds.has(id) && Number.isInteger(count) && count > 0) valid[id] = Math.min((valid[id] || 0) + count, MAX_SELECTION_COUNT);
      }
      if (Object.keys(valid).length) selections[key] = valid;
    }
    return { version: 1, selections };
  }

  function createCandidatePreferences({ activeIds = [], backend = null } = {}) {
    let active = new Set(activeIds);
    let loadedPayload = null;
    let base = Object.create(null);
    let deltas = Object.create(null);
    let resetPending = false;
    let epoch = 0;
    let backendQueue = Promise.resolve();
    const unread = Symbol("unread");
    let observedRaw = unread;
    let storage;
    const host = typeof window === "object" && window ? window : null;
    try { storage = host?.localStorage; } catch {}
    backend ||= host?.TangliengimCandidatePreferenceBackend || null;

    function accept(payload) {
      loadedPayload = payload;
      base = sanitizeCandidatePreferences(payload, active).selections;
    }
    function refresh() {
      if (backend || !storage) return false;
      try {
        const raw = storage.getItem(PREFERENCE_STORAGE_KEY);
        if (raw === observedRaw) return true;
        let payload = null;
        try { payload = JSON.parse(raw || "null"); } catch {}
        const externalReset = raw === null || (payload?.version === 1 && payload.selections &&
          !Array.isArray(payload.selections) && typeof payload.selections === "object" &&
          Object.keys(payload.selections).length === 0);
        if (observedRaw !== unread && externalReset && !resetPending) deltas = Object.create(null);
        observedRaw = raw;
        accept(payload);
        return true;
      } catch { return false; }
    }
    function materialize() {
      const result = sanitizeCandidatePreferences(resetPending ? null : { version: 1, selections: base }, active);
      for (const [key, values] of Object.entries(deltas)) {
        const group = result.selections[key] ||= Object.create(null);
        for (const [id, amount] of Object.entries(values)) {
          if (active.has(id)) group[id] = Math.min(MAX_SELECTION_COUNT, (group[id] || 0) + amount);
        }
      }
      return sanitizeCandidatePreferences(result, active);
    }
    function snapshot() { refresh(); return materialize(); }
    function persist() {
      // Read-modify-write against the latest disk state, not a cached tab snapshot.
      if (!refresh()) return;
      try {
        const payload = materialize();
        const raw = JSON.stringify(payload);
        if (!storage || typeof raw !== "string") return;
        storage.setItem(PREFERENCE_STORAGE_KEY, raw);
        observedRaw = raw;
        accept(payload);
        deltas = Object.create(null);
        resetPending = false;
      } catch {}
    }
    function count(key, id) { return snapshot().selections[adaptiveLookupKey(key)]?.[id] || 0; }
    function consumeDelta(key, id) {
      const group = deltas[key];
      if (!group) return;
      group[id] = Math.max(0, (group[id] || 0) - 1);
      if (!group[id]) delete group[id];
      if (!Object.keys(group).length) delete deltas[key];
    }
    function enqueue(operation, complete) {
      backendQueue = backendQueue.catch(() => {}).then(operation).then(complete).catch(() => {});
      return backendQueue;
    }
    function rank(candidates, key) {
      const counts = snapshot().selections[adaptiveLookupKey(key)] || {};
      const result = [...candidates];
      const classify = candidate => {
        const entry = candidate.entry;
        if (entry.generatedCandidate || !active.has(sourceEntryId(entry))) return null;
        // A twin-vowel match is learned only among twins, and a correction among corrections,
        // so neither climbs above a word spelled as typed.
        const group = candidate.twin ? "twin " : candidate.correction ? "correction " : "";
        return group + (entry.autoSandhi || entry.auto_sandhi ? "generated" : "source");
      };
      // Immutable choices and class transitions are barriers. Generated variants
      // cannot cross their source, and legacy fallback slots stay exactly intact.
      for (let start = 0; start < result.length;) {
        const kind = classify(result[start]);
        if (kind === null) { start += 1; continue; }
        let end = start + 1;
        while (end < result.length && classify(result[end]) === kind) end += 1;
        const ordered = result.slice(start, end).map((candidate, offset) => ({
          candidate, index: start + offset,
          score: adaptiveScore(start + offset, counts[sourceEntryId(candidate.entry)] || 0),
        })).sort((a, b) => a.score - b.score || a.index - b.index);
        result.splice(start, end - start, ...ordered.map(item => item.candidate));
        start = end;
      }
      return result;
    }
    const api = {
      snapshot, count, rank,
      setActiveIds(ids) { active = new Set(ids); accept(loadedPayload); },
      record(key, id) {
        if (typeof key !== "string" || typeof id !== "string") return;
        key = adaptiveLookupKey(key);
        if (!key || !active.has(id)) return;
        refresh();
        if (count(key, id) >= MAX_SELECTION_COUNT) { if (!backend) persist(); return; }
        const values = deltas[key] ||= Object.create(null);
        values[id] = Math.min(MAX_SELECTION_COUNT, (values[id] || 0) + 1);
        if (backend) {
          const generation = epoch;
          enqueue(async () => {
            try {
              if (resetPending) { await backend.reset(); resetPending = false; }
              return await backend.record(key, id);
            } catch { return null; }
          }, result => {
            if (generation !== epoch) return;
            if (resetPending && !result) return;
            consumeDelta(key, id);
            if (result?.preferences) accept(result.preferences);
            else {
              const group = base[key] ||= Object.create(null);
              group[id] = Math.min(MAX_SELECTION_COUNT, (group[id] || 0) + 1);
              loadedPayload = { version: 1, selections: base };
            }
          });
        }
        else persist();
      },
      reset() {
        epoch += 1;
        base = Object.create(null);
        loadedPayload = null;
        deltas = Object.create(null);
        resetPending = true;
        if (backend) {
          const generation = epoch;
          enqueue(() => backend.reset(), result => {
            if (generation !== epoch) return;
            accept(result?.preferences || null);
            resetPending = false;
          });
        }
        else persist();
      },
      reload() {
        if (!backend) { refresh(); return Promise.resolve(); }
        const generation = epoch;
        return enqueue(() => backend.load(), payload => { if (generation === epoch) accept(payload); });
      },
      settled: () => backendQueue,
    };
    if (backend) {
      api.ready = api.reload();
    } else {
      refresh();
      if (typeof host?.addEventListener === "function") {
        host.addEventListener("storage", event => {
          if (event.key === PREFERENCE_STORAGE_KEY || event.key === null) refresh();
        });
      }
      api.ready = Promise.resolve();
    }
    return api;
  }

  function buildReadingCandidateMap(entries) {
    const byReading = new Map();
    for (const entry of entries.filter(searchableEntry)) {
      const readingKeys = [
        entry.readingBase,
        entry.reading,
        entry.raw?.reading,
        ...(!entry.autoSandhi ? entry.headwordAliases || [] : []),
      ].map((value) => normalizeText(TangliengimHangulIme.normalizeReadingBase(value)));

      for (const key of new Set(readingKeys.filter(Boolean))) {
        if (!byReading.has(key)) byReading.set(key, []);
        byReading.get(key).push(entry);
      }
    }

    for (const [key, candidates] of byReading) {
      byReading.set(key, rankEntries(candidates, key));
    }
    return byReading;
  }

  // The length of the longest lookup key. Built once for each dictionary, when first needed.
  const longestReadingKeys = new WeakMap();

  function longestReadingKey(candidatesByReading) {
    if (!longestReadingKeys.has(candidatesByReading)) {
      longestReadingKeys.set(candidatesByReading,
        [...candidatesByReading.keys()].reduce((longest, key) => Math.max(longest, key.length), 0));
    }
    return longestReadingKeys.get(candidatesByReading);
  }

  // Where the endings of a typed run (its characters) become short enough to be a dictionary
  // reading: every longer ending has a lookup key longer than longestKey. A lookup key keeps at
  // least one letter of each syllable and Hanri, and one of every four loose letters, since
  // letters typed apart can join (ㅗㅏ is ㅘ). Tones are not in the key.
  function firstLookupEnding(chars, longestKey) {
    let letters = 0;
    for (let index = chars.length - 1; index >= 0; index -= 1) {
      const char = chars[index];
      if (!/[ˆˋ`ˊˉꞈˎˏˍ12345]/u.test(char)) letters += isPrecomposedHangul(char) || isHanriChar(char) ? 1 : 0.25;
      if (letters > longestKey) return index + 1;
    }
    return 0;
  }

  function tonesByBasePosition(reading) {
    const base = [];
    const tones = new Map();
    const normalized = TangliengimHangulIme.normalizeReadingToneKey(String(reading || ""));

    for (const char of normalized) {
      if ("12345".includes(char)) {
        if (base.length) tones.set(base.length - 1, char);
        continue;
      }
      if (char === "*") continue;
      base.push(char);
    }

    return { base: base.join(""), tones };
  }

  function typedTonesAreCompatibleWithEntry(typedForm, entryReading) {
    const typed = tonesByBasePosition(typedForm);
    const entry = tonesByBasePosition(entryReading);
    if (normalizeText(typed.base) !== normalizeText(entry.base)) return false;
    if (!typed.tones.size) return true;

    for (const [position, tone] of typed.tones) {
      if (entry.tones.get(position) !== tone) return false;
    }
    return true;
  }

  function filterCandidateEntries(typedForm, entries) {
    const candidates = entries || [];
    const typed = tonesByBasePosition(typedForm);
    if (!typed.tones.size) {
      return candidates.filter((entry) => !entry.autoSandhi);
    }

    const compatible = candidates.filter((entry) =>
      typedTonesAreCompatibleWithEntry(typedForm, entry.reading || entry.readingBase) ||
      (entry.correctedFrom && typedTonesAreCompatibleWithEntry(typedForm, entry.correctedFrom))
    );
    if (compatible.length) return compatible;

    // A TSV row may deliberately omit tone digits. Keep that desktop fallback
    // available when typed tones do not distinguish a stored reading.
    return candidates.filter((entry) =>
      !entry.autoSandhi &&
      normalizeText(TangliengimHangulIme.normalizeReadingBase(entry.reading || entry.readingBase)) ===
        normalizeText(typed.base)
    );
  }

  // Phrase conversion (docs/ime-phrase-conversion-plan.md, section 4): a typed run that is not
  // itself a dictionary reading is split into dictionary words. desktop/tangliengim_engine.py
  // mirrors these rules; tests/fixtures/phrase-conversion-cases.json keeps the two in step.
  const PHRASE_SYLLABLE_LIMIT = 16;

  // Twin vowels (Haru, 2026-11-30): ㅚ and ㅞ, and ㅣ and ㅢ, each also find the other's words,
  // in any syllable, with any initial and final, and in longer words. What was typed always
  // comes first; a twin match follows. desktop/tangliengim_engine.py mirrors this.
  const TWIN_JAMO = new Map([[0x116C, 0x1170], [0x1170, 0x116C], [0x1175, 0x1174], [0x1174, 0x1175]]);
  // The same vowels as indexes into a precomposed syllable's vowel (ㅚ 11, ㅞ 15, ㅢ 19, ㅣ 20).
  const TWIN_SYLLABLE_VOWELS = new Map([[11, 15], [15, 11], [20, 19], [19, 20]]);
  // At most this many syllables of a span are swapped at once.
  const TWIN_SWAP_LIMIT = 2;

  function twinCharacter(char) {
    const code = char.codePointAt(0);
    if (code >= 0xAC00 && code <= 0xD7A3) {
      const vowel = Math.floor(((code - 0xAC00) % 588) / 28);
      const twin = TWIN_SYLLABLE_VOWELS.get(vowel);
      return twin === undefined ? null : String.fromCodePoint(code + (twin - vowel) * 28);
    }
    const twin = TWIN_JAMO.get(code);
    return twin === undefined ? null : String.fromCodePoint(twin);
  }

  // The spellings of form with one or more twin vowels swapped, each with its number of swaps:
  // fewer swaps first, then the leftmost swaps first. form itself is not among them.
  function twinForms(form, limit = TWIN_SWAP_LIMIT) {
    const chars = [...form];
    const positions = chars.flatMap((char, index) => (twinCharacter(char) ? [index] : []));
    const forms = [];
    const choose = (from, chosen, size) => {
      if (chosen.length === size) {
        const swapped = [...chars];
        for (const index of chosen) swapped[index] = twinCharacter(swapped[index]);
        forms.push({ form: swapped.join(""), swaps: size });
        return;
      }
      for (let next = from; next < positions.length; next += 1) choose(next + 1, [...chosen, positions[next]], size);
    };
    for (let size = 1; size <= Math.min(limit, positions.length); size += 1) choose(0, [], size);
    return forms;
  }

  // A typed tone must fit a twin word: the toneless fallback of filterCandidateEntries is only
  // for a spelling as typed.
  function twinWordsFitTones(form, words) {
    if (!tonesByBasePosition(form).tones.size) return words;
    return words.filter(entry =>
      typedTonesAreCompatibleWithEntry(form, entry.reading || entry.readingBase) ||
      (entry.correctedFrom && typedTonesAreCompatibleWithEntry(form, entry.correctedFrom)));
  }

  // Autocorrect for typing slips (docs/ime-autocorrect-plan.md): a word whose keystrokes differ
  // from the typed ones by one slip is offered too: a neighbouring key, a missed Shift, or two
  // keystrokes swapped. desktop/tangliengim_engine.py mirrors these rules;
  // tests/fixtures/phrase-conversion-cases.json keeps the two in step.
  const CORRECTION_MIN_SYLLABLES = 2;

  // The keys a key touches: those beside it in its row, and those in the rows above and below
  // whose span overlaps its own. stagger is each row's offset in key widths. Only keys that
  // type Hangul or ’ take part; every letter types Hangul. These tables are built as this file
  // loads, which pages may do without web-hangul-ime.js, so they take nothing from it. The
  // order (row by row, left to right) is shared with Python.
  function neighbourTable(rows, stagger) {
    const keys = rows.flatMap((row, level) => [...row].map((key, at) => ({ key, level, left: stagger[level] + at })));
    const typing = keys.filter(({ key }) => /^[a-z’]$/.test(key));
    return Object.freeze(Object.fromEntries(typing.map(one => [one.key, Object.freeze(typing
      .filter(other => {
        const apart = Math.abs(other.left - one.left);
        const rowsApart = Math.abs(other.level - one.level);
        return rowsApart === 0 ? apart === 1 : rowsApart === 1 && apart < 1;
      })
      .map(other => other.key))])));
  }

  const TYPO_LAYOUTS = Object.freeze({
    // The TLI Android keyboard (android/keyboard/keyboard.js). With ’ its home row has ten
    // keys, so it sits directly under the top row, with no offset.
    touch: neighbourTable(["qwertyuiop", "asdfghjkl’", "zxcvbnm"], [0, 0, 1.5]),
    // A physical QWERTY keyboard, whose ' key types ’.
    physical: neighbourTable(["qwertyuiop", "asdfghjkl;’", "zxcvbnm,./"], [0, 0.25, 0.75]),
  });

  function typoNeighbours(layout) {
    return Object.prototype.hasOwnProperty.call(TYPO_LAYOUTS, layout) ? TYPO_LAYOUTS[layout] : null;
  }

  // Every key string one slip from keys, each once: neighbouring keys, then missed Shifts, then
  // swaps, each from left to right. With Shift held, a neighbour gives its own Shift form.
  function slipVariants(keys, layout) {
    const neighbours = typoNeighbours(layout);
    if (!neighbours) return [];
    const shiftKeys = TangliengimHangulIme.SHIFT_PRESERVED_KEYS;
    const chars = [...keys];
    const found = new Set();
    const replace = (at, key) => found.add(`${keys.slice(0, at)}${key}${keys.slice(at + 1)}`);
    chars.forEach((key, at) => {
      const shifted = shiftKeys.has(key);
      for (const next of neighbours[shifted ? key.toLowerCase() : key] || []) {
        replace(at, shifted && shiftKeys.has(next.toUpperCase()) ? next.toUpperCase() : next);
      }
    });
    chars.forEach((key, at) => {
      if (shiftKeys.has(key)) replace(at, key.toLowerCase());
      else if (shiftKeys.has(key.toUpperCase())) replace(at, key.toUpperCase());
    });
    for (let at = 0; at + 1 < chars.length; at += 1) {
      if (chars[at] !== chars[at + 1]) {
        found.add(`${keys.slice(0, at)}${chars[at + 1]}${chars[at]}${keys.slice(at + 2)}`);
      }
    }
    found.delete(keys);
    return [...found];
  }

  function entryReadings(entry) {
    return [
      entry.readingBase,
      entry.reading,
      entry.raw?.reading,
      ...(!entry.autoSandhi ? entry.headwordAliases || [] : []),
    ];
  }

  // Key string → the entries typed with those keys, from the readings candidatesByReading uses
  // and in its static order. Unlike that map's lookup keys, a key string keeps its ’.
  function createTypoIndex(candidatesByReading) {
    const byKeys = new Map();
    let maxLength = 0;
    for (const [lookupKey, entries] of candidatesByReading) {
      for (const entry of entries) {
        for (const value of entryReadings(entry)) {
          if (normalizeText(TangliengimHangulIme.normalizeReadingBase(value)) !== lookupKey) continue;
          const keys = TangliengimHangulIme.readingKeys(
            TangliengimHangulIme.normalizeReadingBase(normalizeApostrophes(value)).replaceAll("*", ""));
          if (!keys) continue;
          if (!byKeys.has(keys)) byKeys.set(keys, new Set());
          byKeys.get(keys).add(entry);
          maxLength = Math.max(maxLength, keys.length);
        }
      }
    }
    return {
      get: keys => byKeys.get(keys),
      // Whether a word is spelled as this typed form, whatever its tones.
      has: form => byKeys.has(TangliengimHangulIme.readingKeys(tonesByBasePosition(form).base)),
      maxLength,
    };
  }

  // Built once for each dictionary, when first needed.
  const typoIndexes = new WeakMap();

  function typoIndexFor(candidatesByReading) {
    if (!typoIndexes.has(candidatesByReading)) {
      typoIndexes.set(candidatesByReading, createTypoIndex(candidatesByReading));
    }
    return typoIndexes.get(candidatesByReading);
  }

  // A reading's tones by the number of keystrokes up to the end of the toned syllable. A slip
  // keeps the number of keys, so this lines a typed tone up with the corrected word's syllable
  // even where the slip changed how the keys group into syllables.
  function tonesByKeyPosition(reading) {
    const { base, tones } = tonesByBasePosition(reading);
    return new Map([...tones].map(([position, tone]) =>
      [(TangliengimHangulIme.readingKeys(base.slice(0, position + 1)) || "").length, tone]));
  }

  // Strict: every typed tone must be in the corrected word, on a syllable ending at the same key.
  function slipTonesFit(typedTones, reading) {
    const tones = tonesByKeyPosition(reading);
    return [...typedTones].every(([position, tone]) => tones.get(position) === tone);
  }

  // What choosing an entry writes; entries that write the same text are one word.
  function writtenWord(entry) {
    return ["hangul_override", "hangul_plain"].includes(entry.kind)
      ? TangliengimHangulIme.normalizeReadingBase(entry.reading || entry.hanri)
      : entry.hanri;
  }

  // A correction is certain when exactly one word is one slip away.
  function isOneWord(words) {
    return new Set(words.map(writtenWord)).size === 1;
  }

  // The words one slip from a typed form that its typed tones allow, with `certain` set when
  // they are one word. joined: more text follows with no space, so a tone typed on the last
  // syllable may be a sandhi tone, and words that have it there come first.
  function typoWordsFor(form, layout, index, joined = false) {
    const none = () => Object.assign([], { certain: false });
    const keys = TangliengimHangulIme.readingKeys(tonesByBasePosition(form).base);
    if (!keys || keys.length > index.maxLength) return none();
    const found = new Set();
    for (const variant of slipVariants(keys, layout)) {
      for (const entry of index.get(variant) || []) found.add(entry);
    }
    if (!found.size) return none();
    const tones = tonesByKeyPosition(form);
    let words = [...found];
    if (!tones.size) {
      words = words.filter(entry => !entry.autoSandhi);
    } else {
      const asJoined = joined && tones.has(keys.length)
        ? words.filter(entry => slipTonesFit(tones, joinedWordReading(entry)))
        : [];
      words = asJoined.length ? asJoined : words.filter(entry =>
        slipTonesFit(tones, entry.reading || entry.readingBase) ||
        (entry.correctedFrom && slipTonesFit(tones, entry.correctedFrom)));
    }
    return Object.assign(words, { certain: isOneWord(words) });
  }

  // The spacing rule, as the Lomari and audio apply it (shared/web-phonetic-output.js): when more
  // text follows with no space, a Hanri word's last syllable takes its Taipei sandhi tone. A word
  // written in Hangul keeps its listed tone, as an accepted one does there.
  function joinedWordReading(entry) {
    const reading = entry.reading || entry.readingBase || "";
    return entry.autoSandhi || entry.kind === "hangul_override" || normalizeApostrophes(reading).includes("’")
      ? reading
      : citationReadingToTaipeiSandhi(reading);
  }

  // The reading a phrase will have once written, which its menu shows. Words keep their citation
  // tone at the end of the text and beside an apostrophe. textAfter is what follows the phrase.
  function phraseSurfaceReading(segments, textAfter = "") {
    return segments.map((segment, index) => {
      const next = segments[index + 1];
      const joined = next
        ? !next.output.startsWith("’")
        : /^[-0-9A-Za-z\u1100-\u11FF\uAC00-\uD7A3\p{Script=Han}]/u.test(textAfter);
      return joined && segment.entry && !segment.output.includes("’")
        ? joinedWordReading(segment.entry)
        : segment.reading;
    }).join("");
  }

  // lookup(i, j) for the syllables typedUnits[i..j): the entries a menu would offer for that span
  // typed alone, in static order. The run is read as a whole, so a typed open 4 on a syllable
  // joined to the next one reads as Taipei's 1 even where a word ends there. A tone typed on the
  // last syllable of such a joined span is a sandhi tone, so words that have it there come first.
  function phraseSpanLookup(candidatesByReading, typedUnits, typoLayout = "physical") {
    const typed = typedSandhiToTaipei(typedUnits.join(""));
    let offset = 0;
    const forms = typedUnits.map(unit => typed.slice(offset, offset += unit.length));
    const formOf = (startUnit, endUnit) => forms.slice(startUnit, endUnit).join("");
    const entriesFor = form =>
      candidatesByReading.get(normalizeText(TangliengimHangulIme.normalizeReadingBase(form)));
    const wordsFor = (form, endUnit) => {
      const entries = entriesFor(form);
      if (!entries?.length) return [];
      const typedTones = tonesByBasePosition(form);
      if (endUnit < typedUnits.length && typedTones.tones.has(typedTones.base.length - 1)) {
        const joined = entries.filter(entry => typedTonesAreCompatibleWithEntry(form, joinedWordReading(entry)));
        if (joined.length) return joined;
      }
      return filterCandidateEntries(form, entries);
    };
    // The words as typed; failing those, the words of the nearest twin spelling, which carry
    // their number of swapped vowels as `twins`; failing those, over two or more syllables, a
    // certain correction, which carries `corrections`.
    const lookup = (startUnit, endUnit) => {
      const form = formOf(startUnit, endUnit);
      const exact = wordsFor(form, endUnit);
      if (exact.length) return exact;
      for (const twin of twinForms(form)) {
        const words = twinWordsFitTones(twin.form, wordsFor(twin.form, endUnit));
        if (words.length) return Object.assign([...words], { twins: twin.swaps });
      }
      if (typoLayout && endUnit - startUnit >= CORRECTION_MIN_SYLLABLES) {
        const words = typoWordsFor(form, typoLayout, typoIndexFor(candidatesByReading),
          endUnit < typedUnits.length);
        if (words.certain) return Object.assign([...words], { corrections: 1 });
      }
      return [];
    };
    // Whether the dictionary stores this spelling at all, whatever tones were typed.
    lookup.isReading = (startUnit, endUnit) => Boolean(entriesFor(formOf(startUnit, endUnit))?.length);
    return lookup;
  }

  // Every character after a typed apostrophe, up to the next space or line break, stays in
  // Hangul (꽈’에, ’킈, 飲’롷킈). Punctuation and Hanri do not end it. True when the text before
  // end is in such a stretch.
  function followsApostrophe(text, end = text.length) {
    return /’\S*$/u.test(normalizeApostrophes(text.slice(0, end)));
  }

  // The words a menu may offer there: Hangul ones only. An apostrophe form such as ’에 belongs
  // directly after the typed ’, where it comes in place of the plain Hangul word spelled alike.
  function hangulEntriesAfterApostrophe(entries, directly) {
    const words = entries.filter(entry => entry.kind === "hangul_override");
    const marked = words.filter(entry => normalizeApostrophes(entry.hanri).startsWith("’"));
    if (directly && marked.length) return marked;
    return words.filter(entry => !marked.includes(entry));
  }

  // A path's cost, compared in order: unconverted syllables, twin vowels, words plus
  // corrections (so a correction costs as much as one extra word), corrections, words, static
  // slots. Ties then compare the words from left to right.
  function comparePhrasePaths(left, right) {
    for (let i = 0; i < left.cost.length; i += 1) {
      if (left.cost[i] !== right.cost[i]) return left.cost[i] - right.cost[i];
    }
    for (let i = 0; i < left.words.length; i += 1) {
      const a = left.words[i];
      const b = right.words[i];
      const difference = compareCanonicalEntries(a.entry, b.entry) ||
        (b.endUnit - b.startUnit) - (a.endUnit - a.startUnit) || a.startUnit - b.startUnit;
      if (difference) return difference;
    }
    return 0;
  }

  // The best split of units into words. Each word is the first entry of lookup(i, j); a syllable
  // no word covers stays as typed (entry null).
  function segmentReadingRun(units, lookup) {
    const count = units.length;
    // best[i] holds, for each length of a path's last word, the best path over the first i
    // syllables. The final tie-break prefers the longest last word.
    const best = Array.from({ length: count + 1 }, () => new Map());
    best[0].set(0, { cost: [0, 0, 0, 0, 0, 0], words: [], segments: [], lastLength: 0 });
    const keep = (end, path) => {
      const held = best[end].get(path.lastLength);
      if (!held || comparePhrasePaths(path, held) < 0) best[end].set(path.lastLength, path);
    };
    for (let end = 1; end <= count; end += 1) {
      for (let start = 0; start < end; start += 1) {
        const words = lookup(start, end);
        const entry = words?.[0];
        // A word found only through twin vowels counts them, so a spelling as typed wins.
        const twins = words?.twins || 0;
        const corrections = words?.corrections || 0;
        for (const path of best[start].values()) {
          if (entry) {
            const word = { startUnit: start, endUnit: end, entry, ...(corrections ? { correction: true } : {}) };
            const [left, swapped, weighted, corrected, used, slots] = path.cost;
            // The word is the span's first entry, so its static slot is 0.
            keep(end, {
              cost: [left, swapped + twins, weighted + 1 + corrections, corrected + corrections, used + 1, slots],
              words: [...path.words, word],
              segments: [...path.segments, word],
              lastLength: end - start,
            });
          }
          if (start === end - 1) {
            keep(end, {
              cost: [path.cost[0] + 1, ...path.cost.slice(1)],
              words: path.words,
              segments: [...path.segments, { startUnit: start, endUnit: end, entry: null }],
              lastLength: path.lastLength,
            });
          }
        }
      }
    }
    const compareCost = (a, b) => a.cost.reduce((found, value, i) => found || value - b.cost[i], 0);
    const [winner] = [...best[count].values()].sort((a, b) =>
      compareCost(a, b) || b.lastLength - a.lastLength || comparePhrasePaths(a, b));
    return { cost: winner.cost, segments: winner.segments };
  }

  // The split to offer as a phrase, or null (section 4.4). suffixSyllables is how many syllables
  // the menu's top word at the end of the run already converts.
  function phraseForRun(units, lookup, suffixSyllables = 0) {
    if (units.length < 2 || units.length > PHRASE_SYLLABLE_LIMIT) return null;
    // A whole run the dictionary stores is already a word (D1), even when no typed tone fits it,
    // as with a mistyped spelling kept as a correction alias.
    if (lookup.isReading(0, units.length)) return null;
    const result = segmentReadingRun(units, lookup);
    const converted = result.segments.reduce(
      (total, segment) => total + (segment.entry ? segment.endUnit - segment.startUnit : 0), 0);
    return result.segments.length >= 2 && converted > 0 && converted > suffixSyllables ? result : null;
  }

  function createSimplifiedNormalizationIndex(entries) {
    const forms = new Map();
    const canonicalForms = new Set();
    const trie = { children: new Map() };
    let maxLength = 0;
    const compareUnicode = (left, right) => {
      const a = Array.from(left, char => char.codePointAt(0));
      const b = Array.from(right, char => char.codePointAt(0));
      for (let i = 0; i < Math.min(a.length, b.length); i += 1) {
        if (a[i] !== b[i]) return a[i] - b[i];
      }
      return a.length - b.length;
    };
    for (const entry of entries || []) {
      if (!searchableEntry(entry) || entry.autoSandhi || entry.auto_sandhi) continue;
      const sourceHanri = String(entry.raw?.hanri || entry.hanri || "");
      const hanri = stripLegacyInlineToneMarks(entry.hanri);
      const source = entry.simplified === "〃" ? sourceHanri : String(entry.simplified || "");
      const entryId = sourceEntryId(entry);
      if (!hanri || !entryId) continue;
      canonicalForms.add(hanri);
      if (!source) continue;
      if (!forms.has(source)) forms.set(source, new Map());
      if (source === sourceHanri) continue;
      const targets = forms.get(source);
      if (!targets.has(hanri)) targets.set(hanri, new Set());
      targets.get(hanri).add(entryId);
    }
    // Canonical words block conversion; longer Simplified matches still win.
    for (const hanri of canonicalForms) forms.set(hanri, new Map());
    for (const [source, targets] of forms) {
      let node = trie;
      for (const char of source) {
        if (!node.children.has(char)) node.children.set(char, { children: new Map() });
        node = node.children.get(char);
      }
      node.targets = [...targets].sort(([a], [b]) => compareUnicode(a, b))
        .map(([hanri, ids]) => ({ hanri, entryIds: [...ids].sort(compareUnicode) }));
      maxLength = Math.max(maxLength, source.length);
    }
    return {
      size: [...forms.values()].filter(targets => targets.size).length,
      ambiguousCount: [...forms.values()].filter(targets => targets.size > 1).length,
      maxLength,
      matchAt(text, start) {
        let node = trie;
        let match = null;
        for (let end = start; end < text.length;) {
          const char = String.fromCodePoint(text.codePointAt(end));
          node = node.children.get(char);
          if (!node) break;
          end += char.length;
          if (node.targets) match = { start, end, source: text.slice(start, end), targets: node.targets };
        }
        return match;
      },
    };
  }

  function createSimplifiedNormalizationSession(index) {
    return {
      text: "",
      matches: [],
      segments: [],
      update(text) {
        if (text === this.text) return false;
        const previous = this.text;
        let start = 0;
        while (start < previous.length && start < text.length && previous[start] === text[start]) start += 1;
        const isLowSurrogate = code => code >= 0xdc00 && code <= 0xdfff;
        if (start && (isLowSurrogate(previous.charCodeAt(start)) || isLowSurrogate(text.charCodeAt(start)))) start -= 1;
        let suffix = 0;
        while (suffix < previous.length - start && suffix < text.length - start &&
          previous[previous.length - 1 - suffix] === text[text.length - 1 - suffix]) suffix += 1;
        if (suffix && (isLowSurrogate(previous.charCodeAt(previous.length - suffix)) ||
          isLowSurrogate(text.charCodeAt(text.length - suffix)))) suffix -= 1;
        const oldEnd = previous.length - suffix;
        const newEnd = text.length - suffix;
        const offset = newEnd - oldEnd;
        let cursor = Math.max(0, start - index.maxLength + 1);
        if (isLowSurrogate(text.charCodeAt(cursor))) cursor -= 1;
        let stableSuffixStart = newEnd;
        for (const match of this.segments) {
          if (match.start < cursor && match.end > cursor) cursor = match.start;
          if (match.start < oldEnd && match.end > oldEnd) {
            stableSuffixStart = Math.max(stableSuffixStart, match.end + offset);
          }
        }
        const matches = this.segments.filter(match => match.end <= cursor);
        const unchanged = this.segments.filter(match => match.start >= oldEnd)
          .map(match => ({ ...match, start: match.start + offset, end: match.end + offset }));
        let nextUnchanged = 0;
        // Resume the unchanged greedy segmentation once the edit's overlap ends.
        while (cursor < text.length && index.maxLength) {
          if (cursor >= stableSuffixStart) {
            while (unchanged[nextUnchanged]?.end <= cursor) nextUnchanged += 1;
            if (!unchanged[nextUnchanged] || unchanged[nextUnchanged].start >= cursor) {
              matches.push(...unchanged.slice(nextUnchanged));
              break;
            }
          }
          const match = index.matchAt(text, cursor);
          if (match) {
            matches.push(match);
            cursor = match.end;
          } else {
            cursor += String.fromCodePoint(text.codePointAt(cursor)).length;
          }
        }
        this.text = text;
        this.segments = matches;
        this.matches = matches.filter(match => match.targets.length);
        return true;
      },
    };
  }

  function createDictionaryIndex(entries) {
    const activeEntries = (entries || [])
      .filter(searchableEntry)
      .map((entry) => {
        const hanri = stripLegacyInlineToneMarks(entry.hanri);
        return hanri === entry.hanri ? entry : { ...entry, hanri };
      });
    const hanriEntries = activeEntries
      .filter((entry) => entry.hanri && entry.kind !== "hangul_override")
      .sort((a, b) =>
        [...b.hanri].length - [...a.hanri].length ||
        compareCanonicalEntries(a, b)
      );
    const mixedHanriEntries = hanriEntries.filter((entry) => entry.kind === "mixed_hanri");
    const plainHanriByFirst = new Map();
    const exactReadingEntries = new Map();
    const hangulOverrides = new Map();
    const hangulOverrideKeys = [];
    const hangulOverrideKeysByFirst = new Map();
    // The text contextualHanriMatch() was last asked about, and by maximumEnd its answers by position.
    let matchedText = null;
    const hanriMatches = new Map();

    // Each entry's place in hanriEntries, longest headword first and then in canonical order:
    // comparing two numbers is much quicker than comparing two entries.
    const hanriOrder = new Map(hanriEntries.map((entry, position) => [entry, position]));
    const longestStaticKey = hanriEntries.reduce((longest, entry) =>
      Object.keys(entry.staticRanks || {}).reduce((length, key) => Math.max(length, key.length), longest), 0);

    for (const entry of hanriEntries) {
      if (entry.kind !== "plain_hanri") continue;
      for (const key of [entry.hanri, ...(entry.headwordAliases || [])]) {
        const first = String.fromCodePoint(key.codePointAt(0));
        if (!plainHanriByFirst.has(first)) plainHanriByFirst.set(first, []);
        plainHanriByFirst.get(first).push({ key, entry });
      }
    }

    function addExactReading(key, entry) {
      if (!key || !/[1245ˆˋ`ˊˉꞈˎˏˍ]/u.test(key)) return;
      const normalized = TangliengimHangulIme.normalizeReadingToneKey(key);
      if (!exactReadingEntries.has(normalized)) exactReadingEntries.set(normalized, []);
      exactReadingEntries.get(normalized).push(entry);
    }

    // This default supplies the tones, Lomari and audio of written Hangul. 이 and ’이 share one
    // slot, because the lookup key drops the apostrophe. A priority pin that moves a ’ form down
    // orders the candidate menus only, so such a pair keeps the dictionary's canonical order.
    function defaultHangulOverride(previous, entry, key) {
      const apostrophe = item => normalizeApostrophes(item.hanri).startsWith("’");
      if (apostrophe(previous) === apostrophe(entry)) return rankEntries([previous, entry], key)[0];
      return compareCanonicalEntries(entry, previous) < 0 ? entry : previous;
    }

    for (const entry of activeEntries) {
      addExactReading(entry.reading, entry);
      addExactReading(entry.raw?.reading, entry);
      if (entry.kind !== "hangul_override") continue;
      const visibleKey = TangliengimHangulIme.normalizeReadingBase(entry.readingBase).normalize("NFC");
      const key = normalizeText(visibleKey);
      if (key) {
        const previous = hangulOverrides.get(key);
        hangulOverrides.set(key, previous ? defaultHangulOverride(previous, entry, visibleKey) : entry);
        if (!previous) hangulOverrideKeys.push(visibleKey);
      }
    }

    hangulOverrideKeys.sort((a, b) => [...b].length - [...a].length || b.length - a.length);
    for (const key of hangulOverrideKeys) {
      if (!hangulOverrideKeysByFirst.has(key[0])) hangulOverrideKeysByFirst.set(key[0], []);
      hangulOverrideKeysByFirst.get(key[0]).push(key);
    }
    for (const candidates of exactReadingEntries.values()) {
      candidates.splice(0, candidates.length, ...rankEntries(candidates,
        TangliengimHangulIme.normalizeReadingBase(candidates[0]?.reading || "")));
    }

    function compareScore(left, right) {
      for (let index = 0; index < left.length; index += 1) {
        if (left[index] !== right[index]) return left[index] - right[index];
      }
      return 0;
    }

    // The first word of the best split of the Hanri run at index. The best split from any character
    // depends only on what follows it in the run, so one pass from the end of the run answers every
    // position in it, and those answers are kept until another text is asked about.
    function contextualHanriMatch(text, index, maximumEnd = text.length) {
      if (text !== matchedText) {
        matchedText = text;
        hanriMatches.clear();
      }
      if (!hanriMatches.has(maximumEnd)) hanriMatches.set(maximumEnd, new Map());
      const matches = hanriMatches.get(maximumEnd);
      if (matches.has(index)) return matches.get(index);

      const positions = [];
      let runEnd = index;
      while (runEnd < text.length) {
        const char = String.fromCodePoint(text.codePointAt(runEnd));
        if (!isHanriChar(char)) break;
        positions.push(runEnd);
        runEnd += char.length;
      }

      runEnd = Math.min(runEnd, maximumEnd);
      const memo = new Map();
      const bestAt = position => (position >= runEnd ? { score: [0, 0], first: null } : memo.get(position));
      for (const position of positions.reverse()) {
        if (position >= runEnd) {
          matches.set(position, null);
          continue;
        }

        const char = String.fromCodePoint(text.codePointAt(position));
        const choices = [];
        for (const { key, entry } of plainHanriByFirst.get(char) || []) {
          if (!key || !text.startsWith(key, position) || position + key.length > runEnd) continue;
          const rest = bestAt(position + key.length);
          const candidate = {
            score: [rest.score[0], 1 + rest.score[1]],
            first: entry,
          };
          choices.push(candidate);
        }

        const rest = bestAt(position + char.length);
        const unmatched = {
          score: [1 + rest.score[0], 1 + rest.score[1]],
          first: null,
        };
        choices.sort((a, b) => compareScore(a.score, b.score) ||
          hanriOrder.get(a.first) - hanriOrder.get(b.first));
        const minimumUnmatched = choices[0]?.score[0];
        for (let i = choices.length - 1; i >= 0; i--) {
          if (choices[i].score[0] !== minimumUnmatched) choices.splice(i, 1);
        }
        let best = choices[0] || unmatched;
        // A priority is set for a whole run, so none applies to a run longer than all of them.
        const key = runEnd - position > longestStaticKey ? null : rankingLookupKey(text.slice(position, runEnd));
        if (key !== null && choices.some(item => item.first.staticRanks?.[key] !== undefined)) {
          const first = rankEntries(choices.map(item => item.first), key, true)[0];
          best = choices.find(item => item.first === first);
        } else if (best.first) {
          // A headword default (*講*) picks among this same word's readings, wherever the word falls.
          const defaultKey = `*${rankingLookupKey(best.first.hanri)}*`;
          best = choices.find(item => compareScore(item.score, best.score) === 0 &&
            item.first.hanri === best.first.hanri && item.first.staticRanks?.[defaultKey] !== undefined) || best;
        }
        if (unmatched.score[0] < best.score[0]) best = unmatched;
        memo.set(position, best);
        matches.set(position, best.first);
      }
      return matches.get(index) ?? null;
    }

    function findHanriEntry(text, index = 0, maximumEnd = text.length) {
      const mixed = mixedHanriEntries.filter(entry => text.startsWith(entry.hanri, index) && index + entry.hanri.length <= maximumEnd);
      if (mixed.length) return rankEntries(mixed, text.slice(index, maximumEnd), true)[0];
      const code = text.codePointAt(index);
      const char = code === undefined ? "" : String.fromCodePoint(code);
      return isHanriChar(char) ? contextualHanriMatch(text, index, maximumEnd) : null;
    }

    function findHangulOverride(reading) {
      const key = normalizeText(TangliengimHangulIme.normalizeReadingBase(reading));
      return hangulOverrides.get(key) || null;
    }

    function findReadingEntry(reading) {
      const exactKey = typedSandhiToTaipei(TangliengimHangulIme.normalizeReadingToneKey(reading));
      if (/[1245]/u.test(exactKey)) {
        const exact = exactReadingEntries.get(exactKey)?.[0];
        if (exact) return exact;
      }
      return findHangulOverride(reading);
    }

    function findHangulOverrideAt(text, index = 0, maximumEnd = text.length) {
      for (const key of hangulOverrideKeysByFirst.get(text[index]) || []) {
        if (!text.startsWith(key, index) || index + key.length > maximumEnd) continue;
        const normalized = normalizeText(key);
        let end = index + key.length;
        while (end < text.length && isToneMark(text[end])) end += 1;
        return { entry: hangulOverrides.get(normalized), end };
      }
      return null;
    }

    return {
      entries: activeEntries,
      candidatesByReading: buildReadingCandidateMap(activeEntries),
      simplifiedNormalization: createSimplifiedNormalizationIndex(activeEntries),
      findHanriEntry,
      findHangulOverride,
      findHangulOverrideAt,
      findReadingEntry,
    };
  }

  function isImeCandidateChar(char) {
    if (!char) return false;
    return isHanriChar(char) || /[\u1100-\u11FF\u3130-\u318F\uAC00-\uD7A3ˆˋ`ˊˉꞈˎˏˍ12345]/u.test(char);
  }

  function candidateReplacementStart(text, start, replacement) {
    const normalizedReplacement = normalizeApostrophes(replacement);
    const leading = Array.from(normalizedReplacement)[0] || "";
    if (!leading || !/^\p{P}$/u.test(leading) || start <= 0) return start;
    const preceding = Array.from(normalizeApostrophes(text.slice(0, start))).at(-1) || "";
    return preceding === leading ? start - preceding.length : start;
  }

  return {
    HANGUL_TONE_MARKS, UPPER_HANGUL_TONE_MARKS, HANGUL_TONE_CHARS, INPUT_TONE_DIGITS,
    LEGACY_INLINE_TONE_MARKS, COMMITTED_INPUT_TYPES, CHECKED_FINAL_JAMO, OPEN_TAIPEI_SANDHI,
    CHECKED_TAIPEI_SANDHI, LATIN_WIDTH_APOSTROPHES, AMERICAN_TO_BRITISH_ENGLISH, normalizeApostrophes,
    normalizeText, normalizeEnglishSearch, normalizeNasalAlias, normalizeLomariSearchAliases, queryVariants,
    searchableEntry, stripLegacyInlineToneMarks, isToneMark, inputToneDigit, isPrecomposedHangul,
    isInitialJamo, isVowelJamo, isFinalJamo, hangulFinalJamo, citationToTaipeiSandhiTone,
    citationReadingToTaipeiSandhi, isCheckedFinalUnit,
    singaporeTone1AudioReplacement, typedSandhiToTaipei, taipeiSandhiToSingapore, typedSandhiDialect,
    readingInSandhiDialect, codePointAtInfo, isHanriChar, readingUnitAt, headwordUnitAt,
    readingUnitToneEnd, toneOverlaySpansFromReading, compareCanonicalValue, compareCanonicalEntries,
    rankingLookupKey, sourceEntryId, sameCandidateRecord, rankEntries, MAX_SELECTION_COUNT,
    PREFERENCE_STORAGE_KEY, adaptiveLookupKey, adaptiveScore, sanitizeCandidatePreferences,
    createCandidatePreferences, buildReadingCandidateMap, longestReadingKey, firstLookupEnding, tonesByBasePosition,
    typedTonesAreCompatibleWithEntry, filterCandidateEntries, createSimplifiedNormalizationIndex,
    createSimplifiedNormalizationSession, createDictionaryIndex, isImeCandidateChar,
    candidateReplacementStart, PHRASE_SYLLABLE_LIMIT, phraseSpanLookup, segmentReadingRun,
    phraseForRun, followsApostrophe, hangulEntriesAfterApostrophe, phraseSurfaceReading,
    TWIN_SWAP_LIMIT, twinCharacter, twinForms, twinWordsFitTones, CORRECTION_MIN_SYLLABLES,
    TYPO_LAYOUTS, typoNeighbours, slipVariants, createTypoIndex, typoIndexFor, typoWordsFor, isOneWord,
  };
})();
// END TLI ENGINE (browser-free)

// Browser layer: rendering, caret geometry, the candidate popup and the text-control IME.
const TangliengimImeCore = (() => {
  const {
    HANGUL_TONE_MARKS, UPPER_HANGUL_TONE_MARKS, COMMITTED_INPUT_TYPES, CHECKED_FINAL_JAMO,
    OPEN_TAIPEI_SANDHI, CHECKED_TAIPEI_SANDHI, LATIN_WIDTH_APOSTROPHES, normalizeApostrophes, normalizeText,
    normalizeEnglishSearch, normalizeLomariSearchAliases, queryVariants, searchableEntry,
    stripLegacyInlineToneMarks, isToneMark, inputToneDigit, citationToTaipeiSandhiTone,
    citationReadingToTaipeiSandhi, isCheckedFinalUnit,
    singaporeTone1AudioReplacement, typedSandhiToTaipei, taipeiSandhiToSingapore, typedSandhiDialect,
    readingInSandhiDialect, codePointAtInfo, isHanriChar, readingUnitAt, headwordUnitAt,
    readingUnitToneEnd, toneOverlaySpansFromReading, compareCanonicalEntries, rankingLookupKey,
    sourceEntryId, sameCandidateRecord, rankEntries, MAX_SELECTION_COUNT, PREFERENCE_STORAGE_KEY,
    adaptiveLookupKey, adaptiveScore, sanitizeCandidatePreferences, createCandidatePreferences,
    buildReadingCandidateMap, longestReadingKey, firstLookupEnding, tonesByBasePosition, typedTonesAreCompatibleWithEntry, filterCandidateEntries,
    createSimplifiedNormalizationIndex, createSimplifiedNormalizationSession, createDictionaryIndex,
    isImeCandidateChar, candidateReplacementStart, PHRASE_SYLLABLE_LIMIT, phraseSpanLookup,
    segmentReadingRun, phraseForRun, followsApostrophe, hangulEntriesAfterApostrophe,
    phraseSurfaceReading, twinForms, twinWordsFitTones, CORRECTION_MIN_SYLLABLES, TYPO_LAYOUTS,
    typoNeighbours, slipVariants, createTypoIndex, typoIndexFor, typoWordsFor, isOneWord,
  } = TangliengimEngine;

  function displayTextNode(text) {
    const fragment = document.createDocumentFragment();
    for (const char of [...normalizeApostrophes(text)]) {
      if (LATIN_WIDTH_APOSTROPHES.has(char)) {
        const span = document.createElement("span");
        span.className = "latin-apostrophe";
        span.textContent = char;
        fragment.append(span);
      } else {
        fragment.append(document.createTextNode(char));
      }
    }
    return fragment;
  }

  // A tone mark that differs between Taipei and Singapore sandhi gets one accent colour
  // (.tli-sandhi-varies in shared/web-site-navigation.css), in both modes.
  const VARIES_CLASS = "tli-sandhi-varies";
  const markVaries = (varies, index) => Boolean(varies && typeof varies.has === "function" && varies.has(index));

  function tonedHangulNode(unit, tone, varies = false) {
    const mark = HANGUL_TONE_MARKS[tone];
    if (!mark) {
      return document.createTextNode(unit);
    }

    const ruby = document.createElement("span");
    ruby.className = "hangul-tone";
    ruby.setAttribute("aria-label", `${unit}${tone}`);
    ruby.append(document.createTextNode(unit));

    const rt = document.createElement("span");
    rt.className = "tone-mark";
    if (varies) rt.classList.add(VARIES_CLASS);
    rt.textContent = mark;
    ruby.append(rt);
    return ruby;
  }

  // The reading a menu row shows, and a Hangul choice keeps: the stored Taipei one, or its
  // Singapore form when the typed run is Singapore (typedSandhiDialect).
  function candidateReading(candidate) {
    return candidate.displayReading ?? candidate.entry.reading;
  }

  // varies: optional Set of the indexes (in reading) of tone marks that differ by sandhi.
  function renderToneMarkedReading(reading, varies = null) {
    const fragment = document.createDocumentFragment();
    const text = normalizeApostrophes(reading);
    let index = 0;

    while (index < text.length) {
      const unit = readingUnitAt(text, index);
      if (!unit) break;

      const tone = text[unit.end];
      if (unit.canCarryTone && isToneMark(tone)) {
        fragment.append(tonedHangulNode(unit.text, tone, markVaries(varies, unit.end)));
        index = unit.end + 1;
      } else {
        fragment.append(displayTextNode(unit.text));
        index = unit.end;
      }
    }

    return fragment;
  }

  // Hit-tested mark positions by control. A hit test takes longer the longer the text is, so a mark
  // keeps its answer for as long as its line is the same up to the character after it.
  const hitTestedMarks = new WeakMap();
  const HIT_TESTED_MARKS_LIMIT = 4000;

  function toneOverlayPositions(control, source, spans) {
    const positions = new Map();
    if (!spans.length || !control || !document.body || typeof getComputedStyle !== "function") return positions;

    const style = getComputedStyle(control);
    const mirror = document.createElement("div");
    const properties = [
      "boxSizing", "fontFamily", "fontSize", "fontWeight", "fontStyle", "letterSpacing", "lineHeight",
      "textAlign", "textTransform", "textIndent", "paddingTop", "paddingRight", "paddingBottom", "paddingLeft",
      "borderTopWidth", "borderRightWidth", "borderBottomWidth", "borderLeftWidth", "direction", "wordBreak",
      "tabSize", "writingMode",
    ];
    mirror.setAttribute("aria-hidden", "true");
    mirror.tabIndex = -1;
    mirror.style.position = "fixed";
    mirror.style.left = "0";
    mirror.style.top = "0";
    mirror.style.visibility = "hidden";
    mirror.style.opacity = "0";
    mirror.style.pointerEvents = "none";
    mirror.style.userSelect = "none";
    mirror.style.webkitUserSelect = "none";
    mirror.style.caretColor = "transparent";
    // A one-line <input> never wraps: text past its width stays on the one line (scrolled out of
    // view), so a wrapping mirror would put those marks on a second line, under the line's start.
    const singleLine = control.tagName === "INPUT";
    mirror.style.whiteSpace = singleLine ? "pre" : "pre-wrap";
    mirror.style.overflowWrap = singleLine ? "normal" : "break-word";
    mirror.style.width = singleLine ? "max-content" : `${control.clientWidth}px`;
    for (const property of properties) mirror.style[property] = style[property];

    const textNode = document.createTextNode(source);
    mirror.append(textNode);
    document.body.append(mirror);
    const mirrorRect = mirror.getBoundingClientRect();
    for (const span of spans) {
      const range = document.createRange();
      range.setStart(textNode, span.start);
      range.setEnd(textNode, span.end);
      const rect = range.getBoundingClientRect();
      if (!rect.width && !rect.height) continue;
      positions.set(span.start, {
        left: rect.left - mirrorRect.left + rect.width / 2,
        top: rect.top - mirrorRect.top,
      });
    }
    mirror.remove();

    // The textarea's own caret hit-test accounts for spacing its DOM mirror cannot reproduce exactly.
    if (typeof document.caretPositionFromPoint !== "function") return positions;
    const controlRect = control.getBoundingClientRect();
    const lineHeight = Number.parseFloat(style.lineHeight);
    if (!lineHeight || !controlRect.width || !controlRect.height) return positions;

    const left = controlRect.left + Number.parseFloat(style.borderLeftWidth) + Number.parseFloat(style.paddingLeft);
    const right = controlRect.left + control.clientWidth - Number.parseFloat(style.paddingRight);
    const firstLine = controlRect.top + Number.parseFloat(style.borderTopWidth) +
      Number.parseFloat(style.paddingTop) + lineHeight / 2 - control.scrollTop;
    const minimumY = Math.max(controlRect.top + 1, 0);
    const maximumY = Math.min(controlRect.bottom - 1, window.innerHeight - 1);
    if (right <= left || maximumY < minimumY) return positions;

    const caretOffset = (x, y) => {
      const caret = document.caretPositionFromPoint(x, y);
      return caret?.offsetNode === control ? caret.offset : null;
    };
    const lines = [];
    const firstVisibleLine = Math.max(0, Math.ceil((minimumY - firstLine) / lineHeight));
    for (let line = firstVisibleLine; firstLine + line * lineHeight <= maximumY; line += 1) {
      const y = firstLine + line * lineHeight;
      const start = caretOffset(left, y);
      const end = caretOffset(right, y);
      if (start !== null && end !== null && end >= start) lines.push({ start, end, y });
    }

    if (!hitTestedMarks.has(control) || hitTestedMarks.get(control).size > HIT_TESTED_MARKS_LIMIT) {
      hitTestedMarks.set(control, new Map());
    }
    const known = hitTestedMarks.get(control);
    const layout = [style.font, style.letterSpacing, style.textAlign, control.clientWidth].join("|");

    for (const span of spans) {
      const line = lines.find(({ start, end }) => start <= span.start && span.end <= end);
      if (!line) continue;
      const measured = positions.get(span.start);
      if (!measured) continue;
      const top = line.y - controlRect.top - lineHeight / 2 + control.scrollTop;
      // The mirror's estimate is part of the key, so a font that loads later is tested again.
      const key = [layout, measured.left, span.start - line.start, span.end - line.start,
        source.slice(line.start, span.end + 1)].join("|");
      if (known.has(key)) {
        positions.set(span.start, { left: known.get(key), top });
        continue;
      }
      const estimate = controlRect.left + measured.left - control.scrollLeft;
      let lower = Math.max(left, Math.min(right, estimate - 1));
      let upper = Math.max(lower, Math.min(right, estimate + 1));
      let lowerOffset = caretOffset(lower, line.y);
      let upperOffset = caretOffset(upper, line.y);
      let distance = 2;
      while (lowerOffset !== null && lowerOffset >= span.end && lower > left) {
        upper = lower;
        upperOffset = lowerOffset;
        lower = Math.max(left, lower - distance);
        lowerOffset = caretOffset(lower, line.y);
        distance *= 2;
      }
      distance = 2;
      while (upperOffset !== null && upperOffset < span.end && upper < right) {
        lower = upper;
        lowerOffset = upperOffset;
        upper = Math.min(right, upper + distance);
        upperOffset = caretOffset(upper, line.y);
        distance *= 2;
      }
      if (lowerOffset === null || upperOffset === null || lowerOffset >= span.end || upperOffset < span.end) continue;
      while (upper - lower > 0.25) {
        const middle = (lower + upper) / 2;
        const offset = caretOffset(middle, line.y);
        if (offset === null) break;
        if (offset >= span.end) upper = middle;
        else lower = middle;
      }
      const hitTested = (lower + upper) / 2 - controlRect.left + control.scrollLeft;
      known.set(key, hitTested);
      positions.set(span.start, { left: hitTested, top });
    }
    return positions;
  }

  function renderToneOverlayMarks(text, toneSpans = [], control = null) {
    const fragment = document.createDocumentFragment();
    const source = String(text || "");
    const candidates = Array.from(toneSpans || []).sort(
      (left, right) => Number(left.start) - Number(right.start) || Number(left.end) - Number(right.end)
    );
    const spans = [];
    let cursor = 0;

    for (const span of candidates) {
      const start = Number(span?.start);
      const end = Number(span?.end);
      const hangul = String(span?.hangul || "");
      const reading = normalizeApostrophes(String(span?.reading || ""));
      if (!Number.isInteger(start) || !Number.isInteger(end) || start < cursor || end <= start || end > source.length) {
        continue;
      }
      if (source.slice(start, end) !== hangul || TangliengimHangulIme.normalizeReadingBase(reading) !== hangul) {
        continue;
      }
      const unit = readingUnitAt(reading, 0);
      const mark = unit?.canCarryTone ? HANGUL_TONE_MARKS[reading[unit.end]] : "";
      if (!mark) continue;
      spans.push({ start, end, hangul, mark, varies: Boolean(span.varies) });
      cursor = end;
    }

    const positions = toneOverlayPositions(control, source, spans);
    for (const span of spans) {
      const position = positions.get(span.start);
      if (control && !position) continue;
      const anchor = document.createElement("span");
      anchor.className = "tone-overlay-anchor";
      anchor.setAttribute("aria-hidden", "true");
      if (position) {
        anchor.style.left = `${position.left}px`;
        anchor.style.top = `${position.top}px`;
      }
      const annotation = document.createElement("span");
      annotation.className = span.varies ? `tone-overlay-mark ${VARIES_CLASS}` : "tone-overlay-mark";
      annotation.textContent = span.mark;
      anchor.append(annotation);
      fragment.append(anchor);
    }
    return fragment;
  }

  function renderRubyOverlayMarks(text, rubySpans = [], control = null) {
    const fragment = document.createDocumentFragment();
    const source = String(text || "");
    const candidates = Array.from(rubySpans || []).sort(
      (left, right) => Number(left.start) - Number(right.start) || Number(left.end) - Number(right.end)
    );
    const spans = [];
    let cursor = 0;

    for (const span of candidates) {
      const start = Number(span?.start);
      const end = Number(span?.end);
      const hanri = String(span?.hanri || "");
      const reading = normalizeApostrophes(String(span?.reading || ""));
      if (!Number.isInteger(start) || !Number.isInteger(end) || start < cursor || end <= start || end > source.length) {
        continue;
      }
      if (!reading || source.slice(start, end) !== hanri) continue;
      spans.push({ start, end, hanri, reading });
      cursor = end;
    }

    const positions = toneOverlayPositions(control, source, spans);
    for (const span of spans) {
      const position = positions.get(span.start);
      if (control && !position) continue;
      const anchor = document.createElement("span");
      anchor.className = "ruby-overlay-anchor";
      anchor.setAttribute("aria-hidden", "true");
      if (position) {
        anchor.style.left = `${position.left}px`;
        anchor.style.top = `${position.top}px`;
      }
      const annotation = document.createElement("span");
      annotation.className = "ruby-overlay-mark";
      annotation.textContent = span.reading;
      anchor.append(annotation);
      fragment.append(anchor);
    }
    return fragment;
  }

  // varies: optional Set of the indexes (in reading) of tone marks that differ by sandhi.
  function renderInlineUpperToneReading(reading, varies = null) {
    const fragment = document.createDocumentFragment();
    const text = normalizeApostrophes(reading);
    let index = 0;

    while (index < text.length) {
      const unit = readingUnitAt(text, index);
      if (!unit) break;

      const tone = text[unit.end];
      if (unit.canCarryTone) {
        const unitNode = document.createElement("span");
        unitNode.className = "hangul-reading-unit";
        unitNode.textContent = unit.text;
        fragment.append(unitNode);
      } else {
        fragment.append(displayTextNode(unit.text));
      }
      if (unit.canCarryTone && isToneMark(tone)) {
        const mark = UPPER_HANGUL_TONE_MARKS[tone] || "";
        if (mark) {
          const toneNode = document.createElement("span");
          toneNode.className = markVaries(varies, unit.end) ? `inline-upper-tone ${VARIES_CLASS}` : "inline-upper-tone";
          toneNode.textContent = mark;
          fragment.append(toneNode);
        }
        index = unit.end + 1;
      } else {
        index = unit.end;
      }
    }

    return fragment;
  }

  function textControlCaretPosition(control) {
    if (!document.body || typeof getComputedStyle !== "function") return null;
    const style = getComputedStyle(control);
    const mirror = document.createElement("div");
    const properties = [
      "boxSizing", "fontFamily", "fontSize", "fontWeight", "fontStyle", "letterSpacing", "lineHeight",
      "textTransform", "textIndent", "paddingTop", "paddingRight", "paddingBottom", "paddingLeft",
      "borderTopWidth", "borderRightWidth", "borderBottomWidth", "borderLeftWidth",
    ];
    mirror.style.position = "fixed";
    mirror.style.visibility = "hidden";
    mirror.style.pointerEvents = "none";
    mirror.style.whiteSpace = "pre-wrap";
    mirror.style.overflowWrap = "break-word";
    mirror.style.width = `${control.offsetWidth}px`;
    for (const property of properties) mirror.style[property] = style[property];
    const cursor = control.selectionStart ?? 0;
    mirror.textContent = control.value.slice(0, cursor);
    const marker = document.createElement("span");
    marker.textContent = codePointAtInfo(control.value, cursor)?.char || "\u200b";
    mirror.append(marker);
    document.body.append(mirror);
    const position = {
      left: marker.offsetLeft - control.scrollLeft,
      top: marker.offsetTop - control.scrollTop,
      height: Number.parseFloat(style.lineHeight) || Number.parseFloat(style.fontSize) * 1.4,
    };
    mirror.remove();
    return position;
  }

  function createCandidatePopupPositioner({
    control,
    container,
    boundary = control.parentElement || control,
    placement = "below",
    gap = 4,
    padding = 8,
  }) {
    let scheduled = false;

    function position() {
      scheduled = false;
      if (!container || container.hidden || !container.children.length) return;
      const boundaryWidth = Number(boundary?.clientWidth) || Number(control.offsetWidth) || 0;
      const maximumLeft = Math.max(padding, boundaryWidth - (Number(container.offsetWidth) || 0) - padding);

      if (placement !== "caret") {
        const left = Number(control.offsetLeft) || 0;
        const top = (Number(control.offsetTop) || 0) + (Number(control.offsetHeight) || 0) + gap;
        container.style.left = `${Math.max(0, Math.min(left, maximumLeft))}px`;
        container.style.top = `${top}px`;
        return;
      }

      const caret = textControlCaretPosition(control);
      if (!caret) return;
      container.style.left = `${Math.max(padding, Math.min(caret.left, maximumLeft))}px`;
      let top = caret.top + caret.height + gap;
      if (
        top + (Number(container.offsetHeight) || 0) > (Number(control.clientHeight) || 0) &&
        caret.top > (Number(container.offsetHeight) || 0) + padding
      ) {
        top = caret.top - (Number(container.offsetHeight) || 0) - gap;
      }
      container.style.top = `${Math.max(gap, top)}px`;
    }

    function schedule() {
      if (scheduled) return;
      scheduled = true;
      const enqueue = typeof window.requestAnimationFrame === "function"
        ? window.requestAnimationFrame.bind(window)
        : (callback) => window.setTimeout(callback, 0);
      enqueue(position);
    }

    control.addEventListener("scroll", schedule);
    control.addEventListener("click", schedule);
    if (typeof window.addEventListener === "function") window.addEventListener("resize", schedule);
    return { position, schedule };
  }

  // A choice's text with its Hangul runs marked, so that they take the Hangul font at a size
  // that matches the Hanri beside them.
  function choiceTextParts(text) {
    return String(text).split(/([\u1100-\u11FF\u3130-\u318F\uA960-\uA97F\uAC00-\uD7FF]+)/u)
      .map((part, index) => ({ part, hangul: index % 2 === 1 }))
      .filter(({ part }) => part)
      .map(({ part, hangul }) => {
        const span = document.createElement("span");
        if (hangul) span.className = "candidate-hangul";
        span.textContent = part;
        return span;
      });
  }

  // Syllables in a stretch of text: each Hangul syllable or Hanri, not its tone mark.
  function syllableCount(text) {
    let count = 0;
    for (let index = 0; index < text.length;) {
      const unit = readingUnitAt(text, index);
      if (!unit) break;
      if (unit.canCarryTone || isHanriChar(unit.text)) count += 1;
      index = unit.end;
    }
    return count;
  }

  // A correction, or a phrase with a corrected word in it.
  function isAutocorrection(candidate) {
    return Boolean(candidate.correction || candidate.segments?.some(segment => segment.correction));
  }

  class TextImeController {
    constructor({
      control,
      candidateContainer,
      entries = [],
      dictionaryIndex = null,
      enabled = () => true,
      onUpdate = () => {},
      onCandidatesChanged = () => {},
      enterBehavior = "none",
      candidateLimit = 9,
      recomposeNativeKoreanInput = false,
      preferences = null,
      canLearn = () => true,
      normalizationContainer = null,
      toneInputStyle = "hidden",
      // Text that sits before the control's own, where the control holds only the part still
      // being typed (the Android keyboard).
      precedingText = () => "",
      // The keyboard whose neighbouring keys autocorrect assumes: "physical" or "touch"
      // (TYPO_LAYOUTS). Null turns corrections off.
      typoLayout = "physical",
    }) {
      this.control = control;
      this.candidateContainer = candidateContainer;
      this.enabled = enabled;
      this.canLearn = canLearn;
      this.onUpdate = onUpdate;
      this.onCandidatesChanged = onCandidatesChanged;
      this.enterBehavior = enterBehavior;
      this.toneInputStyle = toneInputStyle;
      this.precedingText = precedingText;
      this.typoLayout = typoLayout;
      // The autocorrection Backspace can still take back, and the text one was taken back to,
      // which is not autocorrected again until it changes.
      this.autocorrection = null;
      this.sparedText = null;
      this.candidateLimit = candidateLimit;
      this.recomposeNativeKoreanInput = Boolean(recomposeNativeKoreanInput);
      this.dictionaryIndex = dictionaryIndex;
      this.preferences = preferences || createCandidatePreferences({
        activeIds: entries.filter(entry => entry.active !== false).map(sourceEntryId),
      });
      this.candidateSelectionExplicit = false;
      this.candidatesByReading = dictionaryIndex?.candidatesByReading || buildReadingCandidateMap(entries);
      this.composer = new TangliengimHangulIme.Composer({
        shouldAutocorrectEToYe: (reading) => {
          const key = normalizeText(TangliengimHangulIme.normalizeReadingBase(reading));
          return Boolean(this.candidatesByReading.get(key)?.length);
        },
      });
      this.activeCandidates = [];
      this.activeCandidateIndex = 0;
      this.renderedCandidateContext = null;
      this.unresolvedCandidateContext = null;
      this.internalUpdate = false;
      this.rememberedHanriReadings = [];
      this.rememberedHangulReadings = [];
      this.rememberedTextSnapshot = normalizeApostrophes(control.value || "");
      // The last text syncRememberedReadings() was given, and that text normalised.
      this.syncedText = null;
      this.syncedSnapshot = null;
      this.nativeComposition = null;
      this.nativeCompositionActive = false;
      this.externalCompositionActive = false;
      this.normalizationContainer = normalizationContainer;
      this.normalizationSession = normalizationContainer ? createSimplifiedNormalizationSession(
        dictionaryIndex?.simplifiedNormalization || createSimplifiedNormalizationIndex(entries)
      ) : null;

      this.handleKeydown = this.handleKeydown.bind(this);
      this.handleBeforeInput = this.handleBeforeInput.bind(this);
      this.handleInput = this.handleInput.bind(this);
      this.handleCursorChange = this.handleCursorChange.bind(this);
      this.handleCompositionStart = this.handleCompositionStart.bind(this);
      this.handleCompositionUpdate = this.handleCompositionUpdate.bind(this);
      this.handleCompositionEnd = this.handleCompositionEnd.bind(this);
      this.handleDocumentPointerDown = this.handleDocumentPointerDown.bind(this);

      control.addEventListener("keydown", this.handleKeydown);
      control.addEventListener("beforeinput", this.handleBeforeInput);
      control.addEventListener("input", this.handleInput);
      control.addEventListener("focus", () => {
        this.preferences.reload().then(() => this.renderCandidates());
      });
      control.addEventListener("click", this.handleCursorChange);
      control.addEventListener("keyup", this.handleCursorChange);
      document.addEventListener("pointerdown", this.handleDocumentPointerDown);
      if (this.recomposeNativeKoreanInput || this.normalizationSession) {
        control.addEventListener("compositionstart", this.handleCompositionStart);
        control.addEventListener("compositionupdate", this.handleCompositionUpdate);
        control.addEventListener("compositionend", this.handleCompositionEnd);
      }
      this.renderCandidates();
    }

    isEnabled() {
      return Boolean(this.enabled());
    }

    setEntries(entries, dictionaryIndex = null) {
      this.preferences.setActiveIds((entries || []).filter(entry => entry.active !== false).map(sourceEntryId));
      this.dictionaryIndex = dictionaryIndex;
      this.candidatesByReading = dictionaryIndex?.candidatesByReading || buildReadingCandidateMap(entries || []);
      if (this.normalizationSession) {
        this.normalizationSession = createSimplifiedNormalizationSession(
          dictionaryIndex?.simplifiedNormalization || createSimplifiedNormalizationIndex(entries)
        );
        this.renderNormalizationSuggestions(true);
      }
      this.renderCandidates();
    }

    setEnabled() {
      this.syncComposerFromControl();
      if (!this.isEnabled()) this.unresolvedCandidateContext = null;
      this.renderCandidates();
    }

    clear() {
      this.composer.setText("", 0);
      this.updateControlFromComposer();
      this.control.focus();
    }

    syncRememberedReadings(nextText = this.control.value) {
      // The Lomari and tone marks ask about the same text again at every character.
      if (nextText === this.syncedText && this.rememberedTextSnapshot === this.syncedSnapshot) return;
      const current = normalizeApostrophes(nextText || "");
      this.syncedText = nextText;
      this.syncedSnapshot = current;
      const previous = this.rememberedTextSnapshot;
      if (current === previous) return;
      if (!this.rememberedHanriReadings.length && !this.rememberedHangulReadings.length) {
        this.rememberedTextSnapshot = current;
        return;
      }

      let prefix = 0;
      while (prefix < previous.length && prefix < current.length && previous[prefix] === current[prefix]) {
        prefix += 1;
      }
      let suffix = 0;
      while (
        suffix < previous.length - prefix &&
        suffix < current.length - prefix &&
        previous[previous.length - 1 - suffix] === current[current.length - 1 - suffix]
      ) {
        suffix += 1;
      }

      const previousChangeEnd = previous.length - suffix;
      const currentChangeEnd = current.length - suffix;
      const offset = currentChangeEnd - previousChangeEnd;
      const updateSpans = (spans, textKey) => {
        const updated = [];
        for (const span of spans) {
          let start = span.start;
          let end = span.end;
          if (end <= prefix) {
            // The edit follows this remembered span.
          } else if (start >= previousChangeEnd) {
            start += offset;
            end += offset;
          } else {
            continue;
          }
          if (current.slice(start, end) !== span[textKey]) continue;
          updated.push({ ...span, start, end });
        }
        return updated;
      };
      this.rememberedHanriReadings = updateSpans(this.rememberedHanriReadings, "hanri");
      this.rememberedHangulReadings = updateSpans(this.rememberedHangulReadings, "hangul");
      this.rememberedTextSnapshot = current;
    }

    syncRememberedHanriReadings(nextText = this.control.value) {
      this.syncRememberedReadings(nextText);
    }

    rememberHanriReading(start, entry, text = this.composer.text()) {
      const hanri = String(entry?.hanri || "");
      const reading = String(entry?.reading || "");
      if (!hanri || !reading) return;
      this.syncRememberedReadings(text);
      const end = start + hanri.length;
      if (text.slice(start, end) !== hanri) return;
      this.rememberedHanriReadings = this.rememberedHanriReadings.filter(
        (span) => span.end <= start || span.start >= end
      );
      this.rememberedHanriReadings.push({ start, end, hanri, reading, entry });
      this.rememberedHanriReadings.sort((left, right) => left.start - right.start || left.end - right.end);
      this.rememberedTextSnapshot = text;
    }

    rememberHangulReading(start, end, reading, entry, text = this.composer.text(), explicit = false) {
      const hangul = text.slice(start, end);
      const normalizedReading = TangliengimHangulIme.normalizeReadingToneKey(String(reading || ""));
      if (!hangul || !normalizedReading || TangliengimHangulIme.normalizeReadingBase(normalizedReading) !== hangul) return;
      this.syncRememberedReadings(text);
      this.rememberedHangulReadings = this.rememberedHangulReadings.filter(
        (span) => span.end <= start || span.start >= end
      );
      this.rememberedHangulReadings.push({
        start,
        end,
        hangul,
        reading: normalizedReading,
        entry: entry || {
          hanri: hangul,
          reading: normalizedReading,
          readingBase: hangul,
          kind: "hangul_override",
        },
        explicit: Boolean(explicit),
      });
      this.rememberedHangulReadings.sort((left, right) => left.start - right.start || left.end - right.end);
      this.rememberedTextSnapshot = text;
    }

    findRememberedHanriEntry(text, index) {
      this.syncRememberedReadings(text);
      const span = this.rememberedHanriReadings.find(
        (item) => item.start === index && text.slice(item.start, item.end) === item.hanri
      );
      return span?.entry || null;
    }

    nextRememberedHanriStart(text, index) {
      this.syncRememberedReadings(text);
      return this.rememberedHanriReadings.find((span) => span.start > index)?.start ?? text.length;
    }

    getRememberedHanriReadings(text = this.control.value) {
      this.syncRememberedReadings(text);
      return this.rememberedHanriReadings.map(({ start, end, hanri, reading, entry }) => ({
        start,
        end,
        hanri,
        reading,
        autoSandhi: Boolean(entry?.autoSandhi),
        ...(sourceEntryId(entry || {}) ? { entryId: sourceEntryId(entry) } : {}),
      }));
    }

    findRememberedHangulEntryAt(text, index) {
      this.syncRememberedReadings(text);
      const span = this.rememberedHangulReadings.find(
        (item) => item.start === index && text.slice(item.start, item.end) === item.hangul
      );
      // Remembered Hangul carries the user's displayed tones, not a fresh citation reading.
      return span ? { entry: span.entry, end: span.end, preserveTones: true } : null;
    }

    nextRememberedHangulStart(text, index) {
      this.syncRememberedReadings(text);
      return this.rememberedHangulReadings.find((span) => span.start > index)?.start ?? text.length;
    }

    getRememberedHangulReadings(text = this.control.value) {
      this.syncRememberedReadings(text);
      return this.rememberedHangulReadings.map(({ start, end, hangul, reading, explicit, entry }) => ({
        start,
        end,
        hangul,
        reading,
        explicit: Boolean(explicit),
        ...(sourceEntryId(entry || {}) ? {
          entryId: sourceEntryId(entry), autoSandhi: Boolean(entry?.autoSandhi),
        } : {}),
      }));
    }

    getHangulToneReadingsForDisplay(text = this.control.value) {
      const remembered = this.getRememberedHangulReadings(text);
      const tonesByStart = new Map();
      let index = 0;

      while (index < text.length) {
        const inferred = this.dictionaryIndex?.findHangulOverrideAt(text, index);
        if (inferred?.entry) {
          const aligned = toneOverlaySpansFromReading(
            inferred.entry.reading || inferred.entry.readingBase,
            text,
            index
          );
          if (aligned?.end > index) {
            for (const span of aligned.spans) {
              if (!tonesByStart.has(span.start)) tonesByStart.set(span.start, span);
            }
            index = aligned.end;
            continue;
          }
        }

        const unit = readingUnitAt(text, index);
        index = unit?.end ?? index + 1;
      }

      for (const span of remembered) {
        const aligned = toneOverlaySpansFromReading(span.reading, text, span.start);
        if (!aligned || aligned.end > span.end) continue;
        for (const toneSpan of aligned.spans) tonesByStart.set(toneSpan.start, toneSpan);
      }

      return [...tonesByStart.values()].sort((left, right) => left.start - right.start);
    }

    previousHangulUnit(text, cursor) {
      let index = 0;
      let previous = null;
      while (index < cursor) {
        const unit = readingUnitAt(text, index);
        if (!unit) break;
        const toneEnd = readingUnitToneEnd(text, unit);
        if (toneEnd > cursor) break;
        if (unit.canCarryTone) previous = { ...unit, start: index, toneEnd };
        else previous = null;
        index = toneEnd;
      }
      return previous?.toneEnd === cursor ? previous : null;
    }

    applyHiddenTone(char) {
      const digit = inputToneDigit(char);
      if (!digit) return false;
      if (this.toneInputStyle === "digits") {
        this.composer.insertLiteral(digit);
        return true;
      }
      if (this.toneInputStyle === "symbols") {
        this.composer.commit();
        const text = this.composer.text();
        const unit = this.previousHangulUnit(text, this.composer.displayCursorPos());
        if (unit) {
          if (unit.toneEnd > unit.end) {
            this.composer.output = `${text.slice(0, unit.end)}${text.slice(unit.toneEnd)}`;
            this.composer.cursorPos = unit.end;
          }
          this.composer.addTone(digit);
        } else this.composer.insertLiteral(digit);
        return true;
      }
      this.composer.commit();
      const text = this.composer.text();
      const cursor = this.composer.displayCursorPos();
      const unit = this.previousHangulUnit(text, cursor);
      if (!unit) return false;
      this.rememberHangulReading(
        unit.start,
        unit.end,
        `${unit.text}${digit}`,
        null,
        text,
        true
      );
      return true;
    }

    removePreviousHiddenTone() {
      this.composer.commit();
      const text = this.composer.text();
      const cursor = this.composer.displayCursorPos();
      const unit = this.previousHangulUnit(text, cursor);
      if (!unit) return false;
      const index = this.rememberedHangulReadings.findIndex(
        (span) => span.explicit && span.start === unit.start && span.end === unit.end
      );
      if (index < 0) return false;
      this.rememberedHangulReadings.splice(index, 1);
      this.rememberedTextSnapshot = text;
      return true;
    }

    insertText(text) {
      this.autocorrection = null;
      this.syncComposerFromControl();
      this.replaceSelectionBeforeImeKey();
      for (const char of [...normalizeApostrophes(text)]) {
        if (!this.applyHiddenTone(char)) this.composer.processChar(char);
      }
      this.updateControlFromComposer();
      this.control.focus();
    }

    backspace() {
      if (this.undoAutocorrection()) return;
      this.syncComposerFromControl();
      this.replaceSelectionBeforeImeKey();
      if (!this.removePreviousHiddenTone()) this.composer.backspace();
      this.updateControlFromComposer();
      this.control.focus();
    }

    syncComposerFromControl() {
      const text = this.composer.text();
      const normalizedValue = normalizeApostrophes(this.control.value);
      if (normalizedValue !== this.control.value) {
        this.control.value = normalizedValue;
      }
      const cursor = this.control.selectionStart ?? this.control.value.length;
      const selectionEnd = this.control.selectionEnd ?? cursor;

      if (normalizedValue !== text || cursor !== selectionEnd) {
        this.composer.setText(normalizedValue, cursor);
        return;
      }

      if (cursor !== this.composer.displayCursorPos()) {
        this.composer.commit();
        this.composer.cursorPos = TangliengimHangulIme.normalizeAtomicSelection(
          this.composer.output,
          cursor,
          cursor
        )[0];
        this.composer.keyHistory = [];
      }
    }

    normalizeControlSelection() {
      const start = this.control.selectionStart ?? this.control.value.length;
      const end = this.control.selectionEnd ?? start;
      const [normalizedStart, normalizedEnd] = TangliengimHangulIme.normalizeAtomicSelection(
        this.control.value,
        start,
        end
      );
      if (normalizedStart !== start || normalizedEnd !== end) {
        this.control.setSelectionRange(normalizedStart, normalizedEnd);
      }
      return [normalizedStart, normalizedEnd];
    }

    replaceSelectionBeforeImeKey() {
      const [start, end] = this.normalizeControlSelection();
      if (start === end) return start;
      const next = `${this.control.value.slice(0, start)}${this.control.value.slice(end)}`;
      this.composer.setText(next, start);
      return start;
    }

    updateControlFromComposer({ allowCandidateMenu = true } = {}) {
      const nextText = this.composer.text();
      this.syncRememberedReadings(nextText);
      this.internalUpdate = true;
      this.control.value = nextText;
      const cursor = this.composer.displayCursorPos();
      this.control.setSelectionRange(cursor, cursor);
      this.internalUpdate = false;
      this.forgetSparedText();
      this.unresolvedCandidateContext = allowCandidateMenu ? this.candidateContextKey() : null;
      this.renderNormalizationSuggestions();
      this.onUpdate();
      this.renderCandidates();
    }

    shouldHandleKey(event) {
      if (!this.isEnabled()) return false;
      if (this.externalCompositionActive || event.keyCode === 229) return false;
      if (event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return false;
      if (event.key.length === 1) return true;
      if (this.activeCandidates.length && ["ArrowUp", "ArrowDown", "Tab", "Escape"].includes(event.key)) return true;
      return ["Backspace", "ArrowLeft", "ArrowRight", "Home", "End", "Enter"].includes(event.key);
    }

    // What the control holds, so that an autocorrection can be taken back to it.
    typingState() {
      this.syncRememberedReadings(this.control.value);
      const cursor = this.control.selectionStart ?? this.control.value.length;
      return {
        text: this.control.value,
        cursor,
        selectionEnd: this.control.selectionEnd ?? cursor,
        hanri: this.rememberedHanriReadings.map(span => ({ ...span })),
        hangul: this.rememberedHangulReadings.map(span => ({ ...span })),
      };
    }

    // Put typed text back with its remembered readings, and reopen its menu. It is not
    // autocorrected again until it changes (docs/ime-autocorrect-plan.md, 3.7).
    restoreTyping(state) {
      this.autocorrection = null;
      this.composer.setText(state.text, state.cursor);
      this.rememberedHanriReadings = state.hanri.map(span => ({ ...span }));
      this.rememberedHangulReadings = state.hangul.map(span => ({ ...span }));
      this.rememberedTextSnapshot = normalizeApostrophes(state.text);
      this.sparedText = this.composer.text();
      this.candidateSelectionExplicit = false;
      this.updateControlFromComposer();
    }

    forgetSparedText() {
      if (this.sparedText !== null && this.control.value !== this.sparedText) this.sparedText = null;
    }

    // Backspace straight after an autocorrection restores what was typed. False if there is
    // none, or the text or cursor has since changed.
    undoAutocorrection(pending = this.autocorrection) {
      this.autocorrection = null;
      if (!pending || !this.isEnabled() || this.control.value !== pending.after.text ||
        this.control.selectionStart !== pending.after.cursor ||
        this.control.selectionEnd !== pending.after.cursor) return false;
      this.restoreTyping(pending.before);
      this.control.focus();
      return true;
    }

    handleKeydown(event) {
      // Only the next key can take an autocorrection back. A modifier alone is not a key, and a
      // phone's keyboard reports 229 here and its real input through beforeinput.
      const autocorrection = this.autocorrection;
      if (event.keyCode !== 229 && !["Shift", "Control", "Alt", "Meta"].includes(event.key)) {
        this.autocorrection = null;
      }
      if (!this.shouldHandleKey(event)) return;
      if (event.key === "Backspace" && this.undoAutocorrection(autocorrection)) {
        event.preventDefault();
        return;
      }
      // Moving the caret over a selection (or extending it with Shift) is the browser's job; the
      // composer path below would delete the selected text first.
      if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) {
        const [selectionStart, selectionEnd] = this.normalizeControlSelection();
        if (event.shiftKey || selectionStart !== selectionEnd) return;
      }
      let dismissAfterNavigation = false;

      if (this.activeCandidates.length) {
        if (event.key === "Escape") {
          event.preventDefault();
          this.dismissCandidates();
          return;
        }
        if (event.key === "ArrowRight") {
          this.dismissCandidates();
          dismissAfterNavigation = true;
        }
        if (["ArrowUp", "ArrowDown", "Tab"].includes(event.key)) {
          event.preventDefault();
          const backwards = event.key === "ArrowUp" || (event.key === "Tab" && event.shiftKey);
          this.setCandidateIndex(this.activeCandidateIndex + (backwards ? -1 : 1), true);
          return;
        }
        if (event.key === "Enter") {
          event.preventDefault();
          this.applyCandidate(this.activeCandidates[this.activeCandidateIndex], this.candidateSelectionExplicit);
          return;
        }
      }

      if (event.key === "Enter" && this.enterBehavior !== "newline") {
        this.renderCandidates();
        return;
      }

      event.preventDefault();
      this.candidateSelectionExplicit = false;
      this.syncComposerFromControl();
      this.replaceSelectionBeforeImeKey();

      if (event.key === "Backspace") {
        if (!this.removePreviousHiddenTone()) this.composer.backspace();
      } else if (event.key === "ArrowLeft") {
        this.composer.moveLeft();
      } else if (event.key === "ArrowRight") {
        this.composer.moveRight();
      } else if (event.key === "Home") {
        this.composer.commit();
        this.composer.cursorPos = 0;
        this.composer.keyHistory = [];
      } else if (event.key === "End") {
        this.composer.commit();
        this.composer.cursorPos = this.composer.output.length;
        this.composer.keyHistory = [];
      } else if (event.key === "Enter") {
        this.composer.insertLiteral("\n");
      } else if (event.key.length === 1) {
        if (!this.applyHiddenTone(event.key)) this.composer.processChar(event.key);
      }

      const allowCandidateMenu = !["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key);
      this.updateControlFromComposer({ allowCandidateMenu });
      if (dismissAfterNavigation) this.dismissCandidates();
    }

    handleBeforeInput(event) {
      if (this.internalUpdate) return;
      this.candidateSelectionExplicit = false;
      if (
        this.recomposeNativeKoreanInput &&
        this.nativeCompositionActive &&
        event.inputType === "insertText" &&
        event.data &&
        TangliengimHangulIme.containsNativeKoreanInput(event.data)
      ) {
        const vowel = TangliengimHangulIme.nativeStandaloneVowelAt(event.data);
        if (vowel?.length === event.data.length && vowel.inputs.length) {
          this.nativeComposition.inputData.push(event.data);
        }
        return;
      }
      const autocorrection = this.autocorrection;
      this.autocorrection = null;
      if (!this.isEnabled() || this.externalCompositionActive || event.isComposing || !event.cancelable) return;

      if (event.inputType === "deleteContentBackward" && this.undoAutocorrection(autocorrection)) {
        event.preventDefault();
        return;
      }

      if (event.inputType === "insertText" && event.data) {
        event.preventDefault();
        this.syncComposerFromControl();
        this.replaceSelectionBeforeImeKey();
        const inputText = event.data;
        if (
          this.recomposeNativeKoreanInput &&
          TangliengimHangulIme.containsNativeKoreanInput(inputText)
        ) {
          this.processNativeKoreanInputAtCursor(inputText);
        } else {
          const normalizedInput = TangliengimHangulIme.normalizeDisallowedFinalInputText(inputText);
          for (const char of [...normalizedInput]) {
            if (!this.applyHiddenTone(char)) this.composer.processChar(char);
          }
        }
        this.updateControlFromComposer();
      } else if (event.inputType === "deleteContentBackward") {
        event.preventDefault();
        this.syncComposerFromControl();
        this.replaceSelectionBeforeImeKey();
        if (!this.removePreviousHiddenTone()) this.composer.backspace();
        this.updateControlFromComposer();
      } else if (event.inputType === "insertLineBreak" || event.inputType === "insertParagraph") {
        if (this.enterBehavior !== "newline") return;
        event.preventDefault();
        this.syncComposerFromControl();
        this.replaceSelectionBeforeImeKey();
        this.composer.insertLiteral("\n");
        this.updateControlFromComposer();
      }
    }

    handleInput(event) {
      if (this.internalUpdate) return;
      this.autocorrection = null;
      this.forgetSparedText();
      this.candidateSelectionExplicit = false;
      if (this.nativeCompositionActive || this.externalCompositionActive || event?.isComposing) return;
      const imeEnabled = this.isEnabled();
      const normalizeInput = (value) => {
        const apostrophesNormalized = normalizeApostrophes(value);
        return imeEnabled
          ? TangliengimHangulIme.normalizeDisallowedFinalInputText(apostrophesNormalized)
          : apostrophesNormalized;
      };
      const normalizedValue = normalizeInput(this.control.value);
      if (normalizedValue !== this.control.value) {
        const start = normalizeInput(this.control.value.slice(0, this.control.selectionStart ?? this.control.value.length)).length;
        const end = normalizeInput(this.control.value.slice(0, this.control.selectionEnd ?? this.control.value.length)).length;
        this.control.value = normalizedValue;
        this.control.setSelectionRange?.(start, end);
      }
      this.syncRememberedReadings(normalizedValue);
      if (imeEnabled) {
        this.composer.setText(normalizedValue, this.control.selectionStart ?? normalizedValue.length);
      }
      this.unresolvedCandidateContext = COMMITTED_INPUT_TYPES.has(event?.inputType)
        ? null
        : this.candidateContextKey();
      this.renderNormalizationSuggestions();
      this.onUpdate();
      this.renderCandidates();
    }

    handleCursorChange(event) {
      // Native preedit (including Pinyin apostrophes) must not be rewritten.
      if (this.externalCompositionActive || this.nativeCompositionActive ||
        event?.isComposing || event?.keyCode === 229) return;
      if (event?.type === "click") this.autocorrection = null;
      if (
        event?.type === "keyup" &&
        this.activeCandidates.length &&
        ["ArrowUp", "ArrowDown", "Tab"].includes(event.key)
      ) {
        return;
      }
      if (this.isEnabled()) {
        this.normalizeControlSelection();
        this.syncComposerFromControl();
      }
      const movedCaret = event?.type === "keyup" && ["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key);
      if (
        (event?.type === "click" || movedCaret) &&
        (this.activeCandidates.length || this.unresolvedCandidateContext)
      ) {
        this.dismissCandidates(false);
      }
    }

    handleDocumentPointerDown(event) {
      if (this.candidateContainer?.contains(event.target)) return;
      if (!this.activeCandidates.length && !this.unresolvedCandidateContext) return;
      this.dismissCandidates(false);
    }

    processNativeKoreanInput(text) {
      const input = String(text || "");
      let index = 0;
      while (index < input.length) {
        if (this.recomposeNativeKoreanInput) {
          const first = TangliengimHangulIme.nativeStandaloneVowelAt(input, index);
          const second = first && TangliengimHangulIme.nativeStandaloneVowelAt(input, index + first.length);
          if (first && second) {
            const inputs = TangliengimHangulIme.nativeStandaloneVowelInputs(first, second);
            if (TangliengimHangulIme.composeNativeVowelInputs(inputs)) {
              for (const vowel of inputs) this.composer.processNativeCompat(vowel);
              index += first.length + second.length;
              continue;
            }
          }
          if (first?.length > 1) {
            for (const vowel of first.inputs) this.composer.processNativeCompat(vowel);
            index += first.length;
            continue;
          }
        }
        const char = String.fromCodePoint(input.codePointAt(index));
        for (const unit of TangliengimHangulIme.nativeKoreanInputUnits(char)) {
          if (unit.compose) this.composer.processNativeCompat(unit.text);
          else if (!this.applyHiddenTone(unit.text)) this.composer.insertLiteral(unit.text);
        }
        index += char.length;
      }
    }

    processNativeKoreanInputAtCursor(text, replacedText = "") {
      let input = String(text || "");
      const replacedVowel = TangliengimHangulIme.nativeStandaloneVowelAt(replacedText);
      const priorFromReplacement = replacedVowel?.length === replacedText.length ? replacedVowel : null;
      if (priorFromReplacement && input.startsWith(replacedText)) input = input.slice(replacedText.length);

      const currentText = this.composer.text();
      const cursor = this.composer.displayCursorPos();
      const priorFromText = !priorFromReplacement && cursor > 0
        ? TangliengimHangulIme.nativeStandaloneVowelAt(currentText, cursor - 1)
        : null;
      const prior = priorFromReplacement || priorFromText;
      const next = prior && TangliengimHangulIme.nativeStandaloneVowelAt(input);
      const inputs = prior && next
        ? TangliengimHangulIme.nativeStandaloneVowelInputs(prior, next)
        : [];
      if (prior && next && TangliengimHangulIme.composeNativeVowelInputs(inputs)) {
        const before = priorFromReplacement
          ? currentText.slice(0, cursor)
          : currentText.slice(0, cursor - prior.length);
        const after = priorFromReplacement
          ? currentText.slice(cursor)
          : currentText.slice(cursor);
        this.composer.setText(`${before}${after}`, before.length);
        for (const vowel of inputs) this.composer.processNativeCompat(vowel);
        this.processNativeKoreanInput(input.slice(next.length));
        return;
      }
      this.processNativeKoreanInput(input);
    }

    hasNativeInputSequence(text, sequence) {
      const actual = TangliengimHangulIme.nativeKoreanInputUnits(text)
        .filter((unit) => unit.compose)
        .map((unit) => unit.text);
      const expected = TangliengimHangulIme.nativeKoreanInputUnits(sequence)
        .filter((unit) => unit.compose)
        .map((unit) => unit.text);
      if (!expected.length) return String(text || "").includes(sequence);
      for (let start = 0; start <= actual.length - expected.length; start += 1) {
        if (expected.every((unit, offset) => actual[start + offset] === unit)) return true;
      }
      return false;
    }

    recoverNativeCompositionInput(inserted, compositionData, snapshot) {
      let recovered = inserted;
      const pending = snapshot.inputData || [];
      const previousText = snapshot.value.slice(Math.max(0, snapshot.start - 1), snapshot.start);
      const replacedText = snapshot.value.slice(snapshot.start, snapshot.end);
      const previousVowel = snapshot.start === snapshot.end
        ? TangliengimHangulIme.nativeStandaloneVowelAt(previousText)
        : null;
      const replacedVowel = TangliengimHangulIme.nativeStandaloneVowelAt(replacedText);
      const staleComposition = !recovered && (
        (previousVowel?.length === previousText.length && compositionData === previousText) ||
        (replacedVowel?.length === replacedText.length && compositionData === replacedText)
      );
      if (!recovered && compositionData && !staleComposition) {
        recovered = compositionData;
        if (previousVowel?.length === previousText.length && recovered.startsWith(previousText)) {
          recovered = recovered.slice(previousText.length);
        }
      }
      for (const input of pending) {
        if (!this.hasNativeInputSequence(recovered, input)) recovered += input;
      }
      return recovered;
    }

    handleCompositionStart() {
      this.externalCompositionActive = true;
      if (this.normalizationContainer) this.normalizationContainer.hidden = true;
      this.candidateSelectionExplicit = false;
      if (!this.recomposeNativeKoreanInput || !this.isEnabled()) return;
      this.syncComposerFromControl();
      this.nativeComposition = {
        value: normalizeApostrophes(this.control.value),
        start: this.control.selectionStart ?? this.control.value.length,
        end: this.control.selectionEnd ?? this.control.value.length,
        data: "",
        inputData: [],
      };
      this.nativeCompositionActive = true;
      this.control.classList.add("native-composition");
      this.control.parentElement?.classList.add("native-composition-active");
      this.activeCandidates = [];
      this.activeCandidateIndex = 0;
      this.unresolvedCandidateContext = null;
      this.candidateContainer?.replaceChildren();
      if (this.candidateContainer) this.candidateContainer.hidden = true;
      this.onCandidatesChanged(this);
    }

    handleCompositionUpdate(event) {
      if (!this.nativeCompositionActive || !this.nativeComposition) return;
      this.nativeComposition.data = normalizeApostrophes(event.data || "");
    }

    handleCompositionEnd(event) {
      this.externalCompositionActive = false;
      if (!this.nativeCompositionActive || !this.nativeComposition) {
        if (this.normalizationSession) {
          this.handleInput({ inputType: "insertFromComposition" });
          this.renderNormalizationSuggestions(true);
        }
        return;
      }
      const snapshot = this.nativeComposition;
      const current = normalizeApostrophes(this.control.value);
      this.nativeCompositionActive = false;
      this.nativeComposition = null;
      this.control.classList.remove("native-composition");
      this.control.parentElement?.classList.remove("native-composition-active");

      const prefix = snapshot.value.slice(0, snapshot.start);
      const suffix = snapshot.value.slice(snapshot.end);
      let inserted = "";
      if (current.startsWith(prefix) && current.endsWith(suffix)) {
        inserted = current.slice(prefix.length, current.length - suffix.length || current.length);
      } else {
        let start = 0;
        while (start < snapshot.value.length && start < current.length && snapshot.value[start] === current[start]) {
          start += 1;
        }
        let suffixLength = 0;
        while (
          suffixLength < snapshot.value.length - start &&
          suffixLength < current.length - start &&
          snapshot.value[snapshot.value.length - 1 - suffixLength] === current[current.length - 1 - suffixLength]
        ) {
          suffixLength += 1;
        }
        snapshot.start = start;
        snapshot.end = snapshot.value.length - suffixLength;
        inserted = current.slice(start, current.length - suffixLength);
      }

      const compositionData = normalizeApostrophes(event.data || snapshot.data || "");
      inserted = this.recoverNativeCompositionInput(inserted, compositionData, snapshot);
      if (!TangliengimHangulIme.containsNativeKoreanInput(inserted) && !TangliengimHangulIme.containsNativeKoreanInput(compositionData)) {
        this.handleInput();
        return;
      }

      const base = `${snapshot.value.slice(0, snapshot.start)}${snapshot.value.slice(snapshot.end)}`;
      this.syncRememberedReadings(base);
      this.composer.setText(base, snapshot.start);
      this.processNativeKoreanInputAtCursor(inserted, snapshot.value.slice(snapshot.start, snapshot.end));
      this.updateControlFromComposer();
    }

    renderNormalizationSuggestions(force = false) {
      if (!this.normalizationSession) return;
      if (this.externalCompositionActive) {
        this.normalizationContainer.hidden = true;
        return;
      }
      const changed = this.normalizationSession.update(this.control.value);
      if (!changed && !force) {
        this.normalizationContainer.hidden = !this.normalizationSession.matches.length;
        return;
      }
      this.normalizationContainer.replaceChildren();
      for (const match of this.normalizationSession.matches) {
        const row = document.createElement("p");
        row.className = "normalization-suggestion";
        row.append(document.createTextNode("Did you mean "));
        match.targets.forEach((target, index) => {
          if (index) row.append(document.createTextNode(" or "));
          const button = document.createElement("button");
          button.type = "button";
          button.className = "normalization-target";
          button.setAttribute("aria-label", `Replace ${match.source} with ${target.hanri}`);
          button.append(displayTextNode(target.hanri));
          button.addEventListener("click", () => this.acceptNormalizationSuggestion(match, target));
          row.append(button);
        });
        row.append(document.createTextNode("?"));
        this.normalizationContainer.append(row);
      }
      this.normalizationContainer.hidden = !this.normalizationSession.matches.length;
    }

    acceptNormalizationSuggestion(match, target) {
      const session = this.normalizationSession;
      const text = this.control.value;
      if (this.externalCompositionActive || !session?.matches.includes(match) ||
        !match.targets.includes(target) || session.text !== text ||
        text.slice(match.start, match.end) !== match.source) return false;
      this.control.focus();
      this.control.setSelectionRange(match.start, match.end);
      this.internalUpdate = true;
      try {
        // Native insertion preserves the browser's undo stack where supported.
        if (typeof document.execCommand === "function") document.execCommand("insertText", false, target.hanri);
        if (this.control.value === text) {
          this.control.setRangeText(target.hanri, match.start, match.end, "end");
        }
      } finally {
        this.internalUpdate = false;
      }
      const end = match.start + target.hanri.length;
      this.control.setSelectionRange(end, end);
      this.syncRememberedReadings(this.control.value);
      this.composer.setText(this.control.value, end);
      this.renderNormalizationSuggestions();
      this.dismissCandidates(false);
      this.onUpdate();
      return true;
    }

    activeCandidateRange() {
      if (!this.isEnabled()) return null;
      const text = this.control.value;
      const cursor = this.control.selectionStart ?? text.length;
      const selectionEnd = this.control.selectionEnd ?? cursor;
      if (cursor !== selectionEnd) {
        const segment = text.slice(cursor, selectionEnd);
        if (!segment || ![...segment].every(isImeCandidateChar)) return null;
        return { text, start: cursor, end: selectionEnd, segment };
      }

      let start = cursor;
      while (start > 0 && isImeCandidateChar(text[start - 1])) start -= 1;
      if (start === cursor) return null;
      return { text, start, end: cursor, segment: text.slice(start, cursor) };
    }

    typedCandidateForm(start, end) {
      const text = this.control.value;
      this.syncRememberedReadings(text);
      let output = "";
      let index = start;
      while (index < end) {
        const remembered = this.rememberedHangulReadings.find(
          (span) => span.explicit && span.start === index && span.end <= end
        );
        if (remembered) {
          output += remembered.reading;
          index = remembered.end;
          continue;
        }
        const unit = readingUnitAt(text, index);
        if (!unit || unit.end > end) {
          output += text[index];
          index += 1;
          continue;
        }
        output += unit.text;
        index = unit.end;
      }
      return output;
    }

    // The syllables at the end of the range that no word has been chosen for yet. Hanri and
    // chosen Hangul words end the stretch; hidden typed tones do not.
    phraseStretch(range) {
      const { text } = range;
      this.syncRememberedReadings(text);
      const chosen = [
        ...this.rememberedHanriReadings,
        ...this.rememberedHangulReadings.filter((span) => !span.explicit),
      ];
      let units = [];
      for (let index = range.start; index < range.end;) {
        const word = chosen.find((span) => span.start <= index && index < span.end);
        const unit = word ? null : readingUnitAt(text, index);
        if (!unit?.canCarryTone || unit.end > range.end) {
          units = [];
          index = word?.end ?? unit?.end ?? index + 1;
          continue;
        }
        const end = unit.end < range.end && isToneMark(text[unit.end]) ? unit.end + 1 : unit.end;
        units.push({ start: index, end });
        index = end;
      }
      return units;
    }

    // One candidate that converts the whole stretch into words, or null. topSuffix is the first
    // of the ordinary candidates, which convert only the end of the range. typoLayout null
    // keeps corrections out of the phrase.
    findPhraseCandidate(range, topSuffix, typoLayout = this.typoLayout) {
      const units = this.phraseStretch(range);
      if (units.length < 2 || units.length > PHRASE_SYLLABLE_LIMIT) return null;
      const typedUnits = units.map(({ start, end }) =>
        TangliengimHangulIme.normalizeNativeCandidateInput(this.typedCandidateForm(start, end)));
      const lookup = phraseSpanLookup(this.candidatesByReading, typedUnits, typoLayout);
      const result = phraseForRun(typedUnits, lookup, topSuffix?.convertedSyllables || 0);
      if (!result) return null;

      const segments = result.segments.map(({ startUnit, endUnit, entry, correction }) => {
        let { start } = units[startUnit];
        const { end } = units[endUnit - 1];
        const hangul = !entry || ["hangul_override", "hangul_plain"].includes(entry.kind);
        let output = range.text.slice(start, end);
        if (entry) {
          output = hangul
            ? TangliengimHangulIme.normalizeReadingBase(entry.reading || entry.hanri)
            : entry.hanri;
          start = candidateReplacementStart(range.text, start, output);
        }
        // An unconverted syllable reads as typed, not as lookup normalised it.
        const reading = entry ? entry.reading : this.typedCandidateForm(start, end);
        return { start, end, entry, hangul, output, reading, ...(correction ? { correction: true } : {}) };
      });
      return {
        entry: {
          hanri: segments.map((segment) => segment.output).join(""),
          // The tones as they will be read, joined as typed: a menu never shows a space the
          // user did not enter.
          reading: phraseSurfaceReading(segments, range.text.slice(range.end)),
          kind: "phrase",
          generatedCandidate: true,
        },
        segments,
        start: segments[0].start,
        end: range.end,
        length: range.end - segments[0].start,
      };
    }

    // Twin vowels (Haru, 2026-11-30): the longest ending that is a word once ㅚ/ㅞ or ㅣ/ㅢ are
    // swapped adds its words after every word spelled as typed, even when it is longer. As with
    // words spelled as typed, the menu holds the longest match, so a twin word is never shorter
    // than the typed one (lastStart). They are marked `twin`, which keeps learning from lifting
    // them above the typed spelling. With no word spelled as typed, the typed Hangul follows them.
    findTwinCandidates(range, chars, starts, afterApostrophe, typedMatched, lastStart = chars.length - 1) {
      const longestKey = longestReadingKey(this.candidatesByReading);
      for (let index = firstLookupEnding(chars, longestKey); index <= Math.min(lastStart, chars.length - 1); index += 1) {
        const suffix = chars.slice(index).join("");
        if ([...suffix].some(isHanriChar)) continue;
        const start = starts[index];
        const typedForm = typedSandhiToTaipei(TangliengimHangulIme.normalizeNativeCandidateInput(
          this.typedCandidateForm(start, range.end)
        ));
        // Swapping vowels keeps the length of the lookup key.
        if (normalizeText(TangliengimHangulIme.normalizeReadingBase(typedForm)).length > longestKey) continue;
        const directly = normalizeApostrophes(range.text.slice(0, start)).endsWith("’");
        const lookupKey = adaptiveLookupKey((directly ? "’" : "") +
          typedSandhiToTaipei(this.typedCandidateForm(start, range.end)));
        const twins = [];
        for (const twin of twinForms(typedForm)) {
          const key = normalizeText(TangliengimHangulIme.normalizeReadingBase(twin.form));
          const entries = this.candidatesByReading.get(key);
          if (!entries?.length) continue;
          const words = twinWordsFitTones(twin.form, filterCandidateEntries(twin.form, entries));
          for (const entry of afterApostrophe ? hangulEntriesAfterApostrophe(words, directly) : words) {
            const replacement = ["hangul_override", "hangul_plain"].includes(entry.kind)
              ? TangliengimHangulIme.normalizeReadingBase(entry.reading || entry.hanri)
              : entry.hanri;
            twins.push({
              entry,
              twin: true,
              lookupKey,
              start: candidateReplacementStart(range.text, start, replacement),
              end: range.end,
              length: suffix.length,
              convertedSyllables: syllableCount(suffix),
            });
          }
        }
        if (!twins.length) continue;
        if (!typedMatched) {
          const readingBase = TangliengimHangulIme.normalizeReadingBase(
            TangliengimHangulIme.normalizeNativeCandidateInput(suffix));
          twins.push({
            entry: { hanri: readingBase || suffix, reading: typedForm, readingBase, kind: "hangul_plain", generatedCandidate: true },
            start,
            end: range.end,
            length: suffix.length,
          });
        }
        return twins;
      }
      return [];
    }

    // Autocorrect (docs/ime-autocorrect-plan.md, 3.3): the longest ending of the typed run, of
    // two or more syllables, that is one typing slip from a word. Like a twin word it is never
    // shorter than the longest ending spelled as typed, which starts at lastStart. The run goes
    // back past a typed ’, which may itself be the slip. A word already chosen in Hangul is
    // left alone. The candidates are marked `correction`, and `certain` when they are one word.
    findCorrectionCandidates(range, lastStart = range.end) {
      const none = { candidates: [], typedHangul: null };
      if (!typoNeighbours(this.typoLayout)) return none;
      const { text, end } = range;
      let runStart = range.start;
      if (this.control.selectionStart === this.control.selectionEnd) {
        while (runStart > 0 && (isImeCandidateChar(text[runStart - 1]) ||
          normalizeApostrophes(text[runStart - 1]) === "’")) runStart -= 1;
      }
      this.syncRememberedReadings(text);
      for (const span of this.rememberedHangulReadings) {
        if (!span.explicit && span.start < end) runStart = Math.max(runStart, Math.min(span.end, end));
      }
      const index = typoIndexFor(this.candidatesByReading);
      for (let start = runStart; start < end && start <= lastStart;) {
        const at = start;
        start = readingUnitAt(text, at)?.end ?? at + 1;
        if (isToneMark(text[at])) continue;
        // Longer than any word's keystrokes, even counting a tone mark after every one.
        if (end - at > index.maxLength * 2) continue;
        const suffix = text.slice(at, end);
        if (syllableCount(suffix) < CORRECTION_MIN_SYLLABLES) break;
        if ([...suffix].some(isHanriChar)) continue;
        const typed = this.typedCandidateForm(at, end);
        const typedForm = typedSandhiToTaipei(TangliengimHangulIme.normalizeNativeCandidateInput(typed));
        // Words spelled as typed are not looked up across a ’, so a word that has one and is
        // spelled right is caught here: it is the longest ending spelled as typed.
        if (/['’]/u.test(suffix) && index.has(typedForm)) break;
        const matched = typoWordsFor(typedForm, this.typoLayout, index);
        const before = text.slice(0, at);
        const directly = normalizeApostrophes(before).endsWith("’");
        const words = followsApostrophe(this.precedingText() + before)
          ? hangulEntriesAfterApostrophe(matched, directly)
          : [...matched];
        if (!words.length) continue;
        const certain = isOneWord(words);
        const lookupKey = adaptiveLookupKey((directly ? "’" : "") + typedSandhiToTaipei(typed));
        const readingBase = TangliengimHangulIme.normalizeReadingBase(
          TangliengimHangulIme.normalizeNativeCandidateInput(suffix));
        return {
          candidates: words.map(entry => {
            const replacement = ["hangul_override", "hangul_plain"].includes(entry.kind)
              ? TangliengimHangulIme.normalizeReadingBase(entry.reading || entry.hanri)
              : entry.hanri;
            return {
              entry,
              correction: true,
              certain,
              lookupKey,
              start: candidateReplacementStart(text, at, replacement),
              end,
              length: suffix.length,
              convertedSyllables: syllableCount(suffix),
            };
          }),
          typedHangul: {
            entry: { hanri: readingBase || suffix, reading: typedForm, readingBase, kind: "hangul_plain", generatedCandidate: true },
            start: at,
            end,
            length: suffix.length,
          },
        };
      }
      return none;
    }

    findCandidates() {
      const range = this.activeCandidateRange();
      if (!range) return [];

      const chars = [...range.segment];
      const starts = [];
      let offset = range.start;
      for (const char of chars) {
        starts.push(offset);
        offset += char.length;
      }

      const afterApostrophe = followsApostrophe(this.precedingText() + range.text.slice(0, range.end));
      const found = [];
      // Where the longest ending spelled as typed starts; twin words start there or earlier.
      let typedStart = chars.length;
      for (let index = firstLookupEnding(chars, longestReadingKey(this.candidatesByReading)); index < chars.length; index += 1) {
        const suffix = chars.slice(index).join("");
        const normalizedSuffix = TangliengimHangulIme.normalizeNativeCandidateInput(suffix);
        const readingBase = TangliengimHangulIme.normalizeReadingBase(normalizedSuffix);
        const key = normalizeText(readingBase);
        const entries = this.candidatesByReading.get(key);
        if (!entries?.length) continue;
        const start = starts[index];
        // A typed non-final open 4 is Singapore's form of Taipei's 1; lookup reads it as 1.
        const typedForm = typedSandhiToTaipei(TangliengimHangulIme.normalizeNativeCandidateInput(
          this.typedCandidateForm(start, range.end)
        ));
        const typedEntries = filterCandidateEntries(typedForm, entries);
        // Only an apostrophe in this text can be taken over by an apostrophe form, so one the
        // app already holds never gets a second ’ written after it.
        const directly = normalizeApostrophes(range.text.slice(0, start)).endsWith("’");
        const filteredEntries = afterApostrophe
          ? hangulEntriesAfterApostrophe(typedEntries, directly)
          : typedEntries;
        const exactHangulOverride = filteredEntries.some(
          (entry) => entry.kind === "hangul_override" &&
            TangliengimHangulIme.normalizeReadingToneKey(entry.reading) ===
              TangliengimHangulIme.normalizeReadingToneKey(typedForm)
        );
        for (const entry of filteredEntries) {
          const replacement = ["hangul_override", "hangul_plain"].includes(entry.kind)
            ? TangliengimHangulIme.normalizeReadingBase(entry.reading || entry.hanri)
            : entry.hanri;
          found.push({
            entry,
            // A choice made after ’ is learned apart from the same syllables typed without it.
            lookupKey: adaptiveLookupKey((directly ? "’" : "") +
              typedSandhiToTaipei(this.typedCandidateForm(start, range.end))),
            start: candidateReplacementStart(range.text, start, replacement),
            end: range.end,
            length: suffix.length,
            convertedSyllables: syllableCount(suffix),
          });
        }
        if (!exactHangulOverride && ![...suffix].some(isHanriChar)) {
          found.push({
            entry: {
              hanri: key ? readingBase : suffix,
              reading: typedForm,
              readingBase,
              kind: "hangul_plain",
              generatedCandidate: true,
            },
            start,
            end: range.end,
            length: suffix.length,
          });
        }
        if (found.length) {
          typedStart = index;
          break;
        }
      }
      // Where that ending starts in the text. A tone typed before it belongs to the syllable
      // before, so a correction of the same syllables still counts as no shorter.
      const typedFrom = typedStart < chars.length
        ? starts[typedStart] + (isToneMark(chars[typedStart]) ? chars[typedStart].length : 0)
        : range.end;
      found.push(...this.findTwinCandidates(range, chars, starts, afterApostrophe, found.length > 0, typedStart));
      // Text a Backspace restored is not autocorrected again: its corrections are offered, but
      // never first, and its phrase uses none.
      const spared = this.sparedText !== null && this.sparedText === this.control.value;
      const corrections = this.findCorrectionCandidates(range, typedFrom);
      found.push(...corrections.candidates.map(candidate =>
        spared ? { ...candidate, certain: false } : candidate));

      const seen = new Set();
      const uniqueCandidates = found
        .filter(({ entry }) => {
          const key = `${entry.hanri}\u0000${entry.reading}`;
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        });
      // A choice that covers more of the typed text comes first (Haru, 2026-12-01): a longer
      // twin-vowel word or certain correction goes above shorter words spelled as typed. At the
      // same length the order is as typed, twin, correction. Uncertain corrections follow all
      // of those, whatever their length. The typed Hangul stays last.
      const generated = candidate => Boolean(candidate.entry.generatedCandidate);
      const uncertain = candidate => Boolean(candidate.correction && !candidate.certain);
      const staticCandidates = uniqueCandidates.sort((left, right) =>
          Number(generated(left)) - Number(generated(right)) ||
          Number(uncertain(left)) - Number(uncertain(right)) ||
          (generated(left) || uncertain(left) ? 0 : right.length - left.length)
        );
      // The menu's top word spelled as typed: a twin or corrected word is not one.
      const topTyped = staticCandidates.find(candidate =>
        !candidate.twin && !candidate.correction && !generated(candidate));
      const typedKey = staticCandidates.find(candidate => !candidate.correction && candidate.lookupKey)?.lookupKey;
      // What was typed stays a choice for a correction's span. When a correction would come
      // first, it is one tap away: second after a certain one, and first, so Space keeps it,
      // before uncertain ones. Otherwise it heads the typed Hangul at the end.
      const { typedHangul } = corrections;
      if (staticCandidates.some(candidate => candidate.correction)) {
        const [top] = staticCandidates;
        const at = staticCandidates.findIndex(candidate => candidate.entry.kind === "hangul_plain" &&
          candidate.start === typedHangul.start && candidate.end === typedHangul.end);
        if (top.correction) {
          const [plain] = at < 0 ? [typedHangul] : staticCandidates.splice(at, 1);
          staticCandidates.splice(top.certain ? 1 : 0, 0, plain);
        } else if (at < 0 && typedHangul.start < typedFrom) {
          // Longer than any ending spelled as typed, so no ordinary choice keeps all of it.
          const first = staticCandidates.findIndex(generated);
          staticCandidates.splice(first < 0 ? staticCandidates.length : first, 0, typedHangul);
        }
      }
      const ranked = this.preferences.rank(staticCandidates,
        typedKey || staticCandidates.find(candidate => candidate.lookupKey)?.lookupKey || "");
      // Corrections are learned among themselves, under what was typed for them.
      const slots = ranked.flatMap((candidate, slot) => (candidate.correction ? [slot] : []));
      if (slots.length > 1) {
        const own = staticCandidates.filter(candidate => candidate.correction);
        this.preferences.rank(own, own[0].lookupKey).forEach((candidate, i) => { ranked[slots[i]] = candidate; });
      }
      // The phrase goes above the ordinary candidates, which learning orders as before.
      // A phrase must convert more than the menu's top word spelled as typed.
      const phrase = afterApostrophe ? null
        : this.findPhraseCandidate(range, topTyped, spared ? null : this.typoLayout);
      const shown = (phrase ? [phrase, ...ranked] : ranked).slice(0, this.candidateLimit);
      return this.withTypedSandhiDialect(range, shown);
    }

    // The menu shows its readings in the sandhi the typed run is written in (Haru, 2026-12-01):
    // a run with only Singapore open sandhi marks (겅ˊᄌᆤˊ웨ˉ) stays Singapore, while one that
    // is Taipei, has no sandhi marks, or mixes the two (겅ˆᄌᆤˊ웨ˉ) shows the stored Taipei
    // readings. Lookup reads the run as Taipei either way. A Singapore menu gives its candidates
    // `dialect` and a `displayReading`, which is what the menu shows and a Hangul choice keeps.
    withTypedSandhiDialect(range, candidates) {
      const typed = TangliengimHangulIme.normalizeNativeCandidateInput(
        this.typedCandidateForm(range.start, range.end));
      if (typedSandhiDialect(typed) !== "singapore") return candidates;
      return candidates.map(candidate => ({
        ...candidate,
        dialect: "singapore",
        displayReading: readingInSandhiDialect(candidate.entry.reading, "singapore"),
      }));
    }

    renderCandidates() {
      if (!this.candidateContainer) return;
      const previousContext = this.renderedCandidateContext;
      const previousSelection = this.activeCandidates[this.activeCandidateIndex];
      this.candidateContainer.replaceChildren();

      if (!this.isEnabled()) {
        this.activeCandidates = [];
        this.candidateSelectionExplicit = false;
        this.renderedCandidateContext = null;
        this.candidateContainer.hidden = true;
        this.onCandidatesChanged(this);
        return;
      }

      const context = this.candidateContextKey();
      if (previousContext !== context) this.candidateSelectionExplicit = false;
      if (this.unresolvedCandidateContext !== context) {
        this.activeCandidates = [];
        this.candidateSelectionExplicit = false;
        this.activeCandidateIndex = 0;
        this.renderedCandidateContext = context;
        this.candidateContainer.hidden = true;
        this.onCandidatesChanged(this);
        return;
      }

      this.activeCandidates = this.findCandidates();
      this.activeCandidateIndex = 0;
      this.renderedCandidateContext = context;
      const range = this.activeCandidates[0];
      if (range && previousContext === context && previousSelection) {
        const selected = this.activeCandidates.findIndex(
          ({ entry, start, end }) => start === previousSelection.start && end === previousSelection.end &&
            sameCandidateRecord(entry, previousSelection.entry)
        );
        if (selected >= 0) this.activeCandidateIndex = selected;
        else this.candidateSelectionExplicit = false;
      } else if (range) {
        const remembered = this.rememberedHangulReadings.find(
          (span) => span.start === range.start && span.end === range.end
        );
        if (remembered && !remembered.explicit) {
          const selected = this.activeCandidates.findIndex(
            ({ entry, start, end }) => start === range.start && end === range.end &&
              sameCandidateRecord(entry, remembered.entry)
          );
          if (selected >= 0) this.activeCandidateIndex = selected;
        }
      }
      this.candidateContainer.hidden = !this.activeCandidates.length;
      if (!this.activeCandidates.length) {
        this.candidateSelectionExplicit = false;
        this.onCandidatesChanged(this);
        return;
      }

      for (const [index, candidate] of this.activeCandidates.entries()) {
        const button = document.createElement("button");
        button.type = "button";
        button.tabIndex = -1;
        // A correction's reading line (a Hangul word's own text) shows the right spelling.
        button.className = [
          "ime-candidate",
          candidate.entry.kind === "phrase" && "ime-candidate-phrase",
          isAutocorrection(candidate) && "ime-candidate-correction",
        ].filter(Boolean).join(" ");
        button.setAttribute("role", "option");
        button.setAttribute("aria-selected", String(index === this.activeCandidateIndex));
        button.classList.toggle("selected", index === this.activeCandidateIndex);

        const number = document.createElement("span");
        number.className = "candidate-number";
        number.textContent = String(index + 1);

        const hanri = document.createElement("span");
        hanri.className = "candidate-hanri";
        if (["hangul_override", "hangul_plain"].includes(candidate.entry.kind)) {
          hanri.classList.add("candidate-hangul");
          hanri.append(renderToneMarkedReading(candidateReading(candidate)));
        } else {
          hanri.append(...choiceTextParts(candidate.entry.hanri));
        }

        const reading = document.createElement("span");
        reading.className = "candidate-reading";
        if (!["hangul_override", "hangul_plain"].includes(candidate.entry.kind)) {
          reading.append(renderToneMarkedReading(candidateReading(candidate)));
        }

        button.append(number, hanri);
        if (!["hangul_override", "hangul_plain"].includes(candidate.entry.kind)) {
          button.append(reading);
        }
        button.addEventListener("mousedown", (event) => event.preventDefault());
        button.addEventListener("mouseenter", () => this.setCandidateIndex(index));
        button.addEventListener("click", () => this.applyCandidate(candidate, true));
        this.candidateContainer.append(button);
      }
      this.onCandidatesChanged(this);
    }

    candidateContextKey() {
      return `${this.control.value}\u0000${this.control.selectionStart ?? 0}\u0000${this.control.selectionEnd ?? 0}`;
    }

    dismissCandidates(refocus = true) {
      this.candidateSelectionExplicit = false;
      this.unresolvedCandidateContext = null;
      this.activeCandidates = [];
      this.activeCandidateIndex = 0;
      this.renderedCandidateContext = this.candidateContextKey();
      this.candidateContainer?.replaceChildren();
      if (this.candidateContainer) this.candidateContainer.hidden = true;
      this.onCandidatesChanged(this);
      if (refocus) this.control.focus();
    }

    setCandidateIndex(index, explicit = false) {
      if (!this.activeCandidates.length) return;
      if (explicit) this.candidateSelectionExplicit = true;
      this.activeCandidateIndex = (index + this.activeCandidates.length) % this.activeCandidates.length;
      for (const [candidateIndex, button] of [...this.candidateContainer.children].entries()) {
        const selected = candidateIndex === this.activeCandidateIndex;
        button.classList.toggle("selected", selected);
        button.setAttribute("aria-selected", String(selected));
        if (selected && typeof button.scrollIntoView === "function") {
          button.scrollIntoView({ block: "nearest" });
        }
      }
    }

    applyCandidate(candidate, explicit = false) {
      if (!candidate || !this.activeCandidates.includes(candidate)) return;
      if (this.applyingCandidate) return;
      this.applyingCandidate = true;
      try {
        this.commitCandidateSelection(candidate, explicit);
      } finally {
        this.applyingCandidate = false;
      }
    }

    commitCandidateSelection(candidate, explicit) {
      // A correction taken without choosing it (Enter here, Space or Enter on Android) is an
      // autocorrection, which the next Backspace takes back. One tapped or picked is a choice.
      const before = !explicit && isAutocorrection(candidate) ? this.typingState() : null;
      this.autocorrection = null;
      this.writeCandidate(candidate, explicit);
      if (before) {
        this.autocorrection = {
          before,
          after: { text: this.control.value, cursor: this.control.selectionStart },
        };
      }
    }

    writeCandidate(candidate, explicit) {
      if (explicit && this.canLearn() && !candidate.entry.generatedCandidate) {
        this.preferences.record(candidate.lookupKey, sourceEntryId(candidate.entry));
      }
      if (candidate.entry.kind === "phrase") {
        // Not recorded above: a phrase teaches nothing about its words (decision D4).
        this.commitPhrase(candidate);
        return;
      }
      const text = this.control.value;
      const isHangul = ["hangul_override", "hangul_plain"].includes(candidate.entry.kind);
      const replacement = isHangul
        ? TangliengimHangulIme.normalizeReadingBase(candidate.entry.reading || candidate.entry.hanri)
        : candidate.entry.hanri;
      const next = `${text.slice(0, candidate.start)}${replacement}${text.slice(candidate.end)}`;
      this.syncRememberedReadings(next);
      this.composer.setText(next, candidate.start + replacement.length);
      if (isHangul) {
        this.rememberHangulReading(
          candidate.start,
          candidate.start + replacement.length,
          candidateReading(candidate) || replacement,
          candidate.entry.kind === "hangul_plain" ? null : candidate.entry,
          next,
          false
        );
      } else {
        this.rememberHanriReading(candidate.start, candidate.entry, next);
      }
      this.updateControlFromComposer({ allowCandidateMenu: false });
      this.dismissCandidates();
    }

    // Write every word of a phrase at once, remembering each word's reading as if it had been
    // chosen alone.
    commitPhrase(candidate) {
      this.syncRememberedReadings(this.control.value);
      // Typed tones on syllables that stay as typed must survive the rewrite around them.
      const typedTones = candidate.segments.filter((segment) => !segment.entry).flatMap((segment) =>
        this.rememberedHangulReadings
          .filter((span) => span.explicit && span.start >= segment.start && span.end <= segment.end)
          .map((span) => ({ ...span, segment, offset: span.start - segment.start })));
      let next = this.control.value;
      // Right to left, so the earlier offsets stay valid.
      for (const segment of [...candidate.segments].reverse()) {
        next = `${next.slice(0, segment.start)}${segment.output}${next.slice(segment.end)}`;
      }
      const placed = new Map();
      let shift = 0;
      for (const segment of candidate.segments) {
        placed.set(segment, segment.start + shift);
        shift += segment.output.length - (segment.end - segment.start);
      }
      this.syncRememberedReadings(next);
      this.composer.setText(next, candidate.end + shift);
      for (const segment of candidate.segments) {
        if (!segment.entry) continue;
        const start = placed.get(segment);
        if (segment.hangul) {
          this.rememberHangulReading(
            start, start + segment.output.length,
            readingInSandhiDialect(segment.entry.reading || segment.output, candidate.dialect),
            segment.entry, next, false
          );
        } else {
          this.rememberHanriReading(start, segment.entry, next);
        }
      }
      for (const tone of typedTones) {
        const start = placed.get(tone.segment) + tone.offset;
        this.rememberHangulReading(start, start + tone.hangul.length, tone.reading, tone.entry, next, true);
      }
      this.updateControlFromComposer({ allowCandidateMenu: false });
      this.dismissCandidates();
    }
  }

  function createTextImeController(options) {
    return new TextImeController(options);
  }

  return {
    PHRASE_SYLLABLE_LIMIT,
    TYPO_LAYOUTS,
    typoNeighbours,
    slipVariants,
    createTypoIndex,
    typoIndexFor,
    typoWordsFor,
    twinForms,
    followsApostrophe,
    phraseForRun,
    phraseSpanLookup,
    phraseSurfaceReading,
    segmentReadingRun,
    TAIPEI_SANDHI: Object.freeze({
      open: OPEN_TAIPEI_SANDHI,
      checked: CHECKED_TAIPEI_SANDHI,
      checkedFinals: CHECKED_FINAL_JAMO,
    }),
    MAX_SELECTION_COUNT,
    PREFERENCE_STORAGE_KEY,
    adaptiveLookupKey,
    adaptiveScore,
    createCandidatePreferences,
    sanitizeCandidatePreferences,
    buildReadingCandidateMap,
    compareCanonicalEntries,
    rankEntries,
    rankingLookupKey,
    citationToTaipeiSandhiTone,
    citationReadingToTaipeiSandhi,
    createCandidatePopupPositioner,
    createDictionaryIndex,
    createSimplifiedNormalizationIndex,
    createSimplifiedNormalizationSession,
    createTextImeController,
    displayTextNode,
    headwordUnitAt,
    isToneMark,
    isCheckedFinalUnit,
    normalizeEnglishSearch,
    normalizeApostrophes,
    normalizeLomariSearchAliases,
    normalizeText,
    queryVariants,
    readingUnitAt,
    readingUnitToneEnd,
    renderInlineUpperToneReading,
    renderRubyOverlayMarks,
    renderToneOverlayMarks,
    renderToneMarkedReading,
    searchableEntry,
    stripLegacyInlineToneMarks,
    singaporeTone1AudioReplacement,
    tonesByBasePosition,
    typedSandhiToTaipei,
    taipeiSandhiToSingapore,
    typedSandhiDialect,
    readingInSandhiDialect,
    typedTonesAreCompatibleWithEntry,
  };
})();

window.TangliengimImeCore = TangliengimImeCore;

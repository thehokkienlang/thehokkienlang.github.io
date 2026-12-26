(() => {
  "use strict";
  const DATA_URL = "/public/data/hokkien-hanri-dict.json";
  const RUNTIME_URL = "/public/data/hokkien-hanri-dict-runtime.json";
  // Filled with content hashes by tools/build_site.py; unbuilt checkouts revalidate.
  const DATA_VERSIONS = {};
  async function fetchDictionaryJson(url) {
    const version = DATA_VERSIONS[url];
    const response = await (version ? fetch(`${url}?v=${version}`) : fetch(url, { cache: "no-cache" }));
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.json();
  }
  const LIMIT = 2000;
  const ImeCore = window.TangliengimImeCore;
  const phoneticCore = window.TangliengimPhoneticOutput;
  const webAudio = window.TangliengimWebAudio;
  const spacing = window.TliSandhiSpacing;
  const patterns = window.TliSentencePatterns;
  const textLink = window.TliTextLink;
  const siteText = window.TliSiteLanguage?.text || (value => value);
  // {direction, text}: swapping turns the translation into the source, so the two belong together.
  const DRAFT_KEY = "tli-translator-draft"; // shared/web-access-gate.js forgets it on locking

  const translator = document.querySelector("#translator");
  const englishPane = document.querySelector("#englishPane");
  const hokkienPane = document.querySelector("#hokkienPane");
  const englishText = document.querySelector("#englishText");
  const hokkienText = document.querySelector("#hokkienText");
  const candidates = document.querySelector("#hokkienCandidates");
  const hokkienWrap = document.querySelector(".hokkien-input-wrap");
  const toneOverlay = document.querySelector("#hokkienToneOverlay");
  const lomariPreview = document.querySelector("#lomariPreview");
  const keyboardToggle = document.querySelector("#hangulKeyboardToggle");
  const englishRole = document.querySelector("#englishRole");
  const hokkienRole = document.querySelector("#hokkienRole");
  const alternatives = document.querySelector("#alternatives");
  const alternativeList = document.querySelector("#alternativeList");
  const audioButton = document.querySelector("#listenHokkien");
  const toast = document.querySelector("#toast");

  const state = {
    direction: "en-hok",
    entries: [],
    index: ImeCore.createDictionaryIndex([]),
    englishMap: new Map(),
    exactHanri: new Map(),
    exactReading: new Map(),
    maxEnglishWords: 1,
    unitRoman: new Map(), rawHangulAudio: new Map(), jamoLomari: new Map(), jamoAudio: new Map(),
  };

  function sourceText() {
    return state.direction === "en-hok" ? englishText.value : hokkienText.value;
  }

  // The source is kept for this tab; only the direction is written to the address.
  function keepSource() {
    const text = sourceText();
    const kept = textLink.saveDraft(DRAFT_KEY, text && JSON.stringify({ direction: state.direction, text }), text);
    const url = new URL(window.location.href);
    if ((url.searchParams.get("direction") || "en-hok") === state.direction) return kept;
    if (state.direction === "hok-en") url.searchParams.set("direction", state.direction);
    else url.searchParams.delete("direction");
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    textLink.clear(); // a link's text is in the language of the direction it came with
    return kept;
  }

  const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || "") || navigator.maxTouchPoints > 1;
  const popup = ImeCore.createCandidatePopupPositioner({ control: hokkienText, container: candidates, boundary: hokkienWrap, placement: "caret" });
  let translateTimer = 0;
  const ime = ImeCore.createTextImeController({
    control: hokkienText,
    candidateContainer: candidates,
    enabled: () => keyboardToggle.checked,
    onUpdate: () => {
      updateHokkienPresentation();
      updateCounts();
      if (state.direction === "hok-en") {
        keepSource();
        scheduleTranslation();
      }
    },
    onCandidatesChanged: popup.schedule,
    enterBehavior: "newline",
    recomposeNativeKoreanInput: isMobile,
  });

  function canonicalEntries(entries) {
    return entries.filter(entry => ImeCore.searchableEntry(entry) && !entry.autoSandhi && !entry.correctedFrom);
  }

  function addMap(map, key, entry) {
    if (!key) return;
    if (!map.has(key)) map.set(key, []);
    const values = map.get(key);
    if (!values.some(item => item.id === entry.id)) values.push(entry);
  }

  function displayHokkien(entry) {
    const hanri = ImeCore.stripLegacyInlineToneMarks(entry.hanri || "");
    if (entry.kind !== "hangul_override" && hanri) return hanri;
    return TangliengimHangulIme.normalizeReadingBase(entry.readingBase || entry.reading || hanri);
  }

  function firstEnglish(entry) {
    return String(entry.english || "").split(";").map(value => value.trim()).find(Boolean) || "";
  }

  const ENGLISH_DEFAULTS = {
    English: "U+82F1_U+8A9E_00", Hokkien: "U+95A9_U+5357_U+8A9E_00",
    Chinese: "U+4E2D_U+6587_00", Mandarin: "U+83EF_U+8A9E_00",
  };

  // Whether an entry only lists this meaning after others, or is a long compound (大鐵圍山 for "big").
  function isIndirect(entry, key) {
    const [first] = String(entry.english || "").split(";");
    return Number(ImeCore.normalizeEnglishSearch(first.trim()) !== key) + Number([...displayHokkien(entry)].length > 2);
  }

  // The entry for "hanri reading". A word the dictionary lacks (會使) is still written; its characters
  // supply the readings.
  function listedEntry(word, english = "") {
    const [hanri, reading] = word.split(" ");
    return state.byWord.get(word) || { id: `choice:${word}`, kind: "plain_hanri", hanri, reading, english, unlisted: true };
  }

  function buildTranslationIndexes(entries) {
    state.englishMap.clear(); state.exactHanri.clear(); state.exactReading.clear(); state.maxEnglishWords = 1;
    for (const entry of canonicalEntries(entries)) {
      const senses = String(entry.english || "").split(";").map(value => value.trim()).filter(Boolean);
      for (const sense of senses) {
        const key = ImeCore.normalizeEnglishSearch(sense);
        addMap(state.englishMap, key, entry);
        state.maxEnglishWords = Math.max(state.maxEnglishWords, sense.split(/\s+/).length);
      }
      const hanri = ImeCore.normalizeText(ImeCore.stripLegacyInlineToneMarks(entry.hanri || ""));
      const reading = ImeCore.normalizeText(TangliengimHangulIme.normalizeReadingBase(entry.readingBase || entry.reading || ""));
      addMap(state.exactHanri, hanri, entry); addMap(state.exactReading, reading, entry);
    }
    for (const map of [state.englishMap, state.exactHanri, state.exactReading]) {
      for (const [key, values] of map) map.set(key, ImeCore.rankEntries(values, key));
    }
    for (const [key, values] of state.englishMap) {
      state.englishMap.set(key, [...values].sort((a, b) => isIndirect(a, key) - isIndirect(b, key)));
    }
    // The everyday word leads (word-choices.js), even where the dictionary's meaning is worded differently.
    state.byWord = new Map(canonicalEntries(entries).map(entry => [`${displayHokkien(entry)} ${entry.reading}`, entry]));
    for (const [english, word] of Object.entries(window.TliWordChoices || {})) {
      const key = ImeCore.normalizeEnglishSearch(english), entry = listedEntry(word, english);
      state.englishMap.set(key, [entry, ...(state.englishMap.get(key) || []).filter(value => value.id !== entry.id)]);
    }
    // The everyday words for these two languages lead, ahead of other entries sharing the gloss.
    for (const [english, entryId] of Object.entries(ENGLISH_DEFAULTS)) {
      const key = ImeCore.normalizeEnglishSearch(english);
      const values = state.englishMap.get(key) || [];
      const preferred = values.filter(entry => (entry.raw?.entry_id || entry.id) === entryId);
      if (preferred.length) state.englishMap.set(key, [...preferred, ...values.filter(entry => !preferred.includes(entry))]);
    }
  }

  function exactEnglishMatches(text) {
    const key = ImeCore.normalizeEnglishSearch(text);
    return state.englishMap.get(key) || state.englishMap.get(`to ${key}`) || []; // 歕 is listed as "to blow"
  }
  // "eats", "dogs", "called" and "went" use the plain word; Hokkien words do not change their form.
  const IRREGULAR = { ...spacing.IRREGULAR_VERBS, men: "man", feet: "foot", teeth: "tooth" };
  function plainFormMatches(word) {
    const lower = word.toLowerCase(), stems = IRREGULAR[lower] ? [IRREGULAR[lower]] : [];
    const [, stem, ending] = /^([a-z]{2,}?)(ied|ies|es|s|ed|ing)$/u.exec(lower) || [];
    if (stem && ending.startsWith("ie")) stems.push(`${stem}y`, `${stem}ie`);
    else if (ending === "s" && !/[su]$/u.test(stem)) stems.push(stem);
    else if (stem && ending !== "s" && /[aeiouy]/u.test(stem)) stems.push(`${stem}e`, stem, stem.replace(/([^aeiou])\1$/u, "$1"));
    return stems.map(exactEnglishMatches).find(entries => entries.length) || [];
  }
  function exactHokkienMatches(text) {
    const key = ImeCore.normalizeText(text);
    return [...new Map([...(state.exactHanri.get(key) || []), ...(state.exactReading.get(key) || [])].map(entry => [entry.id, entry])).values()];
  }

  // "went home" and "wants to" are found under "go home" and "want to".
  function phraseForms(items) {
    const [first, ...others] = items.map(item => item.word), lower = first.toLowerCase();
    const plain = IRREGULAR[lower] || (/^go(?:es|ing)$/u.test(lower) ? "go" : lower.replace(/(?:ed|s)$/u, ""));
    return [first, plain].filter(Boolean).map(word => [word, ...others].join(" "));
  }

  /** The words from here that make the longest dictionary phrase, among words that stayed together. */
  function longestMatch(items, index) {
    let count = 1;
    while (count < Math.min(state.maxEnglishWords, 8) && items[index + count]?.at === items[index].at + count) count += 1;
    for (; count >= 1; count -= 1) {
      const phrases = count === 1 && items[index].forms || (count === 1 ? [items[index].word] : phraseForms(items.slice(index, index + count)));
      for (const phrase of phrases) {
        const exact = exactEnglishMatches(phrase), entries = exact.length || count > 1 ? exact : plainFormMatches(phrase);
        if (entries.length) return { entries, count };
      }
    }
    return null;
  }

  /** Translate one stretch of English words without punctuation, in Hokkien order. */
  function translateStretch(tokens, used) {
    const words = tokens.filter((token, index) => index % 2 === 0).flatMap((token, index) =>
      patterns.expand(token, tokens[index * 2 + 2]).map((word, part) => ({ word, gap: part ? " " : tokens[index * 2 - 1] || "" })));
    const roles = spacing.wordRoles(words.map(item => item.word));
    const items = patterns.arrange(words.map((item, at) => ({ ...item, lower: item.word.toLowerCase(), role: roles[at], at })));
    const output = [];
    let articleRole = ""; // "the" and "a" have no Hokkien word (Haru) but still start a new noun
    for (let index = 0; index < items.length;) {
      const item = items[index];
      // "Like to eat" is 佮意食 and "good to eat" is 好食, with no word for "to".
      if (item.lower === "to" && item.role === "M" && (/[VA]/u.test(items[index - 1]?.role || "") || /^like[sd]?$/u.test(items[index - 1]?.lower || "")) && items[index + 1]?.role === "V") { index += 1; continue; }
      const match = item.hokkien ? { entries: [listedEntry(item.hokkien)], count: 1 } : longestMatch(items, index);
      if (!match && /^(?:the|an?)$/u.test(item.lower) && index + 1 < items.length) { articleRole = item.role; index += 1; continue; }
      const last = items[index + (match?.count || 1) - 1], previous = items[index - 1];
      const text = match ? displayHokkien(match.entries[0]) : item.word;
      if (output.length) output.push({ text: /^’/u.test(text) ? "" : item.gap && previous?.at === item.at - 1 ? item.gap : " " });
      if (match) {
        output.push({
          text, word: true, placed: true, entry: match.entries[0], categories: match.entries[0].categories,
          firstRole: articleRole || item.role, role: last.role, firstWord: item.lower || "", lastWord: last.lower || "",
        });
        used.push(...match.entries);
      } else output.push({ text });
      articleRole = ""; index += match?.count || 1;
    }
    return output;
  }

  function translateEnglish(text) {
    const exact = exactEnglishMatches(text);
    if (exact.length) return { text: displayHokkien(exact[0]), pieces: [{ text: displayHokkien(exact[0]), entry: exact[0] }], alternatives: exact };
    // A number on its own before a word belongs to the sentence: "I have 2 dogs".
    const tokens = text.match(/(?<!\S)\d+(?=[^\S\r\n]+[A-Za-z])|[A-Za-z]+(?:[’'][A-Za-z]+)*|[^\S\r\n]+|[\r\n]+|[^\sA-Za-z]+/g) || [];
    const isGap = token => /^[^\S\r\n]+$/.test(token || "");
    const isWord = (token, index) => /^[A-Za-z]/.test(token || "") || (/^\d+$/.test(token || "") && isGap(tokens[index + 1]) && /^[A-Za-z]/.test(tokens[index + 2] || ""));
    const output = [], used = [];
    for (let index = 0; index < tokens.length;) {
      if (!isWord(tokens[index], index)) { output.push({ text: tokens[index++] }); continue; }
      let end = index + 1;
      while (isGap(tokens[end]) && isWord(tokens[end + 1], end + 1)) end += 2;
      output.push(...translateStretch(tokens.slice(index, end), used)); index = end;
    }
    return { text: spacing.joinPieces(output), pieces: output, alternatives: [...new Map(used.map(entry => [entry.id, entry])).values()].slice(0, 12) };
  }

  function translateHokkien(text) {
    const exact = exactHokkienMatches(text);
    if (exact.length) return { text: firstEnglish(exact[0]), alternatives: exact };
    const output = []; const used = [];
    for (let index = 0; index < text.length;) {
      const char = String.fromCodePoint(text.codePointAt(index));
      if (/\s/u.test(char)) { output.push(char); index += char.length; continue; }
      let entry = state.index.findHanriEntry(text, index);
      let end = entry ? index + entry.hanri.length : index;
      if (!entry) {
        const hangul = state.index.findHangulOverrideAt(text, index);
        entry = hangul?.entry || null; end = hangul?.end || index;
      }
      if (!entry) { output.push(char); index += char.length; continue; }
      const english = firstEnglish(entry);
      output.push(english || displayHokkien(entry)); used.push(entry); index = Math.max(end, index + char.length);
      if (index < text.length && !/^[\s\p{P}]/u.test(text.slice(index))) output.push(" ");
    }
    return { text: output.join("").replace(/\s+([,.!?;:])/g, "$1"), alternatives: [...new Map(used.map(entry => [entry.id, entry])).values()].slice(0, 12) };
  }

  function setHokkienText(value) {
    const text = String(value || "").slice(0, LIMIT);
    ime.composer.setText(text, text.length); ime.updateControlFromComposer({ allowCandidateMenu: false }); updateHokkienPresentation();
  }

  function performTranslation() {
    if (!state.entries.length) return;
    const source = state.direction === "en-hok" ? englishText.value : hokkienText.value;
    if (!source.trim()) {
      if (state.direction === "en-hok") setHokkienText(""); else englishText.value = "";
      renderAlternatives([]); updateCounts(); return;
    }
    const result = state.direction === "en-hok" ? translateEnglish(source) : translateHokkien(source);
    if (state.direction === "en-hok") { rememberChosenEntries(result); setHokkienText(result.text); } else englishText.value = result.text.slice(0, LIMIT);
    renderAlternatives(result.alternatives); updateCounts();
  }

  function scheduleTranslation() { clearTimeout(translateTimer); translateTimer = setTimeout(performTranslation, 280); }

  function renderAlternatives(entries) {
    alternativeList.replaceChildren(); alternatives.hidden = !entries.length;
    for (const [index, entry] of entries.slice(0, 12).entries()) {
      const button = document.createElement("button"); button.type = "button"; button.className = "alternative";
      if (index === 0) button.classList.add("selected");
      const headword = document.createElement("strong"); headword.textContent = displayHokkien(entry);
      const lomari = document.createElement("span"); lomari.className = "alternative-lomari"; lomari.textContent = entry.lomari || "";
      const meaning = document.createElement("span"); meaning.textContent = entry.english || "Meaning not yet recorded";
      button.append(headword, lomari, meaning);
      button.addEventListener("click", () => {
        alternativeList.querySelectorAll(".selected").forEach(node => node.classList.remove("selected")); button.classList.add("selected");
        if (state.direction === "en-hok") {
          const text = displayHokkien(entry); rememberChosenEntries({ text, pieces: [{ text, entry }] }); setHokkienText(text);
        } else englishText.value = firstEnglish(entry);
        updateCounts();
      });
      alternativeList.append(button);
    }
  }

  // The translation is plain text, and 上 alone reads 셩ˉ. Keep the entry chosen for each place, so that
  // its tone marks, Lomari and audio follow the word choice: "up" is 上 쥴ˉ, and "he" is 이ˉ, not ’이.
  let chosenText = "", chosenEntries = new Map();
  function rememberChosenEntries({ text, pieces }) {
    chosenText = text; chosenEntries = new Map(); let cursor = 0;
    for (const piece of pieces) {
      const start = piece.text.trim() ? text.indexOf(piece.text, cursor) : -1;
      if (start < 0) continue;
      cursor = start + piece.text.length;
      // 間 is 곙ˆ when it counts houses, which the dictionary does not list.
      if (piece.entry && (!piece.entry.unlisted || [...piece.text].length === 1)) chosenEntries.set(start, piece.entry);
    }
  }
  function chosenAt(text, index, isHangul) {
    const entry = text === chosenText ? chosenEntries.get(index) : null;
    return entry && (entry.kind === "hangul_override") === isHangul ? entry : null;
  }
  function findHanriEntry(text, index) {
    const found = ime.findRememberedHanriEntry(text, index) || state.index.findHanriEntry(text, index, ime.nextRememberedHanriStart(text, index));
    const chosen = chosenAt(text, index, false);
    // A longer dictionary word that the pieces make together (紅花) has its own reading.
    return chosen && !(found?.hanri.length > displayHokkien(chosen).length) ? chosen : found;
  }
  function findHangulOverrideAt(text, index) {
    const chosen = chosenAt(text, index, true);
    if (chosen) return { entry: chosen, end: index + displayHokkien(chosen).length };
    return ime.findRememberedHangulEntryAt(text, index) || state.index.findHangulOverrideAt(text, index, ime.nextRememberedHangulStart(text, index));
  }
  const lomariRenderer = phoneticCore.createRenderer({
    imeCore: ImeCore, findHanriEntry, findHangulOverride: reading => state.index.findHangulOverride(reading), findHangulOverrideAt,
    findRememberedHangulEntryAt: (text, index) => ime.findRememberedHangulEntryAt(text, index),
    findUnitRoman: unit => state.unitRoman.get(unit) || "", findJamoLomari: unit => state.jamoLomari.get(unit) || "",
    getSandhiMode: () => window.TliSandhiPreference.get(), // marks and Lomari follow the preference
  });
  const audioPlanner = phoneticCore.createAudioPlanner({
    imeCore: ImeCore, getSandhiMode: () => window.TliSandhiPreference.get(), findHanriEntry,
    findReadingEntry: reading => state.index.findReadingEntry(reading), findHangulOverrideAt,
    findRememberedHangulEntryAt: (text, index) => ime.findRememberedHangulEntryAt(text, index),
    findJamoAudio: unit => state.jamoAudio.get(unit), findRawHangulAudio: key => state.rawHangulAudio.get(key),
    normalizeReadingToneKey: TangliengimHangulIme.normalizeReadingToneKey,
  });
  const audioPlayer = webAudio.createPlayer();

  function updateToneOverlay() {
    const spans = new Map(ime.getHangulToneReadingsForDisplay(hokkienText.value).map(span => [span.start, span]));
    for (const span of lomariRenderer.resolvedHangulToneSpans(hokkienText.value)) spans.set(span.start, span);
    toneOverlay.replaceChildren(ImeCore.renderToneOverlayMarks(hokkienText.value, [...spans.values()], hokkienText));
    toneOverlay.style.width = `${hokkienText.clientWidth}px`; toneOverlay.style.height = `${hokkienText.clientHeight}px`;
    for (const anchor of toneOverlay.children) anchor.style.transform = `translate(${-hokkienText.scrollLeft}px, ${-hokkienText.scrollTop}px)`;
  }
  function updateHokkienPresentation() { lomariRenderer.renderPreview(lomariPreview, hokkienText.value); updateToneOverlay(); }
  window.TliSandhiPreference.onChange(() => updateHokkienPresentation());
  function updateCounts() { document.querySelector("#englishCount").textContent = `${englishText.value.length} / ${LIMIT}`; document.querySelector("#hokkienCount").textContent = `${hokkienText.value.length} / ${LIMIT}`; }
  function showToast(message) { toast.textContent = message; toast.classList.add("visible"); clearTimeout(showToast.timer); showToast.timer = setTimeout(() => toast.classList.remove("visible"), 1500); }
  async function copy(value) { await navigator.clipboard.writeText(value); showToast("Copied"); }

  async function playHokkien() {
    if (audioPlayer.isPlaying()) { audioPlayer.stop(); audioButton.classList.remove("playing"); return; }
    const plan = audioPlanner.plan(hokkienText.value); if (!plan.segments.length) { showToast("No audio available"); return; }
    audioButton.classList.add("playing"); try { await audioPlayer.play(plan.segments); } catch { showToast("Could not play audio"); } finally { audioButton.classList.remove("playing"); }
  }

  function updateDirection() {
    const reverse = state.direction === "hok-en"; translator.classList.toggle("reverse", reverse);
    englishRole.textContent = reverse ? "Translation" : "Source"; hokkienRole.textContent = reverse ? "Source" : "Translation";
    englishPane.classList.toggle("is-output", reverse);
    hokkienPane.classList.toggle("is-output", !reverse);
    englishText.readOnly = reverse;
    hokkienText.readOnly = !reverse;
    englishText.placeholder = reverse ? "" : "Enter English…";
    hokkienText.placeholder = reverse ? "輸入閩南語…" : "";
    keyboardToggle.disabled = !reverse;
    (reverse ? hokkienText : englishText).focus();
    // A link's text leaves the address once it is stored.
    if (keepSource()) textLink.clear();
    performTranslation();
  }

  function readDraft() {
    try {
      const draft = JSON.parse(textLink.readDraft(DRAFT_KEY) || "{}");
      return draft && typeof draft.text === "string" ? draft : {};
    } catch {
      return {};
    }
  }

  // Opens with a link's text; otherwise as this tab left it, unless the address asks for the other
  // direction.
  function openSource() {
    const asked = new URLSearchParams(window.location.search).get("direction");
    let text = textLink.read();
    state.direction = asked === "hok-en" ? "hok-en" : "en-hok";
    if (!text) {
      const draft = readDraft();
      const direction = draft.direction === "hok-en" ? "hok-en" : "en-hok";
      if (draft.text && (!asked || direction === state.direction)) { state.direction = direction; text = draft.text; }
    }
    if (state.direction === "hok-en") setHokkienText(text);
    else englishText.value = text.slice(0, LIMIT);
    updateCounts(); updateDirection();
  }

  async function copyLink() {
    const text = sourceText();
    if (!text.trim()) { showToast(siteText("No text to share")); return; }
    try {
      await navigator.clipboard.writeText(textLink.link(`/translate/${state.direction === "hok-en" ? "?direction=hok-en" : ""}`, text));
      showToast(siteText("Link copied"));
    } catch { showToast(siteText("Could not copy")); }
  }

  async function loadDictionary() {
    try {
      const [data, runtimeData] = await Promise.all([fetchDictionaryJson(DATA_URL), fetchDictionaryJson(RUNTIME_URL)]);
      const runtime = runtimeData.runtime || {}; state.entries = canonicalEntries(data.entries || []); state.index = ImeCore.createDictionaryIndex(data.entries || []);
      state.unitRoman = new Map(Object.entries(runtime.unitRoman || {})); state.rawHangulAudio = new Map(Object.entries(runtime.rawHangulAudio || {}));
      state.jamoLomari = new Map(Object.entries(runtime.jamoLomari || {})); state.jamoAudio = new Map(Object.entries(runtime.jamoAudio || {}));
      buildTranslationIndexes(state.entries); await ime.preferences.ready; ime.setEntries(state.index.entries, state.index);
      performTranslation();
    } catch (error) { showToast(`Dictionary unavailable: ${error.message}`); }
  }

  englishText.addEventListener("input", () => {
    englishText.value = englishText.value.slice(0, LIMIT);
    updateCounts();
    if (state.direction === "en-hok") {
      keepSource();
      scheduleTranslation();
    }
  });
  hokkienText.addEventListener("scroll", updateToneOverlay);
  document.querySelector("#swapDirection").addEventListener("click", () => { state.direction = state.direction === "en-hok" ? "hok-en" : "en-hok"; updateDirection(); });
  document.querySelector("#clearEnglish").addEventListener("click", () => {
    englishText.value = "";
    updateCounts();
    if (state.direction === "en-hok") { keepSource(); performTranslation(); }
  });
  document.querySelector("#clearHokkien").addEventListener("click", () => { ime.clear(); updateCounts(); if (state.direction === "hok-en") performTranslation(); });
  document.querySelector("#copyEnglish").addEventListener("click", () => copy(englishText.value).catch(() => showToast("Could not copy")));
  document.querySelector("#copyHokkien").addEventListener("click", () => copy(hokkienText.value).catch(() => showToast("Could not copy")));
  document.querySelector("#copyLinkButton").addEventListener("click", copyLink);
  audioButton.addEventListener("click", playHokkien);
  keyboardToggle.addEventListener("change", () => {
    ime.setEnabled();
    hokkienText.focus();
  });
  window.TliShiftShortcut.bind(hokkienText, () => keyboardToggle.click());
  window.TliShiftShortcut.bind(keyboardToggle, () => keyboardToggle.click());
  new ResizeObserver(updateToneOverlay).observe(hokkienText);
  openSource(); textLink.onLink(openSource); loadDictionary();
})();

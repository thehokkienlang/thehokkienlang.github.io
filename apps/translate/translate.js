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

  function syncShareableUrl() {
    const url = new URL(window.location.href);
    const text = sourceText();
    if (text) url.searchParams.set("text", text);
    else url.searchParams.delete("text");
    if (state.direction === "hok-en") url.searchParams.set("direction", state.direction);
    else url.searchParams.delete("direction");
    window.history.replaceState(window.history.state, "", url);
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
        syncShareableUrl();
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
    const byWord = new Map(canonicalEntries(entries).map(entry => [`${displayHokkien(entry)} ${entry.reading}`, entry]));
    for (const [english, word] of Object.entries(window.TliWordChoices || {})) {
      const key = ImeCore.normalizeEnglishSearch(english), [hanri, reading] = word.split(" ");
      // A word the dictionary lacks (會使) is still written; its characters supply the readings.
      const entry = byWord.get(word) || { id: `choice:${word}`, kind: "plain_hanri", hanri, reading, english, unlisted: true };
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
  const IRREGULAR = Object.fromEntries(`went:go gone:go came:come took:take taken:take gave:give given:give saw:see seen:see
    said:say told:tell knew:know known:know thought:think felt:feel found:find got:get left:leave made:make did:do done:do
    ate:eat eaten:eat drank:drink slept:sleep bought:buy sold:sell brought:bring kept:keep held:hold heard:hear ran:run sat:sit
    stood:stand wrote:write written:write spoke:speak spent:spend sent:send paid:pay lost:lose met:meet wore:wear grew:grow
    fell:fall flew:fly sang:sing swam:swim broke:break chose:choose forgot:forget won:win caught:catch taught:teach built:build
    began:begin became:become been:be being:be having:have men:man feet:foot teeth:tooth`.split(/\s+/u).map(pair => pair.split(":")));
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

  // "is", "am" or "are" before a quality (spacing.linkToQuality), with the token its Hokkien ends before.
  function linkToQualityAt(tokens, index) {
    const isWord = token => /^[A-Za-z]/.test(token || ""), isGap = token => /^[^\S\r\n]+$/.test(token || "");
    let start = index, end = index;
    while (isGap(tokens[start - 1]) && isWord(tokens[start - 2])) start -= 2;
    while (isGap(tokens[end + 1]) && isWord(tokens[end + 2])) end += 2;
    const link = spacing.linkToQuality(tokens.slice(start, end + 1).filter(isWord), (index - start) / 2);
    return link && { text: link.text, end: index + link.words * 2 - 1 };
  }

  function translateEnglish(text) {
    const exact = exactEnglishMatches(text);
    if (exact.length) return { text: displayHokkien(exact[0]), pieces: [{ text: displayHokkien(exact[0]), entry: exact[0] }], alternatives: exact };
    const tokens = text.match(/[A-Za-z]+(?:[’'][A-Za-z]+)*|\s+|[^\sA-Za-z]+/g) || [];
    const output = []; const used = [];
    let silent = ""; // English that has no Hokkien word but still shows the roles of its neighbours
    for (let index = 0; index < tokens.length;) {
      if (!/^[A-Za-z]/.test(tokens[index])) { output.push({ text: tokens[index++] }); continue; }
      const link = linkToQualityAt(tokens, index);
      if (link && !link.text) { silent = tokens.slice(index, link.end + 1).join(""); index = link.end + 1; continue; }
      if (link) {
        output.push({ text: link.text, word: true, source: tokens.slice(index, link.end).join("") });
        used.push(...exactHokkienMatches(link.text).slice(0, 1)); index = link.end; continue;
      }
      let match = null;
      for (let words = Math.min(state.maxEnglishWords, 8); words >= 1; words -= 1) {
        let cursor = index, count = 0, end = index;
        while (cursor < tokens.length && count < words) {
          if (!/^[A-Za-z]/.test(tokens[cursor])) break;
          count += 1; end = cursor + 1; cursor += 1;
          if (count < words) {
            if (cursor >= tokens.length || !/^\s+$/.test(tokens[cursor])) break;
            cursor += 1; end = cursor;
          }
        }
        if (count !== words) continue;
        const phrase = tokens.slice(index, end).join("");
        let entries = exactEnglishMatches(phrase);
        if (!entries.length && words === 1) entries = plainFormMatches(phrase);
        if (entries.length) { match = { entries, end }; break; }
      }
      if (!match && /^(?:the|an?)$/iu.test(tokens[index]) && /^[^\S\n]+$/u.test(tokens[index + 1] || "") && /^[a-z]/iu.test(tokens[index + 2] || "")) {
        silent += tokens.slice(index, index + 2).join(""); index += 2; continue; // no Hokkien word (Haru)
      }
      if (!match) { output.push({ text: tokens[index++] }); silent = ""; continue; }
      const [entry] = match.entries;
      output.push({ text: displayHokkien(entry), word: true, source: silent + tokens.slice(index, match.end).join(""), categories: entry.categories, entry });
      used.push(...match.entries); index = match.end; silent = "";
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
  // its tone marks, Lomari and audio follow the word choice ("up" is 上 쥴ˉ).
  let chosenText = "", chosenEntries = new Map();
  function rememberChosenEntries({ text, pieces }) {
    chosenText = text; chosenEntries = new Map(); let cursor = 0;
    for (const piece of pieces) {
      const start = piece.text.trim() ? text.indexOf(piece.text, cursor) : -1;
      if (start < 0) continue;
      cursor = start + piece.text.length;
      if (piece.entry && !piece.entry.unlisted && piece.entry.kind !== "hangul_override") chosenEntries.set(start, piece.entry);
    }
  }
  function findHanriEntry(text, index) {
    const found = ime.findRememberedHanriEntry(text, index) || state.index.findHanriEntry(text, index, ime.nextRememberedHanriStart(text, index));
    const chosen = text === chosenText && chosenEntries.get(index);
    // A longer dictionary word that the pieces make together (紅花) has its own reading.
    return chosen && !(found?.hanri.length > displayHokkien(chosen).length) ? chosen : found;
  }
  function findHangulOverrideAt(text, index) { return ime.findRememberedHangulEntryAt(text, index) || state.index.findHangulOverrideAt(text, index, ime.nextRememberedHangulStart(text, index)); }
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
    syncShareableUrl();
    performTranslation();
  }

  function loadShareableInput() {
    const params = new URLSearchParams(window.location.search);
    state.direction = params.get("direction") === "hok-en" ? "hok-en" : "en-hok";
    const text = (params.get("text") || "").slice(0, LIMIT);
    if (state.direction === "hok-en") setHokkienText(text);
    else englishText.value = text;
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
      syncShareableUrl();
      scheduleTranslation();
    }
  });
  hokkienText.addEventListener("scroll", updateToneOverlay);
  document.querySelector("#swapDirection").addEventListener("click", () => { state.direction = state.direction === "en-hok" ? "hok-en" : "en-hok"; updateDirection(); });
  document.querySelector("#clearEnglish").addEventListener("click", () => {
    englishText.value = "";
    updateCounts();
    if (state.direction === "en-hok") { syncShareableUrl(); performTranslation(); }
  });
  document.querySelector("#clearHokkien").addEventListener("click", () => { ime.clear(); updateCounts(); if (state.direction === "hok-en") performTranslation(); });
  document.querySelector("#copyEnglish").addEventListener("click", () => copy(englishText.value).catch(() => showToast("Could not copy")));
  document.querySelector("#copyHokkien").addEventListener("click", () => copy(hokkienText.value).catch(() => showToast("Could not copy")));
  audioButton.addEventListener("click", playHokkien);
  keyboardToggle.addEventListener("change", () => {
    ime.setEnabled();
    hokkienText.focus();
  });
  window.TliShiftShortcut.bind(hokkienText, () => keyboardToggle.click());
  window.TliShiftShortcut.bind(keyboardToggle, () => keyboardToggle.click());
  new ResizeObserver(updateToneOverlay).observe(hokkienText);
  loadShareableInput(); updateCounts(); updateDirection(); loadDictionary();
})();

const DATA_URL = "/public/data/hokkien-hanri-dict.json";
// Filled with content hashes by tools/build_site.py; unbuilt checkouts revalidate.
const DATA_VERSIONS = {};

async function fetchDictionaryJson(url) {
  const version = DATA_VERSIONS[url];
  const response = await (version ? fetch(`${url}?v=${version}`) : fetch(url, { cache: "no-cache" }));
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  return response.json();
}
const siteText = window.TliSiteLanguage?.text || (value => value);
const siteHref = path => (window.TliSiteLanguage?.href ? window.TliSiteLanguage.href(path) : path);
// Paging follows Wiktionary's Special:Search: a page size from this menu, and ?limit=…&offset=… in
// the address (the defaults left out). Nothing is stored in the browser.
const RESULT_LIMITS = [20, 50, 100, 250, 500];
const DEFAULT_LIMIT = 20;
const ImeCore = window.TangliengimImeCore;
const webAudio = window.TangliengimWebAudio;
const {
  createDictionaryIndex,
  displayTextNode,
  headwordUnitAt,
  normalizeApostrophes,
  queryVariants,
  readingUnitAt,
  readingUnitToneEnd,
  renderInlineUpperToneReading,
  renderToneMarkedReading,
} = ImeCore;
// Grouping, ranking and entry addresses are shared with the site search.
const { entryIdParts, entryHeadword, entryPath, exactMatches, groupEntries, groupWords, imeOnlyEntry, matchRanges, rankGroups, scoreGroup } = window.TliDictionarySearch;

const state = {
  entries: [],
  dictionaryIndex: createDictionaryIndex([]),
  groups: [],
  categories: [],
  activeCategory: "",
  inputMode: "lomari",
  loaded: false,
  limit: DEFAULT_LIMIT,
  offset: 0,
};

const dictionaryRoot = document.querySelector("#dictionaryRoot");
const summaryBar = document.querySelector("#summaryBar");
const resultSummary = document.querySelector("#resultSummary");
const dataStatus = document.querySelector("#dataStatus");
const results = document.querySelector("#results");
const pagination = document.querySelector("#pagination");
const categoryFilters = document.querySelector("#categoryFilters");
const startPanel = document.querySelector("#startPanel");
// An entry page (/dictionary/<headword>/, written by tools/dictionary_pages.py) names its entry on <body>
// and always shows that entry. Searching from it opens the search page (/dictionary/?q=…).
const pageEntryId = document.body?.dataset?.entryId || "";
const pageTitle = document.title;
const startParams = new URLSearchParams(location.search);
// An entry page's ?from=… (with fromOffset, fromLimit, fromCategory) names the results it was opened
// from. It only builds the link back to them, and never fills the search box.
const pageFrom = pageEntryId ? startParams : new URLSearchParams();
if (pageEntryId && (startParams.get("q") || startParams.get("category"))) {
  // An older address, such as /dictionary/公/?q=kaya, searched in place: the search page does that now.
  const url = new URL("/dictionary/", location.href);
  for (const key of ["q", "category", "lang"]) if (startParams.get(key)) url.searchParams.set(key, startParams.get(key));
  location.replace(url.pathname + url.search);
}
const audioPlayer = webAudio.createPlayer();
const normalizeAudioSegments = webAudio.normalizeAudioSegments;
// The search box (keyboard switch, clear button, candidate menu, IME and ?q=) is the shared one; this
// page learns of a change of query or of keyboard mode. It hands the box its dictionary once loaded.
let resolveDictionary;
const dictionaryLoaded = new Promise(resolve => { resolveDictionary = resolve; });
const searchBox = window.TliSearchBox.mount(document.querySelector(".search-panel [data-tli-search]"), {
  keyboardMode: "modes",
  queryParam: pageEntryId ? "" : "q",
  entries: dictionaryLoaded,
  onChange: () => {
    state.offset = 0;
    renderResults();
  },
  onModeChange: mode => {
    state.inputMode = mode;
    state.offset = 0;
    renderResults();
  },
});
// The page of results in the address. Read after mounting the box, whose first ?q= change starts a
// new search at offset 0.
if (!pageEntryId) {
  const limit = Number(startParams.get("limit"));
  state.limit = RESULT_LIMITS.includes(limit) ? limit : DEFAULT_LIMIT;
  state.offset = Math.max(0, Math.floor(Number(startParams.get("offset"))) || 0);
  state.activeCategory = startParams.get("category") || "";
}
const searchInput = searchBox.input;
const imeCandidates = searchBox.candidates;
let searchImeController = null;
searchBox.ready.then(controller => { searchImeController = controller; }, () => {});

// Searching (the magnifying glass at the right end of the search box and the one in the header, which
// searches the whole website on other pages; or Enter) goes straight to the entry when the query has
// exactly one exact match. Otherwise the search page filters in place,
// and an entry page opens the search page with the query.
function searchDictionary(value) {
  const query = String(value ?? "").trim();
  if (!query) {
    searchInput.focus();
    return;
  }
  if (searchInput.value.trim() !== query) {
    searchInput.value = query;
    searchImeController?.syncComposerFromControl?.();
    searchInput.dispatchEvent(new Event("input", { bubbles: true }));
  }
  state.offset = 0;
  if (state.loaded) {
    const { groups, queries } = searchGroups();
    const exact = exactMatches(groups, queries);
    if (exact.length === 1) {
      const id = exact[0].canonicalEntry.id;
      location.href = pageEntryId ? siteHref(`${entryPath(id)}?${new URLSearchParams({ from: query })}`) : entryHref(id);
      return;
    }
  }
  if (pageEntryId) {
    const url = new URL("/dictionary/", location.href);
    url.searchParams.set("q", query);
    location.href = siteHref(url.pathname + url.search);
    return;
  }
  renderResults();
  results.scrollIntoView?.({ block: "nearest" });
}
// Enter searches too, and so does picking a Hanri candidate on an entry page. This waits a moment so that the keyboard first
// applies the candidate that Enter chose.
const searchSoon = () => setTimeout(() => searchDictionary(searchInput.value));
searchBox.box.addEventListener("keydown", event => {
  if (event.target === searchInput && event.key === "Enter" && !event.isComposing) searchSoon();
}, true);
if (pageEntryId) imeCandidates.addEventListener("click", searchSoon);
const searchWrap = searchInput.closest(".tli-search-input-wrap");
if (searchWrap) {
  const searchButton = document.createElement("button");
  searchButton.type = "button";
  searchButton.className = "tli-search-submit";
  const searchIcon = document.createElement("span");
  searchIcon.className = "tli-search-submit-icon";
  searchIcon.setAttribute("aria-hidden", "true");
  searchButton.append(searchIcon);
  searchButton.addEventListener("click", () => searchDictionary(searchInput.value));
  searchWrap.append(searchButton);
}
// Named in the page's language, which is known once the page renders.
function nameSearchButton() {
  const button = searchWrap?.querySelector(".tli-search-submit");
  if (!button) return;
  button.title = siteText("Search dictionary");
  button.setAttribute("aria-label", siteText("Search dictionary"));
}
// Before a search, the page offers some: a word in English, Lomari, Hanri and Hangul.
startPanel.addEventListener("click", event => {
  const sample = event.target.closest(".sample-search");
  if (!sample || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  searchBox.setValue(sample.textContent.trim());
});
startPanel.hidden = Boolean(pageEntryId || searchInput.value || state.activeCategory);
document.addEventListener("submit", event => {
  const form = event.target;
  if (!form.matches?.(".site-header-search")) return;
  event.preventDefault();
  searchDictionary(form.querySelector('input[name="q"], input[type="text"]')?.value);
}, true);

// An entry's headword and page address come from its stable ID, as in tools/dictionary_schema.py:
// U+516C_00 is /dictionary/公/ and U+516C_01 is /dictionary/公/01/ (each label is one code point).
// `groups` are the matching groups in rank order; `shown` is this page of words (groupWords), which
// `total` and `offset` count.
function searchGroups() {
  const rawQuery = searchInput.value.trim();
  const queries = queryVariants(rawQuery);

  const inCategory = state.groups.filter(group => !state.activeCategory || group.categories.includes(state.activeCategory));
  const matches = rankGroups(inCategory, queries, state.inputMode, state.activeCategory ? 1 : 0);

  const words = groupWords(matches, queries);
  const total = words.length;
  // An offset past the end (an old link, a smaller result set) shows the last page.
  const offset = state.offset < total ? state.offset : Math.max(0, Math.floor((total - 1) / state.limit) * state.limit);

  return {
    rawQuery,
    queries,
    groups: matches,
    shown: words.slice(offset, offset + state.limit),
    total,
    offset,
  };
}

function activeCategoryLabel() {
  return siteText(state.categories.find((category) => category.id === state.activeCategory)?.label || "");
}

// All, then each category. All is there to go back to, so it shows only beside results.
let categoryButtons = [];
function renderCategoryFilters() {
  categoryButtons = [{ id: "", label: "All" }, ...state.categories].map(category => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "category-button";
    button.textContent = siteText(category.label);
    button.addEventListener("click", () => {
      if (pageEntryId) {
        location.href = siteHref(`/dictionary/?category=${encodeURIComponent(category.id)}`);
        return;
      }
      state.activeCategory = category.id;
      state.offset = 0;
      renderResults();
    });
    return { id: category.id, button };
  });
  categoryFilters.replaceChildren(...categoryButtons.map(({ button }) => button));
}

// The page before a search (samples, Browse and the entry count), or the results' filters.
function showStart(start) {
  startPanel.hidden = !start || Boolean(pageEntryId);
  dataStatus.hidden = !start || Boolean(pageEntryId);
  const browse = start || Boolean(pageEntryId);
  const title = document.querySelector(".category-title");
  if (title) title.hidden = !browse;
  for (const { id, button } of categoryButtons) {
    button.hidden = !id && browse;
    if (browse) button.removeAttribute("aria-pressed");
    else button.setAttribute("aria-pressed", String(state.activeCategory === id));
  }
}

function findReadingUnitStart(text, start, unitText) {
  let index = start;
  while (index < text.length) {
    const unit = readingUnitAt(text, index);
    if (!unit) break;
    if (unit.canCarryTone && unit.text === unitText) {
      return index;
    }
    index = readingUnitToneEnd(text, unit);
  }
  return -1;
}

function findNextMixedReadingBoundary(source, sourceIndex, reading, readingIndex) {
  let index = sourceIndex;
  while (index < source.length) {
    const unit = headwordUnitAt(source, index);
    if (!unit) break;

    if (unit.kind === "hangul") {
      const match = findReadingUnitStart(reading, readingIndex, unit.text);
      if (match >= 0) return match;
    } else if (unit.kind === "literal") {
      const match = reading.indexOf(unit.text, readingIndex);
      if (match >= 0) return match;
    }

    index = unit.end;
  }
  return reading.length;
}

function appendHanriRuby(fragment, hanriText, readingText, varies = null) {
  if (!readingText) {
    fragment.append(displayTextNode(hanriText));
    return;
  }

  const ruby = document.createElement("span");
  ruby.className = "entry-headword-ruby";
  const base = document.createElement("span");
  base.className = "entry-headword-base";
  base.append(displayTextNode(hanriText));
  const rt = document.createElement("span");
  rt.className = "entry-headword-reading";
  rt.append(renderInlineUpperToneReading(readingText, varies));
  ruby.append(base, rt);
  fragment.append(ruby);
}

function renderMixedEntryHeadword(group, reading, varies = null) {
  const fragment = document.createDocumentFragment();
  const source = String(group.hanri || "");
  let sourceIndex = 0;
  let readingIndex = 0;

  while (sourceIndex < source.length) {
    const unit = headwordUnitAt(source, sourceIndex);
    if (!unit) break;

    if (unit.kind === "hanri") {
      const boundary = findNextMixedReadingBoundary(source, unit.end, reading, readingIndex);
      appendHanriRuby(fragment, unit.text, reading.slice(readingIndex, boundary), variesFrom(varies, readingIndex, boundary));
      readingIndex = boundary;
    } else if (unit.kind === "hangul") {
      const hangul = document.createElement("span");
      hangul.className = "entry-headword-hangul entry-headword-inline-hangul";
      hangul.append(renderToneMarkedReading(unit.raw));
      fragment.append(hangul);

      const readingUnit = readingUnitAt(reading, readingIndex);
      if (readingUnit?.canCarryTone && readingUnit.text === unit.text) {
        readingIndex = readingUnitToneEnd(reading, readingUnit);
      }
    } else {
      fragment.append(displayTextNode(unit.text));
      if (reading.startsWith(unit.text, readingIndex)) {
        readingIndex += unit.text.length;
      }
    }

    sourceIndex = unit.end;
  }

  return fragment;
}

// The headword with its TLI reading as ruby: the given entry's reading, else the group's first.
function renderEntryHeadword(group, entry = group.readings[0]) {
  const fragment = document.createDocumentFragment();
  const storedReading = entry?.reading || group.hanri || "";
  const primaryReading = shownReading(storedReading);
  const varies = readingVaries(storedReading);

  if (group.kind === "hangul_override") {
    const hangul = document.createElement("span");
    hangul.className = "entry-headword-hangul";
    hangul.append(renderToneMarkedReading(primaryReading, varies));
    fragment.append(hangul);
    return fragment;
  }

  if (group.kind === "mixed_hanri") {
    fragment.append(renderMixedEntryHeadword(group, primaryReading, varies));
    return fragment;
  }

  const ruby = document.createElement("span");
  ruby.className = "entry-headword-ruby";
  const base = document.createElement("span");
  base.className = "entry-headword-base";
  base.append(displayTextNode(group.hanri));
  const rt = document.createElement("span");
  rt.className = "entry-headword-reading";
  rt.append(renderInlineUpperToneReading(primaryReading, varies));
  ruby.append(base, rt);
  fragment.append(ruby);
  return fragment;
}

function copyText(text) {
  if (navigator.clipboard?.writeText) {
    return navigator.clipboard.writeText(text);
  }

  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.append(textarea);
  textarea.select();
  document.execCommand("copy");
  textarea.remove();
  return Promise.resolve();
}

function showToast(message) {
  let toast = document.querySelector(".toast");
  if (!toast) {
    toast = document.createElement("div");
    toast.className = "toast";
    toast.setAttribute("role", "status");
    toast.setAttribute("aria-live", "polite");
    document.body.append(toast);
  }

  toast.textContent = siteText(message);
  toast.classList.add("visible");
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => toast.classList.remove("visible"), 1500);
}

// The site-wide Taipei/Singapore preference (shared/web-sandhi-preference.js). Stored readings keep
// Taipei sandhi digits; with Singapore, a reading and its Lomari are shown (and copied) with an open
// sandhi tone 1 as 4 (shared/web-sandhi-display.js), and the entry's Singapore clips play.
const singaporeShown = () => window.TliSandhiPreference?.get() === "singapore" && window.TliSandhiDisplay;
function shownReading(reading) {
  return singaporeShown() ? window.TliSandhiDisplay.singaporeReading(reading) : reading;
}
// The tone marks that differ between Taipei and Singapore, coloured in both modes.
function readingVaries(reading) {
  const display = window.TliSandhiDisplay;
  return display ? display.variesIndexes(reading, display.singaporeReading(reading)) : null;
}
function variesFrom(varies, start, end) {
  if (!varies) return null;
  return new Set([...varies].filter(index => index >= start && index < end).map(index => index - start));
}
function lomariShownParts(lomari) {
  const text = normalizeApostrophes(lomari);
  const display = window.TliSandhiDisplay;
  if (!display) return [text];
  return display.lomariParts(text, Boolean(singaporeShown())).map(part => {
    if (!part.varies) return part.text;
    return display.lomariToneSpan(part.text); // only the tone accent is coloured
  });
}
function shownLomari(lomari) {
  return singaporeShown() ? window.TliSandhiDisplay.singaporeLomari(lomari).normalize("NFC") : lomari;
}

function audioForPreference(entry) {
  return TangliengimPhoneticOutput.audioForSandhiMode(entry.audio, window.TliSandhiPreference?.get());
}

async function playAudioSequence(audio, button) {
  button.classList.add("playing");
  button.disabled = true;
  try {
    await audioPlayer.play(audio);
  } finally {
    button.classList.remove("playing");
    button.disabled = false;
  }
}

function renderReading(entry) {
  const wrapper = document.createElement("div");
  wrapper.className = "reading";

  const lomariField = document.createElement("div");
  lomariField.className = "reading-field";
  const lomariLabel = document.createElement("span");
  lomariLabel.className = "field-label";
  lomariLabel.textContent = siteText("Lomari");
  const lomari = document.createElement("span");
  lomari.className = "lomari";
  lomari.replaceChildren(...lomariShownParts(entry.lomari || " "));
  lomariField.append(lomariLabel, lomari);

  const englishField = document.createElement("div");
  englishField.className = "reading-field english-field";
  const englishLabel = document.createElement("span");
  englishLabel.className = "field-label";
  englishLabel.textContent = siteText("English");
  const english = document.createElement("span");
  english.className = "english-gloss";
  english.textContent = entry.english || " ";
  englishField.append(englishLabel, english);

  wrapper.append(lomariField, englishField, renderReadingActions(entry));
  return wrapper;
}

// A button that plays one reading, in the reader's sandhi preference.
function renderListenButton(entry) {
  const audioSegments = normalizeAudioSegments(entry.audio);
  const missingAudio = entry.audio?.missing || [];
  const playButton = document.createElement("button");
  playButton.className = "audio-reading";
  playButton.type = "button";
  playButton.textContent = siteText("Listen");
  const reading = shownReading(entry.reading);
  playButton.setAttribute("aria-label", `${siteText("Listen to")} ${normalizeApostrophes(reading)}`);
  if (!audioSegments.length) {
    playButton.disabled = true;
    playButton.title = missingAudio.length ? `${siteText("No audio for")} ${missingAudio.join(", ")}` : siteText("No audio for this reading");
  }
  playButton.addEventListener("click", async () => {
    if (!audioSegments.length) {
      showToast(playButton.title);
      return;
    }
    try {
      await playAudioSequence(audioForPreference(entry), playButton);
      if (missingAudio.length) {
        showToast(`Missing audio: ${missingAudio.join(", ")}`);
      }
    } catch {
      playButton.classList.remove("playing");
      playButton.disabled = false;
      showToast("Could not play audio");
    }
  });
  return playButton;
}

// Listen and Copy for one reading. Copy gives the reading, a tab and its Lomari, in the reader's
// sandhi preference.
function renderReadingActions(entry) {
  const actions = document.createElement("div");
  actions.className = "reading-actions";
  const reading = shownReading(entry.reading);
  const lomariText = shownLomari(entry.lomari || "");

  const copyButton = document.createElement("button");
  copyButton.className = "copy-reading";
  copyButton.type = "button";
  copyButton.textContent = siteText("Copy");
  copyButton.setAttribute("aria-label", `${siteText("Copy")} ${normalizeApostrophes(reading)} ${normalizeApostrophes(lomariText)}`.trim());
  copyButton.addEventListener("click", async () => {
    const value = lomariText
      ? `${normalizeApostrophes(reading)}\t${normalizeApostrophes(lomariText)}`
      : normalizeApostrophes(reading);
    try {
      await copyText(value);
      showToast("Reading copied");
    } catch {
      showToast("Could not copy reading");
    }
  });

  actions.append(renderListenButton(entry), copyButton);
  return actions;
}

function makeElement(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

// The search behind the results on screen, carried by result links as ?from=… so the entry page can
// link back to the same page of results. Only what differs from the defaults is written.
function searchReturnParams() {
  if (pageEntryId) return new URLSearchParams([...pageFrom].filter(([key]) => /^from/.test(key)));
  const params = new URLSearchParams();
  const query = searchInput.value.trim();
  if (query) params.set("from", query);
  if (state.offset) params.set("fromOffset", String(state.offset));
  if (state.limit !== DEFAULT_LIMIT) params.set("fromLimit", String(state.limit));
  if (state.activeCategory) params.set("fromCategory", state.activeCategory);
  return params;
}

function entryHref(id) {
  const params = searchReturnParams().toString();
  return siteHref(`${entryPath(id)}${params ? `?${params}` : ""}`);
}

// The search page an entry page was opened from, as it was: query, category, page size and offset.
function returnHref(from) {
  const params = new URLSearchParams();
  for (const [source, target] of [["from", "q"], ["fromCategory", "category"], ["fromLimit", "limit"], ["fromOffset", "offset"]]) {
    if (from.get(source)) params.set(target, from.get(source));
  }
  const search = params.toString();
  return siteHref(`/dictionary/${search ? `?${search}` : ""}`);
}

function categoryLabel(id) {
  return siteText(state.categories.find(category => category.id === id)?.label || id);
}

// A related entry's headword: Hanri as written, or a Hangul entry with its tone marks. No ruby reading.
function renderResultHeadword(group) {
  const node = document.createElement("span");
  if (group.kind === "hangul_override") {
    const reading = group.canonicalEntry.reading;
    node.className = "entry-headword-hangul";
    node.append(renderToneMarkedReading(shownReading(reading), readingVaries(reading)));
  } else {
    node.append(displayTextNode(group.hanri));
  }
  return node;
}

// On an entry page, a card for a related entry: the headword (the link) and its Lomari, then the
// meaning. The whole card opens that entry's page; nothing in it plays or copies.
function renderResultRow(group) {
  const entry = group.canonicalEntry;
  const row = makeElement("li", "result-row");
  const head = makeElement("div", "result-head");
  const link = makeElement("a", "result-title");
  link.href = entryHref(entry.id);
  link.append(renderResultHeadword(group));
  // The headword is drawn for the eye; screen readers hear the headword and its Lomari as words.
  const lomariText = normalizeApostrophes(shownLomari(entry.lomari || ""));
  link.setAttribute("aria-label", lomariText ? `${entryHeadword(entry.id)}, ${lomariText}` : entryHeadword(entry.id));
  const lomari = makeElement("span", "result-lomari");
  lomari.setAttribute("aria-hidden", "true");
  lomari.replaceChildren(...lomariShownParts(entry.lomari || ""));
  head.append(link, lomari);
  const glosses = [...new Set(group.readings.map(reading => reading.english).filter(Boolean))];
  row.append(head, makeElement("p", "result-gloss", glosses.join("; ")));
  return row;
}

function renderResultList(groups) {
  const list = makeElement("ul", "result-list");
  list.append(...groups.map(renderResultRow));
  return list;
}

// Text with the parts that match the search marked. `draw` makes the node for each piece of it.
function appendMarked(node, text, ranges, draw = displayTextNode) {
  let last = 0;
  for (const [start, end] of [...ranges, [text.length, text.length]]) {
    if (start > last) node.append(draw(text.slice(last, start), last, start));
    if (end > start) {
      const mark = makeElement("mark", "word-match");
      mark.append(draw(text.slice(start, end), start, end));
      node.append(mark);
    }
    last = end;
  }
  return node;
}

// The parts of a Hangul reading that match, as whole syllables with their tone marks. None when every
// syllable matches.
function readingMatchRanges(reading, queries) {
  const matched = matchRanges(reading, queries);
  const units = [];
  for (let index = 0; matched.length && index < reading.length;) {
    const unit = readingUnitAt(reading, index);
    if (!unit) break;
    const end = readingUnitToneEnd(reading, unit);
    units.push({ start: index, end, hit: matched.some(([from, to]) => from < end && to > index) });
    index = end;
  }
  return units.every(unit => unit.hit) ? [] : units.filter(unit => unit.hit).map(unit => [unit.start, unit.end]);
}

function renderHangul(entry, queries, render) {
  const reading = normalizeApostrophes(shownReading(entry.reading));
  const varies = readingVaries(entry.reading);
  return appendMarked(document.createDocumentFragment(), reading, readingMatchRanges(entry.reading, queries),
    (text, start, end) => render(text, variesFrom(varies, start, end)));
}

// Lomari with its matching part marked. Which tones vary depends on the whole reading, so the drawn
// parts are divided rather than the text.
function renderMarkedLomari(entry, queries) {
  const node = makeElement("span", "word-lomari");
  const text = normalizeApostrophes(entry.lomari || "");
  const ranges = matchRanges(text, queries);
  const lengths = (window.TliSandhiDisplay?.lomariParts(text) || [{ text }]).map(part => part.text.length);
  let marked = null;
  let mark = null;
  const put = (part, index) => {
    const range = ranges.find(([start, end]) => index >= start && index < end) || null;
    if (range !== marked) {
      marked = range;
      if (range) node.append(mark = makeElement("mark", "word-match"));
    }
    (range ? mark : node).append(part);
  };
  let at = 0;
  lomariShownParts(text).forEach((part, index) => {
    const end = at + lengths[index];
    if (typeof part !== "string") put(part, at);
    else {
      const cuts = [at, ...ranges.flat().filter(cutAt => cutAt > at && cutAt < end), end];
      for (let piece = 1; piece < cuts.length; piece += 1) put(part.slice(cuts[piece - 1] - at, cuts[piece] - at), cuts[piece - 1]);
    }
    at = end;
  });
  return node;
}

// The matching readings of a word: readings that sound the same are one, and readings that mean the
// same share one meaning.
function wordSenses(word) {
  const readings = new Map();
  for (const entry of word.readings) {
    const key = `${entry.reading}\u0000${entry.lomari}`;
    if (!readings.has(key)) readings.set(key, []);
    readings.get(key).push(entry);
  }
  const joined = (entries, field) => [...new Set(entries.map(entry => entry[field]).filter(Boolean))].join("; ");
  const mandarinField = window.TliSiteLanguage?.language === "zh-Hans" ? "mandarin_simp" : "mandarin_trad";
  const senses = new Map();
  for (const entries of readings.values()) {
    const gloss = joined(entries, "english");
    const mandarin = joined(entries, mandarinField) || joined(entries, "mandarin_trad");
    const key = `${gloss}\u0000${mandarin}`;
    if (!senses.has(key)) senses.set(key, { gloss, mandarin, entries: [] });
    senses.get(key).entries.push(entries[0]);
  }
  return [...senses.values()];
}

// One search result: the headword, then each reading with its Lomari and a Listen button, and what it
// means in English and Mandarin. The row opens the first reading's page; another reading opens its own.
function renderWordRow(word, queries) {
  const first = word.canonicalEntry;
  const hangulHeadword = word.kind === "hangul_override";
  const row = makeElement("li", "word-row");
  const link = makeElement("a", "word-title");
  link.href = entryHref(first.id);
  // The headword is drawn for the eye; screen readers hear the headword and its Lomari as words.
  const spoken = entry => normalizeApostrophes(shownLomari(entry.lomari || ""));
  link.setAttribute("aria-label", [entryHeadword(first.id), spoken(first)].filter(Boolean).join(", "));
  if (hangulHeadword) link.append(renderHangul(first, queries, renderToneMarkedReading));
  else {
    const simplified = first.simplified || "";
    const ranges = matchRanges(word.hanri, queries);
    appendMarked(link, word.hanri, ranges.length || simplified.length !== word.hanri.length ? ranges : matchRanges(simplified, queries));
  }
  const body = makeElement("div", "word-body");
  for (const { gloss, mandarin, entries } of wordSenses(word)) {
    const sense = makeElement("div", "word-sense");
    for (const entry of entries) {
      const line = makeElement("div", "word-reading");
      const own = entry.id === first.id;
      const text = makeElement(own ? "span" : "a", own ? "word-sound" : "word-sound word-reading-link");
      if (!own) {
        text.href = entryHref(entry.id);
        text.setAttribute("aria-label", [entryHeadword(entry.id), spoken(entry)].filter(Boolean).join(", "));
      }
      if (!hangulHeadword || !own) {
        const hangul = makeElement("span", "word-hangul");
        hangul.append(renderHangul(entry, queries, renderInlineUpperToneReading));
        text.append(hangul);
      }
      text.append(renderMarkedLomari(entry, queries));
      const listen = renderListenButton(entry);
      listen.className = "audio-reading word-listen";
      listen.textContent = "";
      if (!listen.title) listen.title = siteText("Listen");
      line.append(text, listen);
      sense.append(line);
    }
    const meaning = makeElement("div", "word-meaning");
    if (gloss) meaning.append(appendMarked(makeElement("p", "word-gloss"), gloss, matchRanges(gloss, queries)));
    if (mandarin) {
      const line = makeElement("p", "word-mandarin");
      const label = makeElement("abbr", "word-mandarin-label", window.TliSiteLanguage?.language === "zh-Hans" ? "华" : "華");
      label.title = siteText("Mandarin");
      line.append(label, appendMarked(makeElement("span"), mandarin, matchRanges(mandarin, queries)));
      meaning.append(line);
    }
    if (gloss || mandarin) sense.append(meaning);
    body.append(sense);
  }
  row.append(link, body);
  return row;
}

// Why the words under a heading match the search (matchKind in shared/web-dictionary-search.js).
function matchHeading(kind, query) {
  const start = query.charAt(0).toUpperCase() + query.slice(1);
  const own = (window.TliSiteLanguage?.language || "en") === "en" ? start : query;
  return siteText({
    word: `The word “${query}”`,
    sound: `Pronounced “${query}”`,
    meaning: `Means “${query}”`,
    mandarin: `“${own}” in Mandarin`,
    "part-of-word": `“${own}” in a longer word`,
    "part-of-mandarin": `“${own}” in a longer Mandarin word`,
    "part-of-meaning": `“${own}” in a longer meaning`,
  }[kind]);
}

// This page of words, under a heading for each reason they match. Browsing a category has no reasons.
function renderWords(words, query, queries) {
  const sections = [];
  for (const word of words) {
    if (sections.at(-1)?.kind !== word.match) sections.push({ kind: word.match, words: [] });
    sections.at(-1).words.push(word);
  }
  return sections.map(({ kind, words: listed }) => {
    const section = makeElement("section", `word-section${kind.startsWith("part-") ? " word-section-part" : ""}`);
    if (kind) section.append(makeElement("h2", "match-heading", matchHeading(kind, query)));
    const list = makeElement("ul", "word-list");
    list.append(...listed.map(word => renderWordRow(word, queries)));
    section.append(list);
    return section;
  });
}

// The page-size menu and First, Previous and Next, as on Wiktionary (which has no Last).
function renderPager(total, offset) {
  if (total <= RESULT_LIMITS[0] && !offset) {
    hidePager();
    return;
  }
  pagination.replaceChildren();
  pagination.hidden = false;
  const size = makeElement("select", "page-size");
  size.setAttribute("aria-label", siteText("Results per page"));
  for (const limit of RESULT_LIMITS) {
    const option = makeElement("option", "", siteText(`${limit} items`));
    option.value = String(limit);
    option.selected = limit === state.limit;
    size.append(option);
  }
  size.addEventListener("change", () => {
    state.limit = Number(size.value);
    state.offset = 0;
    renderResults();
    pagination.querySelector(".page-size")?.focus();
  });
  const pages = makeElement("div", "page-buttons");
  const button = (label, action, target, disabled) => {
    const item = makeElement("button", "page-button", siteText(label));
    item.type = "button";
    item.dataset.pageAction = action;
    item.disabled = disabled;
    item.addEventListener("click", () => {
      state.offset = target;
      renderResults();
      results.scrollIntoView?.({ block: "start" });
      const same = pagination.querySelector(`[data-page-action="${action}"]`);
      (same && !same.disabled ? same : pagination.querySelector(".page-button:not(:disabled)"))?.focus();
    });
    return item;
  };
  pages.append(
    button("First page", "first", 0, offset === 0),
    button("Previous page", "previous", Math.max(0, offset - state.limit), offset === 0),
    button("Next page", "next", offset + state.limit, offset + state.limit >= total),
  );
  pagination.append(size, pages);
}

function hidePager() {
  pagination.hidden = true;
  pagination.replaceChildren();
}

// The search page's address: q is the search box's; this keeps category, limit and offset beside it.
function writeAddress() {
  if (pageEntryId) return;
  const url = new URL(location.href);
  const set = (key, value) => (value ? url.searchParams.set(key, value) : url.searchParams.delete(key));
  set("category", state.activeCategory);
  set("limit", state.limit !== DEFAULT_LIMIT ? String(state.limit) : "");
  set("offset", state.offset ? String(state.offset) : "");
  if (url.href !== location.href) history.replaceState(history.state, "", url);
}

function entrySection(kind, title, ...content) {
  const section = makeElement("section", `entry-section entry-${kind}-section`);
  section.append(makeElement("h3", "entry-section-title", siteText(title)), ...content);
  return section;
}

function writtenForms(group, entry) {
  const rows = [];
  if (group.kind !== "hangul_override") rows.push(["Hokkien", group.hanri, entry.simplified]);
  if (entry.mandarin_trad) rows.push(["Mandarin", entry.mandarin_trad, entry.mandarin_simp]);
  const split = rows.some(([, trad, simp]) => simp && simp !== trad);
  if (rows.length === 2 && rows[0][1] === rows[1][1] && rows[0][2] === rows[1][2]) {
    rows.pop();
    rows[0][0] = "Hokkien and Mandarin";
  }
  if (!rows.length || (rows.length === 1 && rows[0][0] === "Hokkien" && !split)) return null;

  const table = makeElement("table", "entry-forms");
  table.setAttribute("aria-label", siteText("Written forms"));
  // One script shows at a time. The Chinese versions show their own (Traditional or Simplified); the
  // English version starts with Traditional and, where the forms differ, offers a switch to Simplified.
  const language = window.TliSiteLanguage?.language || document.documentElement.lang;
  const own = language === "zh-Hans" ? "Simplified" : "Traditional";
  const cells = [];
  for (const [name, trad, simp] of rows) {
    const row = makeElement("tr");
    const label = makeElement("th", "", siteText(name));
    label.scope = "row";
    const cell = makeElement("td");
    cells.push([cell, trad, simp && simp !== trad ? simp : trad]);
    row.append(label, cell);
    table.append(row);
  }
  const show = script => {
    for (const [cell, trad, simp] of cells) cell.replaceChildren(displayTextNode(script === "Simplified" ? simp : trad));
  };
  show(own);
  if (!split || language !== "en") return entrySection("details", "Written forms", table);

  const choices = makeElement("div", "form-switch");
  choices.setAttribute("role", "group");
  choices.setAttribute("aria-label", siteText("Written forms"));
  const buttons = ["Traditional", "Simplified"].map(script => {
    const button = makeElement("button", "form-switch-choice", siteText(script));
    button.type = "button";
    button.setAttribute("aria-pressed", String(script === "Traditional"));
    button.addEventListener("click", () => {
      show(script);
      buttons.forEach(other => other.setAttribute("aria-pressed", String(other === button)));
    });
    return button;
  });
  choices.append(...buttons);
  return entrySection("details", "Written forms", choices, table);
}

// Everything about one entry, with its audio: headword and Lomari with Listen and Copy, meanings,
// the group's other readings, and details.
function renderEntryDetail(group, entry) {
  const article = makeElement("article", "entry-detail");
  const head = makeElement("header", "entry-detail-head");
  const titleBlock = makeElement("div", "entry-detail-title");
  const headword = makeElement("h2", "hanri entry-detail-headword");
  headword.append(renderEntryHeadword(group, entry));
  const lomari = makeElement("p", "entry-detail-lomari");
  lomari.replaceChildren(...lomariShownParts(entry.lomari || ""));
  titleBlock.append(headword, lomari);
  head.append(titleBlock, renderReadingActions(entry));
  article.append(head);

  const meanings = String(entry.english || "").split(/\s*;\s*/).filter(Boolean);
  const meaning = entrySection("meaning", meanings.length > 1 ? "Meanings" : "Meaning");
  if (meanings.length > 1) {
    const list = makeElement("ol", "entry-meanings");
    list.append(...meanings.map(meaning => makeElement("li", "", meaning)));
    meaning.append(list);
  } else if (meanings.length) {
    meaning.append(makeElement("p", "entry-meaning", meanings[0]));
  }
  if (meanings.length) article.append(meaning);
  if (entry.categories?.length) {
    const categories = makeElement("div", "entry-categories");
    categories.setAttribute("aria-label", siteText("Categories"));
    for (const id of entry.categories) {
      const chip = makeElement("a", "category-chip", categoryLabel(id));
      chip.href = siteHref(`/dictionary/?category=${encodeURIComponent(id)}`);
      categories.append(chip);
    }
    (meanings.length ? meaning : head).append(categories);
  }

  if (group.readings.length > 1) {
    const readings = makeElement("div", "readings");
    readings.append(...group.readings.map(reading => {
      const row = renderReading(reading);
      if (reading === entry) {
        row.className += " current";
        row.setAttribute("aria-current", "true");
      }
      return row;
    }));
    article.append(entrySection("readings", "Readings", readings));
  }

  const forms = writtenForms(group, entry);
  if (forms) article.append(forms);
  // A former spelling's address redirects to this entry (tools/dictionary_pages.py).
  if (entry.headwordAliases?.length) {
    const aliases = makeElement("p", "entry-former", siteText("Formerly written") + " ");
    entry.headwordAliases.forEach((alias, index) => {
      if (index) aliases.append(siteText(", "));
      const link = makeElement("a", "", alias);
      link.href = siteHref(`/dictionary/${encodeURIComponent(alias)}/`);
      aliases.append(link);
    });
    if (forms) forms.append(aliases);
    else article.append(entrySection("details", "Written forms", aliases));
  }
  return article;
}

// Offer links by spelling only. A character's standalone reading can differ from its
// reading in a word, so link to all its entries without assigning it a pronunciation.
function renderWordLinks(group) {
  if (group.kind !== "plain_hanri") return;
  const characters = [...group.hanri];
  const single = characters.length === 1;
  const matches = single
    ? state.groups.filter(item => item.hanri !== group.hanri && item.hanri.includes(group.hanri))
    : [...new Set(characters)].flatMap(char => state.groups.filter(item => item.hanri === char));
  if (!matches.length) return;
  const section = makeElement("section", "related-entries");
  const heading = single ? `Words containing ${group.hanri}` : "Individual characters";
  section.append(makeElement("h2", "related-title", siteText(heading)),
    renderResultList(single ? matches.slice(0, 3) : matches));
  results.append(section);
}

// An entry page: a link back to the results it came from, the entry, then the other entries written
// with the same headword as result rows.
function renderEntryPage(entryId = pageEntryId) {
  hidePager();
  showStart(false);
  summaryBar.hidden = true;
  resultSummary.textContent = "";
  const from = pageFrom.get("from") || "";
  const fromCategory = pageFrom.get("fromCategory") || "";
  const back = makeElement("a", "back-link");
  back.href = returnHref(pageFrom);
  back.textContent = `← ${from ? siteText(`Results for “${from}”`) : fromCategory ? categoryLabel(fromCategory) : siteText("Dictionary")}`;
  results.append(back);

  const group = state.groups.find(item => item.readings.some(entry => entry.id === entryId));
  if (!group) {
    dictionaryRoot.dataset.categories = "";
    const empty = makeElement("div", "empty-state");
    const search = makeElement("a", "", siteText("Search the dictionary"));
    search.href = siteHref("/dictionary/");
    empty.append(makeElement("strong", "", siteText("This entry is not in the dictionary.")), search);
    results.append(empty);
    return;
  }
  const headword = entryHeadword(entryId);
  const entry = group.readings.find(item => item.id === entryId);
  dictionaryRoot.dataset.categories = (entry.categories || []).join(" ");
  const lomari = normalizeApostrophes(shownLomari(entry.lomari || ""));
  document.title = `${headword}${lomari ? ` ${lomari}` : ""} · ${siteText("Dictionary")} · HokkienLang`;
  results.append(renderEntryDetail(group, entry));

  const base = entryIdParts(entryId).base;
  const others = state.groups.filter(item => item !== group && item.readings.some(reading => entryIdParts(reading.id).base === base));
  if (others.length) {
    const related = makeElement("section", "related-entries");
    related.append(makeElement("h2", "related-title", siteText(`Other entries for ${headword}`)), renderResultList(others));
    results.append(related);
  } else {
    renderWordLinks(group);
  }
}

function renderResults() {
  if (!state.loaded) return;
  nameSearchButton();

  results.replaceChildren();
  searchBox.renderCandidates();

  if (pageEntryId) {
    renderEntryPage();
    return;
  }

  const { rawQuery, queries, shown, total, offset } = searchGroups();
  dictionaryRoot.dataset.categories = state.activeCategory;
  state.offset = offset;
  writeAddress();

  showStart(!rawQuery && !state.activeCategory);
  if (!rawQuery && !state.activeCategory) {
    summaryBar.hidden = true;
    hidePager();
    resultSummary.textContent = "";
    return;
  }

  summaryBar.hidden = false;

  if (!shown.length) {
    const empty = makeElement("div", "empty-state");
    empty.append(
      makeElement("strong", "", siteText("No matching entries yet")),
      makeElement("span", "", state.activeCategory
        ? siteText(`No entries in ${activeCategoryLabel()} match this search.`)
        : siteText("Try Hanri, Tangliengim Hangul, Lomari, or English meanings.")),
    );
    results.append(empty);
    resultSummary.textContent = siteText("0 words");
    hidePager();
    return;
  }

  results.append(...renderWords(shown, rawQuery, queries));
  resultSummary.textContent = siteText(shown.length === total
    ? `${total.toLocaleString("en")} ${total === 1 ? "word" : "words"}`
    : `${offset + 1}–${offset + shown.length} of ${total.toLocaleString("en")} words`);
  renderPager(total, offset);
}

// Readings follow the Taipei/Singapore preference, so a change redraws them.
window.TliSandhiPreference?.onChange(() => renderResults());

function setInputMode(mode) {
  searchBox.setMode(mode === "lomari" ? "lomari" : "hanri-hangul");
}

async function loadDictionary() {
  try {
    const data = await fetchDictionaryJson(DATA_URL);
    state.entries = data.entries || [];
    state.dictionaryIndex = createDictionaryIndex(state.entries);
    state.categories = data.categories || [];
    // ?category= names one of the dictionary's categories, or none.
    if (!state.categories.some(category => category.id === state.activeCategory)) state.activeCategory = "";
    state.groups = groupEntries(state.entries);
    resolveDictionary({ entries: state.entries, index: state.dictionaryIndex });
    state.loaded = true;
    const listedCount = (data.counts?.active_entries || state.entries.length) - state.entries.filter(imeOnlyEntry).length;
    dataStatus.textContent = siteText(`${listedCount.toLocaleString("en")} entries, still growing`);
    renderCategoryFilters();
    renderResults();
  } catch (error) {
    resolveDictionary({ entries: [], index: null });
    state.loaded = true;
    dataStatus.hidden = false;
    dataStatus.textContent = siteText("Dictionary failed to load");
    summaryBar.hidden = false;
    pagination.hidden = true;
    resultSummary.textContent = siteText("The dictionary could not load. Please refresh and try again.");
    results.replaceChildren();
    const empty = document.createElement("div");
    empty.className = "empty-state error";
    empty.textContent = `Could not load dictionary data: ${error.message}`;
    results.append(empty);
  }
}

loadDictionary();

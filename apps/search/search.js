const INDEX_URL = "/public/data/site-search-index.json";
const DICTIONARY_URL = "/public/data/hokkien-hanri-dict.json";
// Filled with content hashes by tools/build_site.py; unbuilt checkouts revalidate.
const DATA_VERSIONS = {};
const RESULTS_PER_PAGE = 10;
const DICTIONARY_RESULTS = 3;
const language = document.documentElement.lang || "en";

const localizedMessages = {
  en: {
    all: "All", page: "Pages", guide: "Learning", song: "Songs", story: "Stories", tool: "Tools",
    initial: "Enter a word or phrase to search the website.", loading: "Loading website search...",
    noResults: "No matching pages found.", dictionaryOnly: "No matching pages, but the dictionary has matches above.",
    dictionary: "Dictionary", dictionaryAll: "See all dictionary results", dictionaryOpen: "Open in the dictionary", result: "result", results: "results", showing: "showing",
    error: "Website search could not load. Please refresh and try again.", previous: "Previous page", next: "Next page",
  },
  "zh-Hant": {
    all: "全部", page: "頁面", guide: "學習", song: "歌曲", story: "故事", tool: "工具",
    initial: "輸入詞語或句子以搜尋網站。", loading: "正在載入網站搜尋…",
    noResults: "找不到相符頁面。", dictionaryOnly: "找不到相符頁面，但上方有詞典結果。",
    dictionary: "詞典", dictionaryAll: "查看所有詞典結果", dictionaryOpen: "在詞典中開啟", result: "個結果", results: "個結果", showing: "顯示",
    error: "無法載入網站搜尋，請重新整理後再試。", previous: "上一頁", next: "下一頁",
  },
  "zh-Hans": {
    all: "全部", page: "页面", guide: "学习", song: "歌曲", story: "故事", tool: "工具",
    initial: "输入词语或句子以搜索网站。", loading: "正在加载网站搜索…",
    noResults: "找不到匹配页面。", dictionaryOnly: "找不到匹配页面，但上方有词典结果。",
    dictionary: "词典", dictionaryAll: "查看所有词典结果", dictionaryOpen: "在词典中打开", result: "个结果", results: "个结果", showing: "显示",
    error: "无法加载网站搜索，请刷新后重试。", previous: "上一页", next: "下一页",
  },
};
const messages = localizedMessages[language] || localizedMessages.en;

const state = { documents: [], dictionary: [], hanriFold: {}, kind: "all", page: 1, loaded: false };
const variants = window.TliSiteSearchVariants;
const dictionarySearch = window.TliDictionarySearch;
const imeCore = window.TangliengimImeCore;
// One download serves both the search box's keyboard and the dictionary matches.
const dictionaryEntries = fetchSearchJson(DICTIONARY_URL).then(data => data.entries || []);
// The box (keyboard switch, clear button, candidate menu, IME) is the shared one; this page decides
// what a change of query does.
const searchBox = window.TliSearchBox.mount(document.querySelector("#siteSearchForm [data-tli-search]"), {
  entries: dictionaryEntries,
  onChange: () => { state.page = 1; render(); },
});
const input = searchBox.input;
const filters = document.querySelector("#siteSearchFilters");
const dictionaryResults = document.querySelector("#siteSearchDictionary");
const summary = document.querySelector("#siteSearchSummary");
const results = document.querySelector("#siteSearchResults");
const pagination = document.querySelector("#siteSearchPagination");

async function fetchSearchJson(url) {
  const version = DATA_VERSIONS[url];
  const response = await (version ? fetch(`${url}?v=${version}`) : fetch(url, { cache: "no-cache" }));
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

function normalized(value, loose = false) {
  const text = String(value || "").normalize("NFKC").toLocaleLowerCase()
    .replace(/[’‘ʼ]/g, "'").replace(/\s+/g, " ").trim();
  return loose ? text.normalize("NFD").replace(/[\u0300-\u036f]/g, "") : text;
}

function terms(value) {
  return normalized(value).split(" ").filter(Boolean);
}

function score(document, queryTerms) {
  const title = normalized(document.titleSearch);
  const body = normalized(document.content);
  const looseTitle = normalized(document.titleSearch, true);
  const looseBody = normalized(document.content, true);
  let total = 0;
  for (const term of queryTerms) {
    const looseTerm = normalized(term, true);
    if (title === term) total += 320;
    else if (title.startsWith(term)) total += 240;
    else if (title.includes(term)) total += 180;
    else if (body.includes(term)) total += 80;
    else if (looseTitle.includes(looseTerm)) total += 130;
    else if (looseBody.includes(looseTerm)) total += 55;
    else if (document.foldedTitle.includes(variants.fold(term, state.hanriFold))) total += 125;
    else if (document.foldedContent.includes(variants.fold(term, state.hanriFold))) total += 50;
    else return 0;
  }
  return total;
}

function matches() {
  const queryTerms = terms(input.value);
  if (!queryTerms.length) return [];
  return state.documents
    .filter(document => state.kind === "all" || document.kind === state.kind)
    .map(document => ({ document, score: score(document, queryTerms) }))
    .filter(match => match.score > 0)
    .sort((a, b) => b.score - a.score || a.document.title.localeCompare(b.document.title, language));
}

function excerpt(value, queryTerms) {
  const collapsed = String(value || "").replace(/\s+/g, " ").trim();
  const lower = collapsed.toLocaleLowerCase();
  const positions = queryTerms.map(term => {
    const exact = lower.indexOf(term.toLocaleLowerCase());
    return exact >= 0 ? exact : (variants.match(collapsed, term, state.hanriFold)?.index ?? -1);
  }).filter(index => index >= 0);
  const center = positions.length ? Math.min(...positions) : 0;
  const start = Math.max(0, center - 85);
  const end = Math.min(collapsed.length, Math.max(center + 155, start + 240));
  return { text: collapsed.slice(start, end), before: start > 0, after: end < collapsed.length };
}

function highlightedText(value, queryTerms) {
  const fragment = document.createDocumentFragment();
  const candidates = [...new Set(queryTerms)].sort((a, b) => b.length - a.length);
  let offset = 0;
  while (offset < value.length) {
    let found = null;
    for (const term of candidates) {
      const part = value.slice(offset);
      const index = part.toLocaleLowerCase().indexOf(term.toLocaleLowerCase());
      const hit = index >= 0 ? {index, length:term.length} : variants.match(part, term, state.hanriFold);
      if (hit && (!found || offset + hit.index < found.index || offset + hit.index === found.index && hit.length > found.length)) {
        found = { index:offset + hit.index, length:hit.length };
      }
    }
    if (!found) {
      fragment.append(document.createTextNode(value.slice(offset)));
      break;
    }
    if (found.index > offset) fragment.append(document.createTextNode(value.slice(offset, found.index)));
    const mark = document.createElement("mark");
    mark.textContent = value.slice(found.index, found.index + found.length);
    fragment.append(mark);
    offset = found.index + found.length;
  }
  return fragment;
}

function renderFilters() {
  filters.replaceChildren();
  for (const kind of ["all", "page", "guide", "song", "story", "tool"]) {
    const count = kind === "all" ? state.documents.length : state.documents.filter(item => item.kind === kind).length;
    if (!count) continue;
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = `${messages[kind]} ${count}`;
    button.setAttribute("aria-pressed", String(state.kind === kind));
    button.addEventListener("click", () => {
      state.kind = kind;
      state.page = 1;
      renderFilters();
      render();
    });
    filters.append(button);
  }
}

function pageButton(label, page, options = {}) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = label;
  if (options.label) button.setAttribute("aria-label", options.label);
  if (options.current) button.setAttribute("aria-current", "page");
  button.disabled = options.disabled || false;
  button.addEventListener("click", () => {
    state.page = page;
    render();
    document.querySelector("#siteSearchSummary").scrollIntoView({ behavior: "smooth", block: "start" });
  });
  return button;
}

function renderPagination(totalPages) {
  pagination.replaceChildren();
  pagination.hidden = totalPages <= 1;
  if (totalPages <= 1) return;
  pagination.append(pageButton("‹", state.page - 1, { label: messages.previous, disabled: state.page === 1 }));
  const pages = new Set([1, totalPages, state.page - 1, state.page, state.page + 1].filter(page => page >= 1 && page <= totalPages));
  let previous = 0;
  for (const page of [...pages].sort((a, b) => a - b)) {
    if (page - previous > 1) {
      const ellipsis = document.createElement("span");
      ellipsis.textContent = "…";
      ellipsis.setAttribute("aria-hidden", "true");
      pagination.append(ellipsis);
    }
    pagination.append(pageButton(String(page), page, { current: page === state.page }));
    previous = page;
  }
  pagination.append(pageButton("›", state.page + 1, { label: messages.next, disabled: state.page === totalPages }));
}

function setQueryUrl() {
  const url = new URL(location.href);
  if (input.value.trim()) url.searchParams.set("q", input.value.trim());
  else url.searchParams.delete("q");
  if (state.kind !== "all") url.searchParams.set("type", state.kind);
  else url.searchParams.delete("type");
  if (state.page > 1) url.searchParams.set("page", String(state.page));
  else url.searchParams.delete("page");
  history.replaceState(null, "", url.pathname + url.search);
}

// Search the original text in either mode. Switch before clipping the excerpt so a
// syllable at its edge keeps the same tone it has in the full reading.
function displayContent(item) {
  const display = window.TliSandhiDisplay;
  const source = item.content;
  if (!display || window.TliSandhiPreference.get() !== "singapore") return source;
  if (item.guideSandhi) {
    const chars = [...source];
    for (const index of item.guideSandhi) chars[index] = chars[index] === "ꞈ" ? "ˏ" : "ˊ";
    return display.singaporeLomari(chars.join(""));
  }
  if (item.kind === "story" || (item.kind === "song" && !item.fixedSong)) {
    return display.singaporeLomari(display.singaporeReading(source));
  }
  return source;
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

// The first few entries the Dictionary itself would list for this query, and a link to all of them.
// Returns how many there are.
function renderDictionary() {
  dictionaryResults.replaceChildren();
  const query = input.value.trim();
  const groups = query && state.kind === "all"
    ? dictionarySearch.rankGroups(state.dictionary, imeCore.queryVariants(query), "lomari") : [];
  dictionaryResults.hidden = !groups.length || state.page > 1;
  if (dictionaryResults.hidden) return groups.length;
  const display = window.TliSandhiPreference.get() === "singapore" ? window.TliSandhiDisplay : null;
  const href = path => window.TliSiteLanguage.href(path);
  const count = `${groups.length.toLocaleString("en")} ${groups.length === 1 ? messages.result : messages.results}`;
  const list = element("ul", "site-search-entries");
  for (const group of groups.slice(0, DICTIONARY_RESULTS)) {
    const entry = group.canonicalEntry;
    const lomari = imeCore.normalizeApostrophes(display ? display.singaporeLomari(entry.lomari || "").normalize("NFC") : entry.lomari || "");
    const link = element("a", "site-search-entry");
    link.href = href(`${dictionarySearch.entryPath(entry.id)}?${new URLSearchParams({ from: query })}`);
    const headword = element("span", "site-search-entry-headword");
    if (group.kind === "hangul_override") {
      headword.append(imeCore.renderToneMarkedReading(display ? display.singaporeReading(entry.reading) : entry.reading));
    } else headword.append(imeCore.displayTextNode(group.hanri));
    link.append(headword, " ", element("span", "site-search-entry-lomari", lomari));
    const item = document.createElement("li");
    const glosses = [...new Set(group.readings.map(reading => reading.english).filter(Boolean))];
    item.append(link, element("p", "site-search-entry-gloss", glosses.join("; ")));
    list.append(item);
  }
  const all = element("a", "site-search-dictionary-all",
    groups.length > DICTIONARY_RESULTS ? messages.dictionaryAll : messages.dictionaryOpen);
  all.href = href(`/dictionary/?${new URLSearchParams({ q: query })}`);
  dictionaryResults.append(element("h2", "", `${messages.dictionary} · ${count}`), list, all);
  return groups.length;
}

function render() {
  results.replaceChildren();
  if (!state.loaded) return;
  const queryTerms = terms(input.value);
  if (!queryTerms.length) {
    summary.textContent = messages.initial;
    pagination.hidden = true;
    dictionaryResults.hidden = true;
    setQueryUrl();
    return;
  }
  const found = matches();
  const totalPages = Math.ceil(found.length / RESULTS_PER_PAGE);
  state.page = totalPages ? Math.min(Math.max(state.page, 1), totalPages) : 1;
  const start = (state.page - 1) * RESULTS_PER_PAGE;
  const shown = found.slice(start, start + RESULTS_PER_PAGE);
  const dictionaryMatches = renderDictionary();
  if (!found.length) summary.textContent = dictionaryMatches ? messages.dictionaryOnly : messages.noResults;
  else {
    const unit = found.length === 1 ? messages.result : messages.results;
    summary.textContent = `${found.length} ${unit} · ${messages.showing} ${start + 1}–${start + shown.length}`;
  }
  for (const { document: item } of shown) {
    const article = document.createElement("article");
    article.className = "site-search-result";
    const meta = document.createElement("span");
    meta.className = "site-search-result-kind";
    meta.textContent = messages[item.kind] || item.kind;
    const heading = document.createElement("h2");
    const link = document.createElement("a");
    link.href = item.url;
    link.append(highlightedText(item.title, queryTerms));
    heading.append(link);
    const snippet = excerpt(displayContent(item), queryTerms);
    const paragraph = document.createElement("p");
    if (snippet.before) paragraph.append("…");
    paragraph.append(highlightedText(snippet.text, queryTerms));
    if (snippet.after) paragraph.append("…");
    article.append(meta, heading, paragraph);
    results.append(article);
  }
  renderPagination(totalPages);
  setQueryUrl();
}

document.querySelector("#siteSearchForm").addEventListener("submit", event => { event.preventDefault(); render(); });

async function load() {
  summary.textContent = messages.loading;
  try {
    const [index, hanriFold] = await Promise.all([fetchSearchJson(INDEX_URL), variants.loadHanriFold()]);
    state.hanriFold = { ...hanriFold, ...variants.toneMarkFold };
    state.documents = (index.languages[language] || []).map(document => ({
      ...document,
      guideSandhi: index.guideSandhi?.[document.id],
      fixedSong: index.fixedSongs?.includes(document.url.split("?")[0]),
      foldedTitle: variants.fold(normalized(document.titleSearch), state.hanriFold),
      foldedContent: variants.fold(normalized(document.content), state.hanriFold),
    }));
    const params = new URLSearchParams(location.search);
    searchBox.setValue(params.get("q") || "");
    const requestedKind = params.get("type") || "all";
    state.kind = ["all", "page", "guide", "song", "story", "tool"].includes(requestedKind) ? requestedKind : "all";
    state.page = Math.max(1, Number.parseInt(params.get("page"), 10) || 1);
    state.loaded = true;
    renderFilters();
    render();
  } catch (error) {
    console.error(error);
    summary.textContent = messages.error;
  }
}

window.TliSandhiPreference.onChange(render);
load();
// The page results do not wait for the larger dictionary file, nor fail with it.
dictionaryEntries.then(entries => {
  state.dictionary = dictionarySearch.groupEntries(entries);
  render();
}).catch(error => console.error(error));

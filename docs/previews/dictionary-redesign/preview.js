// Redesign preview (docs/dictionary-search-redesign-plan.md, "Preview"). It runs after the real
// apps/dictionary/app.js and replaces only its drawing: search, scoring, data, audio and the
// Taipei/Singapore preference are the app's own. Global functions declared here (renderResults)
// take the place of the app's, so the search box, category buttons and sandhi switch call them.
//
// The preview lives on one address: ?q=…&limit=…&offset=… is a results page, and
// ?entry=<ID>&from=…&fromOffset=… stands in for an entry page at /dictionary/<headword>/.

const PV_LIMITS = [20, 50, 100, 250, 500];
const pvStart = new URLSearchParams(location.search);
let pvEntryId = pvStart.get("entry") || "";
let pvLimit = PV_LIMITS.includes(Number(pvStart.get("limit"))) ? Number(pvStart.get("limit")) : 20;
let pvOffset = Math.max(0, Number(pvStart.get("offset")) || 0);
let pvLastSearch = null;
if (pvStart.get("category")) state.activeCategory = pvStart.get("category");

function pvSetAddress(params) {
  const url = new URL(location.href);
  const lang = url.searchParams.get("lang");
  url.search = "";
  for (const [key, value] of Object.entries({ ...params, lang })) {
    if (value !== "" && value !== null && value !== undefined) url.searchParams.set(key, value);
  }
  history.replaceState(history.state, "", url);
}

function pvElement(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

// Every group the search finds, best first (the app's own scoring, without its 10-per-page cut).
function pvMatches() {
  const rawQuery = searchInput.value.trim();
  const queries = queryVariants(rawQuery);
  const matches = state.groups
    .filter(group => !state.activeCategory || group.categories.includes(state.activeCategory))
    .map(group => ({ group, score: queries.length ? scoreGroup(group, queries, state.inputMode) : (state.activeCategory ? 1 : 0) }))
    .filter(item => item.score > 0)
    .sort((a, b) => b.score - a.score || ImeCore.compareCanonicalEntries(a.group.canonicalEntry, b.group.canonicalEntry))
    .map(item => item.group);
  return { rawQuery, queries, matches };
}

// The headword alone, no ruby: Hanri as written, a Hangul entry with its tone marks.
function pvHeadword(group) {
  const entry = group.canonicalEntry;
  const node = pvElement("span");
  if (group.kind === "hangul_override") {
    node.className = "entry-headword-hangul";
    node.append(renderToneMarkedReading(shownReading(entry.reading), readingVaries(entry.reading)));
  } else {
    node.append(displayTextNode(group.hanri));
  }
  return node;
}

function pvEntryHref(group, entryId = group.canonicalEntry.id) {
  const params = new URLSearchParams({ entry: entryId });
  const query = searchInput.value.trim();
  if (query) params.set("from", query);
  if (pvOffset) params.set("fromOffset", pvOffset);
  if (pvLimit !== 20) params.set("fromLimit", pvLimit);
  if (state.activeCategory) params.set("fromCategory", state.activeCategory);
  const lang = new URLSearchParams(location.search).get("lang");
  if (lang) params.set("lang", lang);
  return `?${params}`;
}

// One result: headword link and Lomari on the first line, the meaning on the second.
function pvResultRow(group, href = pvEntryHref(group)) {
  const row = pvElement("li", "pv-row");
  const head = pvElement("div", "pv-row-head");
  const link = pvElement("a", "pv-title");
  link.href = href;
  link.append(pvHeadword(group));
  // The headword's text is drawn for the eye; screen readers get the headword and Lomari as words.
  const shown = normalizeApostrophes(shownLomari(group.canonicalEntry.lomari || ""));
  link.setAttribute("aria-label", `${entryHeadword(group.canonicalEntry.id)}, ${shown}`);
  const lomari = pvElement("span", "pv-lomari");
  lomari.setAttribute("aria-hidden", "true");
  lomari.replaceChildren(...lomariShownParts(group.canonicalEntry.lomari || ""));
  head.append(link, lomari);
  const glosses = [...new Set(group.readings.map(entry => entry.english).filter(Boolean))];
  row.append(head, pvElement("p", "pv-gloss", glosses.join("; ")));
  return row;
}

function pvIsExact(group, queries) {
  const entry = group.canonicalEntry;
  return queries.some(query => query === group.search.hanri || query === group.search.simplified
    || query === normalizeText(entry.lomari || "") || query === entry.lomariKey
    || query === normalizeText(entry.reading || "") || query === normalizeText(entry.readingBase || ""));
}

function pvPager(total) {
  const nav = pvElement("div", "pv-pager");
  const sizeLabel = pvElement("label", "pv-size");
  const select = pvElement("select");
  select.setAttribute("aria-label", "Results per page");
  for (const limit of PV_LIMITS) {
    const option = pvElement("option", "", `${limit} items`);
    option.value = String(limit);
    option.selected = limit === pvLimit;
    select.append(option);
  }
  select.addEventListener("change", () => {
    pvLimit = Number(select.value);
    pvOffset = 0;
    renderResults();
  });
  sizeLabel.append(select);
  const button = (label, offset, disabled) => {
    const item = pvElement("button", "pv-page-button", label);
    item.type = "button";
    item.disabled = disabled;
    item.addEventListener("click", () => {
      pvOffset = offset;
      renderResults();
      results.scrollIntoView({ block: "start", behavior: "smooth" });
    });
    return item;
  };
  const pages = pvElement("div", "pv-pages");
  pages.append(
    button("First page", 0, pvOffset === 0),
    button("Previous page", Math.max(0, pvOffset - pvLimit), pvOffset === 0),
    button("Next page", pvOffset + pvLimit, pvOffset + pvLimit >= total),
  );
  nav.append(sizeLabel, pages);
  return nav;
}

function renderResults() {
  if (!state.loaded) return;
  searchBox.renderCandidates();
  const { rawQuery, queries, matches } = pvMatches();
  const search = `${rawQuery}\u0000${state.activeCategory}`;
  // A new search or category leaves the entry view and starts at the first page.
  if (pvLastSearch !== null && search !== pvLastSearch) {
    pvEntryId = "";
    pvOffset = 0;
  }
  pvLastSearch = search;
  results.replaceChildren();
  pagination.replaceChildren();
  document.querySelector(".category-browser").hidden = Boolean(pvEntryId);
  if (pvEntryId && !rawQuery && !state.activeCategory) {
    pvRenderEntry();
    return;
  }
  document.title = "Dictionary redesign preview · HokkienLang";
  pvSetAddress({ q: rawQuery, category: state.activeCategory, limit: pvLimit === 20 ? "" : pvLimit, offset: pvOffset || "" });

  if (!rawQuery && !state.activeCategory) {
    summaryBar.hidden = true;
    pagination.hidden = true;
    return;
  }
  summaryBar.hidden = false;
  if (!matches.length) {
    const empty = pvElement("div", "empty-state");
    empty.append(pvElement("strong", "", "No matching entries yet"),
      pvElement("span", "", "Try Hanri, Tangliengim Hangul, Lomari, or English meanings."));
    results.append(empty);
    resultSummary.textContent = "0 results";
    pagination.hidden = true;
    return;
  }

  if (pvOffset >= matches.length) pvOffset = Math.floor((matches.length - 1) / pvLimit) * pvLimit;
  const shown = matches.slice(pvOffset, pvOffset + pvLimit);
  const prefix = state.activeCategory ? `${activeCategoryLabel()} · ` : "";
  resultSummary.textContent = `${prefix}Results ${pvOffset + 1} – ${pvOffset + shown.length} of ${matches.length.toLocaleString("en")}`;

  const exact = rawQuery ? matches.filter(group => pvIsExact(group, queries)).slice(0, 5) : [];
  if (exact.length) {
    const note = pvElement("p", "pv-exact");
    note.append(exact.length === 1 ? "There is an entry for " : "There are entries for ");
    exact.forEach((group, index) => {
      if (index) note.append(", ");
      const link = pvElement("a");
      link.href = pvEntryHref(group);
      link.append(pvHeadword(group));
      note.append(link);
    });
    results.append(note);
  }
  const list = pvElement("ol", "pv-results");
  list.append(...shown.map(group => pvResultRow(group)));
  results.append(list);
  pagination.hidden = false;
  pagination.append(pvPager(matches.length));
}

function pvSection(title, ...content) {
  const section = pvElement("section", "pv-section");
  section.append(pvElement("h3", "pv-section-title", title), ...content);
  return section;
}

function pvDetail(list, term, ...value) {
  if (!value.length || value.every(item => !item)) return;
  const dt = pvElement("dt", "", term);
  const dd = pvElement("dd");
  dd.append(...value.filter(Boolean));
  list.append(dt, dd);
}

// The entry page: everything about one entry, with its audio.
function pvRenderEntry() {
  summaryBar.hidden = true;
  pagination.hidden = true;
  const group = state.groups.find(item => item.readings.some(entry => entry.id === pvEntryId));
  const from = pvStart.get("from") || "";
  const back = pvElement("a", "pv-back");
  const backParams = new URLSearchParams();
  if (from) backParams.set("q", from);
  if (pvStart.get("fromCategory")) backParams.set("category", pvStart.get("fromCategory"));
  if (pvStart.get("fromLimit")) backParams.set("limit", pvStart.get("fromLimit"));
  if (pvStart.get("fromOffset")) backParams.set("offset", pvStart.get("fromOffset"));
  if (pvStart.get("lang")) backParams.set("lang", pvStart.get("lang"));
  back.href = `?${backParams}`;
  back.textContent = from ? `← Results for “${from}”` : "← Dictionary";
  results.append(back);
  if (!group) {
    results.append(pvElement("p", "empty-state", "This entry is not in the dictionary."));
    return;
  }
  const entry = group.readings.find(item => item.id === pvEntryId);
  const headword = entryHeadword(pvEntryId);
  document.title = `${headword} ${normalizeApostrophes(shownLomari(entry.lomari || ""))} · Dictionary · HokkienLang`;
  pvSetAddress({ entry: pvEntryId, from, fromOffset: pvStart.get("fromOffset"), fromLimit: pvStart.get("fromLimit"), fromCategory: pvStart.get("fromCategory") });

  const article = pvElement("article", "pv-entry");
  const head = pvElement("header", "pv-entry-head");
  const word = pvElement("h2", "hanri pv-entry-headword");
  word.append(renderEntryHeadword(group));
  const lomari = pvElement("p", "pv-entry-lomari");
  lomari.replaceChildren(...lomariShownParts(entry.lomari || ""));
  // Listen and Copy are the app's own buttons for this reading (renderReading).
  const actions = renderReading(entry).querySelector(".reading-actions");
  actions.classList.add("pv-entry-actions");
  const titleBlock = pvElement("div");
  titleBlock.append(word, lomari);
  head.append(titleBlock, actions);
  article.append(head);

  const meanings = String(entry.english || "").split(/\s*;\s*/).filter(Boolean);
  if (meanings.length > 1) {
    const list = pvElement("ol", "pv-meanings");
    list.append(...meanings.map(meaning => pvElement("li", "", meaning)));
    article.append(pvSection("Meanings", list));
  } else if (meanings.length) {
    article.append(pvSection("Meaning", pvElement("p", "pv-meaning", meanings[0])));
  }

  if (group.readings.length > 1) {
    const readings = pvElement("div", "readings");
    readings.append(...group.readings.map(renderReading));
    article.append(pvSection("Readings", readings));
  }

  const details = pvElement("dl", "pv-details");
  const mandarin = entry.mandarin_trad && entry.mandarin_simp && entry.mandarin_simp !== entry.mandarin_trad
    ? `${entry.mandarin_trad} (simplified: ${entry.mandarin_simp})` : entry.mandarin_trad;
  pvDetail(details, "Mandarin", mandarin);
  pvDetail(details, "Simplified", entry.simplified && entry.simplified !== group.hanri ? entry.simplified : "");
  pvDetail(details, "Formerly written", (entry.headwordAliases || []).join(", "));
  const categories = group.categories.map(id => {
    const chip = pvElement("a", "pv-chip", siteText(state.categories.find(category => category.id === id)?.label || id));
    chip.href = `?category=${encodeURIComponent(id)}`;
    return chip;
  });
  pvDetail(details, "Categories", ...categories);
  pvDetail(details, "Type", siteText(visibleKind(group.kind)));
  pvDetail(details, "Address", `/dictionary/${headword}/${entryIdParts(pvEntryId).ordinal ? `${String(entryIdParts(pvEntryId).ordinal).padStart(2, "0")}/` : ""}`);
  article.append(pvSection("Details", details));
  results.append(article);

  const base = entryIdParts(pvEntryId).base;
  const others = state.groups.filter(item => item !== group && item.readings.some(reading => entryIdParts(reading.id).base === base));
  if (others.length) {
    const list = pvElement("ol", "pv-results");
    list.append(...others.map(item => pvResultRow(item, `?entry=${encodeURIComponent(item.canonicalEntry.id)}`)));
    const related = pvSection(`Other entries for ${headword}`, list);
    related.classList.add("pv-related");
    results.append(related);
  }
}

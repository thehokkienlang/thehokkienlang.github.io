// Which dictionary entries match a query, in what order, and where each entry's page is. Used by the
// Dictionary and by the site search, so both always find the same entries. Needs web-ime-core.js.
(function (root) {
  "use strict";
  const ImeCore = root.TangliengimImeCore;
  const { normalizeEnglishSearch, normalizeLomariSearchAliases, normalizeText, searchableEntry } = ImeCore;

  function entryIdParts(id) {
    const split = String(id || "").lastIndexOf("_");
    return { base: id.slice(0, split), ordinal: Number(id.slice(split + 1)) };
  }

  function entryHeadword(id) {
    return entryIdParts(id).base.split("_").map(label => String.fromCodePoint(parseInt(label.slice(2), 16))).join("");
  }

  // Percent-encodes like Python's quote(safe=""), which also escapes ! ' ( ) *.
  function entryPath(id) {
    const { ordinal } = entryIdParts(id);
    const headword = encodeURIComponent(entryHeadword(id))
      .replace(/[!'()*]/g, char => `%${char.charCodeAt(0).toString(16).toUpperCase()}`);
    return `/dictionary/${headword}/${ordinal ? `${String(ordinal).padStart(2, "0")}/` : ""}`;
  }

  function groupKeyForEntry(entry) {
    const headword = entry.hanri || entry.reading;
    const reading = normalizeText(entry.readingBase || entry.reading || headword);
    return `${headword}\u0000${reading}`;
  }

  function visibleDictionaryEntry(entry) {
    return searchableEntry(entry) && !entry.correctedFrom && !entry.autoSandhi;
  }

  function groupEntries(entries) {
    const byHeadwordReading = new Map();
    for (const entry of entries.filter(visibleDictionaryEntry)) {
      const headword = entry.hanri || entry.reading;
      const key = groupKeyForEntry(entry);
      if (!byHeadwordReading.has(key)) {
        byHeadwordReading.set(key, {
          hanri: headword,
          kind: entry.kind,
          canonicalEntry: entry,
          readings: [],
          categories: [],
          search: {
            hanri: normalizeText(headword),
            simplified: normalizeText(ImeCore.stripLegacyInlineToneMarks(entry.simplified || "")),
            simplifiedRaw: normalizeText(entry.simplified || ""),
            mandarinTrad: "",
            mandarinSimp: "",
            reading: "",
            readingBase: "",
            lomari: "",
            lomariAliases: "",
            english: "",
            all: "",
          },
        });
      }

      const group = byHeadwordReading.get(key);
      if (ImeCore.compareCanonicalEntries(entry,group.canonicalEntry)<0) group.canonicalEntry = entry;
      group.readings.push(entry);
    }

    const groups = [...byHeadwordReading.values()];
    for (const group of groups) {
      group.readings.sort((a, b) =>
        ImeCore.compareCanonicalEntries(a,b)
      );
      group.categories = [...new Set(group.readings.flatMap((item) => item.categories || []))];
      group.search.reading = normalizeText(group.readings.flatMap((item) => [item.reading, ...(item.readingAliases || [])]).join(" "));
      group.search.headwordAliases = normalizeText(group.readings.flatMap((item) => item.headwordAliases || []).join(" "));
      group.search.readingBase = normalizeText(group.readings.flatMap((item) => [item.readingBase,
        ...(item.readingAliases || []).map(value => root.TangliengimHangulIme.normalizeReadingBase(value))]).join(" "));
      group.search.lomari = normalizeText(group.readings.map((item) => item.lomari).join(" "));
      group.search.lomariAliases = normalizeLomariSearchAliases(group.readings.map((item) => item.lomari).join(" "));
      group.search.english = normalizeEnglishSearch(group.readings.map((item) => item.english || "").join(" "));
      group.search.mandarinTrad = normalizeText(group.readings.map((item) => item.mandarin_trad || "").join(" "));
      group.search.mandarinSimp = normalizeText(group.readings.map((item) => item.mandarin_simp || "").join(" "));
      group.search.all = [
        group.search.hanri,
        group.search.headwordAliases,
        group.search.simplified,
        group.search.simplifiedRaw,
        group.search.mandarinTrad,
        group.search.mandarinSimp,
        group.search.reading,
        group.search.readingBase,
        group.search.lomari,
        group.search.lomariAliases,
        group.search.english,
        normalizeText(group.readings.map((item) => item.raw?.reading || "").join(" ")),
      ].join(" ");
    }

    return groups.sort((a, b) => ImeCore.compareCanonicalEntries(a.canonicalEntry,b.canonicalEntry));
  }

  function scoreField(value, query, boost) {
    if (!value) return 0;
    if (value === query) return 100 + boost;
    if (value.startsWith(query)) return 80 + boost;
    if (value.includes(query)) return 55 + boost;
    return 0;
  }

  function scoreMixedScriptPair(traditional, simplified, query, boost) {
    const traditionalChars = [...String(traditional || "")];
    const simplifiedChars = [...String(simplified || "")];
    const queryChars = [...String(query || "")];
    if (!queryChars.length || traditionalChars.length !== simplifiedChars.length || queryChars.length > traditionalChars.length) return 0;
    const matchesAt = start => queryChars.every((char, offset) =>
      char === traditionalChars[start + offset] || char === simplifiedChars[start + offset]
    );
    if (queryChars.length === traditionalChars.length && matchesAt(0)) return 100 + boost;
    if (matchesAt(0)) return 80 + boost;
    for (let start = 1; start <= traditionalChars.length - queryChars.length; start += 1) {
      if (matchesAt(start)) return 55 + boost;
    }
    return 0;
  }

  function scoreGroup(group, queries, mode) {
    if (!queries.length) {
      return 0;
    }

    const fields = [
      { name: "hanri", boost: mode === "hanri-hangul" ? 6 : 0 },
      { name: "headwordAliases", boost: 6 },
      { name: "simplified", boost: mode === "hanri-hangul" ? 6 : 0 },
      { name: "simplifiedRaw", boost: mode === "hanri-hangul" ? 6 : 0 },
      { name: "mandarinTrad", boost: 0 },
      { name: "mandarinSimp", boost: 0 },
      { name: "reading", boost: mode === "hanri-hangul" ? 6 : 0 },
      { name: "readingBase", boost: mode === "hanri-hangul" ? 6 : 0 },
      { name: "lomari", boost: mode === "lomari" ? 6 : 0 },
      { name: "english", boost: 0 },
    ];

    let best = 0;
    for (const query of queries) {
      best = Math.max(best,
        scoreMixedScriptPair(group.search.hanri, group.search.simplified, query, mode === "hanri-hangul" ? 6 : 0),
        scoreMixedScriptPair(group.search.mandarinTrad, group.search.mandarinSimp, query, 0)
      );
      for (const field of fields) {
        const value = field.name === "lomari"
          ? `${group.search.lomari || ""} ${group.search.lomariAliases || ""}`.trim()
          : group.search[field.name] || "";
        best = Math.max(best, scoreField(value, query, field.boost));
      }
    }

    return best;
  }

  // A headword default (the *咖啡* rows of data/dictionary_priority.tsv) comes before the other readings
  // of the same word. Readings that score alike trade places among their own positions, so other
  // headwords keep theirs.
  function putDefaultReadingsFirst(matches) {
    const isDefault = ({ group }) => {
      const key = `*${ImeCore.rankingLookupKey(group.hanri)}*`;
      return group.readings.some(entry => entry.staticRanks?.[key] !== undefined);
    };
    const positions = new Map();
    matches.forEach((match, index) => {
      const key = `${match.score}\u0000${match.group.hanri}`;
      positions.set(key, [...(positions.get(key) || []), index]);
    });
    const ordered = [...matches];
    for (const indexes of positions.values()) {
      if (indexes.length < 2) continue;
      const readings = indexes.map(index => matches[index]);
      const sorted = [...readings.filter(isDefault), ...readings.filter(match => !isDefault(match))];
      indexes.forEach((index, i) => { ordered[index] = sorted[i]; });
    }
    return ordered;
  }

  // The groups whose headword is exactly the query, written in Hanri or Hangul, or its Lomari
  // ("There is an entry for 公", as on Wiktionary).
  function exactMatches(groups, queries) {
    return groups.filter(group => group.readings.some(entry => queries.some(query =>
      query === group.search.hanri || query === group.search.simplified
      || query === normalizeText(entry.lomari || "") || query === entry.lomariKey
      || query === normalizeText(entry.reading || "") || query === normalizeText(entry.readingBase || "")
    )));
  }

  // The matching groups, best first. Without a query every group scores emptyScore.
  function rankGroups(groups, queries, mode, emptyScore = 0) {
    return putDefaultReadingsFirst(groups
      .map(group => ({ group, score: queries.length ? scoreGroup(group, queries, mode) : emptyScore }))
      .filter(item => item.score > 0)
      .sort((a, b) =>
        b.score - a.score ||
        ImeCore.compareCanonicalEntries(a.group.canonicalEntry, b.group.canonicalEntry)
      )).map(item => item.group);
  }

  root.TliDictionarySearch = { entryIdParts, entryHeadword, entryPath, exactMatches, groupEntries, rankGroups, scoreGroup };
})(window);

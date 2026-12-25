# Dictionary redesign: compact search results, detailed entry pages

> **Search results: superseded 2026-12-25.** Part 1 below (one plain line per
> entry, nothing plays) is no longer how results look. The entry pages (Part 2)
> are unchanged. The search page is now, in `apps/dictionary/`:
>
> - **Search first.** The box is the shared one's `large` variant, with the 한글
>   switch inside it. The "Tap Shift" line shows only while that keyboard is on.
>   The entry count and the "under construction" note close the page.
> - **Before a search:** sample searches and Browse. **With results:** All, Food
>   and Place names as filters, and the number of words.
> - **Grouped by why they match** (`groupWords` and `matchKind` in
>   `shared/web-dictionary-search.js`): the word itself, its reading, one of its
>   meanings or its Mandarin equivalent, then the same as part of something
>   longer. This replaces the "There is an entry for" note. The ranking itself
>   (`rankGroups`), which the site search shares, is unchanged.
> - **One row per word.** Its matching readings share the row, each with its
>   Hangul, Lomari and Listen button. Readings with the same meaning share one
>   gloss. Paging counts words, not entries.
> - **The matching part is marked,** unless the whole text matches.

Status: implemented 2026-12-11, apart from the open questions below. Differences from this plan: result rows and the entry page are
built in `app.js` rather than from `<template>`s, so `tools/check_web_apps.cjs`
can draw them; result links carry the category as `fromCategory`, because a
`category` or `q` on an entry page now redirects to the search page. The
Chinese labels were confirmed on 2026-12-11, with "Formerly written" as
之前寫作 / 之前写作. A clickable preview of the design is in
[`previews/dictionary-redesign/`](previews/dictionary-redesign/) (see
[Preview](#preview)). Display changes only. No dictionary data, readings, tones,
glosses or Hanri choices change.

## Goal

The search page lists results the way a web search engine does: one short,
scannable line per entry that links to the entry's own page. Audio, copying and
the extra details appear only on the entry page (`/dictionary/<headword>/`,
built since `e80a887`).

## What exists today

- **Search results** (`renderResults` → `renderEntryCard` in
  `apps/dictionary/app.js`): a large card per headword-and-reading group, holding
  - the headword with its TLI reading as ruby;
  - a kind label (Hanri, Hangul, Mixed);
  - up to 8 readings, each with Lomari, English, **Listen** and **Copy**.

  10 results per page.
- **Entry page**: the same card with every reading. It is followed by
  "Other entries for 公", which are cards too. A `?q=` or a category on an entry
  page replaces the entry with search results in place.
- **Tests** in `tools/check_web_apps.cjs` work on `state`, `searchGroups()`,
  `entryPath()` and `audioForPreference()`, not on card markup. They should
  survive the redesign with small changes.

## Data an entry page can show

Counts are for the 3112 listed entries in the current build. Every field below
is already in `public/data/hokkien-hanri-dict.json`.

| Field | Entries | Use on the entry page |
|---|---|---|
| `english` | 3108 | Meanings. Median 12 characters, longest 101. Split on `;` into a list |
| `lomari` | all | Romanisation, under the headword |
| `audio` (+ `audio.singapore`) | most | Listen button, following the Taipei/Singapore preference |
| `mandarin_trad` / `mandarin_simp` | 3104 | "Mandarin" row. Show the simplified form only when it differs |
| `simplified` | 1438 differ from the headword | "Simplified" row, only when different |
| `categories` | 185 | Category chips (Food, Place names) |
| `headwordAliases` | 3 (嚉 ← 𨘗, 麵粉粿 ← 米粉粿, 好空 ← 好康) | "Formerly written" row |
| `readingAliases` | 10 (e.g. 傳說 ← 퇀솯) | Older reading spellings; see open question 4 |
| other entries with the same headword | — | "Other entries for 公" |

`form` is always 本 and `citationReading` is always empty, so neither is worth
showing.

## Part 1: compact search results

Each result is one link row to the entry page. Nothing in the row plays or
copies.

```
好空  hô-khâng
good things; benefits; a good deal

公  kông
male
```

- **Line 1: the headword as a link**, then its Lomari in a muted colour. The
  Lomari follows the Taipei/Singapore preference, using `shownLomari` and
  `lomariShownParts` as today.
- **Line 2: the gloss.** It shows the group's English on one line, cut with an
  ellipsis by CSS (`text-overflow`), not by trimming the text.
- **A group with several rows** (6 groups, e.g. 當 당) shows its first row's
  Lomari and joins the distinct glosses with `;`.
- **No buttons.** The **Listen**/**Copy** buttons, the kind label and the
  8-readings limit leave the results.
- **The whole row is the link target.** The headword is the visible link text,
  and the row gets a hover and focus state.
- **Screen readers hear the headword and Lomari as words.** The drawn headword
  is invisible to them, so each link gets `aria-label="好空, hô-khâng"`, and the
  Lomari beside it is `aria-hidden`.
- **No ruby reading** over the headword in result rows. The row shows the
  headword and Lomari only; the TLI reading appears on the entry page.
- **Search scoring, grouping and the empty-search state are unchanged.**

### Paging, following Wiktionary

Modelled on Wiktionary's search page (`Special:Search`, checked 2026-12-11):

- **20 results per page by default**, with a page-size menu of 20, 50, 100, 250
  and 500 items. Rows are light, so even 500 render quickly.
- **Summary line**: "Results 1 – 20 of 2,344", replacing
  "12 results · showing 1–12". With a category chosen it keeps its
  "Food · " prefix.
- **First, Previous and Next buttons** replace today's numbered pages and
  ellipses (`paginationItems`). Wiktionary has no Last button, so neither do we.
- **Exact-match note**: when the query is exactly a headword's Hanri, Hangul
  or Lomari, a line above the results reads "There is an entry for 公", linking
  to its page. Results still follow, as on Wiktionary.
- **The address keeps the page**: `?q=kang&limit=20&offset=20`, updated with
  `history.replaceState` as `q` is today. The defaults (`limit=20`,
  `offset=0`) are left out of the address. A reload or a shared link opens
  the same page of results.
- **The page-size choice lives in the address only**, as for Wiktionary
  visitors who aren't logged in. Nothing is stored in the browser.

### Remembering the search

- **Result links carry the search**:
  `/dictionary/好空/?from=khang&fromOffset=20`. They also carry the category
  and page size when these differ from the defaults (`&category=food`,
  `&fromLimit=50`).
- **The entry page reads these** only to build a "← Results for “khang”" link
  back to the same results page (`/dictionary/?q=khang&offset=20`). It never
  fills the search box from them.
- **Typing on an entry page goes to the search page.** Pressing Enter in the
  search box, or picking a candidate, takes the visitor to
  `/dictionary/?q=…`, instead of swapping the entry for results in place. This
  removes today's mixed state, where `/dictionary/公/?q=kaya` shows kaya results
  under 公's address.
- **Language links** in the header already keep the query string, so `from`
  survives a language switch.

## Part 2: detailed entry page

Order on the page, top to bottom:

1. **Back link**: "← Results for “khang”" when `from` is present. Otherwise
   "← Dictionary".
2. **Headword block**
   - the headword, large, with the TLI reading as ruby (today's
     `renderEntryHeadword`);
   - the Lomari beneath it;
   - **Listen** and **Copy** beside it, with today's `renderReading` behaviour.
     Copy gives reading + tab + Lomari, in the reader's sandhi preference.
3. **Meanings**: the English split on `;` into a numbered list. A single
   meaning shows as plain text.
4. **Readings** (only for groups with more than one row): each row with its
   Lomari, English, Listen and Copy.
5. **Details**, a definition list with one line per field that has a value:
   - Mandarin
   - Simplified
   - Formerly written, linking to the old address, which redirects here
   - Categories, as chips linking to `/dictionary/?category=food` (needs the
     search page to read `category` from the URL, a small addition)
   - Type (Hanri, Hangul, Mixed), moved here from the results
6. **Other entries for 公**, shown as compact result rows from Part 1.

Other details:

- **Tab title**: as now, "好空 hô-khâng · Dictionary · HokkienLang".
- **The Singapore preference** redraws the page, as it does now.
- **An unknown entry ID** keeps today's "This entry is not in the dictionary."
  It adds a link to the search page.

## Preview

A clickable sample of both views, built from the real data, search, audio and
Taipei/Singapore switch, with only the drawing replaced. It is never built into
the site or published.

```
python -X utf8 tools/build_site.py
python -X utf8 docs/previews/dictionary-redesign/make_preview.py
python -m http.server 8765 --directory _site
```

Then open http://localhost:8765/dictionary-preview/?q=kang. The next site build
removes the page; run `make_preview.py` again to bring it back.

| File | What it does |
|---|---|
| `make_preview.py` | Copies the built Dictionary page to `_site/dictionary-preview/` without its lock screen, and loads the preview after the real `apps/dictionary/app.js` |
| `preview.js` | Redefines the app's `renderResults` and adds the row, pager and entry views (`pvResultRow`, `pvPager`, `pvRenderEntry`). Search and scoring are the app's own |
| `preview.css` | Styles for both views, using the Dictionary's colour variables, so dark mode works |

How the preview differs from the real build:

- **One address for both views.** An entry shows at `?entry=<ID>&from=…`
  instead of at its own page (`/dictionary/好空/`). Typing on an entry view
  switches to results in place.
- **No lock screen.** The preview is for local viewing only.
- **English only.** The new labels have no Chinese yet, and the header's
  language links lead to the real Dictionary.

`preview.js` is a starting point for the real `renderResultRow` and
`renderEntryDetail` in `apps/dictionary/app.js`, not code to copy as is: it
overrides the app's functions from outside instead of changing them.

## Files to change

| File | Change |
|---|---|
| `apps/dictionary/dictionary-view.html` | Replace `#resultTemplate` with a result-row template and an entry-detail template |
| `apps/dictionary/app.js` | Add `renderResultRow` and `renderEntryDetail`. `renderReading` stays for the entry page. Replace `RESULTS_PER_PAGE`, `paginationItems` and `renderPagination` with the Wiktionary-style limit, offset and First/Previous/Next. Add `limit`/`offset`/`from`/`category` URL handling and the exact-match note. Entry pages send searches to `/dictionary/?q=` |
| `shared/web-search-box.js` | Possibly an option to navigate on submit instead of filtering in place (it already does this for header search boxes via `moreHref`) |
| `apps/dictionary/styles.css` | Row list, back link, headword block, meanings list, details list, chips. Mobile widths |
| `shared/web-dark-theme.css` | Dark colours for the new parts |
| `shared/web-site-language.js` | Chinese for the new labels. Needs reviewed wording for the three languages, as other UI text has (see below) |
| `tools/check_web_apps.cjs` | Assert results have no audio buttons and link to `entryPath`. Assert the entry view has Listen. Assert `from` never fills the search box |
| `tools/check_site.py` | Only if `dictionary-view.html` ids it asserts on change |

### New labels

Each label needs zh-Hant and zh-Hans text:

- "Results for “…”"
- "Results 1 – 20 of 2,344"
- "20 items" (the page-size menu)
- "First page", "Previous page", "Next page"
- "There is an entry for …"
- "Meanings"
- "Readings"
- "Mandarin"
- "Simplified"
- "Formerly written"
- "Categories"
- "Type"

## Constraints

- **No dictionary data changes.** `data/*.tsv`, generated JSON and the three
  reviewed baselines are untouched.
- **Readings shown stay Taipei-stored**, with Singapore derived on display
  (`docs/sandhi-toggle-plan.md`).
- **The Hangul is Hokkien.** Never romanise, sort or voice it as Korean.
- **The password lock, noindex and the sitemap exclusion of entry pages stay
  as they are.**

## Verification

1. `python -X utf8 tools/check_release.py --changed --quiet`
2. **Browser preview** (`built-site`), light and dark, desktop and 375 px:
   - search "khang" → compact rows, no buttons;
   - open a row → entry page with Listen, Copy and the details;
   - back link → the same results page;
   - page size 50, then Next → `limit=50&offset=50` in the address; reload
     keeps the page;
   - switch to Singapore → Lomari and audio change on both views;
   - switch the language → labels in Chinese, `from` kept.
3. **A multi-row group** (當 당) and **a Hangul entry** (가야) on both views.

## Decisions

- **Result rows show no ruby reading** (2026-12-11): headword and Lomari only,
  to keep the list compact.
- **Paging follows Wiktionary** (2026-12-11): 20 per page by default, a
  20/50/100/250/500 menu, First/Previous/Next, and `limit`/`offset` in the
  address.
- **No type label in result rows** (2026-12-11): Hanri, Hangul or Mixed
  appears only in the entry page's details.

## Open questions

1. **Older reading spellings** (`readingAliases`, 10 entries) are corrected
   nonstandard readings. Should the entry page show them, and with what label?
   Wording for Haru.
2. **Sandhi (combining) forms**: the build has an auto-sandhi row for every
   entry. Should entry pages show the combining tone? This is a
   linguistic-display decision for Haru.

# Story Editor: plan

A local editor for stories such as The Egg, opened from **Tangliengim Editors**
beside the Song Editor. It must:

- edit an existing story (The Egg first) without damaging its hand-made markup;
- create a new story, with its English and Traditional Chinese pages, and the
  Simplified page derived as today;
- save locally, validate and publish the same way the Song Editor does.

Status: implemented locally. Nothing here changes readings, tones, glosses,
Hanri choices or story text. Haru approved the seven starting defaults on
2026-11-30: no typed gloss links, Lomari off, preserve handmade spans and use
normal wrapping for typed text, keep The Egg's imported paragraphs as HTML,
use `story-initial`, accept `[^1]`, and keep 荔鏡記 out of scope. Timing,
self-hosted audio and image upload remain later work by separate decision.

## What exists today

**Storage.** One story, stored in three files:

- `content/stories/the-egg.story.html`: the Hokkien text (68
  `<p class="indent-2em">` paragraphs, 5 `<hr>` breaks), shared by every
  language.
- `content/stories/the-egg.json` and `content/zh-hant/stories/the-egg.json`:
  each language's title, credits, recording, footnote table, and the marker
  `<!-- story:the-egg -->` where the story goes.
- `migration/wordpress-map.json` lists both records (the content manifest).

**Hand-made markup in The Egg** that no converter reproduces:

- 371 gloss links (335 with `gloss-link-nowrap`) to Wiktionary, sutian and
  Wikipedia;
- `<ruby title="…">` readings on some words;
- 19 `display:inline-block` spans that stop punctuation wrapping (open item 12
  in `docs/the-egg-formatting-plan.md`);
- the `story-initial` first letter;
- footnote anchors (`_ftnref1`, `_ftnref2`) in the story, pointing at tables
  that live in the language records.

**Editing today.** The Website Editor lists only `*.json` files. It shows the
marker but not the story, so the story is edited by hand in the HTML file.

**The build knows only one story.** These places name The Egg directly and
would ignore or mislabel a second story:

| Where | What is hard-coded |
| --- | --- |
| `tools/story_presentations.py` | `EGG_ROUTE`, one `STORY_MARKER`, one `SHARED_STORY_FILE`; `simplified_egg`, `egg_presentation` (title `卵`, subtitle `The Egg`/`蛋`); "exactly one SoundCloud player" |
| `tools/build_content.py:957-959` | Simplified page derived only for the Egg; one shared player source |
| `tools/build_content.py:1004`, `:1040` | Egg-only presentation |
| `tools/build_content.py:1211` | **every** story on `/read/` is titled `text("The Egg")` |
| `tools/build_content.py:552-621` | home page card: fixed link, image, ruby title, note |
| `tools/site_languages.py` | `language_url` special case; `The Egg` label; zh-Hant row in `CHINESE_PAGES` |
| `tools/page_meta.py:37` | page description |
| `tools/check_site.py`, tests, `tools/check_content_rendering.py` | Egg routes asserted |
| `tools/check_stored_sandhi_tones.py` | scans `content/songs` only; stories are not checked |

The song pipeline gives the pattern to follow:
`tools/website_editor_service.py` (`_normalize_song_draft`,
`render_song_draft`, `save_song`), `desktop/website_editor.py` (`dispatch`,
`_publish_song`) and `desktop/website_editor_ui/song-editor.*`. Its rule also
applies here: older content is never rebuilt from rendered ruby, because that
loses citation tones and authoring choices.

## Design

### 1. A story is a slug with shared text and per-language records

For a story with slug `<slug>` (lower-case ASCII, hyphens; route
`/read/stories/<slug>/`):

- `content/stories/<slug>.story.json` (**new**): the editor's source for the
  shared Hokkien text, and the shared story settings (below).
- `content/stories/<slug>.story.html`: the shared text the build reads. The
  editor writes it from the source on save, as the Song Editor writes a song's
  `body` from `songEditor`. The build stays unchanged here.
- `content/stories/<slug>.json` (English) and/or
  `content/zh-hant/stories/<slug>.json` (Traditional): the per-language header,
  credits and footnotes, with `<!-- story:<slug> -->` exactly once.
- Simplified is derived from Traditional, as today. A story may exist in only
  one language; a Simplified page exists only when a Traditional one does.

Shared settings in `<slug>.story.json`:

- `title`: Hanri/TLI title source, rendered like a song title (e.g. `卵` with
  reading `능ˉ`);
- `subtitles`: per language (`The Egg`, `蛋`);
- `cover`: optional image under `assets/content/`, with alt text;
- `recording`: optional SoundCloud (or later self-hosted) source, one per story;
- `home`: optional home-page card (kind and note per language);
- `description`: per-language page description (replaces the `page_meta.py`
  entry);
- `order`: position in the `/read/` list.

### 2. The text is a list of blocks

```json
{"version": 1, "blocks": [
  {"kind": "tli", "text": "…TLI mixed text…", "initial": true},
  {"kind": "html", "html": "<p class=\"indent-2em\">…</p>"},
  {"kind": "break", "style": "dots"}
]}
```

- **`tli`**: one paragraph typed in TLI mixed text, as a lyric row is. The
  server renders it with the shared converter (`convert_hangul_to_html`,
  `novel`/`novel_first` family) into `<p class="indent-2em">…</p>`. Typed text
  keeps Taipei sandhi digits; Singapore is never written.
- **`html`**: a paragraph kept exactly as written. The editor shows it in a
  guarded HTML field with a live preview, as the Website Editor edits pages.
  This is how The Egg's 68 paragraphs are imported, so none of their links,
  titles or spans are lost.
- **`break`**: `plain` or `dots`, the two `<hr>` styles The Egg uses.

An `html` block can be **retyped as TLI**. The editor fills the TLI field from
the block's visible Hanri and Hangul as a starting point only, shows a
before/after preview, and warns that gloss links, ruby titles and spans are
dropped. It never converts silently. Whether to allow this for The Egg at all is
a decision for Haru (see below).

Footnotes: a `tli` block writes a footnote reference as `[^1]`. The renderer
turns it into the anchor The Egg uses (`<a href="#_ftn1" id="_ftnref1">¹</a>`).
Each language record holds its own footnote text, edited as rows (term, note).
The editor and a check require that every reference has a note in every
language, and every note has a reference.

### 3. Generalise the build first, with no visible change

Before any editor work, make the build handle any number of stories, and prove
The Egg's pages do not change:

1. Record the built output of the three Egg pages, `/read/`, `/` and the search
   index for each language.
2. Find stories from the manifest records of type `stories`. Read each
   record's marker slug and the matching `<slug>.story.html`.
   `assemble_story` takes the slug from the marker.
3. Replace `EGG_ROUTE`, `simplified_egg` and `egg_presentation` with per-story
   versions driven by `<slug>.story.json` (title, subtitle, recording). The
   recording becomes optional (zero or one player).
4. Derive the Simplified page for every Traditional story record.
5. Build `/read/` titles, the home card, page descriptions and `language_url`
   from story data instead of the fixed Egg strings and labels.
6. Rebuild and diff against step 1. The only allowed difference is none.

A one-off script writes `the-egg.story.json` with The Egg's settings exactly as
they are hard-coded today, and its blocks as `html`/`break` blocks taken from
the current `.story.html`. A test then renders the source and requires a
byte-for-byte match with `the-egg.story.html`. That test stays: it guards
every later save.

### 4. Editor service and API

Add to `tools/website_editor_service.py`, beside the song methods:

- `story_editor_snapshot()`: the story list (slug, titles, languages present,
  whether a source exists) and the fixed lists the form needs.
- `story_editor_story(slug)`: settings, blocks, per-language records, and a
  fingerprint for each file.
- `render_story_block(block)` and `render_story_draft(draft)`: validate and
  render, as `render_song_draft` does; used for the live preview, including
  the derived Simplified preview.
- `save_story(slug, fingerprints, draft)`: validates, renders, and writes
  atomically `<slug>.story.json`, `<slug>.story.html`, the language records
  (title, `body` around the marker, `sourceSha256`, `sourceModified`,
  `orthography: {"target": "3.2", "review": "structured-story-editor"}`), and,
  for a new story, the manifest. Any file changed outside the editor stops the
  save, keeping the on-screen draft (the `stale` code the Song Editor uses).
- New story: checks that the slug is valid and unused; allocates `sourceId`
  values the way `_next_song_identity` does; uses
  `https://thehokkienlang.github.io<route>` as `sourceUrl`.

Add `story-editor-snapshot`, `story-editor-story`, `render-story`,
`save-story` and `publish-story` to `dispatch` in `desktop/website_editor.py`.
Generalise `_publish_song` into a shared publish helper (validate the site,
commit only the saved paths, push). The commit message is `Publish story: <title>`,
with the title exactly as written.

### 5. Editor screen

`desktop/website_editor_ui/story-editor.html/.js/.css`, and a **Story Editor**
card in `desktop/editor_hub_ui/index.html`.

- **Left:** story list and **New story**.
- **Settings:** slug (fixed after the first save), TLI title with rendered
  preview, subtitles, cover, recording, home card, description, order.
- **Language tabs (English, 繁體中文):** title, original title, credits, footnote
  rows. Simplified is shown read-only as derived.
- **Text:** the block list. Add a paragraph or break, move, remove, mark the
  first paragraph as the initial. `html` blocks open in the guarded HTML field;
  `tli` blocks in a TLI field with the IME available, as in the Song Editor.
  Each block shows its rendered preview.
- **Preview:** the whole page in site CSS, per language.
- **Save locally** and **Publish to GitHub**, as in the Song Editor.

The 86 KB Egg must stay responsive. Render previews per block, and the whole
page only on request.

### 6. Checks

- Egg round-trip test: source renders to the stored `.story.html` exactly.
- Every `<slug>.story.html` matches its `<slug>.story.json`. A hand edit to
  the HTML alone fails with a clear message to edit the source, or to
  re-import.
- Marker exactly once per record (generalise the existing test), and every
  marker slug has a story.
- Footnote references and notes agree in every language.
- `tools/check_stored_sandhi_tones.py` also scans the `text` of `tli` blocks.
- Builder tests for a second, test-only story: Simplified page derived, `/read/`
  lists both under their own titles, home card optional, no recording.
- `content/stories/*` already counts as a website edit for the release gate
  (`content/` prefix in `tools/check_release.py`); confirm `.story.json` is
  covered.

### 7. Documentation

- New `docs/story-editor.md`, in the style of `docs/song-editor.md`.
- Update "The Egg: one shared Hokkien story" in `docs/website-editor.md`, and
  the "Where the content is" list in `docs/the-egg-formatting-plan.md`.

## Phases

1. **Generalise the build** (§3, steps 1–6). Ship alone; no page changes.
2. **Story source and Egg import** (§2, §3 import, round-trip test).
3. **Service and API** (§4), with tests for save, stale files, new story and
   footnotes.
4. **Editor screen** (§5) and hub card.
5. **Publish flow and docs** (§4 publish, §7).
6. **Later, by separate decision:** sentence timing and audio highlighting
   (`docs/the-egg-formatting-plan.md`), self-hosted audio, image upload.

Each phase runs `python -X utf8 tools/check_release.py --changed --quiet`.
Phase 1 also compares the full `_site` build before and after.

## Decisions for Haru

1. **Gloss links in typed paragraphs:** none (recommended to start), the
   site's own dictionary, or Wiktionary as The Egg does. This follows open
   item 11 in `docs/the-egg-formatting-plan.md`.
2. **Lomari under paragraphs:** off, on, or a per-story setting.
   `novel_first` already emits a Lomari line; The Egg has none.
3. **Line-break spans:** keep the hand-placed spans, or have typed paragraphs
   rely on a CSS rule (open item 12).
4. **Retyping The Egg:** may its `html` paragraphs be retyped as TLI (losing
   their links and spans), or stay `html` permanently?
5. **First letter:** keep `<span class="story-initial">` (The Egg's form). The
   converter's `novel_first` uses an inline `font-size:150%; color:black`
   instead; align it to the class.
6. **Footnote syntax** `[^1]` in typed text: acceptable?
7. **Literature (荔鏡記):** out of scope for this editor (recommended), or
   designed to fit later?

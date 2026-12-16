# Structured story editor

Open **Story Editor** from **Tangliengim Editors** (`npm run editor`). Choose a
story from **Find stories** or select **New**. The search accepts Hanri, Hangul (tone
marks and spaces are ignored), English titles and slugs, and offers TLI candidates;
the arrow keys and Enter choose a result. A saved slug is fixed; new slugs use
lower-case ASCII letters, digits and single hyphens.

The title and paragraphs use the Song Editor's compact typing interface:
readable Hanri and Hangul, an editable reading row directly above the text,
tone marks drawn over Hangul and the shared TLI IME with word candidates.
Authors work directly in these fields. The editor handles the HTML and source
notation behind them.

Every paragraph is visible and editable in one continuous manuscript; there is
no technical HTML/TLI paragraph choice in the interface. Select a word and
choose its named edit button in the paragraph's toolbar, or double-click it, to set its reading and tone. Tone buttons
use the same 1–5 marks shown above the text. Existing link, gloss-hint and
reading-hint fields are grouped under an advanced disclosure. The website
preview stays beside the form and updates after typing pauses.
New words use the reading you type or choose from the IME. Stored readings keep
Taipei sandhi digits; the reader's Singapore preference never enters the source.

**Words missing from the dictionary.** After **Apply word details** on a Hanri
word, the editor checks the dictionary for that headword with that reading,
either as its citation reading or as its listed Taipei-sandhi form. Tone marks
and digits count as the same tone, and a plain tone 3 may be written or left
out. If no active word entry matches, a popup offers **Add to dictionary** and
lists the readings the headword already has. The story edit is applied
whatever the answer. **Not now** is remembered for that word and reading until
the editor is reloaded. Hangul-only words are not offered.

**Add to dictionary** opens the Dictionary Editor's compose window inside the
Story Editor, with the Hanri and the reading filled in. When another syllable,
Hanri word or joining hyphen follows the word in the story, its last syllable
was heard with sandhi, so the window gets the citation reading instead: tone
5 becomes 1, 1 becomes 2, 2 becomes 3, and a checked 1 and 3 swap. A plain
sandhi tone 3 may come from citation tone 4 or 5; 5 is filled in and the window
asks you to check it. Syllables inside the word stay as heard, as the
dictionary spells them.
To add the reading exactly as typed instead, tick **Dictionary tone** under the
word's reading before **Apply word details**. It is unchecked by default. The
typed tone is then the dictionary's, and the story still keeps what is heard:
in sandhi position the word's last syllable is stored with its Taipei sandhi
tone (for example citation 2 is stored as 1, and a plain 3 as 2).
Saving uses the Dictionary Editor's own save, validation and checks. Once the
dictionary is rebuilt, new typing and the IME menu offer the new word; readings
already in the story are never changed. The entry is published only from the
Dictionary Editor's **Publish updates**. The Song Editor offers the same prompt
(`dictionary-word-prompt.js`). While saved entries are unpublished, a
reminder appears beside **Publish to GitHub**, which still commits only the
story's files.

Existing paragraphs, including The Egg, stay backed by their original HTML.
Unchanged words keep their original ruby, gloss links, hints, wrapping spans,
entities and whitespace. A reading edit changes that word's reading in place.
Text edits render the affected text, retaining surrounding markup. Opening and
closing a paragraph without editing it preserves its source byte-for-byte.
The editor never rebuilds an entire old paragraph from inferred citation tones.

Paragraphs are numbered rows with the Song Editor's tools. **Add paragraph** inserts one
below the selected row. Drag **⠿** to reorder, or use **↑** and **↓**. **⧉** copies a paragraph
and **⇲** pastes the copy over another one; **↵** inserts a plain or dotted section break above,
and **×** removes the row. **Copy section** and **Paste section**, on the first paragraph after a
break, do the same for every paragraph up to the next break. Copies can be pasted into another
story opened in the same window. Removing or replacing a paragraph that has text asks first.
A copy keeps its readings and layout and, in an imported paragraph, its links and hints.
Footnote references and the large initial are left out, because a story may hold each only once.

A typed paragraph's **Layout** can be a letter greeting, which starts at the margin, or a
letter sign-off, which sits on the right with space above it; ordinary paragraphs are
indented. Letters from Nanyang uses both. New
paragraphs start without gloss links or a Lomari line. Only
the first paragraph may have the **Large initial**; when the order changes, it passes to the
new first paragraph if that one is typed. The Egg's imported paragraphs
remain HTML internally; editing them visually does not convert them to a new
authoring format.

Set subtitles, descriptions, reading-list order, an optional existing cover
under `assets/content/`, an optional SoundCloud player URL and an optional home
card. A story may have an English page, a Traditional Chinese page, or both.
The Simplified page is derived from Traditional and is read-only.

Language tabs edit the page title, original title, formatted credits and
footnote rows. Credits, terms and notes are displayed as formatted text, with
buttons for bold, italic and links. Existing markup is retained until the field
is edited. Write a reference as `[^1]` in paragraph text and provide note 1 in
every enabled language. Every reference must have a note and every note must
have a reference; a new footnote term receives its numbered backlink automatically.

The complete website preview updates automatically, including the derived
Simplified preview. **Refresh preview** updates it at once. **Open built page** opens the
page from the last local site build, in the previewed language. **Refresh dictionary** loads
dictionary edits made elsewhere; returning to the window also does so. Story details and translated page records are collapsible so the shared
Hokkien manuscript remains the main editing surface.

**Save locally** validates and writes the shared source (`<slug>.story.json`),
rendered text (`<slug>.story.html`), language records and, when needed, the
content manifest. Pending visual edits are applied to HTML blocks before the
source is saved; editor-only visual drafts are not stored in the story file.
Files are prepared before replacement, with rollback on a write failure.
If the story's files changed outside the editor since it was opened (a
dictionary refresh, another editor, Git), the editor lists them and asks
whether to save the draft over them. **Cancel** keeps them and the on-screen
draft, so you can reload the story instead. Existing
language pages cannot be removed by this editor.

**Publish to GitHub** saves first, validates the site, commits only the saved
source paths and pushes using existing Git credentials. Its commit message is
`Publish story: <title>`, preserving the visible title.

Typed paragraphs take readings from the dictionary for words without a reading
of their own. A dictionary edit can therefore change how they render without
any change to the story. The Story Editor then opens the story with a notice;
**Save locally** writes the updated HTML. Or run:

```powershell
python -X utf8 tools/story_source.py --refresh
```

The refresh verifies the last generated HTML before replacing any typed
paragraphs. If the saved HTML has been edited by hand, review the edit before
re-importing it. For an older typed story, save it with the dictionary version
that matches its HTML to record the first fingerprint. The Dictionary Editor's
**Publish** runs the same refresh and validates paragraph timings before pushing.

For a story with a YouTube recording, **Time paragraphs** opens the timing
editor. **Publish story** includes its saved timing file. Ruby reading changes
keep the existing timings. Review the cues after changing the paragraph text,
paragraph order or recording.

The release gate checks shared HTML against its source byte-for-byte, marker
counts and footnotes. For a deliberate, reviewed hand edit outside the editor,
re-import the HTML explicitly:

```powershell
python -X utf8 tools/import_story_source.py <slug> --replace-blocks
python -X utf8 tools/check_release.py --changed --quiet
```

Review the resulting source diff before saving. Re-importing retains every
paragraph and its surrounding whitespace and leaves language records untouched.
Self-hosted audio, uploads and 荔鏡記 remain outside this editor.

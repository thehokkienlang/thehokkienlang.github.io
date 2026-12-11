# Add a missing word to the dictionary from the Story and Song Editors

The user changes a Hanri word's reading. If no dictionary entry has that Hanri
with that reading, a prompt offers to add one. **Add to dictionary** opens the
Dictionary Editor's compose window with Hanri and reading filled in. It saves
exactly as the Dictionary Editor does. The edit to the text is applied
whatever the user answers. Nothing here changes readings, tones, glosses,
Hanri choices or song or story text, and nothing publishes the dictionary.

| Part | Status |
| --- | --- |
| Story Editor | Done (commits `929f162` to `2bc1970`) |
| Song Editor | Done (see the notes in §2) |
| Decisions 2 to 4 | Open for Haru; the proposed answers are what is built |

## 1. Done in the Story Editor (reference)

**Trigger.** In `desktop/website_editor_ui/story-tli-field.js`, the word
details panel calls `onWordApplied({base, reading, kind, sandhiPosition,
dictionaryTone})` after **Apply word details**.
- `sandhiPosition` comes from `inSandhiPosition(text, end)`.
- `dictionaryTone` is a checkbox under the word's reading, meaning "the typed
  tone is already the dictionary tone".

**Pure helpers.** These are exported on `window.StoryTliField` and tested in
`tests/check_story_tli_field.cjs`:
- `readingKey(value)`: turns tone marks into digits and ignores tone 3.
- `dictionaryHasReading(entries, hanri, reading, kind)`: true when an active
  lexical entry matches the reading, its `-sandhi` form (`citationReading`) or
  `readingAliases`. A Hangul-only word always counts as present.
- `dictionaryReadings(entries, hanri)`: the headword's citation readings,
  listed in the prompt.
- `citationReadingFromStory(reading, core)`: reads the last syllable's sandhi
  tone back to its citation tone, using `core.TAIPEI_SANDHI`. An ambiguous open
  tone 3 becomes 5 and is flagged.

**Prompt and window, in `story-editor.js`:**
- `askToAddWord()`: decides whether to ask, then shows `#missingWordDialog`
  from `story-editor.html`.
- `openDictionaryEntry()`: opens `#dictionaryEntryDialog`, whose iframe loads
  `/editor/?embedded=1&compose=1&hanri=…&reading=…`. When they apply, it adds
  `&heard=…`, `&ambiguous=1` or `&exact=1`.
- The `message` listener accepts `{type: 'dictionary-entry-saved', hanri,
  reading, entryIds, job}`, and only when it comes from that iframe and
  `location.origin`.
- `state.knownWords` and `state.declinedWords` are session sets keyed by
  `wordKey(hanri, reading)`.
- After a save, `watchDictionaryJob()` and the `tangliengim-dictionary-updates`
  broadcast channel call `reloadDictionary()`. That passes the new data to each
  field's `setDictionary()`, which uses the controller's `setEntries()`.
  Readings already in the text are never resolved again.
- `updateDictionaryPending()` asks `/desktop-api/editor/pending` and shows
  `#dictionaryPending`: "saved locally but not published".
- The dialog styles are `.story-dialog`, `.missing-word-*` and
  `.dictionary-entry-dialog`, in `story-editor.css`.

**Compose mode in the Dictionary Editor** (`dictionary_editor_ui/editor.js`,
`compose`, `startCompose()`, `window.tangliengimCompose.mayDiscard()`):
- It shows the form only (`html.compose` rules in `editor.css`).
- The reading is kept as typed, and English gets the focus.
- Its note wording says "story": "Sandhi in story", "as typed in the story".
- After `save()` it posts to `window.parent`.

The user-facing description is in `docs/story-editor.md` and
`docs/dictionary-editor.md`.

## 2. To do: the Song Editor

### How the Song Editor edits readings today

All of this is in `desktop/website_editor_ui/song-editor.js`.

- **There is no word-details panel.** Each lyric row has a reading row
  (`.lyric-ruby-input`), and the title has `#songTitleRubyRow`. Every
  keystroke there goes through `applyLyricRubyEdit(controller, rubyInput)`.
  That function finds the changed Hanri span (`segment.span`) and stores
  `nextReading` with `controller.rememberHanriReading()`.
- **While the reading row has focus, it shows stored readings**
  (`lyricRubyPresentation` with `resolveSandhi: false`). When it loses focus,
  it shows the sandhi form (`resolvedRubyReading`).
  - A lyric span with `autoSandhi` stores its citation reading, so the reading
    typed into the focused row is already the dictionary reading.
  - The title (`state.titleController`) always stores `autoSandhi: true`, and
    shows its stored tone while focused (`preserveTone`).
- **Dictionary reloads already exist.** `loadDictionary()` refreshes
  `state.dictionary` and `state.dictionaryIndex`, and calls `setEntries()` on
  every controller. `refreshDictionaryIfChanged()` polls
  `/desktop-api/status` for `dictionaryGeneration`.

### Design

1. **Share the prompt instead of copying it.**
   - Move the pure helpers into a new
     `desktop/website_editor_ui/dictionary-word-prompt.js`, exposed as
     `window.TangliengimDictionaryWordPrompt` and through `module.exports`:
     `readingKey`, `dictionaryHasReading`, `dictionaryReadings`,
     `citationReadingFromStory` (renamed `citationReadingFromContext`), and
     `sandhiToCitationTone`.
   - `story-tli-field.js` keeps re-exporting the helpers under their current
     names, so `tests/check_story_tli_field.cjs` still passes unchanged.
   - In the same file, a controller
     `createWordPrompt({getEntries, onDictionaryReloaded, notice, context})`
     takes over everything in `story-editor.js` from `askToAddWord` to the
     broadcast listener. That covers both dialogs, the iframe message, the
     known and declined sets, `watchDictionaryJob`, `updateDictionaryPending`
     and the pending line.
   - It builds the two dialogs itself, so neither page duplicates the markup.
   - Its API is `ask({hanri, reading, citation, heard, exact, ambiguous})` and
     `updatePending()`.
   - Move the dialog CSS into a new `dictionary-word-prompt.css`, and load it
     from both `story-editor.html` and `song-editor.html`.
   - The Story Editor then calls the shared controller. Its behaviour must not
     change; re-run its browser checks in §3.

2. **When the Song Editor asks.** The question comes when a reading row
   **loses focus**, not on every keystroke.
   - In `applyLyricRubyEdit`, when `nextReading` is not empty, record
     `{hanri, start, end, reading, autoSandhi}` in `rubyInput.editedSpans`,
     keyed by `start`.
   - On the row's existing `blur` listener (lyric rows near line 738, and
     the title row near line 1065), go through that map. Keep only spans that
     are still remembered with the same reading
     (`controller.findRememberedHanriEntry(text, start)`), then clear the map.
   - Ask about each word that `dictionaryHasReading(state.dictionary, …)`
     reports missing.
   - Several missing words from one row are asked one after another, so the
     controller needs a small queue. Skip a word that is already in the known
     or declined set.

3. **Which reading to offer.**
   - **A lyric span with `autoSandhi`, or the title:** the typed reading is
     the stored citation reading. Send it with `exact`.
   - **A lyric span without `autoSandhi`, followed by another unit**
     (`hasFollowingLyricUnit(text, end)`): treat the typed reading as heard
     in context. Use `citationReadingFromContext`, and send `heard` and
     `ambiguous` as the Story Editor does.
   - **Any other span:** offer the reading as typed.
   - Verify this against `render_song_draft` in
     `tools/website_editor_service.py` and `auto_sandhi_song_source` in the
     tone marker before relying on it. If spans without `autoSandhi` turn out
     never to occur in edited rows, always offer the typed reading.

4. **Compose wording.** Add `context=song` (or `story`) to the compose URL.
   In `editor.js`, change the note to say "lyric" instead of "story" for
   songs: "Sandhi in lyric", "as typed in the lyric".

5. **After saving.** The controller's `onDictionaryReloaded` hook calls the
   Song Editor's existing `loadDictionary()`. That refreshes every controller
   and redraws lyric annotations, so there is no second reload path. Add a
   `#dictionaryPending` line beside the Song Editor's save and publish
   buttons.

6. **Publishing is unchanged.** **Publish to GitHub** commits only the song's
   files. The entry is published from the Dictionary Editor (Dictionary Update
   SOP).

### As built

- **Which reading is offered** (§2.3, checked against the renderers): lyric
  rows store citation readings and `auto_sandhi_song_source` applies sandhi
  when the page is built, so a lyric's typed reading is offered as it is
  (`exact`), whatever its `autoSandhi`. The title is rendered without
  automatic sandhi and stores readings as heard, so a title word followed by
  another unit (`hasFollowingLyricUnit`) is read back with
  `citationReadingFromContext`.
- **Wording:** `context=song` says "song", not "lyric", because the title is
  not a lyric.
- **Serving:** the editor server serves only an allowlist under
  `/website-editor/`. `dictionary-word-prompt.js` and `.css` were added to it in
  `tangliengim_web_shell.py`, so a running editor must be restarted. Until then
  both editors still work, with a notice instead of the prompt.
- **The queue** is driven by the prompt's buttons, not the dialog's `close`
  event, which Chrome can drop when a dialog reopens from its own close
  handler.

### Files

| File | Change |
| --- | --- |
| `desktop/website_editor_ui/dictionary-word-prompt.js`, `.css` | new: shared helpers and prompt controller |
| `desktop/website_editor_ui/story-tli-field.js` | helpers move out; re-export them |
| `desktop/website_editor_ui/story-editor.js`, `.html`, `.css` | use the shared controller; drop the moved dialog markup and CSS |
| `desktop/website_editor_ui/song-editor.js`, `.html` | load the module; record edited spans; ask on blur; pending line |
| `desktop/dictionary_editor_ui/editor.js` | `context` wording |
| `tests/check_story_tli_field.cjs` | still passes; add cases for `citationReadingFromContext` if renamed |
| `docs/song-editor.md`, `docs/story-editor.md`, `docs/dictionary-editor.md` | describe the prompt in the Song Editor |

The editor server serves an allowlist of files under `/website-editor/`
(`tangliengim_web_shell.py`); the two new files were added to it.

## 3. Checks

- `node tests/check_story_tli_field.cjs`.
- **Song Editor, in the browser:**
  1. Change a lyric word to a reading the dictionary already has: no prompt.
  2. Change it to a new reading and leave the row: the prompt appears.
  3. Choose **Not now**, edit the same reading again: no prompt.
  4. Choose **Add**: the window opens with Hanri and the citation reading.
  5. Save: the TSV has the entry, the window closes, the lyric is unchanged,
     and after the refresh the IME menu offers the new reading.
  6. Repeat steps 1–5 for the title row.
  7. Edit two words in one row: two prompts, one after the other.
- **Story Editor:** repeat its checks (known word, new word, Not now, Add,
  Dictionary tone) to confirm the refactor changed nothing.
- `python -X utf8 tools/check_release.py --changed --quiet` in the background.
  Editor-only changes take the website profile, unless shared files are
  touched.

## 4. Decisions for Haru

1. **Reading to prefill.** Decided: the citation reading. In sandhi position
   the last syllable is read back through `sandhiToCitation`; an ambiguous
   tone 3 is filled in as 5 and flagged. **Dictionary tone** keeps the typed
   tone.
2. **Hangul-only words.** Offer a Hangul override entry too, or leave them out
   (built)?
3. **"Not now".** For the session (built), or per story or song across
   sessions?
4. **Sandhi forms.** A reading that matches an entry's listed sandhi form
   counts as present (built).
5. **Song trigger (new).** Ask when a reading row loses focus (proposed), or
   add an explicit "Check words" button to each row?

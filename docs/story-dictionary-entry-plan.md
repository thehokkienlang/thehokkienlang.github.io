# Story Editor: add a missing word to the dictionary

Status: implemented with the proposed answer to each decision below; the
decisions remain open for Haru's review. Nothing here changes readings, tones,
glosses, Hanri choices or story text. The new entry is written only by the
user, through the Dictionary Editor's own save.

## What it does

1. In the Story Editor, the user selects a word, edits it, and presses
   **Apply word details**.
2. If the dictionary has no entry for that Hanri with that reading, a popup
   asks: *"過身 궤ˋ신ˉ is not in the dictionary. Add it?"*
3. If the user chooses **Add to dictionary**, a small dictionary window opens
   inside the Story Editor. Hanri and Hangul reading are already filled in. It
   has English and Mandarin rows, and it saves exactly as the Dictionary Editor
   does.

The story edit itself is applied as soon as the user presses **Apply**,
whatever they answer in the popup.

## What exists today

- **Apply word details:** `desktop/website_editor_ui/story-tli-field.js`,
  inside `openDetails()`. It calls `remember()` and `notify()`. Nothing outside
  the field hears which word was applied.
- **The Story Editor's dictionary:** `init()` in `story-editor.js` fetches
  `/public/data/hokkien-hanri-dict.json` once into `state.entries` and
  `state.index`. Each field receives both when it is created, and keeps them.
- **Readings in that JSON:** each entry has its citation reading and also its
  Taipei-sandhi form. For example, 過身 has `궤2신1` and the `-sandhi` entry
  `궤2신5`. A reading taken from a story, which is heard in context, can
  therefore be matched against either form without undoing sandhi.
- **The Dictionary Editor** (`desktop/dictionary_editor_ui/`, served at
  `/editor/`):
  - It already runs inside the Website Editor in an iframe
    (`/editor/?embedded=1`, which hides its header).
  - **Save** goes to `/desktop-api/editor/save`. The server validates the row,
    assigns the ID, sorts the TSV, refuses a save if the TSV changed since it
    was loaded, and asks for confirmation when the headword already has other
    readings (`code: "alternative"`).
  - Saving then starts a `refresh` job. The job rebuilds the dictionary JSON
    and, when it finishes, sends `dictionary-updated` on the
    `tangliengim-dictionary-updates` broadcast channel.

## Design

### 1. When to ask

The field gets a new option, `onWordApplied({base, reading, kind})`. It is
called after **Apply** succeeds, so `story-tli-field.js` stays independent of
the dictionary window.

The Story Editor asks only when all of these hold:

- The word is Hanri (`kind === 'hanri'`). A Hangul-only word or a tone-only
  ruby is not offered (see decision 2).
- The reading is not empty.
- No **active lexical** entry has the same `hanri` with a `reading` (citation
  or `-sandhi` form) equal to the applied reading. Both readings are compared
  after `normalizeReadingToneKey`, so `ˋ` and `2` count as the same tone, and
  a plain tone 3 matches.
- The user has not already chosen **Not now** for this Hanri and reading
  during this session.

The check is a pure function, `dictionaryHasReading(entries, hanri, reading)`,
exported from `story-tli-field.js` so the tests can call it directly.

### 2. The popup

A `<dialog>` in `story-editor.html`:

- **Message:** the word and its reading with tone marks, and the sentence
  *"This word with this reading is not in the dictionary."*
- **Other readings:** if the headword has entries with other readings, they
  are listed, e.g. *"The dictionary has 過身 궤ˋ신ˆ"*. The user can then see
  whether this is a new reading or just sandhi spelt differently.
- **Buttons:**
  - **Add to dictionary** (the default button);
  - **Not now**, which is remembered for this Hanri and reading until the
    editor is reloaded.

### 3. The mini dictionary window

A second `<dialog>` in the Story Editor, about 520 px wide, holding an iframe:

```
/editor/?embedded=1&compose=1&hanri=<Hanri>&reading=<reading>
```

The values are URL-encoded and the page is on localhost. The iframe loads the
same Dictionary Editor, so it has the same IME, validation, IDs, sorting,
stale-file check and "alternative reading" confirmation. No dictionary logic
is copied into the Story Editor.

The Dictionary Editor gains a **compose mode**, used only when `compose=1` is
present:

- It shows only the entry form; the entry list, filters, batch import and
  publish controls are hidden (`html.compose` CSS rules).
- **Hanri** and **Hangul reading** are filled from the query. The reading is
  marked as typed by hand (`readingManual = true`), so the automatic reading
  does not replace it.
- **English** is empty and gets the focus.
- The **Mandarin (Traditional)** and **Mandarin (Simplified)** rows are shown
  in the main form, not under "Additional fields". Simplified Mandarin and
  Simplified Hokkien still fill in automatically, as they do today.
- Categories and the other fields keep their usual places.
- A note under the reading says: *"This is the reading as it sounds in the
  story. If sandhi changed it, enter the citation reading."* (decision 1)
- **Save locally** uses the existing `save()` path.
- After a successful save, the iframe sends the parent window
  `{type: 'dictionary-entry-saved', hanri, reading, entryIds}`.
  - The message goes to `location.origin` only.
  - The Story Editor checks `event.origin` and `event.source` before acting on
    it.
- **Closing:** the dialog closes when the save succeeds. Its **Close** button
  asks first if the form has unsaved text, as `mayDiscard()` already does.

### 4. After saving

- The Story Editor adds the Hanri and reading to a local "known" set at once,
  so the same word does not trigger the popup again while the refresh runs.
- When `dictionary-updated` arrives on the broadcast channel, the Story Editor
  fetches the dictionary JSON again and rebuilds `state.index`. It passes the
  new data to every open field through a new `field.setDictionary(entries,
  index)`.
- `setDictionary` changes only the lookups used for **new typing and the IME
  menu**. Readings already in the paragraphs, both remembered and imported,
  are never resolved again, so nothing in the story changes.
- If the IME controller in `shared/web-ime-core.js` cannot swap its dictionary,
  add a small method for that. Do not recreate the fields, which would lose the
  cursor and the drafts.

### 5. Publishing

- The new entry is saved only to `data/hokkien_hanri_dict.tsv` (and the files
  the save updates beside it). It is published from the Dictionary Editor's
  **Publish updates**, which follows the Dictionary Update SOP and captures the
  three baselines again.
- The Story Editor's **Publish to GitHub** still commits only the story's
  files.
- If dictionary entries are saved but not published, the Story Editor shows a
  line beside its publish button: *"N dictionary entries are saved locally but
  not published. Open the Dictionary Editor."*
- It never publishes the dictionary itself.

## Files

| File | Change |
| --- | --- |
| `desktop/website_editor_ui/story-tli-field.js` | `onWordApplied` option; `setDictionary()`; export `dictionaryHasReading()` |
| `desktop/website_editor_ui/story-editor.js` | the check, both dialogs, the `message` listener, the broadcast listener, the reminder about unpublished entries |
| `desktop/website_editor_ui/story-editor.html`, `.css` | dialog markup and layout |
| `desktop/dictionary_editor_ui/editor.js`, `editor.css` | compose mode: prefill, form-only layout, Mandarin rows shown, message to the parent window |
| `shared/web-ime-core.js` | only if a controller cannot take a new dictionary |
| `docs/story-editor.md`, `docs/dictionary-editor.md` | describe the popup and compose mode |

## Checks

- **`tests/check_story_tli_field.cjs`:** `dictionaryHasReading` cases:
  - a citation match;
  - a match on the `-sandhi` form;
  - a tone mark against a digit;
  - a plain tone 3;
  - a defunct entry ignored;
  - a different headword with the same reading not counted;
  - a Hangul-only word never offered.
- **Browser check in the Story Editor:**
  1. Edit a known word (過身 궤ˋ신ˉ): no popup.
  2. Edit a reading that is not in the dictionary: the popup appears.
  3. Choose **Not now**, then apply again: no popup.
  4. Choose **Add**: the mini window opens with Hanri and reading filled in.
  5. Save it: the entry is in the TSV, the window closes, and the story text
     is unchanged.
  6. After the refresh, the IME menu offers the new reading.
- `python -X utf8 tools/check_release.py --changed --quiet`. These edits are
  to editors and the shared IME core, so the gate selects the full profile.

## Decisions for Haru

1. **Reading to prefill.** Decided: the citation reading. When the word is
   in sandhi position in the story, its last syllable's tone is read back
   through `sandhiToCitation` in `shared/tli-sandhi.json`; an ambiguous
   sandhi tone 3 is filled in as 5 and flagged for checking.
2. **Hangul-only words.** Should a Hangul-only word with an edited tone also
   offer a Hangul override entry, or stay out of scope (proposed)?
3. **"Not now".** Remember it for the session only (proposed), or per story
   across sessions?
4. **Sandhi forms.** Can a reading that differs from an entry only by
   sandhi be trusted as already covered? This plan treats it as covered
   because the JSON lists the sandhi form.

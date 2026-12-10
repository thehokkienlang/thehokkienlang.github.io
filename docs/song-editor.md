# Structured song editor

The local Song Editor is available from **Tangliengim Editors**. It writes a
structured `songEditor` source block and generates the public song HTML from
that data. Ruby readings and Lomari therefore use the same converter as the
Local IME; authors do not edit lyric HTML.

Each lyric row accepts TLI mixed text and can be moved, removed, or marked
**Grey out**. Grey rows are parenthesized and use the muted lyric treatment
established by `金包銀`. Verse breaks remain separate structured rows.

Each song also has a **sound** (Modern, Classic or Roots, chosen by how it
sounds, not by its year), one or two **moods**, an optional **dialect**
(Teochew shows a 潮汕 badge; Mandarin shows a 華語 badge) and an optional **singer**. The lists are fixed in
`content/song-sounds.json` and `content/song-moods.json`. A version tab follows
its original's sound, moods and dialect and keeps only its own singer. These
values are written to the song file itself, which the website reads.

**Words missing from the dictionary.** After you edit Hanri readings in a
lyric's or the title's reading row and leave the row, the editor checks each
edited word. For a word whose reading the dictionary lacks, a prompt offers
**Add to dictionary**; several words from one row are asked one after another.
**Not now** is remembered until the editor is reloaded. A lyric's reading row
shows the readings as stored, which the site turns into sandhi when it builds
the page, so the typed reading is offered as it is. The title is stored as
heard, so a title word followed by another word is offered with its citation
tone, as in the Story Editor. The prompt and the compose window are shared
with the Story Editor (`dictionary-word-prompt.js`; see `docs/story-editor.md`).
The song edit is kept whatever you answer. The entry is published only from
the Dictionary Editor; while saved entries are unpublished, a reminder appears
beside **Publish to GitHub**.

**Save locally** updates the song JSON, canonical song URL list,
and content manifest without committing. **Publish to GitHub** saves first,
runs the complete website validation, commits only the song's canonical source
files, and pushes with the existing Git credentials.

Only songs created by this editor reopen as structured records. Older songs are
left in their existing HTML form because reconstructing citation tones and
authoring choices from rendered ruby would be lossy.

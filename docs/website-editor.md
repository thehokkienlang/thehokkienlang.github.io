# Tangliengim Local Website Editor

The website editor is a private CMS served from the repository on localhost. It
is not copied into `_site` and is never deployed by GitHub Pages.

## Launch

From the repository root:

```sh
npm run editor
```

On this Windows checkout, where npm is not currently on `PATH`, double-click
`Open Website Editor.cmd` or run:

```sh
python "desktop/Tangliengim Website Editor.py"
```

The command starts a server bound to `127.0.0.1` and opens the editor in the
default browser. Keep the terminal open while editing; press `Ctrl+C` there to
close the local server.

## Editable sources

- **Website Pages** edits the title and HTML body in `content/**/*.json`. Routes,
  source metadata, orthography audit data, and generated pages remain untouched.
- **Dictionary** embeds the existing validated dictionary editor. Stable
  `entry_id` values remain read-only.
- **Categories / References** edits `data/dictionary_categories.tsv` and
  `data/dictionary_redirects.tsv` through human-readable entry labels. Stable
  IDs remain the stored relationship.
- **Static Priority** edits `data/dictionary_priority.tsv`, using the existing
  ranking validator to reject impossible ranks and ineligible entries.

Generated `_site/` and `public/data/` files are shown in Git review when a build
changes them, but no editor form can write to them directly.

## Save, validate, commit, and push

These are deliberately separate operations:

1. **Save** writes only the selected canonical source file. It does not run Git.
   Every form carries a source fingerprint; if another program changes the file,
   saving stops and asks for a reload while preserving the on-screen draft.
2. **Validation** runs existing repository commands. The recommended Complete
   website check runs `tools/check_release.py`, which builds and checks the real
   site. A lighter dictionary check and source-only release gate are also
   available.
3. **Changes** displays Git status and unified diffs. Select the reviewed files,
   enter a commit message, and choose **Commit selected**. The editor refuses to
   commit files that changed after the successful validation.
4. **Push commits** runs ordinary `git push` for the current branch. Git uses the
   authentication already configured by GitHub Desktop or Git; the editor never
   requests or stores a password or token.

## First-version limits

- Page content is edited as guarded HTML with a live site-styled preview. A rich
  block editor is deferred because browser reserialization could damage complex
  ruby, table, audio, and embed markup.
- The song sound and mood lists (`content/song-sounds.json`,
  `content/song-moods.json`) are fixed and source-only; a new one is a
  deliberate edit in the repository. Dictionary categories are fully editable.
- Git conflict resolution remains in GitHub Desktop. The CMS detects stale files
  and refuses unsafe overwrites rather than trying to merge authored HTML.
- Image and audio asset upload/management is deferred. Existing asset paths can
  still be used in page HTML.

## Stories: one shared Hokkien source

Open **Story Editor** from **Tangliengim Editors** to edit existing stories or
create a story with English and/or Traditional Chinese records. Simplified
Chinese is derived from Traditional. See [story-editor.md](story-editor.md).

The Egg's 68 paragraphs are imported as preserved HTML blocks in
`content/stories/the-egg.story.json`. Their gloss links, ruby titles, wrapping
spans and whitespace are retained exactly. The editor writes the shared
`the-egg.story.html` from that source. The Egg's imported paragraphs stay HTML.

Language records keep their headers, credits and footnotes, with exactly one
`<!-- story:<slug> -->` marker. The build replaces that marker before deriving
Simplified and indexing search. Shared settings control titles, the recording,
optional cover and home card, descriptions and reading-list order.

The Website Editor's page list omits `.story.json` authoring sources; use the
Story Editor for shared text. A hand edit to `.story.html` alone fails the build.
Edit the authoring source or explicitly re-import reviewed HTML as described in
the Story Editor guide.

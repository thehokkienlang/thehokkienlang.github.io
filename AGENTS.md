# TheHokkienLang / Tangliengim: instructions for agents

Website, dictionary, IME and translator for **Tangliengim (TLI, 東寧音)**, a
Hangul-based writing system for **Hokkien**. Published at
https://thehokkienlang.github.io/.

Every agent follows this file. `CLAUDE.md` only imports it, so add rules here.

## Core rules

- **The Hangul here spells Hokkien, not Korean.** Never read, romanise, segment,
  sort or voice it as Korean. The pronunciation engine in `desktop/` defines the
  readings, tones, tone sandhi and Lomari.
- **Never change linguistic content without Haru's review.** This covers
  readings, tones, tone marks, glosses, Hanri choices, orthography, and song or
  story text. Report suspected problems instead of fixing them.
- **Stored data always uses Taipei sandhi digits.** Singapore sandhi is derived
  for display and audio only (`shared/web-sandhi-preference.js`). Never write
  Singapore digits into readings, the TSV or song sources.
- **This repository is authoritative.** Any other local copy is reference only,
  including `Documents\Tangliengim`, the old `Hokkien Hangul IME` folder and the
  OneDrive `Hokkien Hangul Project` folder.
- **Never edit generated files:** `_site/` and `public/data/*.json`.

## Recording and pushing changes

- Commit or push only when asked. Pushing to `main` deploys the site.
- Record each local change in `local_changes.md` (git-ignored): one short line
  saying what changed and which files it touched.
- Before every push, list the local changes for Haru and ask whether to push each
  one. Check the list against `git status` and unpushed commits. Push only what
  Haru approves.
- Once a push succeeds, remove the pushed changes from `local_changes.md`. Keep
  the entries for anything not pushed.
- Leave housekeeping (`AGENTS.md`, `CLAUDE.md`, `.gitignore`) out of both lists.
  It goes out with the next approved push.
- Write song titles exactly as they appear in the repository, never in Pinyin or
  translated.
- Never commit `.claude/`, caches or scratch files.

## Layout

- `apps/`: content site, dictionary, IME, search and translator.
- `content/`: pages, guides, songs, stories and literature (EN, `zh-hant/`,
  `zh-hans/`).
- `data/`: `hokkien_hanri_dict.tsv`, the only dictionary source, and its
  supporting TSVs.
- `shared/`: browser engine, logic and styles. Tone-sandhi tables live in
  `tli-sandhi.json`.
- `desktop/`: Python pronunciation engine (`tangliengim_engine.py`), desktop IME
  and local editors. `npm run editor` opens the editors.
- `android/`, `windows/`: the Android keyboard and the Windows input method.
- `tools/`, `tests/`: build scripts, release checks and automated tests.
- `docs/`: start at `docs/README.md`.

The browser and Python engines implement the same IME rules and must agree. Read
`docs/ime-platforms.md` before changing IME behaviour.

## Release gate routine

Setup: `python -m pip install -r requirements-dev.txt`, with Node.js available.
Checks that cover the desktop IME also need Tkinter.

- After local edits, run
  `python -X utf8 tools/check_release.py --changed --quiet`. It picks the website
  or full checks from the changed files, and skips documentation.
- For dictionary changes, follow the SOP below.
- Run long checks in the background with output to a file, and read only the
  result or the failing section.
- After a failure, fix it and resume with `--from "<section label>"`. Don't rerun
  checks that passed unless something they cover has changed.

## Dictionary Update SOP

Prefer the Dictionary Editor (`docs/dictionary-editor.md`): it validates,
allocates IDs, sorts, and refreshes the snapshots when publishing. Follow these
steps for any direct change to the dictionary TSVs in `data/`. They are UTF-8,
NFC and **CRLF**; `docs/dictionary-tsv-schema.md` defines the columns.

1. Run `git status --short` and preserve unrelated work. Wait for any Dictionary
   Editor save or refresh to finish.
2. Edit only the intended rows and stable IDs.
3. Sort, then validate:
   - `python -X utf8 tools/sort_dictionary_tsv.py`
   - `python -X utf8 tools/validate_dictionary_tsv.py`
4. Rebuild the data: `python -X utf8 tools/build_dictionary_json.py`
5. Review the effect on entry counts, IDs, candidate order, lookup metadata and
   audio.
6. If every difference is intended, recapture **all three** snapshots:
   - `node tools/check_dictionary_baseline.cjs --capture`
   - `node tools/check_adaptive_ranking.cjs --capture-static`
   - `python -X utf8 tools/check_adaptive_desktop.py --capture-static`

   Then read `git diff tests/fixtures/dictionary-baseline.json`. Only reading keys
   and menus that involve the edited entries should have changed.
7. Run `python -X utf8 tools/check_release.py --source-only --quiet`. After any
   fix, rerun it until one complete run passes.
8. Run `git diff --check` and `git status --short`, and confirm that no
   unintended rows, IDs or files changed. Keep the TSVs and snapshots in the same
   commit.

Never recapture a snapshot just to silence a failure, and never remove or weaken
a check.

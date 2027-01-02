# TheHokkienLang / Tangliengim: instructions for agents

Website, dictionary, IME and translator for **Tangliengim (TLI, 東寧音)**, a
Hangul-based writing system for **Hokkien**. Published at
https://thehokkienlang.github.io/.

Every agent follows this file. `CLAUDE.md` only imports it, so add rules here.

## Core rules

- **The Hangul here spells Hokkien, not Korean.** Never read, romanise, segment,
  sort or voice it as Korean. The pronunciation engine in `desktop/` defines the
  readings, tones, tone sandhi and Lomari.
- **Haru reviews linguistic changes.** Apply specific edits Haru has supplied or
  approved. Flag other suspected issues for review before changing readings,
  tones, tone marks, glosses, Hanri, orthography, or song or story text.
- **English uses Lomari, not characters, for Hokkien words** that have no English
  equivalent: chài-thau-kuè, not 菜頭粿. Take the spelling from the dictionary or the
  engine. Names are proper nouns and always start with a capital, even inside a
  sentence: Ā-mà and Ā-kông, not 阿媽 and 阿公.
- Keep song titles exactly as written in the repository.
- **Stored data always uses Taipei sandhi digits.** Singapore sandhi is derived
  for display and audio only (`shared/web-sandhi-preference.js`). Never write
  Singapore digits into readings, the TSV or song sources.
- **This repository is authoritative.** Any other local copy is reference only,
  including `Documents\Tangliengim`, the old `Hokkien Hangul IME` folder and the
  OneDrive `Hokkien Hangul Project` folder.
- **Every update to the game (`apps/pasar/`) raises its version number by 0.0.1**
  for now, however big it is, in both places in `apps/pasar/index.html`.
- **The input methods share one version number**, `MAJOR.MINOR.PATCH`, in
  `VERSION`. Change it only with `python tools/set_version.py <version>`, and
  release the Android keyboard with `python tools/set_version.py --release-android`.
  PATCH is for fixes and dictionary updates, MINOR for new features, MAJOR for
  big or breaking changes. The game and the writing system (v3.x) are numbered
  separately, and the YouTube companion's number stays as it is.
- **Never edit generated files:** `_site/` and `public/data/*.json`.

## Git workflow

- **Ask first, then run the release check.** Once a task's changes are finished,
  briefly list them and ask Haru whether to commit and push. Don't wait for Haru
  to bring it up, and don't run the release check yet: it is slow, and running it
  after every change wastes resources.
- After Haru says yes, run the release check once, then commit and push if it
  passes. A yes, or a direct request to push, covers the listed or requested
  changes without further confirmation. If the check fails, fix it and run it
  again, and ask again only if the fix changes what Haru agreed to. Pushing site
  changes to `main` deploys them.
- Until then, check your work with quick, targeted tests, and say that the release
  check hasn't been run yet.
- Review Git status, diffs and outgoing commits. Preserve unrelated work and
  exclude it from the push, including unrelated housekeeping changes.
- Never commit `.claude/`, caches or scratch files.
- **Stop once the push succeeds.** The task ends there. Do not announce that the
  push is done, and do not watch, poll or report on the deployment or CI
  afterwards. Speak up only if the push itself fails.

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

## Release checks

Run these only after Haru has said yes to committing and pushing (see Git
workflow).

- For documentation alone (root `AGENTS.md`, `CLAUDE.md`, `README.md` or Markdown
  under `docs/`), review the diff and run `git diff --check`.
- For dictionary TSV edits and their snapshots alone, use the SOP below.
- Otherwise, run `python -X utf8 tools/check_release.py --changed --quiet`. It
  selects website or full checks. For mixed changes that include dictionary TSVs,
  also follow the SOP below.
- After a fix, resume with `--from "<section label>"` only if all skipped checks
  passed and remain valid. Dictionary edits require the complete run below.

Checks need Node.js and `python -m pip install -r requirements-dev.txt`.
Desktop IME checks also need Tkinter.

## Dictionary Update SOP

Prefer the Dictionary Editor (`docs/dictionary-editor.md`): it validates,
allocates IDs, sorts, and refreshes the snapshots when publishing. Follow these
steps for any direct change to the dictionary TSVs in `data/`. They are UTF-8,
NFC and **CRLF**; `docs/dictionary-tsv-schema.md` defines the columns.

1. Wait for any Dictionary Editor save or refresh to finish.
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
7. After Haru says yes to pushing, run
   `python -X utf8 tools/check_release.py --source-only --quiet`. After any
   fix, rerun it until one complete run passes.
8. Run `git diff --check` and `git status --short`, and confirm that no
   unintended rows, IDs or files changed. Keep the TSVs and snapshots in the same
   commit.

Never recapture a snapshot just to silence a failure, and never remove or weaken
a check.

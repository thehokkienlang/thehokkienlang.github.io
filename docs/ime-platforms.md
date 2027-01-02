# IME platforms and specifications

Where the Tangliengim (TLI) IME exists, what each one is built from, and what they share.
Read this first when a change says "update the IME everywhere" or "across all platforms".

The Hangul the IME types spells Hokkien, not Korean (see `AGENTS.md`).

## The rule: one engine, three surfaces (and the platforms below)

| Layer | Source of truth | Used by |
|---|---|---|
| **Browser engine and controller** | `shared/web-hangul-ime.js` (Hangul composer), `shared/web-ime-core.js` (dictionary index, candidate lookup, ranking, phrase conversion, autocorrect, menu, tone overlay) | every web surface, the Android keyboard, the Windows input method for PIME, the desktop web shell, the editors |
| **Python pronunciation engine** | `desktop/tangliengim_engine.py` (GUI-free: Lomari, audio planning, sandhi, menu match rules) | the desktop Pad, the site build, the editors |
| **Dictionary** | `data/hokkien_hanri_dict.tsv`, built to `public/data/*.json` (generated, git-ignored) | everything |

A ㅎ syllable in tone 1 loses its ㅎ in audio before a joined syllable. Ordinary words play open tone 2 (桌頂 is
`to2` + `tieng2`). Grammar words (什 底 佮/徦 遮/才 遐 咧 閣 欲 較 猶) play a short, flat tone 1 (底位 is `to1s` + `wi5`).
The lists are in `is_grammar_final_h()` in the Python engine and `isGrammarFinalH()` in `shared/web-phonetic-output.js`,
and must match. `tools/shorten_grammar_audio.py` makes the `1s` recordings from the full tone 1 ones.

Syllables are joined into words in `shared/web-audio-player.js` and `desktop/tangliengim_audio_joins.py`, which must
match sample for sample (`tools/check_audio_pcm.py`). Joined words keep the pace, pitch and loudness of the recordings.
Both read `public/audio/<initial>/voice.json`, made by `tools/build_audio_voice.py`: run it after changing a recording.
A whole phrase listed in `public/audio/phrases/phrases.json`, by the recordings it replaces, plays that clip:
the speaker's own recording, or for a few words (烏敏島) an earlier join that sounded better.

The browser engine and the Python engine are **two implementations of the same rules** and must
agree. Their shared rules are test-locked: tone-sandhi tables live once in `shared/tli-sandhi.json`
(`tests/test_dictionary_orthography_spec.py`), and shared cases live in
`tests/fixtures/phrase-conversion-cases.json` (run by both `tests/check_phrase_conversion.cjs` and
`tests/test_phrase_conversion.py`). **A change to IME behaviour is made twice**: in
`shared/web-ime-core.js` (which covers the web and Android) and in the Python engine plus the Pad
(`desktop/`). The engine part of `web-ime-core.js` (above its `END TLI ENGINE` marker) must stay
free of browser APIs: `tests/check_engine_headless.cjs` runs it with no `window` or `document`.

## The platforms

### 1. Web IME Pad, `/ime/`

- **Source:** `apps/ime/` (`index.html`, `ime.js`, `styles.css`) on the shared browser engine.
- **Runs in:** any modern browser, desktop or mobile. On a mobile browser it recomposes the native
  Korean keyboard's input (`recomposeNativeKoreanInput`, `isMobileWebIme` in `apps/ime/ime.js`).
- **Typing:** physical keyboard, 2-set Hangul layout; tone digits 1 2 4 5 (3 is unmarked); an
  on-screen keyboard guide; candidate bar of up to 9 choices (`candidateLimit` default); typo layout
  `physical` (autocorrect neighbours).
- **Also has:** Lomari preview, tone overlay marks over the text, audio playback, the Taipei /
  Singapore sandhi buttons (the shared preference, `shared/web-sandhi-preference.js`), "Reset
  learned choices", the download link for the Android keyboard.
- **Learning:** candidate choices are learned per browser (`localStorage`).
- **Published by:** the GitHub Pages workflow on push to `main`.

### 2. Translator, `/translate/` (invite only)

- **Source:** `apps/translate/` (`translate.js`, `gate.js`, `index.html`). Builds a Hokkien preview
  from text, using the same controller (`createTextImeController`), the phonetic renderer and the
  audio planner. Its "Audio sandhi" menu is the shared sandhi preference.

### 3. Shared search box and other web inputs

- `shared/web-search-box.js` lazily loads the IME and lets the site search, the dictionary and the
  songs page accept Hangul typing. `apps/dictionary/` is the invite-only dictionary.
- `apps/content-site/song-url-form.html` and the local editors (below) also create a controller.

### 4. TLI Keyboard for Android

- **Source:** `android/` (`keyboard/` is the keyboard page; `app/` is the Java shell). See
  `android/README.md`.
- **What it is:** an Android `InputMethodService` (`TliKeyboardService`) that hosts a **WebView**
  running `android/keyboard/keyboard.js` over the **same** `web-ime-core.js` and dictionary JSON.
  Gradle copies the shared engine, menu styles, fonts and `hokkien-hanri-dict.json` into the APK at
  build time; there is no second copy. No `INTERNET` permission.
- **Spec:** `applicationId io.github.thehokkienlang.ime`, `minSdk 24`, `targetSdk`/`compileSdk 34`,
  JDK 17, Android SDK platform 34. Version from the shared `VERSION` file, written into
  `android/app/build.gradle` by `tools/set_version.py` (`versionCode` 900 is 0.9.0); the release
  version is `android/published-version.txt`.
- **Typing:** its own on-screen keys (letters, shifted layer, emoji layer, punctuation); typo layout
  `touch`; candidate strip of up to 24 choices (`candidateLimit: 24`); Space and Enter convert to the
  first candidate except where a typed tone keeps the text as typed
  (`tests/check_android_keyboard.cjs`). Reads up to 200 characters before the cursor to tell
  whether an apostrophe keeps a word in Hangul; the text is not stored.
- **CI:** `.github/workflows/android-keyboard.yml` builds and signs the APK (release key from
  Actions secrets) and, on `main`, publishes release `android-v<version>` with `TLI-Keyboard.apk`
  when `published-version.txt` matches `versionName`. It triggers on changes to `android/**`,
  `data/**`, `shared/web-hangul-ime.js`, `shared/web-ime-core.js`, the menu CSS, `shared/tli-sandhi.json`,
  fonts and `tools/build_dictionary_json.py`, so **an engine change ships a new keyboard only when
  the version is bumped**.

### 5. Desktop IME Pad (Windows), "Local IME"

- **Source:** `desktop/Hokkien Tangliengim IME Pad.py` (about 10,000 lines, Tkinter, the "classic"
  UI) on top of `desktop/tangliengim_engine.py`. Run with
  `python "desktop/Hokkien Tangliengim IME Pad.py"`.
- **Runs on:** Windows first (the author's machine and the release gate); needs Python 3.10+ and
  **Tkinter**. A PyInstaller build must bundle `tangliengim_engine.py` and `shared/tli-sandhi.json`
  beside the Pad.
- **Typing:** input modes Hangul (2-set), Lomari (QWERTY) and others in its mode selector; internal
  tone digits 1 to 5 shown as marks; a popup candidate list (a Tk `Text`, up to 8 rows visible);
  typo layout `physical`.
- **Also has:** HTML export modes (ruby, Lomari, Mandarin), guarded TSV sync (Sync TSV button), a
  Taipei / Singapore audio mode, the editors' launcher. The Pad's menus are built in
  `find_hanri_candidate()` and the `with_*` methods around it; rules that are not GUI are in the
  engine (`phrase_*`, `menu_*match`, `typed_sandhi_*`).
- **Learning:** candidate choices persist in a local file (`tools/candidate_preferences.py`).

### 6. Desktop web shell

- **Source:** `desktop/tangliengim_web_shell.py`. Serves the **shared web IME** (`apps/ime/` and
  `shared/`) from the checkout in a desktop window, adding local-only extras over a localhost
  bridge (HTML export, TSV sync, file-backed candidate learning). `--classic-ui` opens the Tk Pad
  instead. Never part of the public site.

### 7. Local editors (maintainers only)

- `desktop/Tangliengim Dictionary Editor.py` and `desktop/dictionary_editor_ui/`, and
  `desktop/Tangliengim Website Editor.py` with `desktop/website_editor_ui/` (including the Song
  Editor and lyric timing). They embed the shared IME for typing Hangul and are served by a
  localhost server, never copied into the public build (`npm run editor`, or
  `Open Website Editor.cmd`).

### 8. Windows input method, TLI for PIME (system-wide)

- **Source:** `windows/` (`pime/tli/` is the adapter that PIME's Node backend loads; see
  `windows/README.md`, `docs/windows-pime-ime-plan.md`, and `docs/windows-installer-plan.md` for the
  planned installer). It types into any Windows app.
- **What it is:** the **same** `web-hangul-ime.js`, `web-ime-core.js` and dictionary JSON, run in
  Node with a tiny virtual DOM (`windows/pime/tli/engine.js`, `virtual-dom.js`), plus
  `shared/tli-keyboard-session.js`, which the Android keyboard shares. `windows/build.ps1` **copies**
  those files into `windows/dist/tli/`; a development install puts that folder into PIME
  (`windows/dev-install.ps1`). There is no second copy of the engine in the repository, but **a
  change to the shared files reaches Windows only after a build and an install**.
- **What is not shared:** PIME's candidate window is plain text, so the adapter builds each row
  itself from `controller.activeCandidates` (`client.label` in `windows/pime/tli/index.js`). **When
  the controller's menu rendering gains a rule** (a reading it shows, a field on a candidate), the
  adapter must follow it. `displayReading` (the sandhi the typed run is written in) is the latest.
- **Typing:** physical keyboard, as the web IME; tone digits 1 2 4 5; typo layout `physical`;
  candidates numbered 1 to 9 (the numbers are labels, digits still type tones); a TLI font for the
  window (`windows/fonts/`). Punctuation converts like Space (`session.punctuate`), where the
  Android keyboard's punctuation keys keep the text as typed (`insertAfterComposition`).
- **Switching to English:** Right Alt, tapped alone, and never Shift. The website's search boxes and
  translator switch their own Hangul keyboard with Shift, so the two keyboards cannot both answer one
  key. Each place says which key is its own.
- **Starting:** the launcher starts the backend at sign-in, and the adapter loads the dictionary then
  (`warmUp` in `windows/pime/tli/index.js`), so the first app to use TLI does not wait for it.
- **Learning:** the same local file as the Pad (`tools/candidate_preferences.py`), through
  `windows/pime/tli/preference-store.js`; both use one lock protocol.
- **Checks:** `tests/check_windows_ime.cjs` (release gate: "Windows input method"),
  `tests/test_dictionary_windows_font.py`.

## Behaviour that must match on every platform

- **Lookup:** reads a typed non-final open tone 4 as Taipei's 1 (`typedSandhiToTaipei` /
  `typed_sandhi_to_taipei`), so Singapore typists find the same words.
- **Menu dialect (2026-12-01):** a menu shows its readings in the sandhi the typed run is written in;
  only Singapore open sandhi stays Singapore, and a mix of the two is Taipei
  (`typedSandhiDialect` / `typed_sandhi_dialect`; see `docs/sandhi-toggle-plan.md`).
  The Windows input method's rows follow it too (`tests/check_windows_ime.cjs`,
  `checkTypedSandhiMenu`).
- **Phrase conversion, twin vowels, autocorrect, ranking:** `docs/ime-phrase-conversion-plan.md`,
  `docs/ime-autocorrect-plan.md`, `docs/candidate-ranking-model.md`.
- **Stored readings stay Taipei** whatever the preference or typed dialect.
- **Dictionary data:** no linguistic changes without Haru's review (`AGENTS.md`).

## Checking a cross-platform change

1. Change the browser engine and the Python engine together; keep shared cases in the fixtures.
2. `python -X utf8 tools/check_release.py --source-only` (the full gate also needs Tkinter for the
   Pad). Relevant sections: "Browser-free engine", "Phrase conversion", "Desktop phrase
   conversion", "Android keyboard Space and Enter", "Adaptive Local/Desktop candidate learning".
3. The cold-start menu snapshots (`tools/check_adaptive_ranking.cjs`,
   `tools/check_adaptive_desktop.py`) must stay unchanged unless the dictionary changed.
4. Without Tkinter (for example a Linux container), the Pad's tests can be run by stubbing the
   `tkinter` modules before importing it; that does not replace a run on Windows.
5. A change to `web-ime-core.js` reaches the Android keyboard only after its version is bumped and
   released (see the CI note above).

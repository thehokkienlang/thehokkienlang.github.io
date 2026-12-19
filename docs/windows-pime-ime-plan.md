# Plan: TLI in every Windows app, through PIME

Drafted 2026-11-30 and brought up to Android keyboard 0.73 on 2026-12-01
(commit `71c5237`, main). **Steps 1–4 of section 11 are built, pass headless
checks and have typed in Notepad (9.3).** Most of the live spike, the app matrix
and a release are still to do. **Open problems from live use are in 9.4.** The
decisions in section 13 were settled as recommended; the spike reopened some
(9.1).
Nothing here changes dictionary data, readings, tones, Hanri choices or
orthography.

Goal: type TLI straight into any Windows app (Word, Notepad, Edge and Chrome,
chat apps, the Start menu search box, terminals) with the keys, menus, phrase
conversion, autocorrect and learning that the web IME and the Android keyboard
already have. Nobody should have to type in the Pad and paste.

## 1. What exists now

- **Web IME (`/ime/`).** `TextImeController` in `shared/web-ime-core.js`
  drives a textarea and draws the candidate menu as buttons. The engine part
  of that file, everything above `// END TLI ENGINE (browser-free)`, uses no
  browser APIs, and `tests/check_engine_headless.cjs` keeps it that way.
- **Android keyboard (0.73).** It is a system keyboard, so it already works in
  every app on a phone. Its WebView runs the web IME unchanged against a hidden
  buffer. `android/keyboard/keyboard.js` turns that buffer into what an app
  needs:
  - the composing text, with typed tones written as upper marks after their
    syllable (랑ˊ);
  - commits, with Space and Enter converting to the first candidate;
  - a Hangul twin for a rare Hanri the phone's fonts can't draw;
  - cursor moves inside the composition;
  - the text before the cursor, for the apostrophe rule (the last 200
    characters);
  - Backspace taking back an autocorrection.

  Almost none of this is specific to Android. It is what any system keyboard
  needs. Version 0.73 changed dictionary data only (好空 for 好康, 康 read as
  컹1); the keyboard's code is as in 0.72.
- **Autocorrect per field (decided after 0.72).** Autocorrect is off
  (`typoLayout: null`) in fields where a new spelling is not a slip: the
  Dictionary Editor's headword and reading fields, and the Song Editor's text
  fields. This follows Android's convention that each field says whether its
  text should be corrected (`docs/ime-autocorrect-plan.md`). The Android
  keyboard itself does not read that from the app yet.
- **Desktop Pad.** A window of its own (the classic Tk UI or the local web
  shell). Text reaches other apps by copying (`Hokkien Tangliengim IME Pad.py`,
  around line 5748). There is no Windows input method.
- **Proof that it runs without a browser.** `tests/check_android_keyboard.cjs`
  already runs `keyboard.js` and the full controller in Node with a stub DOM,
  so everything a Windows backend needs already runs outside a browser.

## 2. What PIME offers (checked 2026-11-30)

[PIME](https://github.com/EasyIME/PIME) is an open-source framework for
writing Windows input methods in Python or JavaScript. It handles the Text
Services Framework (TSF) in C++, so an input method only handles keys and
returns text.

| Part | What it is |
|---|---|
| `PIMETextService.dll` | The TSF text service, built for x86, x64 and ARM64 (with an ARM64X forwarder). Every app loads it. It shows the composition, the candidate window and the language-bar buttons. |
| `PIMELauncher.exe` | A 32-bit Rust process, one per user. It talks to the DLL over a named pipe (`\\.\pipe\<user>\PIME\Launcher`) and to backends over stdin/stdout, one JSON message per line. It restarts backends that exit. |
| Backends (`backends.json`) | `python` (embedded CPython 3.15.1, 32-bit) and `node` (embedded Node.js 22, through the MIT-licensed `nime` package). There is also an experimental `go-backend`, which is not shipped. |
| An input method | A folder in `<backend>/input_methods/` with an `ime.json` holding `name`, `guid`, `locale`, `fallbackLocale`, `icon`, `win8_icon`, `moduleName`, `serviceName` and an optional config tool. |
| Registration | `DllRegisterServer` scans every backend's `input_methods/*/ime.json` and registers one TSF profile per folder. The NSIS installer has one section per input method. PIME's README says not to register the DLL by hand. |
| Python API | A `TextService` class. **Events:** `filterKeyDown`, `onKeyDown`, `filterKeyUp`, `onKeyUp`, `onPreservedKey`, `onCommand`, `onMenu`, `onActivate`, `onDeactivate`, `onCompartmentChanged`, `onKeyboardStatusChanged`, `onCompositionTerminated(forced)`. **Calls:** `setCompositionString`, `setCompositionCursor`, `setCandidateList`, `setCandidateCursor`, `setShowCandidates`, `setCommitString`, `setSelKeys`, `customizeUI(candFontName, candFontSize, candPerRow, candUseCursor)`, `addButton`, `addPreservedKey`, `showMessage`. |
| Context | **None.** No call returns the text before the cursor or the field's input scope. The backend sees only keys and its own state. |
| Releases | 2.0.0-beta6 (a pre-release, 2026-11-21); 1.3.0 is the last stable. Needs Windows 10 or later. Release binaries are signed through SignPath. Very active: a release a month in October and November 2026. |
| Licence | LGPL 2.1 per the README. Some C++ headers say LGPL 2, and `LICENSE.txt` is out of date. |

PIME 2.0 also bundles three OpenVanilla input methods whose engines were
written for the web (McBopomofoWeb, McFoximWeb, McTabimWeb). They are the
closest precedent for this plan, and the spike follows how they connect to
PIME (S1).

Known open problems that matter here (issues on EasyIME/PIME):

- [#1054](https://github.com/EasyIME/PIME/issues/1054): apps in the strictest
  sandbox (LPAC) get ERROR_ACCESS_DENIED on the pipe. Elevation as a different
  account ("over the shoulder") also fails. Apps elevated on the same account
  work. Status: backlog.
- [#1040](https://github.com/EasyIME/PIME/issues/1040) and
  [#1057](https://github.com/EasyIME/PIME/issues/1057): open Windows 11
  reports against the 2.0 betas.
- Older reports about UWP and Start search
  ([#469](https://github.com/EasyIME/PIME/issues/469)), Chrome
  ([#519](https://github.com/EasyIME/PIME/issues/519)) and full-screen games
  were closed in bulk without a linked fix, so closed doesn't mean fixed. The
  app matrix (10.2) tests them again.

**Not yet confirmed**, each settled by the spike: how closely the Node API
matches the Python one; whether the candidate window accepts mouse clicks and
can show no selection-key labels; the supported way to register an extra
input-method folder on an installed PIME.

## 3. Rules this plan keeps

- **The Hangul spells Hokkien.** The profile is never registered as Korean
  (section 6).
- **One engine.** The Windows IME runs `shared/web-hangul-ime.js` and
  `shared/web-ime-core.js` unchanged. They are copied in at build time, as the
  Android build does, so there is no third engine and no hand-made copy.
- **Same behaviour as Android 0.73 and the web.** Where Windows differs on
  purpose, section 5 names each difference.
- **No data changes.** Readings, tones, Hanri and ranking are untouched. Typed
  tones stay Taipei digits inside the engine. The Taipei/Singapore preference
  plays no part here, as on Android.
- **Offline and private.** The backend makes no network requests and never
  logs typed text (PIME's log folder is `%LOCALAPPDATA%\PIME\Logs`). It learns
  only what the web IME and the Pad learn: counts per `lookup_key + entry_id`.
  An input method sees every key in every app, so this is a release check
  (10.1), not just a habit.

## 4. Design

### 4.1 Layers

```
app ⇄ TSF ⇄ PIMETextService.dll ⇄ pipe ⇄ PIMELauncher ⇄ stdin/stdout
    ⇄ PIME adapter (windows/)          thin: PIME messages ⇄ session calls
    ⇄ keyboard session (shared/, new)  system-keyboard logic, moved out of keyboard.js
    ⇄ TextImeController + engine      the shared files, unchanged
    ⇄ public/data/hokkien-hanri-dict.json
```

1. **Engine and controller.** Unchanged.
2. **Keyboard session** (new `shared/tli-keyboard-session.js`). It holds the
   system-keyboard parts of `android/keyboard/keyboard.js` listed in section 1
   and talks to a *host* through a small interface:
   - `setComposing(text, cursor)` and `commit(text)`;
   - `showCandidates(items, index)`;
   - `canDraw(char)`;
   - `fieldCorrects()`: whether the focused field wants autocorrect. The
     session passes `typoLayout: null` to the controller when it doesn't;
   - `textBeforeCursor()` and `revertLastCommit(commit, shown)`, both
     optional.

   On Android the host is the WebView bridge; on Windows it is the PIME
   adapter. Android's keys, layers, emoji, toolbar and canvas font probe stay
   in `keyboard.js`.
3. **PIME adapter** (`windows/pime/tli/`). It turns PIME key events into
   session calls, and session output into PIME replies.

Candidates reach the host as data (output text, reading, kind, index), not as
DOM buttons. Android draws its strip from that data. The rare-Hanri twin
(`offerHangulForRareHanri`) becomes an extra item in the list instead of a
cloned button.

### 4.2 Running the controller without a browser

`TextImeController` binds to a DOM text control and draws buttons. The adapter
gives it a plain-object control (value, selection, listeners) and a
plain-object candidate container, as `tests/check_android_keyboard.cjs` does,
and reads `controller.activeCandidates`. The stub in that test grows into
`windows/pime/tli/virtual-dom.js`. A release check (10.1) loads it on every
change to the shared IME files, so a new DOM call in the controller fails the
gate instead of failing for a user.

If the stub keeps breaking, `TextImeController` is later split into
browser-free state and a DOM view, under a plan of its own.

### 4.3 Backend: Node

The input method runs on PIME's **Node backend**, in PIME's own `node.exe`,
with the shared web engine. It is one process, it uses the engine every other
TLI IME uses, and it follows the McBopomofoWeb precedent.

Why not the alternatives:

- **Python backend running the Python engine** (`desktop/tangliengim_engine.py`
  and the Pad's composer) would be a third behaviour to keep in parity, and the
  composer is tangled into the 10,000-line Tk Pad. `docs/release-baseline.md`
  already makes the shared web files the owner of Hangul composition and
  candidate behaviour.
- **Python backend with a Node child** uses PIME's best-documented API and
  reuses the Python preference store unchanged, but costs two processes per
  user and a child to restart. It is the fallback if the spike shows that
  `nime` can't set something section 5 needs (S1).

### 4.4 Text before the cursor

After a typed apostrophe, the rest of the word stays Hangul, and to know that
the IME needs the text before the composition. PIME has no call for it, so the
session uses Android's fallback: the last 200 characters this IME itself sent.
That record is reset:

- when focus moves to another field, if PIME reports it (S7);
- on Enter and Escape;
- on any key that leaves the composition (arrows, Home, End).

A later change upstream adds a read-only TSF edit session to the DLL that
returns the text before the selection (section 11).

## 5. Behaviour in an app

### 5.1 Keys

This is a physical keyboard, so the web IME's rules apply, not Android's
touch rules: tones are digits, and autocorrect uses the physical neighbour
table (`typoLayout: "physical"`).

| Key | While composing | Otherwise |
|---|---|---|
| Letters (Shift for ㄲ ㄸ ㅃ ㅉ ㅖ ㆁ) | Compose, as on the web | Start a composition |
| `'` | Type ’ into the composition | Start one with ’ |
| 1–9 after a syllable | A hidden tone, as on the web | The digit goes to the app |
| Space | Convert to the **first** candidate, then type a space (as Android and the Pad). With a typed tone: keep the text as typed, with its marks | A space |
| Punctuation (`?` `,` `.` `!` and the rest) | As Space: convert to the first candidate, then type the punctuation, in one commit (Haru, 2026-12-05). The Android keyboard's punctuation keys still keep the text as typed | The punctuation |
| Enter | Take the **highlighted** candidate (the first, unless moved) and end the composition, with no line break. Unlike Space, also after a typed tone: `박ˆ헝ˆ` gives 北風 (Haru, 2026-12-06) | Enter |
| ↑ ↓ Tab Shift+Tab | Move the highlight | Passed to the app |
| ← → Home End | Move inside the composition; the menu follows | Passed to the app |
| Backspace | Delete in the composition | Passed to the app |
| Esc | Close the menu; a second Esc cancels the composition | Passed to the app |
| PageUp PageDown | Page the menu | Passed to the app |
| Ctrl, Alt and Win shortcuts | Commit the composition as typed (no conversion), then pass the key on | Passed to the app |
| Right Alt, tapped alone | Switch between TLI and English (letters go to the app as typed), as on Windows' Korean keyboard (Haru, 2026-12-06). Shift no longer switches (Haru, 2026-12-19): it switches the website's own keyboard, and the two must not answer the same key. Right Alt is TLI's key: the app sees neither its press nor its release, so a tap doesn't open the app's menu (Word's key tips), and held or used with another key it does nothing. TLI's build catches it with a keyboard hook (PIME patch 0006), because TSF does not reliably report a lone Alt. Left Alt, and AltGr (Ctrl with Right Alt), stay the app's | Same |
| Caps Lock | Letters go to the app as Latin capitals while it is on | Same |

- **Numbered rows, no number keys.** The candidate window numbers its rows 1–9
  on each page, as the web menu numbers its candidates (Haru, 2026-12-01,
  replacing "no labels"). Digits still type tones:
  `docs/candidate-ranking-model.md` keeps them from selecting candidates.
  Choose with the arrows and Enter, or click a row. Beta6's window could only
  be dragged (S5); TLI's build adds the click (pime-fork patches libIME2 0003
  and PIME 0005, `onCandidateClicked`). A drag still moves the window and
  chooses nothing.
- **Learning follows the web exactly.** A click, or Enter after a move,
  teaches. Space, Enter without a move, and a composition that ends by itself
  teach nothing.
- **When the app ends the composition** (a click elsewhere, a focus change),
  PIME calls `onCompositionTerminated`. The app already holds the text, so the
  session clears its state without committing again, and adds the text to
  what it has sent.

### 5.2 Autocorrect per field

Following the 0.73 rule, a field where a new spelling is not a slip gets no
autocorrect. On Windows a field says what it holds through its TSF input
scope. Autocorrect is off for addresses (URL, email), names, numbers and
passwords, and on everywhere else, including fields that state no scope. PIME
does not pass the input scope to the backend today (S9). Until it does, every
field gets autocorrect, as on the Android keyboard now, and the request goes
upstream with the other PIME changes (section 11).

### 5.3 What the app shows

- **Composition.** The same text Android sends: Hangul with typed tones as
  upper marks (랑ˊ), the cursor where the session has it, underlined by the
  app.
- **Candidate window** (PIME's own). One candidate per row, nine to a page.
  Each row shows the output. A Hanri row also shows its Hangul reading after
  it. The window draws plain text, so tone marks can't be stacked as on the
  web; they follow their syllable, in the upper form.
- **Look, as close to the web menu as PIME allows.** PIME lets an input method
  set only the font, its size, candidates per row and whether the highlight
  shows. So the window matches the web in what those reach: rows numbered 1–9,
  one choice per row, choices 1.2rem high (14 pt), and the weight of a web
  choice, built into the TLI Windows font (800). The rest is drawn by
  libIME2's `CandidateWindow` and fixed there: system colours, a 3D border,
  blue numbers in the same font, the highlighted row inverted (black) instead
  of the web's blue `#3875d6` with white text, readings in the choice's colour
  and size instead of grey and smaller, and 5 px margins. Matching those needs
  colours, padding and a second text colour made configurable in libIME2,
  which its source already marks as wanted ("make the color of strings
  configurable"). That is an upstream change (section 11, Later).
- **Font.** `customizeUI(candFontName=…)` points the window at the TLI Windows
  font (`windows/fonts/`): Taiwanese Hanri, Hangul that joins old-style
  syllables (ᄋᅷ, ᆤ), and the tone marks, all in one font, because the window
  draws with one GDI font (9.4, P3). Until it is installed, the adapter asks for
  Microsoft JhengHei UI instead. Apps draw committed text in their own fonts,
  which the IME can't change, so the installer also installs the TLI fonts
  (section 8.2).
- **Rare Hanri.** As on Android, a Hanri that Windows' fonts can't draw gets a
  Hangul twin right after it (到𦤾, then 到달). Android finds those characters
  with a canvas. The Windows backend has no canvas, so S8 measures which
  dictionary Hanri a default Windows 11 install can't draw. The result is
  kept either as a list or as a check of installed fonts at first activation.
- **Mode.** A language-bar button shows 당 or A (閩 until 0.04) and switches mode on a click.
  The letters are drawn as Windows draws its Korean keyboard's 한 in the keyboard list (Haru,
  2026-12-07): Malgun Gothic regular, by Windows' own text renderer, at the size where 한 fills
  19 of 20 pixels (`tools/build_windows_ime_assets.py`). Black or white: the taskbar picks by
  the theme (pime-fork patch 0004). The keyboard list and Settings › Apps show the icon as
  registered, so the installer registers the white one when Windows is dark at install time;
  a theme change reaches them at the next install. Windows recolours only its own input
  methods' letters there (its own icons are black 한 on white, yet the list shows white).

### 5.4 Taking back an autocorrection

On Android, Backspace right after Space or Enter takes back an autocorrection
by deleting the committed text. PIME can't delete text before the cursor, so
the first Windows release leaves this out: Ctrl+Z in the app undoes the
conversion. Holding the converted word as composition until the next key was
rejected, because every app would show the last word underlined until then.
Backspace take-back arrives with the upstream call to replace text before the
cursor (section 11).

## 6. Windows registration and language

TSF registers each profile under a language. PIME uses `locale` from
`ime.json`, and falls back to `fallbackLocale` when Windows doesn't know the
first one. The IME registers with **`"locale": "nan-Hant-TW"`** and
**`"fallbackLocale": "zh-TW"`**.

- **Hokkien where Windows can show it.** If Windows accepts `nan`, TLI is
  listed under Hokkien instead of Chinese. Windows, not the IME, names the
  language in Settings; the spike records what it shows.
- **zh-TW where it can't.** Windows has no fixed language ID for `nan`.
  Languages without one get per-user "transient" IDs, which a registration for
  the whole machine may not be able to name. If Windows refuses `nan`, PIME
  registers under zh-TW, and TLI appears under *Chinese (Traditional,
  Taiwan)*. Either way, TLI can be installed.
- **Font fallback is barely affected.** Most apps (Notepad, browsers,
  Electron) choose fallback fonts from their own language settings, not from
  the IME, so Hanri get the same fonts there under either tag. The one app
  family that follows the keyboard's language is Office: under zh-TW, Word
  gives Hanri its Traditional Chinese East Asian font, and under `nan` it may
  not. The `Hant` and `TW` in the tag may still steer Windows to Traditional
  Chinese fonts, which S4 tests. Hangul, old-style syllables and tone marks
  gain nothing from zh-TW in any case. They depend on the font having them,
  which the TLI fonts cover, in Word too.
- **Never ko-KR.** It would tell Windows, spell checkers, fonts and apps that
  the text is Korean.

The **language** shown in Settings comes from Windows: Hokkien (`nan`) or
Chinese (Traditional, Taiwan). The **input method's own name** is ours, in the
way "Microsoft Bopomofo" is listed under Chinese (Traditional, Taiwan): **東寧音
TLI**. The IME gets one GUID, generated once and never changed, because
Windows keys each user's installed keyboards on it.

## 7. Learning

The Windows IME shares the Pad's and the local web shell's file,
`%LOCALAPPDATA%\Tangliengim\candidate-preferences-v1.json`
(`docs/candidate-ranking-model.md`), so a word chosen in Word also moves up in
the Pad.

That file's writer, `tools/candidate_preferences.py`, used to lock a `.lock`
file beside it with `msvcrt.locking`, which Node can't take. Both stores now use
a lock both runtimes can take: an exclusively created lock file with a timeout
for stale locks, keeping the atomic replace. The Python change is covered by
`tests/test_dictionary_preference_writes.py`, and a Node test checks the same
behaviour.

## 8. Repository layout and packaging

### 8.1 Layout (modelled on `android/`)

```
windows/
  README.md                 what it is, how to build, how to install for development
  published-version.txt     as android/published-version.txt
  pime/tli/                 the input-method folder PIME loads
    ime.json, icon.ico, mode-latin.ico
    index.js                the adapter
    engine.js               loads the shared web IME and the dictionary
    virtual-dom.js
    preference-store.js     learned words (section 7)
    windows-font-coverage.json   the Hanri base Windows 11 draws (S8)
  fonts/                    the TLI Windows font and how it is built (9.4, P3)
  build.ps1                 assembles dist/tli/ from pime/tli/, plus the shared
                            engine files, tli-sandhi.json, the dictionary JSON,
                            the font and its licences
  dev-install.ps1           puts dist/tli/ into a local PIME; registers it only
                            with -Register (S3)
  install-font.ps1          installs or removes the font for the current user
  probe-composition-font.ps1   reports the font of text in a box (9.4, P1)
```

`windows/` is not part of the website build, and GitHub Pages publishes
nothing from it. The build runs `tools/build_dictionary_json.py` to make the
dictionary JSON, as the APK build does.

### 8.2 How users get it

- **Development:** an add-on for an installed PIME. `dev-install.ps1` puts
  `tli/` into PIME's folder, on Haru's machine first. PIME has no supported way
  to register it (S3), so the script runs `regsvr32` only with `-Register`.
- **Public release:** TLI ships its **own installer** with its own build of
  PIME, so a user installs 東寧音 TLI alone (Haru, 2026-12-01). The plan,
  including identity, signing and licences, is
  `docs/windows-installer-plan.md`. PIME's maintainers are no longer asked
  first.
- **Fonts:** the installer installs the TLI fonts per user (no admin rights
  needed), as an option ticked by default; the installer plan proposes a
  whole-PC install instead (its D13, not yet decided). For development,
  `install-font.ps1` does this for the TLI Windows font, and `dev-install.ps1`
  runs it unless given `-NoFont`. The fonts apps could use for committed text
  are not packaged yet.

Releases come from a new workflow, `.github/workflows/windows-ime.yml`, on
`windows-latest`, modelled on `android-keyboard.yml`. It builds the
dictionary, assembles the folder, runs the checks in 10.1 and attaches the
result to the run. It publishes when `windows/published-version.txt` names a
new version. The `/ime/` page later gets a download link beside the Android
one; that is website text, so Haru reviews the wording.

**Versions:** the first public release is 0.1. Public releases add 0.1, test
builds add 0.01, as on Android.

### 8.3 Which PIME

The 2.0 line, which has ARM64 support, the Word crash fix and the pipe
hardening. One beta is pinned and tested again before moving to the next.
1.3.0 is stable but predates all of those.

## 9. Spike (phase 0)

Done on a throwaway branch. Each finding is added to this plan before any
building starts. The time and memory targets in S2 are proposals.

| | Check | Done when |
|---|---|---|
| S1 | The Node backend (`nime`) can set the composition and its cursor, the candidates and highlight, commits, preserved keys, a language-bar button, the candidate font, and no selection labels. How McBopomofoWeb and its siblings connect to PIME | Each item confirmed or ruled out; if any is ruled out, the Python-with-Node-child fallback (4.3) is used |
| S2 | The controller runs in PIME's 32-bit `node.exe` with the virtual DOM | Typing 킈쟣븡 offers 去食飯 first; first activation under 1.5 s; keys under 30 ms at the 95th percentile; memory noted |
| S3 | The supported way to add and register an input-method folder on an installed PIME, and what PIME's upgrade, repair and uninstall do to it | A script that works twice in a row and survives a PIME repair, or the reason it can't |
| S4 | Registration with `nan-Hant-TW` falling back to `zh-TW`: whether Windows registers under `nan` or falls back, the language name in Settings, the language Word tags the text with and the font it gives the Hanri, and whether Notepad and Edge draw the Hanri with the same font as under zh-TW | Screenshots of each; the fallback confirmed working |
| S5 | The candidate window: old-style syllables and tone marks in the TLI font, mouse clicks, empty selection keys, two monitors at different scaling | A screenshot of each |
| S6 | PIME's demo input method (meow) through the app matrix (10.2) | PIME's own problems known before ours are added |
| S7 | Whether the backend hears when focus moves to another field | The message that says so, or confirmation that none arrives |
| S8 | Which dictionary Hanri no font in a default Windows 11 install can draw | The list, and the fonts checked |
| S9 | Whether the backend receives the focused field's input scope | The message that carries it, or confirmation that none does |

Exit: in Notepad, typing 킈쟣븡 and then Space gives `去食飯 `.

### 9.1 Findings (2026-12-01)

From PIME's source (master `cb496f0`, libIME2 `70d41ec`, nime 0.5.0; the parts
used are identical in tag `v2.0.0-beta6`) and from runs on Haru's machine.

| | Result |
|---|---|
| S1 | **Node backend stands (D1).** Composition and cursor (in code points), candidates, highlight, commits, preserved keys, buttons and candidate font all work. Rows can't be unlabelled: the window shows one row per selection key and writes `<key>. ` before each, so they are numbered 1–9 (5.1). |
| S2 | **Targets met** in PIME's own 32-bit Node 22 (9.2). |
| S3 | **No supported way to add an input method.** Only `regsvr32`, which PIME's README warns against, picks up a new folder. Every PIME upgrade or reinstall deletes the `node` folder and TLI with it. Node is installed only if a Node input method is ticked. |
| S4 | **The zh-TW fallback never runs.** Windows 11 maps `nan-Hant-TW`, `nan-TW` and `nan` to `0x1000`, not 0, so PIME would register under that placeholder. `dev-install.ps1` registers as `zh-Hant-TW` until a live test settles it. |
| S5 | **Candidates can't be clicked**; the window only drags (TLI's build adds the click: `windows/pime-fork/README.md`). Beta6 sizes it from the system DPI, so a second monitor at other scaling may be wrong. It draws with GDI `ExtTextOutW` in one font, with no DirectWrite (P3). |
| S6 | Live, not done. |
| S7 | **No message on a focus change.** Each app thread has its own connection. A click elsewhere ends a composition with `forced: false`. |
| S8 | **No twins needed today.** Base Windows 11 fonts cover every dictionary Hanri. `windows-font-coverage.json` keeps checking new ones. |
| S9 | **No input scope reaches the backend.** A password box that turns the keyboard off sends no keys. |

Handled in the adapter: `filterKeyDown` may come twice for one key, so it only
decides; a reply that ends a composition is echoed back as `forced: false`;
nothing typed goes to stderr, which the launcher logs.

Effects on the plan: choose with the arrows and Enter (5.1, D5); D2 waits for
the live S4 test; a development install is run again after any PIME upgrade
(8.2); a Windows release is never marked *latest*, because the `/ime/` Android
link downloads the latest release.

### 9.2 Speed (S2)

705 keys per run, Ryzen 7 5800H.

- **PIME's Node 22, 32-bit:** activation 443–519 ms (target 1.5 s), keys
  3.3–4.0 ms at the 95th percentile (target 30 ms), slowest key about 210 ms
  (building the autocorrect index), memory 72–73 MB.
- **Under a copy of PIME's `server.js` beside emojime:** 킈쟣븡 then Space gave
  `去食飯 `; start to ready 730–760 ms warm, about 1.1 s cold, once 1.7 s.
- `engine.js` runs the shared scripts in a function, not a `vm` context, which
  was 3–4 times slower to activate.
- Live: whether letters typed before the DLL connects arrive as Latin.

### 9.3 State (2026-12-01)

**Built** (section 11, steps 1–4), committed in `7c91189`:

- `shared/tli-keyboard-session.js`, now used by the Android keyboard too;
- `windows/`: adapter, virtual DOM, Node preference store, icons, font
  coverage, `build.ps1`, `dev-install.ps1`, `probe-composition-font.ps1`;
- the writer lock shared with Python;
- `tests/check_windows_ime.cjs` in the release gate;
- `.github/workflows/windows-ime.yml`, which builds and checks but publishes
  nothing and has never run.

**Built since that commit:** the TLI Windows font, its build script and its gate
check (`tests/test_dictionary_windows_font.py`), `install-font.ps1`, and
numbered candidate rows. `install-font.ps1` has run only against a temporary
folder and registry key, without telling running programs.

**Live so far:** PIME 2.0.0-beta6 with Node on Haru's machine.
`dev-install.ps1 -Register` registered TLI under `0x0404` (zh-Hant-TW). Typing
in Notepad reached Hanri; the exact `去食飯 ` exit is not yet recorded.

Haru then reported that other apps work fine (not named), and that there the
candidate list is numbered, with Taiwanese Hanri and readable Hangul.

**Not done:** the rest of S3–S6, the app matrix (10.2), the public release and
signing (8.2), and the `/ime/` link (Haru reviews the wording). Nothing has been
sent to PIME's maintainers.

**Departures from the plan:** `check_android_keyboard.cjs` loads the session
file (no assertion changed); Enter after moving back ends the composition; no
separate spike branch; `ime.json` keeps `nan-Hant-TW` and only
`dev-install.ps1` overrides it.

### 9.4 Open problems from live use

#### P1. Notepad shows the composing text as boxes

**Set aside (Haru, 2026-12-01): ignore Notepad.** Haru reports that other apps
work fine; which ones was not recorded, so this does not stand in for the app
matrix (10.2). The probe was not run and the cause is not established. Committed
words display; in Notepad the word being typed does not. The notes below are
kept in case it is taken up again.

- PIME sets no font on the composition, so the app picks it. The IME sends
  ordinary Hangul syllables and jamo.
- Leading guess: Notepad picks the composing font from the keyboard's language
  (`zh-TW`), gets a Chinese font without Hangul, and does not fall back.
- **Test:** `windows\probe-composition-font.ps1` reports the font and language
  of each run of text in the focused box. Run it with a word uncommitted, then
  committed.
- If the guess holds, the language tag (D2, S4) decides display, not only where
  TLI is listed, and section 6's "font fallback is barely affected" is wrong.
- Still to check: Notepad set to Malgun Gothic; Edge and Word; old-style
  syllables and tone marks in a composition.

#### P2. Candidate rows show dots instead of 1. 2. 3.

**Fixed, and confirmed live by Haru (2026-12-01).** The adapter gave PIME spaces as selection keys; it now gives
`123456789`, and digits still type tones.

#### P3. The candidate window draws Hanri as Korean Hanja

**Fixed with the TLI Windows font (D12).** Haru confirmed live (2026-12-01)
that the candidate list shows Taiwanese Hanri and readable Hangul.

- **Cause:** the window asked for Malgun Gothic, a Korean font with 7,476 Hanja
  in Korean shapes. Drawn off-screen with GDI, 直, 骨, 青 and 令 come out in
  Korean shapes.
- **Why one font:** the window draws with a single GDI font, and no installed
  font has everything. Measured on this machine, for the 1,534 dictionary Hanri:

  | Installed font | Hanri | Hangul | Tone mark ˆ |
  |---|---|---|---|
  | Noto Sans TC | Taiwanese shapes; 13 missing | none | missing |
  | Noto Sans KR | Korean shapes | all | missing |
  | Malgun Gothic | Korean shapes | all | yes |
  | Microsoft JhengHei UI | Taiwanese shapes; 8 missing | none | yes |

  The installed Noto files are variable TrueType fonts.
- **The font** is `windows/fonts/tli-windows-v3.ttf` (9.3 MB, 33,024
  glyphs), built by `tools/build_windows_ime_font.py`; sources, hashes and
  licences are in `windows/fonts/README.md`:
  - every Hanri of Noto Sans TC; of the 13 it lacks, 5 come from TLI Menu Hanri
    (Plangothic) and 8 from Noto Sans SC;
  - Hangul, old-style and compatibility jamo, with `ljmo`, `vjmo` and `tjmo`,
    from Noto Sans KR;
  - Latin, digits, the tone marks and ’ from Noto Sans Bold;
  - one static TrueType font at the web menu's weight (800; Latin 700), renamed **TLI Windows**, marked for
    Latin 1 and Big5 and no Korean code page.
- **Install and use:** `install-font.ps1` installs it per user (D8). The adapter
  names it in `customizeUI` only when the file is in the user's font folder, and
  otherwise asks for Microsoft JhengHei UI.
- **Checked:** the gate checks that every character a candidate row can show,
  every Hangul syllable, the jamo and the tone marks have a glyph. Off-screen,
  with the font loaded into one test process and set up as PIME's `createFont`
  and `ExtTextOutW` do, GDI selected it and drew 去食飯 in Taiwanese shapes,
  킈쟣븡, joined old-style syllables, the tone marks, the 8 dictionary Hanri
  beyond the BMP and the 8 from Noto Sans SC. The same test showed that with
  JhengHei UI, GDI's font linking does draw the Hangul.
- **Still to check live:** old-style syllables and tone marks in the real
  candidate window, and that sandboxed apps (Start search, Settings) can read a
  per-user font.

#### P4. The candidate window looks dated

**Built for 0.02 (2026-12-05), not yet confirmed live.** Haru found PIME's
window old-fashioned beside the web menu: pure blue `1.` labels, a 3D border,
and the choice shown by inverting its text. TLI's own build of PIME (installer
plan) now redraws it, in libIME2 patch
`windows/pime-fork/patches/libIME2/0002-web-like-candidate-window.patch`:

- the web menu's colours, light or dark from Windows' app theme
  (`AppsUseLightTheme`), and the system colours under high contrast;
- 4 px panel padding, rows at least 38 px with 10 px side padding, and a filled
  accent row with smooth round corners for the choice;
- bold blue-green numbers without the dot, the written form at 1.2 times and
  its reading in grey, split on the two spaces `label` writes between them;
- each tone mark centred over its syllable and 1 px above the ink of the
  reading's tallest syllable (2 px at 150%), measured from the glyphs with
  `GetGlyphOutlineW`, so the marks never float far above the Hangul;
- Windows 11's rounded corners and border colour (DWM), and a drop shadow.

Sizes are the web's at a 16 px base and scale with `candFontSize`, now 12
points. The look was agreed from an off-screen GDI preview. Still to check
live: light and dark, 100% and 150% scaling, and old-style syllables.

## 10. Checks

### 10.1 Automatic (release gate)

- **`tests/check_windows_ime.cjs`.** It feeds the adapter PIME messages the
  way the launcher sends them: activation, key down and key up with key and
  character codes, composition terminated. It then checks the replies: the
  composition, its cursor, the candidates, the highlight and the commit. It
  reuses `tests/fixtures/phrase-conversion-cases.json` and the autocorrect
  cases, so Windows, Android and the web meet the same expectations. It also
  checks that a field without autocorrect gets none (5.2).
- **The release gate.** `tools/check_release.py` runs that test beside
  "Android keyboard Space and Enter", in the profiles that cover changes to
  the shared IME files, the dictionary or `windows/`.
- **Android unchanged.** After the session moves out (step 1 in section 11),
  `tests/check_android_keyboard.cjs` passes without edits.
- **No text written.** A check that the backend writes no typed text to logs,
  or to any file but the preference file.
- **`tests/test_dictionary_windows_font.py`.** The candidate window's font has a
  glyph for every character a row can show. A dictionary update that adds one
  it lacks fails here until the font is rebuilt (`windows/fonts/README.md`).

### 10.2 By hand, for each public release

| App | Kind | Note |
|---|---|---|
| Notepad | Win32 | The baseline |
| Word, Outlook | Office | A Word crash was fixed in beta6 ([#883](https://github.com/EasyIME/PIME/issues/883)) |
| Edge, Chrome (address bar, a text box, Google Docs) | Chromium | Sandbox risk (#1054) |
| Firefox | Gecko | |
| VS Code, Discord or Slack | Electron | |
| Windows Terminal, the classic console | Console | |
| Start menu search, Settings, Sticky Notes | UWP and WinUI | Test #469 again |
| An app run as administrator | Elevated | Works on the same account; fails as another account (#1054) |
| LibreOffice; a Java app such as IntelliJ; a Qt app | Other toolkits | |
| A password box | | The IME must be off, and nothing learned |

Check these in each app:

- the composition appears inline, with its cursor;
- the candidate window sits at the caret, at 100% and 150% scaling;
- each commit arrives once, never twice;
- Space, Enter, Backspace, and the arrows inside the composition;
- clicking a candidate, and dragging the candidate window without choosing;
- clicking away mid-composition, and Alt+Tab mid-composition;
- Ctrl+Z after a commit;
- old-style syllables and tone marks in the app's own font.

Games and full-screen apps are out of scope for the first release.

## 11. Order of work

0. **Spike** (section 9).
1. **Keyboard session.** Move the system-keyboard logic out of `keyboard.js`
   into `shared/tli-keyboard-session.js`, changing no behaviour. The Android
   tests pass unchanged, and Android ships this only with its next real
   change.
2. **Adapter.** `windows/pime/tli/`, the virtual DOM, `build.ps1`,
   `dev-install.ps1`, `tests/check_windows_ime.cjs` and its release-gate
   entry.
3. **Candidate window and modes.** Labels, paging, rare-Hanri twins, English
   mode, the button, the icon and the TLI Windows font (P3).
4. **Learning** (section 7), with the shared lock.
5. **App matrix** (10.2). Fix our own problems. Report PIME's upstream, which
   is public, so only with Haru's go-ahead.
6. **Packaging and release** (8.2): our own installer, in the phases of
   `docs/windows-installer-plan.md`, with signing, `windows/README.md` and the
   download link on `/ime/`.

Later, outside this plan:

- Upstream PIME calls to read the text before the cursor, to replace it, and
  to pass the field's input scope. These bring the full rule in 4.4,
  Backspace take-back (5.4) and autocorrect per field (5.2).
- Upstream `customizeUI` options for the candidate window's colours (text,
  background, border, numbers, highlight), padding, and a second colour for
  the part of a row after a separator, so the window can match the web menu
  fully (5.3). TLI's own build now draws this look itself (9.4, P4); offering
  it upstream is public, so it waits for Haru's go-ahead.
- The Pad's Lomari input mode.
- Splitting `TextImeController` into state and view (4.2).
- A settings tool (PIME's `configTool`) for options such as the candidate
  font size.

## 12. Risks

- **PIME is in beta.** 2.0 is a pre-release, so a version is pinned and
  tested again on every upgrade.
- **Sandboxed apps.** LPAC apps can't reach PIME today (#1054), so some apps
  may not take TLI until that is fixed upstream.
- **A shared backend process.** Every Node input method shares one process. A
  crash in ours stops them all until the launcher restarts it, so every
  handler has a guard.
- **Stub drift.** A DOM call added to the controller breaks Windows. The check
  in 10.1 catches it.
- **Fonts.** Apps draw committed text in their own fonts, so old-style
  syllables can fall apart where a font lacks them.
- **Language tag.** Under `nan`, Word may not give Hanri its Traditional
  Chinese font. Under the zh-TW fallback, Word may choose an unexpected font
  for Hangul. The TLI fonts cover both.
- **Antivirus and SmartScreen.** Our installer shows warnings unsigned, and for
  a while even when signed.
- **Licence.** Our input-method files are our own. Shipping PIME binaries
  brings LGPL obligations.
- **Our own PIME build** has its own risks; see section 13 of the installer
  plan.

## 13. Decisions

Settled as recommended:

| | Decision | Section |
|---|---|---|
| D1 | PIME's Node backend with the shared web engine. Fallback, only if S1 rules it out: Python backend with a Node child | 4.3 |
| D2 | Registered as `nan-Hant-TW` (Hokkien), falling back to `zh-TW`. Never Korean. IME name 東寧音 TLI | 6 |
| D3 | Developed as an add-on to an installed PIME. **Public release in our own installer, with only TLI** (changed by Haru, 2026-12-01; before, PIME upstream came first). Later decisions D13–D17 are in `docs/windows-installer-plan.md` | 8.2 |
| D4 | PIME 2.0, one beta pinned | 8.3 |
| D5 | The keys in 5.1 | 5.1 |
| D6 | No autocorrect take-back at first; Ctrl+Z in the app | 5.4 |
| D7 | Learning shared with the Pad, with a lock both runtimes can take | 7 |
| D8 | TLI fonts installed per user, ticked by default, including the TLI Windows font | 8.2 |
| D9 | The Hangul reading shown beside Hanri candidates | 5.3 |
| D10 | First public release 0.1; public releases +0.1, test builds +0.01 | 8.2 |
| D11 | Autocorrect off in fields that hold addresses, names, numbers or passwords, once the input scope reaches the backend | 5.2 |
| D12 | The candidate window uses one combined TLI Windows font: Noto Sans TC Hanri, Noto Sans KR Hangul and jamo, Noto Sans tone marks | 9.4 |

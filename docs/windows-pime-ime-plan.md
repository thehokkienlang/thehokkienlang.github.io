# Plan: TLI in every Windows app, through PIME

Drafted 2026-11-30 and brought up to Android keyboard 0.73 on 2026-12-01
(commit `71c5237`, main). **Steps 1–4 of section 11 are built and pass headless
checks (2026-12-01). It has had one first try in Notepad (section 9.4):** most of
the live spike, the app matrix and a release are still to do (section 9.3).
**Open problems from live use are in section 9.5.** The decisions in
section 13 were settled as recommended; the spike reopened some (section 9.1).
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
| Letters (Shift for ㄲ ㄸ ㅃ ㅉ ㅖ ㆆ) | Compose, as on the web | Start a composition |
| `'` | Type ’ into the composition | Start one with ’ |
| 1–9 after a syllable | A hidden tone, as on the web | The digit goes to the app |
| Space | Convert to the **first** candidate, then type a space (as Android and the Pad). With a typed tone: keep the text as typed, with its marks | A space |
| Enter | Take the **highlighted** candidate (the first, unless moved) and end the composition, with no line break | Enter |
| ↑ ↓ Tab Shift+Tab | Move the highlight | Passed to the app |
| ← → Home End | Move inside the composition; the menu follows | Passed to the app |
| Backspace | Delete in the composition | Passed to the app |
| Esc | Close the menu; a second Esc cancels the composition | Passed to the app |
| PageUp PageDown | Page the menu | Passed to the app |
| Ctrl, Alt and Win shortcuts | Commit the composition as typed (no conversion), then pass the key on | Passed to the app |
| Shift, tapped alone | Switch between TLI and English (letters go to the app as typed) | Same |
| Caps Lock | Letters go to the app as Latin capitals while it is on | Same |

- **Numbered rows, no number keys.** The candidate window numbers its rows 1–9
  on each page, as the web menu numbers its candidates (Haru, 2026-12-01,
  replacing "no labels"). Digits still type tones:
  `docs/candidate-ranking-model.md` keeps them from selecting candidates.
  Choose with the arrows and Enter. PIME's window can't be clicked (S5).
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
- **Font.** `customizeUI(candFontName=…)` points the window at a TLI font that
  joins old-style syllables (ᄋᅷ, ᆤ) and has the tone marks (S5). Apps draw
  committed text in their own fonts, which the IME can't change, so the
  installer also installs the TLI fonts (section 8.2).
- **Rare Hanri.** As on Android, a Hanri that Windows' fonts can't draw gets a
  Hangul twin right after it (到𦤾, then 到달). Android finds those characters
  with a canvas. The Windows backend has no canvas, so S8 measures which
  dictionary Hanri a default Windows 11 install can't draw. The result is
  kept either as a list or as a check of installed fonts at first activation.
- **Mode.** A language-bar button shows 閩 or A and switches mode on a click.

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

That file's writer, `tools/candidate_preferences.py`, locks a `.lock` file
beside it with `msvcrt.locking` and replaces the file atomically. Node can't
take that lock. Both stores therefore move to a lock both runtimes can take:
an exclusively created lock file with a timeout for stale locks, keeping the
atomic replace. The Python change is covered by
`tests/test_dictionary_preference_writes.py`, and a Node test checks the same
behaviour.

## 8. Repository layout and packaging

### 8.1 Layout (modelled on `android/`)

```
windows/
  README.md                 what it is, how to build, how to install for development
  published-version.txt     as android/published-version.txt
  pime/tli/                 the input-method folder PIME loads
    ime.json, icon.ico
    index.js                the adapter
    virtual-dom.js
  build.ps1                 assembles dist/tli/ from the folder above, plus the shared
                            engine files, tli-sandhi.json and the dictionary JSON
  dev-install.ps1           puts dist/tli/ into a local PIME and registers it (S3)
```

`windows/` is not part of the website build, and GitHub Pages publishes
nothing from it. The build runs `tools/build_dictionary_json.py` to make the
dictionary JSON, as the APK build does.

### 8.2 How users get it

- **Development:** an add-on for an installed PIME. `dev-install.ps1` puts
  `tli/` into PIME's folder and registers it the supported way (S3), on Haru's
  machine first.
- **Public release:** before it, the PIME maintainers are asked to take TLI as
  an optional part of PIME's installer, or to say how a third-party add-on
  should register. Opening that issue is public, so it waits for Haru's
  go-ahead.
  - If they take it, TLI ships in PIME's installer, signed by PIME.
  - If they describe an add-on route, TLI ships as a signed add-on installer
    that needs PIME installed.
  - Only if both fail, TLI ships its own installer with a pinned PIME build.
    That needs our own code signing (SmartScreen warns about unsigned
    installers, and antivirus false positives were a past PIME problem,
    [#232](https://github.com/EasyIME/PIME/issues/232)). It must change PIME's
    CLSID and pipe name so it can't collide with a real PIME install, and it
    must ship PIME's LGPL source and notices.
- **Fonts:** the installer installs the TLI fonts per user (no admin rights
  needed), as an option ticked by default.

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

### 9.1 Findings so far (2026-12-01)

These come from reading PIME's source (master `cb496f0`, libIME2 `70d41ec`,
nime 0.5.0) and from two measurements on Haru's machine, made before PIME was
installed. **The spike's exit has not been met**, and everything marked "live"
still needs PIME with its Node backend.

**Checked against tag `v2.0.0-beta6`:** the same libIME2, and identical copies
of the installer script and its English and Traditional Chinese strings,
`PIMEClient.cpp`, `DllEntry.cpp`, `CompositionCursor.h`, the Node `server.js`,
`loadServices.js` and `package.json`, and the launcher's `main.rs` and
`backend_manager.rs`. `PIMETextService.cpp` differs only in the candidate
window's font: beta6 sizes it from the system's DPI, and the per-monitor sizing
came after. So for S5, expect a wrongly sized window on a second monitor at
another scaling.

**First install (beta6, Standard installation):** only the Python backend and
Chewing, with no `node` folder. The Node entries are in *Full installation*
only, or are ticked by hand under *Input method modules with Node ›
Traditional Chinese*.

| | Result |
|---|---|
| S1 | **Confirmed:** composition and its cursor (counted in code points), candidates and highlight, commits, preserved keys, language-bar buttons, candidate font. nime passes any reply field to the DLL, so the Node backend stands (D1). **Ruled out: no selection labels.** The window shows only as many candidates as there are selection keys, and paints every row as `<key>. `. With a space as the key, each row starts with a lone dot. This is the DLL's, so the Python fallback would not change it. |
| S2 | Measured with the adapter on 64-bit Node 24, not PIME's 32-bit Node 22. See 9.2. **Live:** the same in PIME's `node.exe`. |
| S3 | **No supported way.** PIME's README says not to register its DLL with `regsvr32`, yet only registration scans for new folders. McBopomofoWeb's developers re-register by hand. Every upgrade or reinstall first runs the uninstaller, which deletes `$INSTDIR\node` and the add-on with it. PIME installs the Node backend only if a Node input method was selected. |
| S4 | **The fallback in section 6 does not happen.** Windows 11 (26200) answers `LocaleNameToLCID` with `0x1000` (custom, unspecified), not 0, for `nan-Hant-TW`, `nan-TW` and `nan`. PIME falls back only on 0, so it would register under LANGID `0x1000`. If that call fails, `DllRegisterServer` returns an error, which can leave other PIME input methods unregistered. PIME also names the per-user registry key after `locale`, even after a fallback. **Live:** what Windows really does with it. Until then `dev-install.ps1` registers under `zh-Hant-TW` unless told otherwise. |
| S5 | **Ruled out: mouse clicks.** The candidate window's mouse handlers only drag it, and the protocol has no click message. The mode button does take clicks. **Live:** the font, old-style syllables, two monitors. |
| S6 | **Live.** |
| S7 | **No message arrives** when focus moves to another field. Each app thread has its own connection, so one app's memory never reaches another. A click elsewhere in the same document during a composition ends it with `forced: false`, and PIME leaves the candidate window up until the next key the input method takes. |
| S8 | **None.** Base Windows 11 fonts cover all 1,534 distinct dictionary Hanri, including the 8 beyond the BMP. Optional supplemental fonts were not counted. The Windows IME keeps those fonts' coverage, so a Hanri added later is still checked. No rare-Hanri twin shows today. That a font has a character does not prove every app finds it. |
| S9 | **No message carries the input scope.** `init` carries only `id`, `isWindows8Above`, `isMetroApp`, `isUiLess` and `isConsole`. A password box that disables the keyboard through TSF sends the backend no keys. |

Also found, and handled in the adapter:

- An app may call `filterKeyDown` twice for one press, so it must only decide,
  not act.
- Ending a composition from a reply calls back `onCompositionTerminated` with
  `forced: false`, the same value as the click in S7.
- The launcher logs message contents only when started with `/console` or
  `/log-file`. It records whatever a backend writes to stderr as an error, so
  the backend must never write typed text there.

What this changes elsewhere in the plan:

- **5.1 and D5:** a candidate can't be clicked. Choose with the arrows and
  Enter. Only Enter after a move teaches.
- **5.3:** the rows can't be unlabelled. Settled since: they are numbered (5.1).
- **6 and D2:** open. Decide after the live S4 test.
- **8.2 and D3:** development install has no supported route, and any PIME
  upgrade removes the add-on.
- **8.2:** a Windows release must not be marked *latest*. The `/ime/` Android
  link downloads from the latest release.

### 9.2 Speed (S2, on 64-bit Node 24.22)

Three runs on Haru's machine, 705 keys each: first activation about 370 ms
(target 1.5 s), keys 3.0–3.4 ms at the 95th percentile (target 30 ms), memory
161–177 MB. The slowest key, about 190 ms, is the first that builds the
autocorrect index. Loading the shared scripts in a Node `vm` context, as the
tests of the Android page do, took activation to 1.5 s, because built-ins are
slow to reach from one, so `engine.js` runs them inside a function instead.
PIME's 32-bit Node 22 will differ.

**In PIME's own Node** (installed beta6: Node 22.23.4, 32-bit, nime 0.5.0; Ryzen
7 5800H), five runs of the same 705 keys: first activation 443–519 ms, keys
3.3–4.0 ms at the 95th percentile, slowest key 205–224 ms, memory 72–73 MB.
**S2's targets are met.** `tests/check_windows_ime.cjs` passes on it too.

TLI has also run under a copy of the installed `server.js` and `nime`, beside
`emojime`, driven over stdin and stdout in the launcher's format: 킈쟣븡 then
Space committed `去食飯 `, two clients stayed separate, a typed `|` passed
through, and nothing reached stderr. From starting the process to TLI ready
took 730–760 ms over five runs with the files already read once, and 1,147 ms
after a fresh copy. The very first such run took 1,748 ms, over the target; its
cause was not measured. This leaves out the launcher, the pipe and the DLL.

By PIME's source, the DLL connects in the background and passes keys to the app
until the connection is ready, so letters typed in that first moment may arrive
as Latin. **Live:** see whether it shows.

### 9.3 State, 2026-12-01

**Built** (section 11, steps 1–4): `shared/tli-keyboard-session.js` with the
Android keyboard moved onto it; `windows/` (adapter, virtual DOM, Node
preference store, icons, font coverage, `build.ps1`, `dev-install.ps1`); the
shared writer lock; `tests/check_windows_ime.cjs` and its gate entry; and
`.github/workflows/windows-ime.yml`, which builds and checks but publishes
nothing. `dev-install.ps1` has run only against a stand-in PIME folder, without
`-Register`; its DLL and `regsvr32` paths were checked against the installed
PIME, and its registration order and launcher stop follow PIME's installer. The
workflow has never run. PIME 2.0.0-beta6 with the Node backend is installed on
Haru's machine, with TLI registered (9.4).

**Not done:** the rest of the live parts of S3–S6; the app matrix
(10.2); installing the TLI fonts (D8; the Hangul font is only shipped as woff2,
and the candidate window asks for Malgun Gothic until S5 settles a font); the
public release and its signing (8.2); the `/ime/` download link, whose wording
Haru reviews. Nothing has been sent to PIME's maintainers.

**Where the build departs from this plan:**

- 10.1: `check_android_keyboard.cjs` has one edit, adding the session file to
  the scripts it loads. No assertion changed.
- 5.1: Enter after moving the cursor back ends the composition, as the table
  says. A tap on Android would instead keep composing and step on a syllable,
  and with no clicks Windows has no way to ask for that.
- 5.3: rare-Hanri twins use the measured font coverage, so none shows today.
- 9: no throwaway branch; no spike code was kept apart from the build.
- D2: `ime.json` keeps `nan-Hant-TW`. Only `dev-install.ps1` overrides it.

### 9.4 First live run (2026-12-01)

Windows 11, Notepad 11.2609.11.0, PIME 2.0.0-beta6.

- `dev-install.ps1 -Register` worked. The registry lists TLI under language ID
  `0x0404`, installed as `zh-Hant-TW`. S3: this unsupported route works once;
  what an upgrade does to it is still as 9.1 says.
- Typing in Notepad reached Hanri. The report did not quote the committed text,
  so the spike's exit (`去食飯 ` exactly) is not yet recorded as met.
- Two problems showed, written up in 9.5.

### 9.5 Open problems from live use (2026-12-01)

Recorded for later work. Haru asked for them to be written down, not fixed.

#### P1. In Notepad, text not yet committed shows as boxes

**Open. No fix has been attempted.**

- **Seen:** while a word is being composed in Notepad, its Hangul shows as
  boxes. Haru reports that committed words are fine.
- **Expected:** the composition reads as Hangul, inline, as it will after
  commit (5.3; the first item checked in 10.2).
- **Effect:** the writer can't read what they are typing.
- **Cause: not established.** What is known:
  - PIME sets no font or language on the composing text (`setCompositionString`
    in libIME2 sets only the display attribute), so the app chooses.
  - Of the Windows fonts checked (Malgun Gothic, Microsoft JhengHei, MingLiU,
    MingLiU-ExtB, Microsoft YaHei, SimSun, Segoe UI, Consolas), only Malgun
    Gothic holds the syllables of 킈쟣븡.
  - Committed text displaying correctly suggests Notepad treats the
    composition differently. One guess is that it picks the composition's font
    from the keyboard's language, `zh-TW`, and does not fall back. Nothing has
    tested that.
- **The test that settles it:** `windows\probe-composition-font.ps1` reports,
  through UI Automation, the font and language the app gives each run of text
  in the focused box. Run it, type a word in Notepad, and leave the word
  uncommitted until the report appears; then repeat after committing. A
  Chinese font or `zh-TW` on the composing run, and Malgun Gothic or the
  document font on the committed run, confirms the guess above.
- **Not checked yet:**
  - whether setting Notepad's font to Malgun Gothic removes the boxes;
  - whether other apps (Edge, Word) do the same;
  - whether Hangul in the candidate window displays correctly;
  - old-style syllables and tone marks in a composition.
- **If the language turns out to be the cause,** section 6's "font fallback is
  barely affected" is wrong, and the choice of tag (D2, S4) decides more than
  where TLI is listed.

#### P2. Candidates show dots instead of 1. 2. 3.

**Changed in the repository. Not installed, so not seen live.**

- **Seen:** each candidate row starts with a dot, with no number.
- **Expected:** rows numbered 1. 2. 3., as in the web menu.
- **Cause:** the plan's "no selection labels". PIME writes `<key>. ` before
  every row, and the adapter gave it spaces as the keys.
- **State:** `index.js` now gives it `123456789` (5.1), and
  `tests/check_windows_ime.cjs` passes on PIME's Node, including that a digit
  still types a tone and takes no row. The copy in PIME's folder is still the
  older one. `windows\dev-install.ps1`, run as administrator without
  `-Register`, would update it.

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
3. **Candidate window and modes.** Labels, paging, font, rare-Hanri twins,
   English mode, the button and the icon.
4. **Learning** (section 7), with the shared lock.
5. **App matrix** (10.2). Fix our own problems. Report PIME's upstream, which
   is public, so only with Haru's go-ahead.
6. **Packaging and release** (8.2). The workflow, signing, `windows/README.md`,
   and the download link on `/ime/`.

Later, outside this plan:

- Upstream PIME calls to read the text before the cursor, to replace it, and
  to pass the field's input scope. These bring the full rule in 4.4,
  Backspace take-back (5.4) and autocorrect per field (5.2).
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
- **Antivirus and SmartScreen.** Our own installer, if it comes to that, needs
  signing to avoid warnings.
- **Licence.** Our input-method files are our own. Shipping PIME binaries
  brings LGPL obligations.

## 13. Decisions

Settled as recommended:

| | Decision | Section |
|---|---|---|
| D1 | PIME's Node backend with the shared web engine. Fallback, only if S1 rules it out: Python backend with a Node child | 4.3 |
| D2 | Registered as `nan-Hant-TW` (Hokkien), falling back to `zh-TW`. Never Korean. IME name 東寧音 TLI | 6 |
| D3 | Developed as an add-on to an installed PIME. Public release through PIME upstream (in its installer, or as a signed add-on), with our own installer only if both fail | 8.2 |
| D4 | PIME 2.0, one beta pinned | 8.3 |
| D5 | The keys in 5.1 | 5.1 |
| D6 | No autocorrect take-back at first; Ctrl+Z in the app | 5.4 |
| D7 | Learning shared with the Pad, with a lock both runtimes can take | 7 |
| D8 | TLI fonts installed per user, ticked by default | 8.2 |
| D9 | The Hangul reading shown beside Hanri candidates | 5.3 |
| D10 | First public release 0.1; public releases +0.1, test builds +0.01 | 8.2 |
| D11 | Autocorrect off in fields that hold addresses, names, numbers or passwords, once the input scope reaches the backend | 5.2 |

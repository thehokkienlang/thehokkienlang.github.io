# TLI for Windows, through PIME

An input method that types TLI straight into Windows apps, built on
[PIME](https://github.com/EasyIME/PIME). The plan, and what is still unproven, is in
`docs/windows-pime-ime-plan.md`.

**It is only lightly tested in real apps.** It has typed through PIME in Notepad and in
other apps that were not recorded. Its automated tests drive it with a stand-in written
from PIME's source. Treat it as unproven until the live spike (plan section 9) and the app
matrix (10.2) are done.

## Release

Users will get TLI from **our own installer**, which installs 東寧音 TLI and no other input
method, with TLI's own build of PIME (`pime-fork/`). It is written but not yet released:
`docs/windows-installer-plan.md` says where it stands. Everything below is for development,
on top of an installed PIME.

## What it is

```
pime/tli/                      the folder PIME loads
  index.js                     PIME messages ⇄ the keyboard session
  engine.js                    loads the shared web IME and the dictionary
  virtual-dom.js               the little DOM that IME needs
  preference-store.js          learned words, shared with the desktop Pad
  windows-font-coverage.json   the Hanri base Windows 11 fonts draw
  ime.json, icon.ico, mode-latin.ico
fonts/                         the TLI Windows font for the candidate window (its README)
build.ps1                      assembles dist/tli/
dev-install.ps1                puts dist/tli/ into a local PIME
install-font.ps1               installs or removes the font for the current user
probe-composition-font.ps1     reports the font an app gives text in a box
published-version.txt          the released version ("none" so far)
```

The engine is the website's: `shared/web-hangul-ime.js` and `shared/web-ime-core.js` run
unchanged. The system-keyboard work is `shared/tli-keyboard-session.js`, which the Android
keyboard shares.

## Build and check

From the repository root, with Python and Node.js:

```
powershell -ExecutionPolicy Bypass -File windows\build.ps1
node tests\check_windows_ime.cjs
```

The check needs the dictionary JSON, which the build makes. It is part of the release gate
(`tools/check_release.py`), as is `tests/test_dictionary_windows_font.py`. The coverage
list, icons and font are checked in. On Windows 11,
`python -X utf8 tools/build_windows_ime_assets.py` rebuilds the first two, and
`python -X utf8 tools/build_windows_ime_font.py` the font. Rebuild the font when its test
reports a dictionary character it lacks.

## Install for development

1. Install the pinned PIME release,
   [2.0.0-beta6](https://github.com/EasyIME/PIME/releases/tag/v2.0.0-beta6). On the
   installer's component list, open **Input method modules with Node › Traditional
   Chinese** (**Node 輸入法模組 › 中文繁體**) and tick at least one entry; `emojime` is the
   only one that does not also select Python. The default **Standard installation** ticks
   none, and PIME then has no Node backend.
2. Build, then in an administrator PowerShell:

   ```
   powershell -ExecutionPolicy Bypass -File windows\dev-install.ps1 -Register
   ```

3. Add **東寧音 TLI** in Windows' language settings.

`dev-install.ps1` also installs the **TLI Windows** font for the account running it, which
the candidate window uses. `-NoFont` skips that. If your administrator PowerShell runs as
a different account, pass `-NoFont`, then run `install-font.ps1` as yourself, without
administrator rights. Without the font the window uses Microsoft JhengHei UI.

Know before you register:

- **PIME has no supported way to add an input method.** `-Register` runs `regsvr32` on
  PIME's installed DLLs, which PIME's README says not to do. Without it the script only
  copies files.
- **The language is `zh-Hant-TW`** (installer plan, D14), so TLI is listed under Chinese
  (Traditional, Taiwan). `nan-Hant-TW` maps to a placeholder ID on Windows 11, where PIME's
  `zh-TW` fallback never runs. `-Locale nan-Hant-TW` tries it anyway, which could leave
  PIME's other input methods unregistered if it fails. Reinstalling PIME repairs that.
- **Every PIME upgrade or reinstall removes TLI.** Run the script again afterwards.
- To remove it, font included: `dev-install.ps1 -Uninstall -Register`.

## Keys

As the web IME (plan 5.1). Candidates are numbered, but the numbers are not keys: digits type
tones. Choose with ↑ ↓, Tab or PageUp and PageDown, then Enter. PIME's candidate window
cannot be clicked. Space converts to the first candidate. Tap Right Alt to switch between TLI (당)
and English (A); the candidate window and the taskbar button's tooltip say so. Shift does not switch: on the
website it switches the website's own keyboard, so the two never answer the same key. The taskbar shows the icons black or white to match it, as Windows' Korean
keyboard shows 한. The keyboard list (Win+Space) shows the colour for the theme Windows had
when TLI was installed: Windows recolours only its own input methods there. Ctrl+Z in the app undoes a conversion.

**Known problem, set aside:** in Windows 11 Notepad, text not yet committed shows as boxes,
while committed words are fine. Other apps are reported to work. The cause is not
established (plan 9.4, P1). `windows\probe-composition-font.ps1` can show which font an app
gives the composing text, if this is taken up again.

**Confirmed live:** the numbered rows, and Taiwanese Hanri with readable Hangul in the
candidate list (plan 9.4, P2 and P3). Not yet checked there: old-style syllables, tone
marks, and sandboxed apps such as Start search.

After changing the code, build again and run `dev-install.ps1` without `-Register`, as
administrator. It copies the new files, installs the font and restarts PIME.

## Starting up

TLI's launcher starts the Node backend at sign-in (PIME patch 0007), and the adapter then loads the
engine, the dictionary and the autocorrect index by itself (`warmUp` in `pime/tli/index.js`), so
switching to TLI finds it ready. On a PIME without that patch the first app to choose TLI starts the
backend and waits for it: about a second, or several when `node.exe` must first be read from a cold disk
and scanned. Keys typed before it is ready go to the app as English.

## Privacy

The input method sees every key typed in every app. It makes no network requests and logs
nothing typed. The one file it writes is the learned-word counts it shares with the desktop
Pad, `%LOCALAPPDATA%\Tangliengim\candidate-preferences-v1.json`. The release gate checks
this.

PIME itself logs messages, **including every key**, if `PIMELauncher.exe` is started with
`/console` or `/log-file`. Use those only while debugging, and delete the log afterwards.

# TLI for Windows, through PIME

An input method that types TLI straight into Windows apps, built on
[PIME](https://github.com/EasyIME/PIME). The plan, and what is still unproven, is in
`docs/windows-pime-ime-plan.md`.

**It is barely tested in real apps.** It has typed in Notepad through PIME. Otherwise its
tests drive it with a stand-in written from PIME's source. Treat it as untested until the
live spike (plan section 9) and the app matrix (10.2) are done.

## What it is

```
pime/tli/                      the folder PIME loads
  index.js                     PIME messages ⇄ the keyboard session
  engine.js                    loads the shared web IME and the dictionary
  virtual-dom.js               the little DOM that IME needs
  preference-store.js          learned words, shared with the desktop Pad
  windows-font-coverage.json   the Hanri base Windows 11 fonts draw
  ime.json, icon.ico, mode-latin.ico
build.ps1                      assembles dist/tli/
dev-install.ps1                puts dist/tli/ into a local PIME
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
(`tools/check_release.py`). The coverage list and icons are checked in;
`python -X utf8 tools/build_windows_ime_assets.py` rebuilds them on Windows 11.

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

Know before you register:

- **PIME has no supported way to add an input method.** `-Register` runs `regsvr32` on
  PIME's installed DLLs, which PIME's README says not to do. Without it the script only
  copies files.
- **The language is not settled.** `ime.json` asks for `nan-Hant-TW`, but on Windows 11
  that name maps to a placeholder ID and PIME's `zh-TW` fallback never runs. The script
  installs as `zh-Hant-TW`. `-Locale nan-Hant-TW` tries the other, which could leave
  PIME's other input methods unregistered if it fails. Reinstalling PIME repairs that.
- **Every PIME upgrade or reinstall removes TLI.** Run the script again afterwards.
- To remove it: `dev-install.ps1 -Uninstall -Register`.

## Keys

As the web IME (plan 5.1). Candidates are numbered, but the numbers are not keys: digits type
tones. Choose with ↑ ↓, Tab or PageUp and PageDown, then Enter. PIME's candidate window
cannot be clicked. Space converts to the first candidate. Tap Shift to switch between TLI
(閩) and English (A). Ctrl+Z in the app undoes a conversion.

**Known problem:** in Windows 11 Notepad, text not yet committed shows as boxes, while
committed words are fine. The cause is not established (plan 9.5, P1).
`windows\probe-composition-font.ps1` shows which font Notepad gives the composing text.

After changing the code, build again and run `dev-install.ps1` without `-Register`, as
administrator. It copies the new files and restarts PIME.

## Privacy

The input method sees every key typed in every app. It makes no network requests and logs
nothing typed. The one file it writes is the learned-word counts it shares with the desktop
Pad, `%LOCALAPPDATA%\Tangliengim\candidate-preferences-v1.json`. The release gate checks
this.

PIME itself logs messages, **including every key**, if `PIMELauncher.exe` is started with
`/console` or `/log-file`. Use those only while debugging, and delete the log afterwards.

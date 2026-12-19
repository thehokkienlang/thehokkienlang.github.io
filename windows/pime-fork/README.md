# TLI's own PIME build

What `docs/windows-installer-plan.md` (phases 2 and 3) builds the Windows installer from: PIME
2.0.0-beta6 with **our names and IDs**, so that it can sit beside a real PIME, with **the
web menu's look** for the candidate window, **clickable candidates**, **Right Alt** as the key that
switches modes, and a backend that **starts at sign-in**. It changes nothing else about how PIME
behaves.

```
identity.json        the new names and GUIDs, and what a build must and must not contain
patches/PIME/        patches to PIME's text service and launcher
                     (0004: on a dark taskbar, each icon's white "-on-dark" variant;
                     0005: a clicked candidate goes to the backend, in an edit session;
                     0006: Right Alt, tapped alone, goes to the backend as onSwitchKey;
                     0007: the launcher starts the backend at once, not for the first app;
                     0008: passes on the line shown under the candidates)
patches/libIME2/     patches to the library under it (a submodule of PIME): 0001 names and
                     IDs, 0002 the candidate window's look, 0003 a click on a row chooses it,
                     0004 a small line under the rows
apply-patches.ps1    applies them to a checkout; stops at the first that does not apply
check_identity.py    scans built files for PIME's identifiers, and for ours
test_check_identity.py   tests of that scan, on made-up files
installer/           TLI's own installer (phase 3):
  tli-installer.nsi      the NSIS script
  backends.json          the Node backend only
  NOTICE.txt             the first page: what is inside, under which licence
  assemble-installer.ps1 gathers the files it packs, as they will be installed
  check-install.ps1      the machine before installing, after, and after uninstalling
  check-typing.cjs       types through the installed launcher's pipe, as the DLL does
```

`.github/workflows/windows-tli-installer.yml` builds and checks all of it, and attaches the
unsigned installer to the run.

## What the patches change

Everything shared with a real PIME install, found by searching its C++, Rust and installer
sources (plan section 4). Each row is one thing two installs would have fought over.

| What | PIME | TLI |
|---|---|---|
| Text service CLSID | `{35F67E9D-…}` | `{17ACC4BA-F160-4831-A5F3-BE6C217CF595}` |
| Display attribute GUID | `{53BCC437-…}` | `{823566AE-9A22-4418-8E3A-B7564B9415B7}` |
| Candidate window UI element GUID | `{BD7CCC94-…}` | `{201B88C8-E9C5-42CD-A862-58F95366E76C}` |
| Install folder the DLL looks in | `…\PIME` | `…\TangliengimIME` |
| Pipe | `\\.\pipe\<user>\PIME\Launcher` | `\\.\pipe\<user>\TangliengimIME\Launcher` |
| DLL | `PIMETextService.dll` (and `_arm64`, `_x64`) | `TliTextService.dll` (and `_arm64`, `_x64`) |
| Launcher | `PIMELauncher.exe` | `TliLauncher.exe` |
| Launcher's mutex and quit event | `PIMELauncher2_…` | `TliLauncher_…` |
| Window classes | `PIME_AsyncConnector_MsgWnd`, `LibImeWindow` | `Tli_AsyncConnector_MsgWnd`, `TliImeWindow` |
| Registered COM name | `PIMETextService` | `TangliengimTextService` |
| Version resources, launcher help and messages | PIME | Tangliengim TLI |

**The three new GUIDs are fixed forever.** Windows keys each user's keyboards on them. TLI's own
profile GUID (`{fa4c9bca-…}` in `windows/pime/tli/ime.json`) is unchanged.

Left as PIME has it, on purpose: Windows' own GUIDs (the input mode icon, the capability
categories); the `PIME_MSG|` line prefix between the launcher and the Node backend (`nime`
prints it; nothing outside the two processes sees it); the names of the Rust crate and source
files; and every copyright notice. The registry keys and installer are phase 3's.

## The candidate window's look

`patches/libIME2/0002-web-like-candidate-window.patch` redraws libIME2's candidate window to
match the web menu (`shared/web-ime-menu.css`): light or dark from Windows' app theme, a filled
round-cornered row for the choice, bold numbers, the written form and its grey reading split on
the two spaces TLI's adapter puts between them, and tone marks placed from the glyphs' ink just
above the Hangul. Windows 11 rounds the corners; the window class gains a drop shadow. Details
are in `docs/windows-pime-ime-plan.md`, 9.4, P4.

## Clicking a candidate

PIME's window could only be dragged. Now a click on a row chooses it, as a tap does on the web
and Android; a press that moves further than Windows' drag distance (`SM_CXDRAG`, `SM_CYDRAG`)
still drags the window and chooses nothing, and so does a press that starts on one row and is
let go on another.

- `patches/libIME2/0003-click-to-choose.patch`: the candidate window hit-tests the press and
  the release with `itemRect` and calls a new `TextService::onCandidateClicked(row)`, which does
  nothing in libIME2 itself.
- `patches/PIME/0005-candidate-click.patch`: PIME's text service overrides it. No key is being
  processed, so it asks TSF for an edit session with `TF_ES_ASYNCDONTCARE` (as Microsoft's
  sample IME does for a candidate click) and sends `onCandidateClicked` with `index`, the row
  counted from the top of the page shown. The reply is applied in that session, as a key's is,
  so it can commit text and close the window. `nime` passes any method on to the input method.
- `windows/pime/tli/index.js` answers it: the row on the page shown is highlighted and taken as
  Enter takes it, which teaches. A row that is not there, or a click with nothing composing,
  changes nothing.

## Right Alt

Whether TSF passes a lone Alt to a text service depends on the app. Measured with TLI 0.1.4
(2026-12-19): standard text boxes do, so Right Alt switched there; Chrome does not, so the page got the
Alt and TLI never saw it. Windows' Korean keyboard works everywhere because its layout (`kbd101a.dll`)
makes that key `VK_HANGUL`, which is no Alt. TLI is on the US layout of Chinese (Taiwan), where it is
one. TLI does not borrow the Korean layout, which also makes Right Ctrl the Hanja key and would show
apps a Korean keyboard.

`patches/PIME/0006-right-alt-switches.patch` instead sets a keyboard hook (`WH_KEYBOARD`) on the app's
own thread while TLI is its keyboard. A test hook of this kind kept Right Alt from a page in Chrome and
let other keys through. It sees that thread's keys only, keeps nothing but Right Alt, and leaves AltGr
(Ctrl with Right Alt) and any Right Alt where there is nothing to type into. A tap (alone, at most 500 ms) sends `onSwitchKey`: in an edit session if something is being
composed, so the reply can finish it, and otherwise without one (`canEdit` says which). Where the hook
cannot be set, the adapter still answers whatever Right Alt TSF reports.

## The hint under the candidates

`customizeUI.candFooter` is a small grey line under the rows ("Right Alt: English"). libIME2 patch 0004
draws it and PIME patch 0008 passes it on.

## Starting at sign-in

PIME's launcher starts a backend when the first app asks for it, and that app waits for Node.js to
start and the dictionary to load. `patches/PIME/0007-start-backend-at-sign-in.patch` starts it with the
launcher, which Windows runs at sign-in.

## Checking

`check_identity.py` fails if a built DLL or launcher contains any of PIME's GUIDs (as a block,
built in code, or as text in either encoding) or names, or lacks any of ours, including the
pipe name in both files. It lists other mentions of "PIME" for a person to read. It was tried on
the official beta6 files and rejects them.

```
python -X utf8 -m unittest test_check_identity        # in this folder
python -X utf8 check_identity.py --dll X.dll --launcher TliLauncher.exe
```

`.github/workflows/windows-tli-installer.yml` runs all of it: patches, Rust tests, the three
builds, the check.

## Upgrading PIME

1. Check out the new PIME and libIME2, apply the patches one at a time, and fix the one that no
   longer fits. Patches are kept small so that this is quick.
2. Regenerate each with `git diff` from the repository (libIME2's from inside libIME2), keeping
   the folders and the numbering.
3. Search the new sources for identifiers PIME has added (new GUIDs, pipe or event names,
   window classes), put them in `identity.json` and the patches, and build.
4. Update the pinned commits in the workflow.

The patch files keep exact bytes (`-text` in `.gitattributes`): some context lines have Windows
line endings. Never let an editor or a Git setting rewrite them.

## Licences

PIME and libIME2 are LGPL. These patches modify them, so a release publishes this folder and an
archive of the patched sources (plan section 8).

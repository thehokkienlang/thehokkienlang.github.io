# Plan: our own Windows installer for TLI

Drafted 2026-12-01. **Decided (Haru, 2026-12-01): TLI ships in its own
installer**, so that a user installs 東寧音 TLI alone. This replaces the order in
D3 of `docs/windows-pime-ime-plan.md`, where our own installer was the last
resort. **Nothing here is built.** The choices in section 12 are still Haru's.
Nothing changes dictionary data, readings, tones, Hanri choices or orthography.

PIME facts below come from tag `v2.0.0-beta6` (libIME2 `70d41ec`) and from the
copy installed on Haru's machine.

## 1. Goal

One download. After it, Windows lists **東寧音 TLI** and no other new input
method. The user needs no PIME, Python, Node or other input method first.

Done means all of these:

- a clean Windows 11 PC installs it and types TLI;
- it works beside a real PIME install, and installing, upgrading or removing
  either one leaves the other working;
- uninstalling removes everything it added, except the learned words;
- the source that the licences require is published with each release.

Not part of the first release: any change to how PIME behaves (section 11).

## 2. Why PIME's installer can't do this

- The Node engine is installed only when a Node input method is ticked. The
  default *Standard installation* ticks Chewing and no Node entry.
- Every upgrade or reinstall deletes the `node` folder, and a TLI add-on with it.
- Registering turns all of PIME's input methods back on.

So we build PIME ourselves, keep the parts TLI uses, and give our copy names of
its own.

## 3. What the installer holds

| Part | From |
|---|---|
| Text service DLL: x86, x64, ARM64 and the ARM64X forwarder | Built from PIME and libIME2, patched (section 4) |
| Launcher | Built from `PIMELauncher` (Rust), patched |
| `backends.json` | Ours: the `node` backend only |
| `node.exe` | An official Node.js 24 build, pinned by version and SHA-256, left with its own signature |
| `server.js`, `loadServices.js`, `node_modules` (`nime`, `debug`, `ms`, `stdio`, all MIT) | The copies in the pinned PIME tree. Its `nime` has fixes that the published 0.5.0 lacks |
| `input_methods/tli/` | `windows/build.ps1`, as now |
| TLI Windows font | `windows/fonts/` |
| Licences and notices | Section 8 |

No Python backend, Chewing, emojime or other input method.

**Node 24, 64-bit.** PIME runs a 32-bit Node 22. Node 22's support ends on
2027-04-30, Node 24's on 2028-04-30
([release schedule](https://github.com/nodejs/Release)), and Node 24 has no
32-bit Windows build. A backend talks to the launcher over stdin and stdout, so
it need not match the DLL or the app. The TLI tests already pass on 64-bit Node
24. The costs:

- 32-bit Windows is not supported;
- on ARM64, Windows 11 runs the x64 `node.exe` under emulation. Windows 10 on
  ARM cannot, so it is not supported unless an ARM64 `node.exe` is added;
- PIME keeps its backends 32-bit "to maximize compatibility", so ours is a
  combination PIME doesn't ship. Phase 3 tests it.

The x86 DLL stays: 32-bit apps on 64-bit Windows load it.

**Size.** TLI's folder is 14.9 MB today, mostly the font and the dictionary, and
beta6's 32-bit `node.exe` is 73 MB. The 64-bit installer has not been measured.

## 4. Our own identity

Our copy must share no identifier with PIME. One matters most: **PIME's
installer and uninstaller run `taskkill /F /IM PIMELauncher.exe /T`**, which
would end any launcher of that name, ours included, and its backend. Ours needs
another file name.

| What | PIME beta6 | Ours | Where |
|---|---|---|---|
| Text service CLSID | `{35F67E9D-A54D-4177-9697-8B0AB71A9E04}` | new GUID | `PIMEImeModule.cpp` |
| Display attribute GUID | `{53BCC437-ED0E-4D7D-9B46-57CAB8A9F255}` | new GUID | `PIMEImeModule.cpp` |
| Candidate window UI element GUID | `{BD7CCC94-57CD-41D3-A789-AF47890CEB29}` | new GUID | libIME2 `CandidateWindow.cpp` |
| Install folder | `%ProgramFiles(x86)%\PIME`, also hard-coded in the DLL | `…\TangliengimIME` | `PIMEImeModule.cpp`, installer |
| DLL file names, and the ARM64X forwards | `PIMETextService*.dll` | `TliTextService*.dll` | CMake, the `.def` files, `DllEntry.cpp`, installer |
| Launcher file name | `PIMELauncher.exe` | `TliLauncher.exe` | `Cargo.toml`, installer |
| Pipe | `\\.\pipe\<user>\PIME\Launcher` | `…\<user>\TangliengimIME\Launcher` | `PIMEClient.cpp` and `main.rs`, which must agree |
| Single-instance mutex, quit event | `PIMELauncher2_WatchdogMutex`, `PIMELauncher2_QuitEvent` | `TliLauncher_…` | `main.rs` |
| Window classes | `PIME_AsyncConnector_MsgWnd`, `LibImeWindow` | `Tli…` | `AsyncConnector.cpp`, libIME2 `Window.cpp` |
| Registry | `HKLM\Software\PIME`; Run value `PIMELauncher`; Uninstall key `PIME` | `TangliengimIME`; `TliLauncher`; `TangliengimIME` | installer |
| Registered name, version resources | PIME | 東寧音 TLI / TangliengimIME, with original copyrights kept | `DllEntry.cpp`, `.rc.in` |

Kept as they are: Windows' own GUIDs (the input mode icon and the TSF
capability categories), and **TLI's profile GUID**
`{fa4c9bca-f101-45e9-a7ce-1a2b9a2fc55e}`. New GUIDs are generated once, in
phase 2, written here and never changed: Windows keys each user's keyboards on
them. `%APPDATA%\PIME` appears in a launcher message; phase 2 also checks
whether anything reads or writes there or under `%LOCALAPPDATA%\PIME`.

The table comes from searching the C++, Rust and installer sources, so the
build verifies it: it fails if a built binary or the installer still contains
one of PIME's identifiers, as text in either encoding or as GUID bytes.

## 5. Installing, upgrading, removing

- **Administrator rights**, once: the input method is registered for the whole
  PC.
- **One page of choices at most.** No component list: there is one thing to
  install.
- **Registration** is the installer's own work, as PIME's is: `regsvr32` on our
  DLLs, 64-bit first. This is the supported way for our own copy.
- **Language** (D14): the installer sets it. It starts from `zh-Hant-TW`, the
  only tag tried live. We own the registration code now, so the failed
  `zh-TW` fallback (S4) can be fixed properly if `nan` is tried again.
  Changing the tag after release moves users' keyboard entry, so decide before
  0.1.
- **Font** (D13): installed for the whole PC, in `%SystemRoot%\Fonts`. The
  installer already has administrator rights, every account needs the font, and
  sandboxed apps can read it there. This replaces the per-user install of D8.
  The adapter's check for the font then has to look there too.
- **Autostart:** our launcher's Run value, and the launcher started as the
  user, not as administrator, as PIME's installer does.
- **Upgrade:** stop only our launcher; replace files, using PIME's rename and
  delete-on-restart handling for DLLs that apps hold open; the keyboard stays
  on users' lists.
- **Uninstall:** unregister, then remove files, font, registry values and the
  Run value. The learned words
  (`%LOCALAPPDATA%\Tangliengim\candidate-preferences-v1.json`) stay: the Pad
  uses them too.
- **Silent mode** (`/S`) works, for testing.
- **A development add-on** in a real PIME would list a second 東寧音 TLI. The
  installer looks for `PIME\node\input_methods\tli` and says to remove it first
  (`dev-install.ps1 -Uninstall -Register`).

## 6. Source and build

- **Patches, not a copy.** `windows/pime-fork/` holds the pinned upstream
  commits, our patches for PIME and for libIME2, our installer script and
  `backends.json`. The build checks out the pinned commits and applies the
  patches. A patch that no longer applies stops the build, which is what an
  upgrade should do. (Two forked repositories would also work; this keeps one
  place and shows every change we made.)
- **Pinned inputs:** PIME and libIME2 by commit (the JSON library comes inside
  PIME's tree); Rust crates by `Cargo.lock`, built with `--locked`; Corrosion
  by commit, not by its moving tag; the Rust, NSIS and Visual Studio versions
  written down; `node.exe` by SHA-256.
- **Where it builds:** GitHub Actions on Windows, following PIME's
  `build-and-sign.yaml` (Visual Studio for Win32, x64 and ARM64; Rust
  `i686-pc-windows-msvc`; NSIS). Haru's PC has none of CMake, Cargo, NSIS or
  Visual Studio, and the plan doesn't need them. So **a build needs a pushed
  commit**. Pushing a branch other than `main` doesn't deploy the website; the
  workflow gains a manual run.
- **Releases:** `windows/published-version.txt`, versions from the shared `VERSION` file. A Windows
  release is created with `--latest=false`, because the `/ime/` Android link
  downloads the latest release.

## 7. Signing

An unsigned installer shows a SmartScreen warning, and Windows 11's Smart App
Control blocks unsigned files that have no reputation. Signing doesn't remove
the warning at once: reputation builds up per file or publisher, Microsoft
gives no threshold but speaks of weeks and many clean installs, and EV
certificates no longer skip it
([Microsoft](https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/smartscreen-reputation)).
Whatever we choose, we keep one publisher identity across releases. Antivirus
false alarms have been a PIME problem
([#232](https://github.com/EasyIME/PIME/issues/232)).

Checked 2026-12-01:

| Route | What it needs | Notes |
|---|---|---|
| **SignPath Foundation**, free for open source ([terms](https://signpath.org/terms)) | An OSI-approved licence for **all** components and nothing proprietary; builds from source that can be verified; a project already released in the form to be signed, with a reputation SignPath accepts; a code signing policy on the site; MFA; approval of every release | **This repository has no licence file**, so TLI doesn't qualify today. The publisher shown is "SignPath Foundation". The terms don't speak of fonts or data separately. Acceptance is at SignPath's discretion |
| **Azure Artifact Signing** ([quickstart](https://learn.microsoft.com/en-us/azure/artifact-signing/quickstart)) | A paid Azure subscription and a validated identity | **Organisations** in Singapore qualify; **individual** developers only in the US or Canada. So it needs a registered organisation. Microsoft's SmartScreen page says it starts at US$9.99 a month; the pricing page's figures did not load |
| **A certificate bought from a certificate authority** | Identity checks and a yearly fee | Not researched. Check it if neither route above fits |
| **Unsigned** | Nothing | Fine for test builds on machines we control. A poor first public release |

**Recommended:** build and test unsigned through phase 5, and settle D15 before
0.1. The choice turns on two things only Haru can say: whether TLI, with its
engine, dictionary data and fonts, will carry an open-source licence, and
whether there is a registered organisation. SignPath asks for an existing
release, so on that route the first release is unsigned.

## 8. Licences

This records what the files say. It isn't legal advice.

- **PIME** (text service, launcher, installer script) is LGPL 2.0 by
  `LICENSE.txt` and its file headers; its README says 2.1. **libIME2** is LGPL
  2.1, and is linked into our DLL.
- We change both, so each release publishes the complete corresponding source:
  the patches and build scripts here, plus a source archive of the patched trees
  attached to the release, so that it doesn't depend on upstream staying
  online. Changed files say that we changed them, and original copyright
  notices stay.
- The installer shows the LGPL text and ships the notices for: PIME, libIME2,
  the JSON library, the Rust crates (generated from `Cargo.lock`), Node.js,
  `nime`, `debug`, `ms`, `stdio`, and the fonts' SIL OFL files.
- TLI's JavaScript is loaded by `node.exe` as separate files and isn't linked
  into PIME. Whatever licence TLI takes is a separate choice (D16), which also
  decides the SignPath route.

## 9. Checks

**Automatic**, in `.github/workflows/windows-ime.yml`:

1. the existing TLI checks, on the Node the installer ships;
2. the identity check (section 4);
3. **install:** silent install on the runner; our files, registry values and
   registered profile are present, and no other input method was added;
4. **typing without the DLL:** start our launcher, connect to its pipe as the
   DLL does, and check that 킈쟣븡 then Space commits `去食飯 `. First confirm
   that the pipe accepts a test client; if it can't, this stays by hand;
5. **uninstall:** nothing we added remains, except the learned words;
6. **beside PIME:** the runner downloads PIME beta6, checks its SHA-256, and
   installs both, in both orders. Removing, and reinstalling, either one leaves
   the other's registration, files and running launcher intact.

The runner has no desktop typing, so none of this shows an app working.

**By hand, for each release:** the app matrix (10.2 of the main plan);
upgrading over the previous version with apps open; a restart; and the rows in
the candidate window. Two machines are needed:

- Haru's PC, which has real PIME, for living side by side;
- a clean Windows 11 PC or virtual machine without PIME. Windows 11 Home, which
  Haru's PC runs, doesn't include Windows Sandbox, so this needs another
  machine or virtual-machine software.

## 10. Order of work

Each phase ends with something that can be checked. "Needs Haru" marks what
can't happen without them.

| | Phase | Done when | Needs Haru |
|---|---|---|---|
| 1 | **Build PIME unchanged** from pinned source in Actions | DLLs for the three architectures, the launcher and an installer come out of the workflow. This proves the toolchain before any change | Push a branch |
| 2 | **Own identity:** the patches, new GUIDs, identity check | The patched build passes the check | |
| 3 | **TLI-only installer:** Node 24, `backends.json`, TLI, font, notices, install and uninstall behaviour | Checks 1–5 pass | |
| 4 | **Beside PIME** | Check 6 passes. On Haru's PC, with the dev add-on removed and real PIME kept, ours types in apps | Install it |
| 5 | **Clean PC, upgrade and apps** | A clean PC shows only 東寧音 TLI and types; an upgrade keeps it; the app matrix is recorded | A second machine; the matrix |
| 6 | **First release** | Signed as D15 says, source archive attached, `published-version.txt` set, release not marked latest, `/ime/` link live | D15, D16; the publish; the link's wording |

Pre-release builds carry the shared version number (`VERSION`), and are given only
to named testers.

### Phase 1 result (2026-12-02): done

Branch `windows-installer-phase1` holds one file,
`.github/workflows/windows-pime-build.yml`. It checks out PIME at the pinned
commit `1911328aac38cc117961a1945fa578316a77f4ff` (v2.0.0-beta6) and confirms
that libIME2 is `70d41ec0a901df1b4f470683d801ff84e50a8016`. It then runs PIME's
own steps, unsigned and unpublished: the Rust tests, `build.bat`, the launcher's
CRT check and NSIS. The run
[46871916321](https://github.com/thehokkienlang/thehokkienlang.github.io/actions/runs/46871916321)
passed in 9 minutes.

- **The build reproduces PIME.** The unsigned x86 and x64 DLLs are each 12,064
  bytes smaller than the signed ones installed on Haru's machine, which fits the
  signature being the only difference. The launcher is 13,080 bytes smaller. The
  installer is 48,671,742 bytes, against the official 48,674,896. Bytes were
  not compared beyond size.
- **Toolchain to pin for phase 2** (what this run used): image
  `win25-vs2026 20261123.321.1`; Visual Studio Enterprise 2026 18.12.12412.261;
  CMake 4.5.0; Rust 1.100.1; Node 21.7.3 (for PIME's web input methods only);
  NSIS 3.08. The workflow takes Rust from `stable` and the image from
  `windows-2025`, so phase 2 must pin both before a release.
- **Outputs (unsigned, SHA-256):** launcher `e37e4066…1f40`, x86 DLL
  `0aece3e6…0f0c`, x64 DLL `c835c598…0384`, ARM64 forwarder `74aefe42…db4d`,
  ARM64 DLL `b50a9bf7…a886`, installer `a3bb3733…5683`. The workflow's job
  summary has the full values.
- **Not done:** the branch isn't merged into the line that holds the Windows
  work, and the 49.7 MB build artifact expires after 14 days.

### Phase 2 result (2026-12-02): done

Branch `windows-installer-phase2`, built on phase 1's, holds
`windows/pime-fork/` and the workflow `windows-tli-host-build.yml`:

- four patches (three to PIME, one to libIME2; 15 files, about 55 changed
  lines) for everything in section 4's table;
- `identity.json`, with the three new GUIDs **fixed for good**:
  CLSID `{17ACC4BA-F160-4831-A5F3-BE6C217CF595}`, display attribute
  `{823566AE-9A22-4418-8E3A-B7564B9415B7}`, candidate window
  `{201B88C8-E9C5-42CD-A862-58F95366E76C}`;
- `apply-patches.ps1`, which stops at the first patch that doesn't fit;
- `check_identity.py` and its 9 tests.

Run
[46881323655](https://github.com/thehokkienlang/thehokkienlang.github.io/actions/runs/46881323655)
passed: the patched sources compile, the launcher's Rust tests pass, the three
text services and the launcher are built under their new names, and the identity
check passes on all five files (x86, x64, ARM64 and its forwarder, and the
launcher). The five output sizes are the same as the unchanged build's.

- **The check earned its place.** On the first real build it found one launcher
  string the patch had missed (the `/quit` help line), and it wrongly asked the
  ARM64 forwarder, a 3 KB stub, to carry a full identity. Both were fixed; the
  forwarder now has its own rule. It also found that the compiler builds the
  candidate window GUID from separate constants, so it is no single block of
  bytes, and the check now accepts that. Tried on the official beta6 files from
  Haru's PC, it rejects them.
- **Still mentioning PIME**, listed for a person to read and not failing:
  the original copyright line, a registry hive name in the DLL, log lines that say
  "PIME root", the `PIME_MSG|` prefix, and lowercase Rust crate paths.
- **Not tested:** nothing built here has been run. Whether a patched DLL
  and launcher find each other over the new pipe is for phase 3's checks 3 and 4.
- **Not done:** the branch isn't merged with the Windows work in `main`, and no
  toolchain is pinned yet (phase 3).

### Phase 3 result (2026-12-03): done, with one open problem

Run
[47081851579](https://github.com/thehokkienlang/thehokkienlang.github.io/actions/runs/47081851579)
passed on its first try, as did the Android keyboard and Windows IME builds that
the same push started.

- `TLI-Windows-0.01-setup.exe`, unsigned: 28.8 MB, holding 109 MB.
- Check 1: TLI's test passed on Node.js v24.23.0.
- Check 3: every installed file and registration was as expected. TLI's text
  service was the only one added; no Python, no other input method, and no PIME
  folder or registration was touched.
- Check 4: the installed launcher, started as the signed-in user, answered on
  `\\.\pipe\runneradmin\TangliengimIME\Launcher` and typed 킈쟣븡 then Space as
  `去食飯 `.
- Check 5: the uninstall left no file, registration, start-up entry or font,
  and kept the learned words.

**Open: TLI did not appear in the runner account's keyboard list.** The check
"no keyboard but TLI was added" passed only because nothing was added. TLI
registers under `zh-Hant-TW`; the likeliest cause is that the runner's account
has no Chinese (Traditional, Taiwan) language, so Windows doesn't list a keyboard
of it. Haru's PC has that language. If so, a user without it installs TLI and
does not see it until they add the language. Phase 5's clean PC must show which,
and the installer may need to add the language or the keyboard for the user who
installs it. That check is also to be tightened, so that it requires TLI on the
list.

### Phase 3 (2026-12-03): what was built

Branch `windows-installer-phase3` is `main` with phase 2 merged in. It adds
`windows/pime-fork/installer/` and turns phase 2's workflow into
`.github/workflows/windows-tli-installer.yml`, which goes on to:

1. download Node.js v24.23.0 for 64-bit Windows, checked against its SHA-256,
   build TLI's folder (`windows/build.ps1`) and run `check_windows_ime.cjs` on
   that Node (check 1; check 2 is phase 2's);
2. assemble the installer's files (`assemble-installer.ps1`). It refuses any
   input method but TLI, and moves the font out of TLI's folder;
3. build `TLI-Windows-<version>-setup.exe` with NSIS (`tli-installer.nsi`),
   unsigned, and attach it to the run;
4. install it silently and check the machine (`check-install.ps1`, check 3):
   TLI's files, both registered DLLs, its profile under `0x0404`, no other text
   service or keyboard added, the launcher at sign-in, the font for every
   account, and a real PIME's registration and files unchanged;
5. type 킈쟣븡 then Space through the installed launcher's pipe, as the DLL
   does, expecting `去食飯 ` (`check-typing.cjs`, check 4);
6. uninstall silently and check that everything is gone except the learned
   words (check 5).

What the installer does: it installs to `Program Files (x86)\TangliengimIME`,
which is fixed because the DLL looks there; it needs 64-bit Windows 10 or 11; it
refuses to install while a development copy sits in PIME; it registers the
64-bit or ARM64 and the 32-bit DLLs; and it starts the launcher as the signed-in
user. It shows `licenses\NOTICE.txt` first.

Tried on Haru's PC: the typing client against the real PIME launcher, which
serves the development copy (it typed `去食飯 `); `assemble-installer.ps1` on
a stand-in PIME build with the real Node.js and TLI; and `check-install.ps1`,
read only, beside a real PIME. **Not tried:** compiling the NSIS script, since
NSIS isn't installed here, and installing anything. Both happen in the first
run.

D13, D14 and D17 are taken as recommended (section 12). The adapter now also
finds the font in Windows' font folder, and `ime.json` says `zh-Hant-TW`.

Known gaps for later phases:

- `licenses\rust-crates.txt` lists the launcher's crates and their licence
  names, not their full texts, and there is no source archive yet (section 8;
  phase 6).
- The installer has no Chinese pages, and its wording isn't reviewed.
- Upgrading over an earlier version is written but only phase 5 tests it.
- The toolchain is still taken from `stable` and `windows-2025`.

## 11. Keeping it up

The cost of this route is that updates are now our job.

- **PIME:** for each newer beta we take, rebase the patches, rebuild, and run
  every check. Watch its releases and security fixes.
- **Node:** take security releases of 24, and move to the next LTS before
  2028-04-30.
- **Windows:** retest after feature updates.
- **Patches stay small.** The first release changes names, packaging and the
  registration language only.

Owning the build later lets us fix what the main plan could only ask PIME for.
Each is its own change with its own decision, none in 0.1: the composing text's
language or font (P1), reading the text before the cursor, the field's input
scope, clicking a candidate, and the candidate window's colours. Offering such
fixes to PIME would keep our patches small; that is public, so only with Haru's
go-ahead.

## 12. Decisions

| | Question | Recommended | Needed by |
|---|---|---|---|
| D13 | Where does the installer put the font? | `%SystemRoot%\Fonts`, replacing D8's per-user install. **Taken (Haru, 2026-12-03)** | Phase 3 |
| D14 | Which language does it register under? | `zh-Hant-TW`, the only one tried live. This replaces D2's `nan-Hant-TW` for now. **Taken (Haru, 2026-12-03)** | Phase 3; fixed at 0.1 |
| D15 | How is it signed? | Decide after D16 and the organisation question (section 7) | Phase 6 |
| D16 | Does TLI take an open-source licence, and what does it cover: code, dictionary data, fonts? | No recommendation: Haru's call | Phase 6 |
| D17 | Which systems? | 64-bit Windows 10 and 11 on x64, and Windows 11 on ARM64 (untested until a machine is found). **Taken as recommended for phase 3** | Phase 3 |

The Windows-facing name of the folder and registry keys is `TangliengimIME`, as
phase 2 fixed it.

## 13. Risks

- **A missed shared identifier** would let one install break the other. The
  identity check and the side-by-side check are there for this.
- **We maintain native code** (C++ and Rust) that every app loads. A crash in
  the DLL crashes the app. Phase 1 keeps the first build unchanged, and 0.1
  changes no behaviour.
- **PIME is in beta**, and its open problems come with it (sandboxed apps,
  [#1054](https://github.com/EasyIME/PIME/issues/1054)).
- **64-bit Node under PIME's launcher** is not a pairing PIME ships.
- **Warnings and antivirus** will meet early users, signed or not.
- **No second machine** means "installs alone on a clean PC" goes unproven.
  The Actions runner is not a user's PC.

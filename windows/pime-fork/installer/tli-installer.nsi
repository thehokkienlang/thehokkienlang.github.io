; The installer for 東寧音 TLI on Windows (docs/windows-installer-plan.md, phase 3).
; It installs TLI's own build of PIME (windows/pime-fork) with TLI as its only input method, and
; nothing else: no Python, no other input method. Built by .github/workflows/windows-tli-installer.yml:
;
;   makensis /DSTAGE=<staged files> /DVERSION=0.01 /DPIME_INSTALLER=<PIME's installer folder>
;            /DOUTFILE=<setup.exe> tli-installer.nsi
;
; The stage is made by assemble-installer.ps1. PIME_INSTALLER is the pinned PIME checkout's
; installer folder, for the StdUtils plugin that starts the launcher as the signed-in user.
; This file must stay UTF-8 with a byte order mark, for the Chinese name.

Unicode true
!include "MUI2.nsh"
!include "x64.nsh"
!include "WinVer.nsh"
!include "LogicLib.nsh"
!include "WinMessages.nsh"

!ifndef STAGE | VERSION | PIME_INSTALLER | OUTFILE
  !error "Give /DSTAGE, /DVERSION, /DPIME_INSTALLER and /DOUTFILE"
!endif
!addincludedir "${PIME_INSTALLER}\StdUtils.2015-11-16\Include"
!addplugindir /x86-unicode "${PIME_INSTALLER}\StdUtils.2015-11-16\Plugins\Release_Unicode"
!include "StdUtils.nsh"

!define PRODUCT "東寧音 TLI"
!define KEY "TangliengimIME"
!define UNINST_KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\${KEY}"
!define RUN_KEY "Software\Microsoft\Windows\CurrentVersion\Run"
!define FONTS_KEY "Software\Microsoft\Windows NT\CurrentVersion\Fonts"
!define FONT_FILE "tli-windows-v3.ttf"
!define OLD_FONT_FILE "tli-windows-v2.ttf"
!define FONT_VALUE "TLI Windows (TrueType)"
!define LAUNCHER "TliLauncher.exe"
!define DLL "TliTextService.dll"
; TLI's language profile as the text service registers it: its CLSID (pime-fork/identity.json),
; Chinese (Traditional, Taiwan), and the profile GUID in windows/pime/tli/ime.json.
!define PROFILE_KEY "Software\Microsoft\CTF\TIP\{17ACC4BA-F160-4831-A5F3-BE6C217CF595}\LanguageProfile\0x00000404\{FA4C9BCA-F101-45E9-A7CE-1A2B9A2FC55E}"

Name "${PRODUCT}"
OutFile "${OUTFILE}"
; The text service looks for itself in Program Files (x86)\TangliengimIME, so the folder is fixed.
InstallDir "$PROGRAMFILES32\${KEY}"
RequestExecutionLevel admin
SetCompressor /SOLID lzma
SetCompressorDictSize 32
ShowInstDetails show
ShowUninstDetails show
BrandingText "${PRODUCT} ${VERSION}"

!define MUI_ICON "${STAGE}\node\input_methods\tli\icon.ico"
!define MUI_UNICON "${STAGE}\node\input_methods\tli\icon.ico"
!define MUI_FINISHPAGE_NOAUTOCLOSE
!define MUI_FINISHPAGE_TEXT "${PRODUCT} has been installed. Choose it with Win+Space.$\r$\n$\r$\nTap Right Alt to switch between TLI and English."
!insertmacro MUI_PAGE_LICENSE "${STAGE}\licenses\NOTICE.txt"
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"

; ---- Helpers ------------------------------------------------------------------------------------

; Ends only our launcher, and the Node backend under it.
!macro StopLauncher
  ${If} ${FileExists} "$INSTDIR\${LAUNCHER}"
    ExecWait '"$INSTDIR\${LAUNCHER}" /quit'
    Sleep 500
  ${EndIf}
  nsExec::Exec '"$SYSDIR\taskkill.exe" /F /IM ${LAUNCHER} /T'
  Pop $0
!macroend

; A file that a running app may hold open (a text service DLL) cannot be deleted, but it can be
; renamed out of the way and deleted at the next restart.
!macro MoveAside FILE
  ${If} ${FileExists} "${FILE}"
    ClearErrors
    Delete "${FILE}"
    ${If} ${Errors}
      GetTempFileName $R8 "$INSTDIR"
      Delete "$R8"
      Rename "${FILE}" "$R8.deleted"
      Delete /REBOOTOK "$R8.deleted"
    ${EndIf}
  ${EndIf}
!macroend

; regsvr32 for one DLL: ARCH 64 uses the 64-bit regsvr32, 32 the 32-bit one. Leaves its exit code in $0.
!macro RegSvr ARCH OPTIONS FILE
  ${If} "${ARCH}" == "64"
    ${DisableX64FSRedirection}
    ExecWait '"$SYSDIR\regsvr32.exe" /s ${OPTIONS} "${FILE}"' $0
    ${EnableX64FSRedirection}
  ${Else}
    ExecWait '"$SYSDIR\regsvr32.exe" /s ${OPTIONS} "${FILE}"' $0
  ${EndIf}
!macroend

!macro Fail MESSAGE
  MessageBox MB_ICONSTOP|MB_OK "${MESSAGE}" /SD IDOK
  SetErrorLevel 2
  Quit
!macroend

; Registers the icon file in $2 for TLI's keyboard-list entry in one registry view (32 or 64),
; only where the text service registered the profile, so no half-made profile is created.
!macro ListIcon VIEW
  SetRegView ${VIEW}
  ClearErrors
  ReadRegStr $4 HKLM "${PROFILE_KEY}" "IconFile"
  ${IfNot} ${Errors}
    WriteRegStr HKLM "${PROFILE_KEY}" "IconFile" "$2"
    DetailPrint "Dark theme: the keyboard list shows the white icon (${VIEW}-bit registry)."
  ${EndIf}
!macroend

; ---- Checks before anything is changed ----------------------------------------------------------

Function .onInit
  ${IfNot} ${AtLeastWin10}
    !insertmacro Fail "${PRODUCT} needs Windows 10 or 11."
  ${EndIf}
  ${IfNot} ${IsNativeAMD64}
  ${AndIfNot} ${IsNativeARM64}
    !insertmacro Fail "${PRODUCT} needs 64-bit Windows (x64 or ARM64)."
  ${EndIf}
  ; A development copy inside a real PIME would list a second ${PRODUCT}.
  ${If} ${FileExists} "$PROGRAMFILES32\PIME\node\input_methods\tli\ime.json"
    !insertmacro Fail "A development copy of TLI is installed inside PIME. Remove it first: windows\dev-install.ps1 -Uninstall -Register"
  ${EndIf}
  StrCpy $INSTDIR "$PROGRAMFILES32\${KEY}"
FunctionEnd

; ---- Install ------------------------------------------------------------------------------------

Section "${PRODUCT}"
  SetRegView 64
  ; An earlier version: stop it before its files are replaced.
  !insertmacro StopLauncher

  SetOutPath "$INSTDIR"
  !insertmacro MoveAside "$INSTDIR\${LAUNCHER}"
  File "${STAGE}\${LAUNCHER}"
  File "${STAGE}\backends.json"

  ; The 32-bit text service is for 32-bit apps on 64-bit Windows.
  SetOutPath "$INSTDIR\x86"
  !insertmacro MoveAside "$INSTDIR\x86\${DLL}"
  File "${STAGE}\x86\${DLL}"
  ${If} ${IsNativeARM64}
    SetOutPath "$INSTDIR\arm64"
    !insertmacro MoveAside "$INSTDIR\arm64\${DLL}"
    !insertmacro MoveAside "$INSTDIR\arm64\TliTextService_arm64.dll"
    !insertmacro MoveAside "$INSTDIR\arm64\TliTextService_x64.dll"
    File "${STAGE}\arm64\${DLL}"
    File "${STAGE}\arm64\TliTextService_arm64.dll"
    File "${STAGE}\arm64\TliTextService_x64.dll"
  ${Else}
    SetOutPath "$INSTDIR\x64"
    !insertmacro MoveAside "$INSTDIR\x64\${DLL}"
    File "${STAGE}\x64\${DLL}"
  ${EndIf}

  ; The Node backend and TLI. An earlier TLI folder goes first, so no old file lingers.
  RMDir /r "$INSTDIR\node\input_methods"
  !insertmacro MoveAside "$INSTDIR\node\node.exe"
  SetOutPath "$INSTDIR\node"
  File /r "${STAGE}\node\*.*"

  SetOutPath "$INSTDIR\licenses"
  File /r "${STAGE}\licenses\*.*"

  ; The candidate window's font, for every account (plan D13). A font file in use cannot be
  ; replaced; a new version of the font comes with a new file name.
  ${IfNot} ${FileExists} "$FONTS\${FONT_FILE}"
    SetOutPath "$FONTS"
    File "${STAGE}\fonts\${FONT_FILE}"
  ${EndIf}
  WriteRegStr HKLM "${FONTS_KEY}" "${FONT_VALUE}" "${FONT_FILE}"
  System::Call 'gdi32::AddFontResourceW(w "$FONTS\${FONT_FILE}") i .r1'
  SendMessage ${HWND_BROADCAST} ${WM_FONTCHANGE} 0 0 /TIMEOUT=1000
  ; The previous version's file, which the line above no longer registers.
  ${If} ${FileExists} "$FONTS\${OLD_FONT_FILE}"
    System::Call 'gdi32::RemoveFontResourceW(w "$FONTS\${OLD_FONT_FILE}") i .r1'
    Delete /REBOOTOK "$FONTS\${OLD_FONT_FILE}"
  ${EndIf}

  ; Register the text service. It registers TLI, its only input method, for every account.
  ${If} ${IsNativeARM64}
    !insertmacro RegSvr 64 "" "$INSTDIR\arm64\${DLL}"
  ${Else}
    !insertmacro RegSvr 64 "" "$INSTDIR\x64\${DLL}"
  ${EndIf}
  ${If} $0 != 0
    !insertmacro Fail "Registering the 64-bit text service failed (regsvr32 $0)."
  ${EndIf}
  !insertmacro RegSvr 32 "" "$INSTDIR\x86\${DLL}"
  ${If} $0 != 0
    !insertmacro Fail "Registering the 32-bit text service failed (regsvr32 $0)."
  ${EndIf}

  ; The keyboard list (Win+Space) and Settings › Apps show TLI's icon exactly as registered:
  ; Windows draws only its own input methods' letters in the theme's colour. So with a dark
  ; Windows theme at install time, register the white 당 (icon-on-dark.ico) instead of the black.
  ; The taskbar icon follows the theme by itself (pime-fork patch 0004); these two follow a
  ; theme change at the next install.
  StrCpy $2 "$INSTDIR\node\input_methods\tli\icon.ico"
  ClearErrors
  ReadRegDWORD $1 HKCU "Software\Microsoft\Windows\CurrentVersion\Themes\Personalize" "SystemUsesLightTheme"
  ${IfNot} ${Errors}
  ${AndIf} $1 == 0
    StrCpy $2 "$INSTDIR\node\input_methods\tli\icon-on-dark.ico"
    ; Only where the text service registered the profile, so no half-made profile is created.
    !insertmacro ListIcon 64
    !insertmacro ListIcon 32
    SetRegView 64
  ${EndIf}

  WriteRegStr HKLM "${RUN_KEY}" "TliLauncher" '"$INSTDIR\${LAUNCHER}"'
  WriteRegStr HKLM "Software\${KEY}" "" "$INSTDIR"
  WriteRegStr HKLM "Software\${KEY}" "Version" "${VERSION}"
  WriteRegStr HKLM "${UNINST_KEY}" "DisplayName" "${PRODUCT}"
  WriteRegStr HKLM "${UNINST_KEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKLM "${UNINST_KEY}" "Publisher" "TheHokkienLang"
  WriteRegStr HKLM "${UNINST_KEY}" "URLInfoAbout" "https://thehokkienlang.github.io/"
  WriteRegStr HKLM "${UNINST_KEY}" "DisplayIcon" "$2"
  WriteRegStr HKLM "${UNINST_KEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKLM "${UNINST_KEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegStr HKLM "${UNINST_KEY}" "QuietUninstallString" '"$INSTDIR\Uninstall.exe" /S'
  WriteRegDWORD HKLM "${UNINST_KEY}" "NoModify" 1
  WriteRegDWORD HKLM "${UNINST_KEY}" "NoRepair" 1
  WriteUninstaller "$INSTDIR\Uninstall.exe"

  ; Start the launcher as the signed-in user, not as the administrator running this: apps
  ; cannot always reach an elevated launcher. Where that is impossible, start it from here; it
  ; starts as the user at the next sign-in.
  ${StdUtils.ExecShellAsUser} $0 "$INSTDIR\${LAUNCHER}" "open" ""
  ${If} $0 == "error"
    DetailPrint "Could not start the launcher as the signed-in user; starting it from the installer."
    Exec '"$INSTDIR\${LAUNCHER}"'
  ${EndIf}
SectionEnd

; ---- Uninstall ----------------------------------------------------------------------------------

Section "Uninstall"
  SetRegView 64
  !insertmacro StopLauncher

  ; Unregistering removes TLI from every account's keyboards. Carry on whatever it says.
  ${If} ${FileExists} "$INSTDIR\arm64\${DLL}"
    !insertmacro RegSvr 64 "/u" "$INSTDIR\arm64\${DLL}"
  ${EndIf}
  ${If} ${FileExists} "$INSTDIR\x64\${DLL}"
    !insertmacro RegSvr 64 "/u" "$INSTDIR\x64\${DLL}"
  ${EndIf}
  ${If} ${FileExists} "$INSTDIR\x86\${DLL}"
    !insertmacro RegSvr 32 "/u" "$INSTDIR\x86\${DLL}"
  ${EndIf}
  DeleteRegValue HKLM "${RUN_KEY}" "TliLauncher"

  !insertmacro MoveAside "$INSTDIR\${LAUNCHER}"
  !insertmacro MoveAside "$INSTDIR\x86\${DLL}"
  !insertmacro MoveAside "$INSTDIR\x64\${DLL}"
  !insertmacro MoveAside "$INSTDIR\arm64\${DLL}"
  !insertmacro MoveAside "$INSTDIR\arm64\TliTextService_arm64.dll"
  !insertmacro MoveAside "$INSTDIR\arm64\TliTextService_x64.dll"
  RMDir /r /REBOOTOK "$INSTDIR\node"
  RMDir /r "$INSTDIR\licenses"
  RMDir "$INSTDIR\x86"
  RMDir "$INSTDIR\x64"
  RMDir "$INSTDIR\arm64"
  Delete "$INSTDIR\backends.json"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir /REBOOTOK "$INSTDIR"

  System::Call 'gdi32::RemoveFontResourceW(w "$FONTS\${FONT_FILE}") i .r1'
  DeleteRegValue HKLM "${FONTS_KEY}" "${FONT_VALUE}"
  Delete /REBOOTOK "$FONTS\${FONT_FILE}"
  Delete /REBOOTOK "$FONTS\${OLD_FONT_FILE}"
  SendMessage ${HWND_BROADCAST} ${WM_FONTCHANGE} 0 0 /TIMEOUT=1000

  DeleteRegKey HKLM "Software\${KEY}"
  DeleteRegKey HKLM "${UNINST_KEY}"
  ; Learned words (%LOCALAPPDATA%\Tangliengim) stay: the desktop Pad uses them too.
SectionEnd

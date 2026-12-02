# Puts the built input method into an installed PIME, for development.
#
#   powershell -ExecutionPolicy Bypass -File windows\dev-install.ps1              # copy only
#   powershell -ExecutionPolicy Bypass -File windows\dev-install.ps1 -Register    # and register
#   ... -Uninstall [-Register]                                                    # take it out
#
# It also installs (or, with -Uninstall, removes) the TLI Windows font through
# install-font.ps1, unless given -NoFont. The font goes to the account running this script:
# if you elevate as a different account, pass -NoFont and run install-font.ps1 as yourself.
#
# Run windows\build.ps1 first. Writing into Program Files needs an administrator PowerShell.
# Install PIME with at least one Node input method selected (McBopomofo, emojime ...), or it
# has no Node backend. Run this again after every PIME upgrade or reinstall: PIME's installer
# deletes its whole node folder first.
#
# -Register runs regsvr32 on PIME's installed DLLs, which is what makes Windows list a new
# input method. PIME has no supported way to add one, and its README says not to register the
# DLL by hand (docs/windows-pime-ime-plan.md, S3). Without -Register nothing is registered.
#
# -Locale is the language the profile registers under. ime.json asks for nan-Hant-TW, but
# Windows 11 gives that name a placeholder language ID, so PIME's zh-TW fallback never runs
# (spike S4). Until that is tested, this installs as zh-Hant-TW. Pass -Locale nan-Hant-TW to
# test it.
param(
    [string]$PimeDir = (Join-Path ${env:ProgramFiles(x86)} 'PIME'),
    [string]$Locale = 'zh-Hant-TW',
    [switch]$Register,
    [switch]$Uninstall,
    [switch]$NoFont
)

$ErrorActionPreference = 'Stop'
$source = Join-Path $PSScriptRoot 'dist\tli'
$nodeDir = Join-Path $PimeDir 'node'
$target = Join-Path $nodeDir 'input_methods\tli'
$launcher = Join-Path $PimeDir 'PIMELauncher.exe'

if ($Locale -match '^ko\b') { throw 'TLI is never registered as Korean.' }
foreach ($needed in 'server.js', 'node.exe', 'input_methods') {
    if (-not (Test-Path -LiteralPath (Join-Path $nodeDir $needed))) {
        throw "No PIME Node backend at $nodeDir ($needed is missing). Install PIME with a Node input method selected."
    }
}
if (-not $Uninstall -and -not (Test-Path -LiteralPath (Join-Path $source 'public\data\hokkien-hanri-dict.json'))) {
    throw 'Nothing to install. Run windows\build.ps1 first.'
}
if ($Register) {
    $identity = [Security.Principal.WindowsIdentity]::GetCurrent()
    if (-not ([Security.Principal.WindowsPrincipal]$identity).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
        throw '-Register needs an administrator PowerShell.'
    }
}

# The DLLs PIME's installer registers, in its order: the one for this Windows if it is
# 64-bit, then the 32-bit one (installer.nsi and macros.nsh, 2.0.0-beta6).
function Get-TextServiceDll {
    $system = Join-Path $env:SystemRoot 'System32\regsvr32.exe'
    $wow = Join-Path $env:SystemRoot 'SysWOW64\regsvr32.exe'
    $native = if ($env:PROCESSOR_ARCHITECTURE -eq 'ARM64') { 'arm64' } else { 'x64' }
    if ([Environment]::Is64BitOperatingSystem) {
        [pscustomobject]@{ Tool = $system; Dll = Join-Path $PimeDir "$native\PIMETextService.dll" }
    }
    [pscustomobject]@{ Tool = $(if (Test-Path -LiteralPath $wow) { $wow } else { $system }); Dll = Join-Path $PimeDir 'x86\PIMETextService.dll' }
}

# regsvr32 /u removes every PIME profile; registering again adds back those still installed.
# The installer unregisters in the opposite order.
function Invoke-Registration([switch]$Remove) {
    $items = @(Get-TextServiceDll)
    if ($Remove) { [array]::Reverse($items) }
    foreach ($item in $items) {
        if (-not (Test-Path -LiteralPath $item.Dll)) { throw "Missing $($item.Dll)" }
        $arguments = @('/s')
        if ($Remove) { $arguments += '/u' }
        $arguments += "`"$($item.Dll)`""
        $process = Start-Process -FilePath $item.Tool -ArgumentList $arguments -Wait -PassThru
        if ($process.ExitCode -ne 0) { throw "regsvr32 failed ($($process.ExitCode)) for $($item.Dll)" }
    }
}

# The Node backend reads its input methods when it starts.
$running = Test-Path -LiteralPath $launcher
if ($running) {
    # As the installer stops it: ask, wait, then end whatever is left.
    Start-Process -FilePath $launcher -ArgumentList '/quit' -Wait
    Start-Sleep -Milliseconds 500
    Get-Process -Name PIMELauncher -ErrorAction SilentlyContinue |
        Where-Object { $_.Path -eq $launcher } |
        Stop-Process -Force -ErrorAction SilentlyContinue
}

if ($Uninstall -and $Register) { Invoke-Registration -Remove }

# Only ever this one folder.
if (-not $target.EndsWith('node\input_methods\tli')) { throw "Unexpected target: $target" }
if (Test-Path -LiteralPath $target) { Remove-Item -LiteralPath $target -Recurse -Force }

if (-not $Uninstall) {
    Copy-Item -LiteralPath $source -Destination $target -Recurse
    $profilePath = Join-Path $target 'ime.json'
    $utf8 = New-Object System.Text.UTF8Encoding($false)
    $json = [IO.File]::ReadAllText($profilePath, $utf8)
    $json = $json -replace '("locale"\s*:\s*")[^"]*(")', "`${1}$Locale`${2}"
    [IO.File]::WriteAllText($profilePath, $json, $utf8)
    Write-Host "Copied to $target (locale $Locale)."
} else {
    Write-Host "Removed $target."
}

if (-not $NoFont) {
    # Before PIME restarts: the adapter asks for the font only once it finds it installed.
    & (Join-Path $PSScriptRoot 'install-font.ps1') -Uninstall:$Uninstall
}

if ($Register) {
    Invoke-Registration
    Write-Host 'Registered PIME''s input methods again.'
} elseif (-not $Uninstall) {
    Write-Host 'Nothing was registered. If Windows does not list TLI yet, run this again with -Register.'
}

# Started through Explorer so it runs as you, not as the administrator running this script:
# apps cannot reach an elevated launcher.
if ($running) {
    Start-Process -FilePath (Join-Path $env:SystemRoot 'explorer.exe') -ArgumentList "`"$launcher`""
}

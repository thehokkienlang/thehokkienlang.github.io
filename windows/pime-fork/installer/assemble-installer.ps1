# Gathers everything the TLI installer packs into one folder (the stage), as it will be installed.
#
#   powershell -File assemble-installer.ps1 -PimeDir <patched, built PIME checkout>
#       -TliDist <windows\dist\tli from windows\build.ps1> -NodeDir <unzipped Node.js for Windows x64>
#       -RustCrates <rust-crates.txt> -Version 0.01 -TliCommit <commit> -Out <empty folder>
#
# It refuses a stage that is missing a file or that carries any input method but TLI.
param(
    [Parameter(Mandatory)][string]$PimeDir,
    [Parameter(Mandatory)][string]$TliDist,
    [Parameter(Mandatory)][string]$NodeDir,
    [Parameter(Mandatory)][string]$RustCrates,
    [Parameter(Mandatory)][string]$Version,
    [Parameter(Mandatory)][string]$TliCommit,
    [Parameter(Mandatory)][string]$Out
)

$ErrorActionPreference = 'Stop'
$here = $PSScriptRoot
$repo = Resolve-Path (Join-Path $here '..\..\..')
$identity = Get-Content -LiteralPath (Join-Path $here '..\identity.json') -Raw | ConvertFrom-Json

function Copy-Into([string]$From, [string]$To) {
    if (-not (Test-Path -LiteralPath $From)) { throw "Missing: $From" }
    New-Item -ItemType Directory -Force -Path (Split-Path -Parent $To) | Out-Null
    Copy-Item -LiteralPath $From -Destination $To -Recurse -Force
}

if (Test-Path -LiteralPath $Out) {
    if (Get-ChildItem -LiteralPath $Out -Force) { throw "$Out is not empty" }
} else {
    New-Item -ItemType Directory -Path $Out | Out-Null
}

# The launcher and the text service for each architecture. On ARM64 the x64 build is used by
# emulated x64 apps, beside the forwarder.
Copy-Into (Join-Path $PimeDir 'build\PIMELauncher\TliLauncher.exe') (Join-Path $Out 'TliLauncher.exe')
Copy-Into (Join-Path $here 'backends.json') (Join-Path $Out 'backends.json')
Copy-Into (Join-Path $PimeDir 'build\PIMETextService\Release\TliTextService.dll') (Join-Path $Out 'x86\TliTextService.dll')
Copy-Into (Join-Path $PimeDir 'build64\PIMETextService\Release\TliTextService.dll') (Join-Path $Out 'x64\TliTextService.dll')
Copy-Into (Join-Path $PimeDir 'build_arm64\PIMETextService\Release\TliTextService.dll') (Join-Path $Out 'arm64\TliTextService.dll')
Copy-Into (Join-Path $PimeDir 'build_arm64\PIMETextService\Release\TliTextService_arm64.dll') (Join-Path $Out 'arm64\TliTextService_arm64.dll')
Copy-Into (Join-Path $PimeDir 'build64\PIMETextService\Release\TliTextService.dll') (Join-Path $Out 'arm64\TliTextService_x64.dll')

# The Node backend: our Node.js, PIME's small server and its packages, and TLI alone.
Copy-Into (Join-Path $NodeDir 'node.exe') (Join-Path $Out 'node\node.exe')
foreach ($file in 'server.js', 'loadServices.js', 'package.json') {
    Copy-Into (Join-Path $PimeDir "node\$file") (Join-Path $Out "node\$file")
}
Copy-Into (Join-Path $PimeDir 'node\node_modules') (Join-Path $Out 'node\node_modules')
Copy-Into $TliDist (Join-Path $Out 'node\input_methods\tli')
# The font goes to Windows' font folder, not beside the input method.
$tliFonts = Join-Path $Out 'node\input_methods\tli\fonts'
$font = Get-ChildItem -LiteralPath $tliFonts -Filter '*.ttf' | Select-Object -First 1
if (-not $font) { throw "No font in $tliFonts" }
Copy-Into $font.FullName (Join-Path $Out "fonts\$($font.Name)")
Remove-Item -LiteralPath $tliFonts -Recurse -Force

# Licences and the notice the installer shows first.
$licenses = Join-Path $Out 'licenses'
Copy-Into (Join-Path $PimeDir 'LGPL-2.0.txt') (Join-Path $licenses 'PIME-LGPL-2.0.txt')
Copy-Into (Join-Path $PimeDir 'libIME2\LICENSE.txt') (Join-Path $licenses 'libIME2-LGPL-2.1.txt')
Copy-Into (Join-Path $PimeDir 'json\LICENSE.MIT') (Join-Path $licenses 'nlohmann-json-LICENSE.MIT.txt')
Copy-Into (Join-Path $NodeDir 'LICENSE') (Join-Path $licenses 'Node.js-LICENSE.txt')
Copy-Into $RustCrates (Join-Path $licenses 'rust-crates.txt')
foreach ($ofl in 'OFL.txt', 'OFL-NotoSans.txt', 'OFL-NotoSansKR.txt') {
    Copy-Into (Join-Path $repo "assets\fonts\$ofl") (Join-Path $licenses $ofl)
}
$nodeVersion = (& (Join-Path $NodeDir 'node.exe') --version).Trim()
$pimeCommit = (git -C $PimeDir rev-parse HEAD).Trim()
$libCommit = (git -C (Join-Path $PimeDir 'libIME2') rev-parse HEAD).Trim()
$notice = [IO.File]::ReadAllText((Join-Path $here 'NOTICE.txt'), [Text.Encoding]::UTF8)
$notice = $notice.Replace('{{VERSION}}', $Version).Replace('{{NODE_VERSION}}', $nodeVersion).
    Replace('{{PIME_COMMIT}}', $pimeCommit).Replace('{{LIBIME2_COMMIT}}', $libCommit).
    Replace('{{TLI_COMMIT}}', $TliCommit).Replace('{{INSTALL_FOLDER}}', "Program Files (x86)\$($identity.names.folder)")
if ($notice -match '\{\{') { throw 'NOTICE.txt has a placeholder left' }
# CRLF and a byte order mark, so that the installer's licence page shows it correctly.
[IO.File]::WriteAllText((Join-Path $licenses 'NOTICE.txt'), ($notice -replace "`r?`n", "`r`n"), (New-Object Text.UTF8Encoding($true)))

# Only TLI may be offered: one input method, with TLI's profile GUID.
$methods = @(Get-ChildItem -LiteralPath (Join-Path $Out 'node\input_methods') -Directory)
if ($methods.Count -ne 1 -or $methods[0].Name -ne 'tli') { throw "Input methods in the stage: $($methods.Name -join ', ')" }
$imeProfile = Get-Content -LiteralPath (Join-Path $Out 'node\input_methods\tli\ime.json') -Raw -Encoding UTF8 | ConvertFrom-Json
if ($imeProfile.locale -like 'ko*') { throw 'TLI is never registered as Korean' }
Write-Host "Stage ready: TLI $Version ($($imeProfile.guid), $($imeProfile.locale)), Node $nodeVersion, PIME $pimeCommit"

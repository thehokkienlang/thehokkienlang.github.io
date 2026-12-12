# Assembles the input-method folder PIME loads, in windows\dist\tli: the adapter, the shared
# engine files, tli-sandhi.json, the dictionary built from the TSV, and the TLI Windows font
# with its licences.
#
#   powershell -ExecutionPolicy Bypass -File windows\build.ps1
#
# -SkipDictionary uses the dictionary JSON already in public\data.
param(
    [switch]$SkipDictionary,
    [string]$Python = 'python'
)

$ErrorActionPreference = 'Stop'
$windows = $PSScriptRoot
$repo = Split-Path -Parent $windows
$output = Join-Path $windows 'dist\tli'

if (-not $SkipDictionary) {
    & $Python -X utf8 (Join-Path $repo 'tools\build_dictionary_json.py')
    if ($LASTEXITCODE -ne 0) { throw "build_dictionary_json.py failed ($LASTEXITCODE)." }
}

if (Test-Path -LiteralPath $output) { Remove-Item -LiteralPath $output -Recurse -Force }
New-Item -ItemType Directory -Force -Path (Join-Path $output 'shared'), (Join-Path $output 'public\data') | Out-Null

Copy-Item -Path (Join-Path $windows 'pime\tli\*') -Destination $output -Recurse
foreach ($file in 'web-hangul-ime.js', 'web-ime-core.js', 'tli-keyboard-session.js', 'tli-sandhi.json') {
    Copy-Item -LiteralPath (Join-Path $repo "shared\$file") -Destination (Join-Path $output 'shared')
}
Copy-Item -LiteralPath (Join-Path $repo 'public\data\hokkien-hanri-dict.json') -Destination (Join-Path $output 'public\data')
New-Item -ItemType Directory -Force -Path (Join-Path $output 'fonts') | Out-Null
Copy-Item -LiteralPath (Join-Path $windows 'fonts\tli-windows-v3.ttf') -Destination (Join-Path $output 'fonts')
foreach ($licence in 'OFL.txt', 'OFL-NotoSans.txt', 'OFL-NotoSansKR.txt') {
    Copy-Item -LiteralPath (Join-Path $repo "assets\fonts\$licence") -Destination (Join-Path $output 'fonts')
}

Write-Host "Built $output"

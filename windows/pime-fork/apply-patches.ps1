# Applies TLI's patches to a checkout of PIME and its libIME2 submodule.
#
#   powershell -File apply-patches.ps1 -PimeDir <checkout of PIME at the pinned commit>
#
# Stops at the first patch that does not apply: after a PIME upgrade, that is the signal to
# rebase the patches (windows/pime-fork/README.md). Nothing is changed in the checkout until a
# patch has been checked.
param(
    [Parameter(Mandatory)][string]$PimeDir
)

$ErrorActionPreference = 'Stop'
$patches = Join-Path $PSScriptRoot 'patches'

function Invoke-Git([string]$Repository, [string[]]$Arguments) {
    & git -C $Repository @Arguments
    if ($LASTEXITCODE -ne 0) { throw "git $($Arguments -join ' ') failed in $Repository ($LASTEXITCODE)" }
}

function Add-Patches([string]$Repository, [string]$Folder) {
    if (-not (Test-Path -LiteralPath (Join-Path $Repository '.git'))) { throw "$Repository is not a git checkout" }
    foreach ($patch in Get-ChildItem -LiteralPath (Join-Path $patches $Folder) -Filter '*.patch' | Sort-Object Name) {
        # Ignoring whitespace lets a checkout with other line endings still match.
        $options = @('--ignore-whitespace', '--whitespace=nowarn')
        Invoke-Git $Repository (@('apply', '--check') + $options + $patch.FullName)
        Invoke-Git $Repository (@('apply') + $options + $patch.FullName)
        Write-Host "applied $Folder/$($patch.Name)"
    }
}

Add-Patches $PimeDir 'PIME'
Add-Patches (Join-Path $PimeDir 'libIME2') 'libIME2'

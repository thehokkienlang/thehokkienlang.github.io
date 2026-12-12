# Checks the machine state around the TLI installer (docs/windows-installer-plan.md, checks 3 and 5).
#
#   check-install.ps1 -Step before   -State <file>   record what is registered before installing
#   check-install.ps1 -Step installed -State <file>  TLI is installed, and nothing else was added
#   check-install.ps1 -Step removed  -State <file>   everything TLI added is gone, learned words kept
#
# Run as administrator, from 64-bit PowerShell. It only reads, except that "before" writes the
# state file and a stand-in learned-words file, which "removed" expects to survive.
param(
    [Parameter(Mandatory)][ValidateSet('before', 'installed', 'removed')][string]$Step,
    [Parameter(Mandatory)][string]$State
)

$ErrorActionPreference = 'Stop'
$identity = Get-Content -LiteralPath (Join-Path $PSScriptRoot '..\identity.json') -Raw | ConvertFrom-Json
$clsid = '{' + $identity.newGuids.clsid + '}'
$oldClsid = '{' + $identity.oldGuids.clsid + '}'
$folder = Join-Path ${env:ProgramFiles(x86)} $identity.names.folder
$tli = Get-Content -LiteralPath (Join-Path $PSScriptRoot '..\..\pime\tli\ime.json') -Raw -Encoding UTF8 | ConvertFrom-Json
$profileGuid = $tli.guid.ToUpper()
$font = 'tli-windows-v3.ttf'
$learned = Join-Path $env:LOCALAPPDATA 'Tangliengim\candidate-preferences-v1.json'
$failures = New-Object System.Collections.Generic.List[string]

function Expect([bool]$Condition, [string]$What) {
    if ($Condition) { Write-Host "  ok    $What" } else { Write-Host "  FAIL  $What"; $failures.Add($What) }
}

# Every registered text service, in both registry views.
function Get-TextServices {
    $keys = 'HKLM:\SOFTWARE\Microsoft\CTF\TIP', 'HKLM:\SOFTWARE\WOW6432Node\Microsoft\CTF\TIP'
    @($keys | Where-Object { Test-Path $_ } | ForEach-Object { (Get-ChildItem $_).PSChildName.ToUpper() } | Sort-Object -Unique)
}

$pimeFolder = Join-Path ${env:ProgramFiles(x86)} 'PIME'
# A real PIME's programs and input methods, if one is installed, with their sizes.
function Get-PimeFiles {
    if (-not (Test-Path $pimeFolder)) { return @() }
    @(Get-ChildItem $pimeFolder -Recurse -File -Include '*.exe', '*.dll', 'ime.json', 'backends.json' -ErrorAction SilentlyContinue |
        ForEach-Object { '{0}={1}' -f $_.FullName.Substring($pimeFolder.Length), $_.Length } | Sort-Object)
}

function Get-Server([string]$View) {
    $key = "HKLM:\SOFTWARE\$View\Classes\CLSID\$clsid\InprocServer32".Replace('\\', '\')
    if (Test-Path $key) { (Get-ItemProperty $key).'(default)' } else { $null }
}

switch ($Step) {
    'before' {
        Expect (-not (Test-Path $folder)) "nothing at $folder yet"
        Expect ((Get-TextServices) -notcontains $clsid.ToUpper()) 'TLI is not registered yet'
        New-Item -ItemType Directory -Force -Path (Split-Path -Parent $learned) | Out-Null
        if (-not (Test-Path $learned)) { '{"version":1,"selections":{}}' | Set-Content -LiteralPath $learned -Encoding UTF8 }
        # A real PIME may be installed (phase 4 checks TLI beside one); TLI must leave it as it is.
        @{ services = @(Get-TextServices); keyboards = @((Get-WinUserLanguageList).InputMethodTips)
           pimeFolder = [bool](Test-Path $pimeFolder); pimeFiles = @(Get-PimeFiles) } |
            ConvertTo-Json | Set-Content -LiteralPath $State -Encoding UTF8
        Write-Host "Recorded $((Get-TextServices).Count) text services."
    }
    'installed' {
        $before = Get-Content -LiteralPath $State -Raw | ConvertFrom-Json
        foreach ($file in 'TliLauncher.exe', 'backends.json', 'Uninstall.exe', 'x86\TliTextService.dll',
                          'x64\TliTextService.dll', 'node\node.exe', 'node\server.js',
                          'node\input_methods\tli\ime.json', 'node\input_methods\tli\index.js',
                          'node\input_methods\tli\public\data\hokkien-hanri-dict.json', 'licenses\NOTICE.txt') {
            Expect (Test-Path (Join-Path $folder $file)) "installed $file"
        }
        $methodsDir = Join-Path $folder 'node\input_methods'
        $methods = if (Test-Path $methodsDir) { @(Get-ChildItem $methodsDir -Directory).Name } else { @() }
        Expect (($methods -join ',') -eq 'tli') "TLI is the only input method (found: $($methods -join ', '))"
        $backendsFile = Join-Path $folder 'backends.json'
        $backends = if (Test-Path $backendsFile) { Get-Content -LiteralPath $backendsFile -Raw | ConvertFrom-Json } else { @() }
        Expect ((@($backends).name -join ',') -eq 'node') 'only the Node backend'
        Expect (-not (Test-Path (Join-Path $folder 'python'))) 'no Python'

        Expect ((Get-Server '') -eq (Join-Path $folder 'x64\TliTextService.dll')) 'the 64-bit text service is registered'
        Expect ((Get-Server 'WOW6432Node') -eq (Join-Path $folder 'x86\TliTextService.dll')) 'the 32-bit text service is registered'
        $profileKey = "HKLM:\SOFTWARE\Microsoft\CTF\TIP\$clsid\LanguageProfile\0x00000404\$profileGuid"
        Expect (Test-Path $profileKey) "TLI's profile is registered under zh-TW (0x0404)"
        $added = @(Get-TextServices | Where-Object { @($before.services) -notcontains $_ })
        Expect (($added -join ',') -eq $clsid.ToUpper()) "no text service but TLI's was added (added: $($added -join ', '))"
        Expect (((Get-TextServices) -contains $oldClsid.ToUpper()) -eq (@($before.services) -contains $oldClsid.ToUpper())) "PIME's text service registration is as before"
        $keyboards = @((Get-WinUserLanguageList).InputMethodTips)
        $newKeyboards = @($keyboards | Where-Object { @($before.keyboards) -notcontains $_ })
        Write-Host "  keyboards added for this account: $($newKeyboards -join ', ')"
        Expect (@($newKeyboards | Where-Object { $_ -notlike "*$clsid*" }).Count -eq 0) 'no keyboard but TLI was added to this account'

        $run = (Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Run').TliLauncher
        Expect ($run -eq ('"' + (Join-Path $folder 'TliLauncher.exe') + '"')) 'the launcher starts at sign-in'
        Expect (Test-Path 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\TangliengimIME') 'it is listed under installed apps'
        Expect (Test-Path (Join-Path $env:SystemRoot "Fonts\$font")) 'the font is in Windows'' font folder'
        $fontValue = (Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Fonts').'TLI Windows (TrueType)'
        Expect ($fontValue -eq $font) 'the font is registered for every account'
        Expect ([bool](Test-Path $pimeFolder) -eq [bool]$before.pimeFolder) 'no PIME folder was created or removed'
        Expect (((Get-PimeFiles) -join '|') -eq (@($before.pimeFiles) -join '|')) "PIME's files are as before"
    }
    'removed' {
        $before = Get-Content -LiteralPath $State -Raw | ConvertFrom-Json
        $left = if (Test-Path $folder) { @(Get-ChildItem $folder -Recurse -File | Where-Object { $_.Name -notlike '*.deleted' }) } else { @() }
        Expect ($left.Count -eq 0) "no file left in $folder (left: $($left.FullName -join ', '))"
        Expect ((Get-TextServices) -notcontains $clsid.ToUpper()) 'TLI is unregistered'
        Expect ($null -eq (Get-Server '')) 'no 64-bit server entry is left'
        Expect ($null -eq (Get-Server 'WOW6432Node')) 'no 32-bit server entry is left'
        $now = @(Get-TextServices)
        Expect ((Compare-Object @($before.services) $now | Measure-Object).Count -eq 0) 'the registered text services are as before'
        $keyboards = @((Get-WinUserLanguageList).InputMethodTips)
        Expect (@($keyboards | Where-Object { $_ -like "*$clsid*" }).Count -eq 0) 'TLI is off this account''s keyboards'
        Expect ($null -eq (Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Run').TliLauncher) 'the launcher no longer starts at sign-in'
        Expect (-not (Test-Path 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\TangliengimIME')) 'it is gone from installed apps'
        Expect (-not (Test-Path 'HKLM:\SOFTWARE\TangliengimIME')) 'its own registry key is gone'
        $fontValue = (Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Fonts').'TLI Windows (TrueType)'
        Expect ($null -eq $fontValue) 'the font is no longer registered'
        Expect (-not (Test-Path (Join-Path $env:SystemRoot "Fonts\$font"))) 'the font file is gone (or goes at restart)'
        Expect (Test-Path $learned) 'the learned words are kept'
        Expect (@(Get-Process TliLauncher -ErrorAction SilentlyContinue).Count -eq 0) 'the launcher is not running'
    }
}

if ($failures.Count) { throw "$($failures.Count) check(s) failed after '$Step'." }
Write-Host "All checks passed after '$Step'."

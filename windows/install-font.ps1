# Installs the TLI Windows font for the current user, or removes it. No administrator rights
# are needed. The candidate window uses it (docs/windows-pime-ime-plan.md, P3, D8 and D12).
#
#   powershell -ExecutionPolicy Bypass -File windows\install-font.ps1 [-Uninstall]
#
# dev-install.ps1 runs this unless given -NoFont. -FontsDir, -RegistryKey and -NoNotify are
# for trying the script without touching the real font folder.
param(
    [switch]$Uninstall,
    [string]$FontsDir = (Join-Path $env:LOCALAPPDATA 'Microsoft\Windows\Fonts'),
    [string]$RegistryKey = 'HKCU:\Software\Microsoft\Windows NT\CurrentVersion\Fonts',
    [switch]$NoNotify
)

$ErrorActionPreference = 'Stop'
$fileName = 'tli-windows-v3.ttf'
$valueName = 'TLI Windows (TrueType)'
$source = Join-Path $PSScriptRoot "fonts\$fileName"
$target = Join-Path $FontsDir $fileName
# Earlier versions, which an install or removal also takes out.
$older = @('tli-windows-regular-v1.ttf', 'tli-windows-v2.ttf')

# Make running programs see the change without signing out.
function Send-FontChange([string]$Path, [switch]$Remove) {
    if ($NoNotify) { return }
    Add-Type -Namespace TliFont -Name Native -MemberDefinition @'
[DllImport("gdi32.dll", CharSet = CharSet.Unicode)] public static extern int AddFontResourceW(string path);
[DllImport("gdi32.dll", CharSet = CharSet.Unicode)] public static extern bool RemoveFontResourceW(string path);
[DllImport("user32.dll")] public static extern System.IntPtr SendMessageTimeoutW(System.IntPtr window, uint message,
    System.IntPtr wParam, System.IntPtr lParam, uint flags, uint timeout, out System.IntPtr result);
'@
    if ($Remove) { [void][TliFont.Native]::RemoveFontResourceW($Path) }
    else { [void][TliFont.Native]::AddFontResourceW($Path) }
    $result = [IntPtr]::Zero
    # WM_FONTCHANGE to every top-level window, not waiting for any that hang.
    [void][TliFont.Native]::SendMessageTimeoutW([IntPtr]0xFFFF, 0x1D, [IntPtr]::Zero, [IntPtr]::Zero, 2, 1000, [ref]$result)
}

function Remove-OlderFonts {
    foreach ($name in $older) {
        $path = Join-Path $FontsDir $name
        if (-not (Test-Path -LiteralPath $path)) { continue }
        Send-FontChange $path -Remove
        try { Remove-Item -LiteralPath $path -Force }
        catch { Write-Warning "An app is still using $path. Delete it after signing out." }
    }
}

if ($Uninstall) {
    Remove-OlderFonts
    if (Test-Path -LiteralPath $RegistryKey) {
        Remove-ItemProperty -LiteralPath $RegistryKey -Name $valueName -ErrorAction SilentlyContinue
    }
    if (Test-Path -LiteralPath $target) {
        Send-FontChange $target -Remove
        try {
            Remove-Item -LiteralPath $target -Force
        } catch {
            Write-Warning "An app is still using $target. It is no longer registered; delete it after signing out."
        }
    }
    Write-Host "Removed the TLI Windows font for $env:USERNAME."
    return
}

if (-not (Test-Path -LiteralPath $source)) { throw "Missing $source" }
New-Item -ItemType Directory -Force -Path $FontsDir | Out-Null
$same = (Test-Path -LiteralPath $target) -and
    ((Get-FileHash -LiteralPath $source).Hash -eq (Get-FileHash -LiteralPath $target).Hash)
if (-not $same) { Copy-Item -LiteralPath $source -Destination $target -Force }

# Store apps run in a sandbox, which must be allowed to read the file.
& icacls.exe $target /grant '*S-1-15-2-1:(R)' '*S-1-15-2-2:(R)' | Out-Null
if ($LASTEXITCODE -ne 0) { Write-Warning "Could not let Store apps read $target (icacls $LASTEXITCODE)." }

if (-not (Test-Path -LiteralPath $RegistryKey)) { New-Item -Path $RegistryKey -Force | Out-Null }
New-ItemProperty -LiteralPath $RegistryKey -Name $valueName -Value $target -PropertyType String -Force | Out-Null
Send-FontChange $target
Remove-OlderFonts
Write-Host "Installed the TLI Windows font for $env:USERNAME. Apps that were already open may need restarting."

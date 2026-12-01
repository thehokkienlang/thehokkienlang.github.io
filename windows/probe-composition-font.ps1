# Reports the font an app gives each run of text in the focused text box, through UI
# Automation. Used for problem P1 (docs/windows-pime-ime-plan.md, 9.5): run it, switch to the
# app, start typing a TLI word and leave it uncommitted until the report appears.
#
#   powershell -ExecutionPolicy Bypass -File windows\probe-composition-font.ps1 [-Seconds 8]
#
# It reads only the focused text box, prints to this console, and writes nothing.
param([int]$Seconds = 8)

Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes
$A = [System.Windows.Automation.AutomationElement]
$T = [System.Windows.Automation.TextPattern]

Write-Host "Reading the focused text box in $Seconds s. Switch to the app and type a word without committing it."
Start-Sleep -Seconds $Seconds

$element = $A::FocusedElement
$pattern = $null
if (-not $element.TryGetCurrentPattern($T::Pattern, [ref]$pattern)) {
    throw "The focused element ($($element.Current.ClassName)) offers no text pattern."
}
Write-Host "Focused: $($element.Current.ClassName) in process $($element.Current.ProcessId)"

$range = $pattern.DocumentRange
$step = $range.Clone()
$step.MoveEndpointByRange([System.Windows.Automation.Text.TextPatternRangeEndpoint]::End, $step,
    [System.Windows.Automation.Text.TextPatternRangeEndpoint]::Start)
$runs = New-Object System.Collections.Generic.List[object]
for ($i = 0; $i -lt 400; $i++) {
    if ($step.MoveEndpointByUnit([System.Windows.Automation.Text.TextPatternRangeEndpoint]::End,
        [System.Windows.Automation.Text.TextUnit]::Character, 1) -eq 0) { break }
    $text = $step.GetText(-1)
    $font = $step.GetAttributeValue($T::FontNameAttribute)
    $culture = $step.GetAttributeValue($T::CultureAttribute)
    $key = "$font | $culture"
    if ($runs.Count -and $runs[-1].Key -eq $key) { $runs[-1].Text += $text }
    else { $runs.Add([pscustomobject]@{ Key = $key; Font = $font; Culture = $culture; Text = $text }) }
    $step.MoveEndpointByRange([System.Windows.Automation.Text.TextPatternRangeEndpoint]::Start, $step,
        [System.Windows.Automation.Text.TextPatternRangeEndpoint]::End)
}
$runs | ForEach-Object {
    $codes = ($_.Text.ToCharArray() | Select-Object -First 6 | ForEach-Object { 'U+{0:X4}' -f [int]$_ }) -join ' '
    [pscustomobject]@{ Font = $_.Font; Culture = $_.Culture; Text = $_.Text.Trim(); Codes = $codes }
} | Format-Table -AutoSize -Wrap

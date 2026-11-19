$sh = New-Object -ComObject WScript.Shell
$desktop = [Environment]::GetFolderPath('Desktop')
$shortcutPath = Join-Path $desktop "NEXA Kitt Browser.lnk"

if (-not (Test-Path (Split-Path $shortcutPath))) {
    $shortcutPath = "C:\Users\asist\OneDrive\Desktop\NEXA Kitt Browser.lnk"
}

$sc = $sh.CreateShortcut($shortcutPath)
$sc.TargetPath = "C:\Users\asist\.gemini\antigravity\scratch\nexa-kitt-browser\node_modules\electron\dist\electron.exe"
$sc.Arguments = "C:\Users\asist\.gemini\antigravity\scratch\nexa-kitt-browser"
$sc.WorkingDirectory = "C:\Users\asist\.gemini\antigravity\scratch\nexa-kitt-browser"
$sc.IconLocation = "C:\Users\asist\.gemini\antigravity\scratch\nexa-kitt-browser\assets\nexa_logo.ico,0"
$sc.Description = "NEXA Kitt Browser - macOS Style Chromium Privacy Browser"
$sc.Save()

Write-Output "Shortcut successfully updated to local electron.exe"

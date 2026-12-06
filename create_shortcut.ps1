$desktop = [Environment]::GetFolderPath('Desktop')
$shortcutPath = Join-Path $desktop 'NEXA Kitt Browser.lnk'
$rootDir = $PSScriptRoot
$targetPath = Join-Path $rootDir 'Buka-NEXA-Kitt-Browser.bat'
$iconPath = Join-Path $rootDir 'assets\nexa_logo.ico'

$sh = New-Object -ComObject WScript.Shell
$sc = $sh.CreateShortcut($shortcutPath)
$sc.TargetPath = $targetPath
$sc.WorkingDirectory = $rootDir
if (Test-Path $iconPath) {
    $sc.IconLocation = "$iconPath,0"
}
$sc.Description = 'NEXA Kitt Browser - Chromium Privacy Browser'
$sc.Save()

$sh = New-Object -ComObject WScript.Shell
$desktop = [Environment]::GetFolderPath('Desktop')
$shortcutPath = Join-Path $desktop 'NEXA Kitt Browser.lnk'
$rootDir = $PSScriptRoot

$electronExe = Join-Path $rootDir 'node_modules\electron\dist\electron.exe'
$batPath = Join-Path $rootDir 'Buka-NEXA-Kitt-Browser.bat'
$iconPath = Join-Path $rootDir 'assets\nexa_logo.ico'

$sc = $sh.CreateShortcut($shortcutPath)
if (Test-Path $electronExe) {
    $sc.TargetPath = $electronExe
    $sc.Arguments = "`"$rootDir`""
} else {
    $sc.TargetPath = $batPath
}
$sc.WorkingDirectory = $rootDir
if (Test-Path $iconPath) {
    $sc.IconLocation = "$iconPath,0"
}
$sc.Description = 'NEXA Kitt Browser - Chromium Privacy Browser'
$sc.Save()

Write-Output "Shortcut updated at: $shortcutPath"

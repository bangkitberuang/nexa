const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

if (process.platform !== 'win32') {
  console.error('make_shortcut.js is only supported on Windows.');
  process.exit(1);
}

const desktopDir = path.join(os.homedir(), 'Desktop');
const shortcutPath = path.join(desktopDir, 'NEXA Kitt Browser.lnk');
const workingDir = __dirname;
const targetPath = path.join(workingDir, 'Buka-NEXA-Kitt-Browser.bat');
const iconPath = path.join(workingDir, 'assets', 'nexa_logo.ico');

const psScript = `
$desktop = [Environment]::GetFolderPath('Desktop')
$shortcutPath = Join-Path $desktop 'NEXA Kitt Browser.lnk'
$sh = New-Object -ComObject WScript.Shell
$sc = $sh.CreateShortcut($shortcutPath)
$sc.TargetPath = '${targetPath.replace(/'/g, "''")}'
$sc.WorkingDirectory = '${workingDir.replace(/'/g, "''")}'
$sc.IconLocation = '${iconPath.replace(/'/g, "''")},0'
$sc.Description = 'NEXA Kitt Browser - Chromium Privacy Browser'
$sc.Save()
`;

const psPath = path.join(__dirname, 'create_shortcut.ps1');
fs.writeFileSync(psPath, psScript.trimStart(), 'utf8');
execFileSync('powershell', ['-ExecutionPolicy', 'Bypass', '-File', psPath], { cwd: __dirname });
console.log('Shortcut created at:', shortcutPath);

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const shortcutPath = 'C:\\Users\\asist\\OneDrive\\Desktop\\NEXA Kitt Browser.lnk';
const targetPath = 'C:\\Users\\asist\\.gemini\antigravity\\scratch\\nexa-kitt-browser\\Buka-NEXA-Kitt-Browser.bat';
const workingDir = 'C:\\Users\\asist\\.gemini\\antigravity\\scratch\\nexa-kitt-browser';

const psScript = `
$sh = New-Object -ComObject WScript.Shell
$sc = $sh.CreateShortcut("${shortcutPath.replace(/\\/g, '\\\\')}")
$sc.TargetPath = "${targetPath.replace(/\\/g, '\\\\')}"
$sc.WorkingDirectory = "${workingDir.replace(/\\/g, '\\\\')}"
$sc.Description = "NEXA Kitt Browser - macOS Style Chromium Privacy Browser"
$sc.Save()
`;

fs.writeFileSync(path.join(__dirname, 'create_shortcut.ps1'), psScript);
execSync('powershell -ExecutionPolicy Bypass -File create_shortcut.ps1', { cwd: __dirname });
console.log('Shortcut created successfully on Desktop.');

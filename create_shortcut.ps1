
$sh = New-Object -ComObject WScript.Shell
$sc = $sh.CreateShortcut("C:\\Users\\asist\\OneDrive\\Desktop\\NEXA Kitt Browser.lnk")
$sc.TargetPath = "C:\\Users\\asist\\.geminiantigravity\\scratch\\nexa-kitt-browser\\Buka-NEXA-Kitt-Browser.bat"
$sc.WorkingDirectory = "C:\\Users\\asist\\.gemini\\antigravity\\scratch\\nexa-kitt-browser"
$sc.Description = "NEXA Kitt Browser - macOS Style Chromium Privacy Browser"
$sc.Save()

<#
.SYNOPSIS
  Download and verify SagerNet/sing-box (Windows amd64) for NEXA Kitt Browser.

.DESCRIPTION
  Reads brave-engine/vpn/vpn-engine.json, downloads the pinned sing-box ZIP release,
  verifies its SHA-256 digest strictly, extracts sing-box.exe and LICENSE into -DestDir,
  and generates Start-NEXA-VPN.ps1 / Stop-NEXA-VPN.ps1 helper scripts.
#>

[CmdletBinding()]
param(
  [string]$DestDir = ""
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$EngineDir = Split-Path -Parent $ScriptDir
$MetaPath = Join-Path $EngineDir "vpn\vpn-engine.json"

if (-not (Test-Path $MetaPath)) {
  throw "Missing VPN engine metadata: $MetaPath"
}

$Meta = Get-Content -Raw -Path $MetaPath | ConvertFrom-Json
if ([string]::IsNullOrWhiteSpace($DestDir)) {
  $DestDir = Join-Path $EngineDir "vpn\bin"
}

New-Item -ItemType Directory -Force -Path $DestDir | Out-Null

$ZipUrl = $Meta.windowsAmd64.url
$ExpectedSha = $Meta.windowsAmd64.sha256.ToLowerInvariant()
$ZipName = $Meta.windowsAmd64.asset
$TempRoot = Join-Path ([System.IO.Path]::GetTempPath()) ("nexa-singbox-" + [System.Guid]::NewGuid().ToString("N"))
$TempZip = Join-Path $TempRoot $ZipName
$TempExtract = Join-Path $TempRoot "extracted"

try {
  New-Item -ItemType Directory -Force -Path $TempRoot | Out-Null
  Write-Host "Downloading $($Meta.name) $($Meta.version) from $ZipUrl ..." -ForegroundColor Cyan
  [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
  Invoke-WebRequest -Uri $ZipUrl -OutFile $TempZip -UseBasicParsing

  $ActualSha = (Get-FileHash -Path $TempZip -Algorithm SHA256).Hash.ToLowerInvariant()
  if ($ActualSha -ne $ExpectedSha) {
    throw "SHA-256 mismatch for $ZipName! Expected $ExpectedSha, got $ActualSha"
  }
  Write-Host "SHA-256 verified: $ActualSha" -ForegroundColor Green

  Expand-Archive -Path $TempZip -DestinationPath $TempExtract -Force

  $SingBoxExe = Get-ChildItem -Path $TempExtract -Filter "sing-box.exe" -Recurse | Select-Object -First 1
  if (-not $SingBoxExe) {
    throw "sing-box.exe not found inside $ZipName"
  }

  Copy-Item -Path $SingBoxExe.FullName -Destination (Join-Path $DestDir "sing-box.exe") -Force
  $LicenseFile = Get-ChildItem -Path $TempExtract -Filter "LICENSE*" -Recurse | Select-Object -First 1
  if ($LicenseFile) {
    Copy-Item -Path $LicenseFile.FullName -Destination (Join-Path $DestDir "SING-BOX-LICENSE") -Force
  }

  $StartScript = @'
param(
  [string]$ConfigPath = (Join-Path $PSScriptRoot "config.json")
)
$Exe = Join-Path $PSScriptRoot "sing-box.exe"
if (-not (Test-Path $Exe)) { throw "sing-box.exe not found at $Exe" }
if (-not (Test-Path $ConfigPath)) { throw "VPN config not found at $ConfigPath. Generate one via NEXA Shield VPN extension -> tab WireGuard." }
Start-Process -FilePath $Exe -ArgumentList @("run", "-c", $ConfigPath) -WindowStyle Minimized
Write-Host "NEXA VPN (sing-box) started with $ConfigPath" -ForegroundColor Green
'@
  Set-Content -Path (Join-Path $DestDir "Start-NEXA-VPN.ps1") -Value $StartScript -Encoding UTF8

  $StopScript = @'
Get-Process -Name "sing-box" -ErrorAction SilentlyContinue | Stop-Process -Force
Write-Host "NEXA VPN (sing-box) stopped." -ForegroundColor Yellow
'@
  Set-Content -Path (Join-Path $DestDir "Stop-NEXA-VPN.ps1") -Value $StopScript -Encoding UTF8

  Write-Host "Installed sing-box.exe into $DestDir" -ForegroundColor Green
} finally {
  if (Test-Path $TempRoot) {
    Remove-Item -Path $TempRoot -Recurse -Force -ErrorAction SilentlyContinue
  }
}

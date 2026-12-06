<#
.SYNOPSIS
  Automated Windows build driver for NEXA Kitt Browser (brave-core@v1.100.62).

.DESCRIPTION
  Clones upstream brave/brave-core at the pinned release tag from nexa-brand.json,
  initializes Chromium dependencies (`pnpm run init`), applies NEXA's deterministic
  rebrand kit (`apply-rebrand.mjs`), re-applies Chromium patches, builds `nexa.exe`,
  creates the Windows installer/portable ZIP (`create_dist`), and stages runtime
  policies + KittDesk extension extras.

.EXAMPLE
  .\brave-engine\scripts\build-windows.ps1 -WorkDir C:\nexa-brave
  .\brave-engine\scripts\build-windows.ps1 -WorkDir C:\nexa-brave -PrepareOnly
#>

[CmdletBinding()]
param(
  [string]$WorkDir = "C:\nexa-brave",
  [ValidateSet("Release", "Static", "Component")]
  [string]$BuildType = "Release",
  [ValidateSet("x64", "arm64", "x86")]
  [string]$TargetArch = "x64",
  [switch]$SkipInit,
  [switch]$PrepareOnly,
  [switch]$SkipCreateDist,
  [switch]$SkipVpnFetch,
  [int]$Jobs = 0
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$EngineDir = Split-Path -Parent $ScriptDir
$RepoRoot = Split-Path -Parent $EngineDir

$ManifestPath = Join-Path $EngineDir "nexa-brand.json"
$GnConfigPath = Join-Path $EngineDir "config\nexa.gn.json"
$RebrandScript = Join-Path $ScriptDir "apply-rebrand.mjs"
$FetchVpnScript = Join-Path $ScriptDir "fetch-vpn-engine.ps1"

if (-not (Test-Path $ManifestPath)) { throw "Missing manifest: $ManifestPath" }
if (-not (Test-Path $GnConfigPath)) { throw "Missing GN config: $GnConfigPath" }
if (-not (Test-Path $RebrandScript)) { throw "Missing rebrand script: $RebrandScript" }

$Brand = Get-Content -Raw -Path $ManifestPath | ConvertFrom-Json
$GnOverrides = Get-Content -Raw -Path $GnConfigPath | ConvertFrom-Json

function Invoke-Checked {
  param(
    [Parameter(Mandatory = $true)][string]$Exe,
    [Parameter(Mandatory = $true)][string[]]$Args,
    [string]$WorkingDirectory = (Get-Location).Path
  )
  Write-Host ">> [$WorkingDirectory] $Exe $($Args -join ' ')" -ForegroundColor Cyan
  Push-Location $WorkingDirectory
  try {
    & $Exe @Args
    if ($LASTEXITCODE -ne 0) {
      throw "Command failed with exit code ${LASTEXITCODE}: $Exe $($Args -join ' ')"
    }
  } finally {
    Pop-Location
  }
}

function Test-Preflight {
  Write-Host "=== NEXA Brave-Core Windows Preflight ===" -ForegroundColor Green
  if ($env:OS -ne "Windows_NT") {
    throw "build-windows.ps1 must run on Windows 10/11 (detected OS: $env:OS)."
  }

  foreach ($cmd in @("git", "node", "pnpm")) {
    if (-not (Get-Command $cmd -ErrorAction SilentlyContinue)) {
      throw "Required tool '$cmd' not found on PATH."
    }
  }

  $pyCmd = Get-Command python -ErrorAction SilentlyContinue
  if (-not $pyCmd) { $pyCmd = Get-Command python3 -ErrorAction SilentlyContinue }
  if (-not $pyCmd) {
    throw "Required tool 'python' (or 'python3') not found on PATH."
  }

  $vswhere = Join-Path ${env:ProgramFiles(x86)} "Microsoft Visual Studio\Installer\vswhere.exe"
  if (Test-Path $vswhere) {
    $vsPath = & $vswhere -latest -products * -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath
    if (-not $vsPath) {
      Write-Warning "Visual Studio C++ x64/x86 build tools not detected by vswhere.exe. Full Chromium compilation requires Visual Studio Desktop C++ + MFC/ATL + Windows SDK."
    } else {
      Write-Host "Detected Visual Studio C++ toolchain: $vsPath"
    }
  } else {
    Write-Warning "vswhere.exe not found; ensure Visual Studio C++ workload & Windows 11 SDK are installed before compiling."
  }

  $rootQual = [System.IO.Path]::GetPathRoot([System.IO.Path]::GetFullPath($WorkDir))
  $driveName = $rootQual.TrimEnd('\', ':')
  $drive = Get-PSDrive -Name $driveName -ErrorAction SilentlyContinue
  if ($drive) {
    $freeGb = [math]::Round($drive.Free / 1GB, 1)
    Write-Host "Target drive ${driveName}: free space = ${freeGb} GB"
    if ((-not $PrepareOnly) -and (-not $SkipInit) -and ($freeGb -lt 100)) {
      throw "Insufficient free disk space on ${driveName}: (${freeGb} GB). Full brave-core + Chromium checkout & build requires >= 100 GB."
    }
  }

  try {
    $cs = Get-CimInstance -ClassName Win32_ComputerSystem
    $ramGb = [math]::Round($cs.TotalPhysicalMemory / 1GB, 1)
    Write-Host "System physical RAM = ${ramGb} GB"
    if ($ramGb -lt 16) {
      Write-Warning "System RAM is ${ramGb} GB (< 16 GB recommended). Chromium linking may OOM without large pagefile or reduced -Jobs."
    }
  } catch {
    Write-Warning "Could not query physical RAM: $_"
  }
}

Test-Preflight

$SrcDir = Join-Path $WorkDir "src"
$BraveCoreDir = Join-Path $SrcDir "brave"
$UpstreamRepo = $Brand.upstream.repo
$UpstreamTag = $Brand.upstream.tag

New-Item -ItemType Directory -Force -Path $SrcDir | Out-Null

if (-not (Test-Path (Join-Path $BraveCoreDir ".git"))) {
  Write-Host "Cloning $UpstreamRepo @ $UpstreamTag into $BraveCoreDir ..." -ForegroundColor Green
  Invoke-Checked -Exe "git" -Args @("clone", "--branch", $UpstreamTag, "--depth", "1", $UpstreamRepo, $BraveCoreDir) -WorkingDirectory $WorkDir
} else {
  Write-Host "Using existing brave-core checkout at $BraveCoreDir" -ForegroundColor Yellow
}

if (-not $SkipInit) {
  Write-Host "Running pnpm run init (fetches Chromium + depot_tools; this takes a long time on first run)..." -ForegroundColor Green
  Invoke-Checked -Exe "pnpm" -Args @("run", "init", "--target_os=win", "--target_arch=$TargetArch") -WorkingDirectory $BraveCoreDir
} else {
  Write-Host "Skipping pnpm run init (-SkipInit)" -ForegroundColor Yellow
}

Write-Host "Applying NEXA v$($Brand.nexaVersion) rebrand onto $BraveCoreDir ..." -ForegroundColor Green
Invoke-Checked -Exe "node" -Args @($RebrandScript, "--brave-core", $BraveCoreDir) -WorkingDirectory $RepoRoot

if (Test-Path (Join-Path $SrcDir ".git")) {
  Write-Host "Re-applying Brave/NEXA patches onto Chromium src/ ..." -ForegroundColor Green
  Invoke-Checked -Exe "pnpm" -Args @("run", "apply_patches") -WorkingDirectory $BraveCoreDir
} else {
  Write-Warning "Chromium src/.git not found (skipping pnpm run apply_patches)."
}

$GnArgs = @()
foreach ($prop in $GnOverrides.PSObject.Properties) {
  $val = $prop.Value
  if ($val -is [bool]) {
    $fmtVal = if ($val) { "true" } else { "false" }
  } else {
    $fmtVal = "$val"
  }
  $GnArgs += "--gn=$($prop.Name):$fmtVal"
}

$CommonBuildArgs = @(
  "run", "build", $BuildType,
  "--target_os=win",
  "--target_arch=$TargetArch",
  "--skip_signing"
) + $GnArgs

if ($Jobs -gt 0) {
  $CommonBuildArgs += "--ninja=j:$Jobs"
}

if ($PrepareOnly) {
  $CommonBuildArgs += "--prepare_only"
  Write-Host "Running prepare_only branding & GN validation ..." -ForegroundColor Green
  Invoke-Checked -Exe "pnpm" -Args $CommonBuildArgs -WorkingDirectory $BraveCoreDir
  Write-Host "PrepareOnly succeeded cleanly. Re-run without -PrepareOnly to compile." -ForegroundColor Green
  exit 0
}

Write-Host "Building NEXA Kitt Browser ($BuildType / $TargetArch)..." -ForegroundColor Green
Invoke-Checked -Exe "pnpm" -Args $CommonBuildArgs -WorkingDirectory $BraveCoreDir

$OutDirName = if ($TargetArch -eq "x64") { $BuildType } else { "${BuildType}_$TargetArch" }
$OutDir = Join-Path $SrcDir "out\$OutDirName"

# Stage runtime preferences, policies, KittDesk & VPN extensions beside built binary
$ExtrasSrc = Join-Path $BraveCoreDir "nexa_dist_extras"
if ((Test-Path $OutDir) -and (Test-Path $ExtrasSrc)) {
  Copy-Item -Path (Join-Path $ExtrasSrc "*") -Destination $OutDir -Recurse -Force
}

if ((-not $SkipVpnFetch) -and (Test-Path $OutDir) -and (Test-Path $FetchVpnScript)) {
  Write-Host "Fetching verified open-source sing-box Windows VPN engine ..." -ForegroundColor Green
  & $FetchVpnScript -DestDir (Join-Path $OutDir "vpn")
}

if (-not $SkipCreateDist) {
  Write-Host "Creating Windows installer & portable archive (create_dist)..." -ForegroundColor Green
  $DistArgs = @(
    "run", "create_dist", $BuildType,
    "--target_os=win",
    "--target_arch=$TargetArch",
    "--skip_signing"
  ) + $GnArgs
  Invoke-Checked -Exe "pnpm" -Args $DistArgs -WorkingDirectory $BraveCoreDir
}

Write-Host "=== NEXA Build Complete ===" -ForegroundColor Green
Write-Host "Browser binary : $(Join-Path $OutDir $Brand.binary.windowsExe)"
Write-Host "Installer EXE  : $(Join-Path $OutDir $Brand.binary.windowsInstallerExe)"
Write-Host "Dist artifacts : $(Join-Path $OutDir 'dist')"

# Vickyzomine AI Classroom - start everything (Windows PowerShell).
# Right-click > "Run with PowerShell", or run:  powershell -ExecutionPolicy Bypass -File start.ps1
# Add -Update to get the newest version, -Rebuild to build here instead of downloading.
param([switch]$Rebuild, [switch]$Update)
$ErrorActionPreference = 'Stop'
Set-Location -Path $PSScriptRoot

function Say($m) { Write-Host "> $m" -ForegroundColor Magenta }
function Die($m) { Write-Host "X $m" -ForegroundColor Red; Read-Host 'Press Enter to close'; exit 1 }

Say 'Vickyzomine AI Classroom'

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
  Die 'Docker is not installed. Install Docker Desktop from https://www.docker.com/products/docker-desktop/ and run this again.'
}
docker info *> $null
if ($LASTEXITCODE -ne 0) {
  Say 'Starting Docker Desktop...'
  Start-Process 'C:\Program Files\Docker\Docker\Docker Desktop.exe' -ErrorAction SilentlyContinue
  for ($i = 0; $i -lt 60; $i++) { Start-Sleep 2; docker info *> $null; if ($LASTEXITCODE -eq 0) { break } }
  docker info *> $null
  if ($LASTEXITCODE -ne 0) { Die "Docker is not running. Open Docker Desktop, wait for 'running', then run this again." }
}

function New-Secret([int]$n) {
  $chars = [char[]]'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
  $bytes = New-Object byte[] $n
  [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
  -join ($bytes | ForEach-Object { $chars[$_ % $chars.Length] })
}
# A copy lives in your user folder, so a freshly downloaded version finds the same settings.
$Keep = if ($env:VZ_HOME) { $env:VZ_HOME } else { Join-Path $env:USERPROFILE '.vickyzomine-classroom' }
if (-not (Test-Path .env.local) -and (Test-Path (Join-Path $Keep 'env.local'))) {
  Say "Using your saved settings from $Keep..."
  Copy-Item (Join-Path $Keep 'env.local') .env.local
}
if (-not (Test-Path .env.local)) {
  Say 'Creating your private settings (.env.local)...'
  @(
    '# Vickyzomine AI Classroom - created by start.ps1. Keep this file private.'
    "VZ_HELPER_TOKEN=$(New-Secret 40)"
    "OPENMAIC_SECRET_KEY=$(New-Secret 44)"
    "PERSISTENCE_POSTGRES_PASSWORD=$(New-Secret 24)"
  ) | Set-Content -Encoding ascii .env.local
}
Copy-Item vickyzomine.yml openmaic.yml -Force   # always the current model setup
$envs = @{}
Get-Content .env.local | Where-Object { $_ -match '^[A-Z_]+=' } | ForEach-Object { $k, $v = $_ -split '=', 2; $envs[$k] = $v }
$env:PERSISTENCE_POSTGRES_PASSWORD = $envs['PERSISTENCE_POSTGRES_PASSWORD']

# Ports: use free ones and remember them in .env.local (another app may already use 3000).
function Test-PortBusy([int]$p) {
  $c = New-Object System.Net.Sockets.TcpClient
  try { $c.Connect('127.0.0.1', $p); $true } catch { $false } finally { $c.Close() }
}
function Save-Setting($k, $v) {
  $lines = @(Get-Content .env.local | Where-Object { $_ -notmatch "^$k=" }) + "$k=$v"
  $lines | Set-Content -Encoding ascii .env.local
}
$Port = [int]$(if ($env:OPENMAIC_PORT) { $env:OPENMAIC_PORT } elseif ($envs['OPENMAIC_PORT']) { $envs['OPENMAIC_PORT'] } else { '3000' })
$ours = docker compose ps -q --status running openmaic 2>$null
if ((Test-PortBusy $Port) -and -not $ours) {
  $old = $Port; while (Test-PortBusy $Port) { $Port++ }
  Write-Host "! Port $old is used by another app, so the classroom will use $Port." -ForegroundColor Yellow
  Save-Setting 'OPENMAIC_PORT' $Port
}
$env:OPENMAIC_PORT = "$Port"
$Url = "http://localhost:$Port"
$HelperPort = [int]$(if ($env:VZ_HELPER_PORT) { $env:VZ_HELPER_PORT } elseif ($envs['VZ_HELPER_PORT']) { $envs['VZ_HELPER_PORT'] } else { '8796' })

New-Item -ItemType Directory -Force -Path data | Out-Null
if (Get-Command node -ErrorAction SilentlyContinue) {
  if (Test-Path data\vz-helper.pid) {
    Stop-Process -Id (Get-Content data\vz-helper.pid) -ErrorAction SilentlyContinue
    Start-Sleep 1
  }
  if (Test-PortBusy $HelperPort) {
    while (Test-PortBusy $HelperPort) { $HelperPort++ }
    Save-Setting 'VZ_HELPER_PORT' $HelperPort
  }
  Say "Starting the subscription helper on port $HelperPort..."
  $env:VZ_HELPER_TOKEN = $envs['VZ_HELPER_TOKEN']
  $env:VZ_HELPER_PORT = $HelperPort
  $p = Start-Process node -ArgumentList 'vz-helper/vz-helper.mjs' -WindowStyle Hidden -PassThru `
    -RedirectStandardOutput data\vz-helper.log -RedirectStandardError data\vz-helper.err.log
  $p.Id | Set-Content data\vz-helper.pid
} else {
  Write-Host "! Node.js not found: ChatGPT sign-in and API keys work, but 'Claude subscription' needs Node.js 18+ (https://nodejs.org)." -ForegroundColor Yellow
}

$env:VZ_HELPER_URL = "http://host.docker.internal:$HelperPort"
New-Item -ItemType Directory -Force -Path $Keep | Out-Null
Copy-Item .env.local (Join-Path $Keep 'env.local') -Force

# The app: download the ready-made image (about 1 GB); build it here only if that fails.
$Image = if ($env:VZ_IMAGE) { $env:VZ_IMAGE } else { 'ghcr.io/jarviszomine/vickyzomine-classroom:latest' }
$composeArgs = @('compose', 'up', '-d', '--no-build')
if ($Rebuild) {
  Say 'Building the classroom on this computer (10-20 minutes, needs ~20 GB free)...'
  $composeArgs = @('compose', 'up', '-d', '--build')
} else {
  docker image inspect $Image *> $null
  if ($Update -or $LASTEXITCODE -ne 0) {
    Say 'Downloading the classroom (about 1 GB, first time only)...'
    docker compose pull openmaic
    if ($LASTEXITCODE -ne 0) {
      Write-Host '! Download failed, so the classroom will be built on this computer (10-20 minutes, needs ~20 GB free).' -ForegroundColor Yellow
      $composeArgs = @('compose', 'up', '-d', '--build')
    }
  }
}
docker @composeArgs
if ($LASTEXITCODE -ne 0) { Die 'docker compose failed. See the messages above.' }

Say 'Waiting for the classroom to open...'
for ($i = 0; $i -lt 120; $i++) {
  try { Invoke-WebRequest "$Url/api/health" -UseBasicParsing -TimeoutSec 3 | Out-Null; break } catch { Start-Sleep 3 }
}
Say "Ready: $Url"
Start-Process $Url
Write-Host 'To stop: run stop.ps1'

$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$frontendRoot = Join-Path $projectRoot 'frontend'
$backendRoot = Join-Path $projectRoot 'backend'
$toolsDir = Join-Path $projectRoot '.tools'
$cloudflaredExe = Join-Path $toolsDir 'cloudflared.exe'

function Step([string]$text) { Write-Host "`n==> $text" -ForegroundColor Cyan }
function IsHttpReady([int]$port) {
  try {
    $response = Invoke-WebRequest -Uri "http://127.0.0.1:$port" -UseBasicParsing -TimeoutSec 2
    return ($response.StatusCode -ge 200 -and $response.StatusCode -lt 500)
  } catch { return $false }
}
function GetCloudflared() {
  $found = Get-Command cloudflared -ErrorAction SilentlyContinue
  if ($found) { return $found.Source }
  if (Test-Path $cloudflaredExe) { return $cloudflaredExe }
  New-Item -ItemType Directory -Force -Path $toolsDir | Out-Null
  Step 'Downloading cloudflared...'
  try { Invoke-WebRequest -Uri 'https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe' -OutFile $cloudflaredExe -UseBasicParsing }
  catch { throw "cloudflared download failed. Place cloudflared.exe in $toolsDir" }
  if (!(Test-Path $cloudflaredExe)) { throw 'cloudflared download failed.' }
  return $cloudflaredExe
}
function GetFrontendPort() {
  foreach ($candidate in @(3000, 30001, 5173)) {
    if (IsHttpReady $candidate) { return @{ Port = $candidate; Existing = $true } }
    $listener = Get-NetTCPConnection -LocalPort $candidate -State Listen -ErrorAction SilentlyContinue
    if (!$listener) { return @{ Port = $candidate; Existing = $false } }
  }
  $used = Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Select-Object -ExpandProperty LocalPort
  $port = 3000
  while ($used -contains $port) { $port++ }
  return @{ Port = $port; Existing = $false }
}
function StartBackend() {
  $python = Join-Path $backendRoot '.venv\Scripts\python.exe'
  if (!(Test-Path $python)) { Write-Warning 'Backend environment not found; using an existing backend.'; return }
  if (!(IsHttpReady 8000)) {
    $command = "cd /d `"$backendRoot`" && .venv\Scripts\python.exe -m alembic upgrade head && .venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000"
    Start-Process -FilePath $env:ComSpec -ArgumentList '/k', $command -WorkingDirectory $backendRoot | Out-Null
  }
}
function StartFrontend([int]$port) {
  $next = Join-Path $frontendRoot 'node_modules\.bin\next.cmd'
  if (!(Test-Path $next)) { throw 'Frontend dependencies are missing. Run: cd frontend && npm install' }
  $command = "cd /d `"$frontendRoot`" && node_modules\.bin\next.cmd dev --webpack --hostname 0.0.0.0 --port $port"
  Start-Process -FilePath $env:ComSpec -ArgumentList '/k', $command -WorkingDirectory $frontendRoot | Out-Null
}

try {
  Step 'Checking frontend port...'
  $selection = GetFrontendPort
  $port = [int]$selection.Port
  StartBackend
  if (!$selection.Existing) { StartFrontend $port }
  Step "Waiting for frontend on port $port..."
  $ready = $false
  for ($attempt = 0; $attempt -lt 45; $attempt++) {
    if (IsHttpReady $port) { $ready = $true; break }
    Start-Sleep -Seconds 1
  }
  if (!$ready) { throw "Frontend did not respond on port $port." }
  $cloudflared = GetCloudflared
  Step "Starting Cloudflare Quick Tunnel on port $port"
  Write-Host 'Copy the https://*.trycloudflare.com URL below.' -ForegroundColor Yellow
  & $cloudflared tunnel --url "http://127.0.0.1:$port" --no-autoupdate
  exit $LASTEXITCODE
} catch {
  Write-Host "`n[ERROR] $($_.Exception.Message)" -ForegroundColor Red
  exit 1
}

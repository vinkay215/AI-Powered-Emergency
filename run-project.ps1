param(
  [ValidateSet("Menu", "BackendWorker", "FrontendWorker")]
  [string]$Mode = "Menu"
)

$ErrorActionPreference = "Stop"
$ProjectRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$PostgresServiceName = "postgresql-x64-16"

function Write-Title {
  param([string]$Text)
  Write-Host ""
  Write-Host "============================================================" -ForegroundColor DarkCyan
  Write-Host "  $Text" -ForegroundColor Cyan
  Write-Host "============================================================" -ForegroundColor DarkCyan
}

function Test-ListeningPort {
  param([int]$Port)
  return [bool](Test-NetConnection -ComputerName "127.0.0.1" -Port $Port -InformationLevel Quiet -WarningAction SilentlyContinue)
}

function Ensure-PostgreSql {
  $service = Get-Service -Name $PostgresServiceName -ErrorAction SilentlyContinue
  if (-not $service) {
    Write-Host "Khong tim thay dich vu PostgreSQL '$PostgresServiceName'." -ForegroundColor Yellow
    do {
      $choice = (Read-Host "Nhan [0] de bo qua va tiep tuc").Trim()
      if ([string]::IsNullOrWhiteSpace($choice)) { $choice = "0" }
    } while ($choice -ne "0")
    return $false
  }

  if ($service.Status -ne "Running") {
    Write-Host "PostgreSQL dang dung." -ForegroundColor Yellow
    do {
      $choice = (Read-Host "[1] Khoi dong PostgreSQL  [0] Bo qua").Trim()
      if ([string]::IsNullOrWhiteSpace($choice)) { $choice = "0" }
    } while ($choice -notin @("0", "1"))

    if ($choice -eq "0") {
      Write-Host "Da bo qua PostgreSQL. Backend co the khong ket noi duoc database." -ForegroundColor Yellow
      return $false
    }

    try {
      Start-Service -Name $PostgresServiceName
      (Get-Service -Name $PostgresServiceName).WaitForStatus("Running", [TimeSpan]::FromSeconds(20))
      Write-Host "PostgreSQL da khoi dong." -ForegroundColor Green
    } catch {
      Write-Host "Khong the khoi dong PostgreSQL: $($_.Exception.Message)" -ForegroundColor Red
      return $false
    }
  } else {
    Write-Host "PostgreSQL dang chay." -ForegroundColor Green
  }

  if (-not (Test-ListeningPort -Port 5432)) {
    Write-Host "Canh bao: PostgreSQL dang chay nhung cong 5432 chua san sang." -ForegroundColor Yellow
    return $false
  }
  Write-Host "Database san sang tai localhost:5432." -ForegroundColor Green
  return $true
}

function Ensure-FrontendDependencies {
  $frontendPath = Join-Path $ProjectRoot "frontend"
  $nextBinary = Join-Path $frontendPath "node_modules\.bin\next.cmd"
  if (-not (Get-Command npm -ErrorAction SilentlyContinue)) {
    throw "Khong tim thay npm. Hay cai Node.js 20 truoc khi chay frontend."
  }
  if (Test-Path $nextBinary) {
    Write-Host "Frontend dependencies da san sang." -ForegroundColor Green
    return
  }

  Write-Host "Chua co dependencies frontend. Dang chay npm i..." -ForegroundColor Yellow
  Push-Location $frontendPath
  try {
    & npm i
    if ($LASTEXITCODE -ne 0) { throw "npm i that bai (ma loi $LASTEXITCODE)." }
  } finally {
    Pop-Location
  }
  Write-Host "Da cai xong frontend dependencies." -ForegroundColor Green
}

function Get-BackendPython {
  $venvPython = Join-Path $ProjectRoot "backend\.venv\Scripts\python.exe"
  if (Test-Path $venvPython) { return $venvPython }
  $pythonCommand = Get-Command python -ErrorAction SilentlyContinue
  if (-not $pythonCommand) {
    throw "Khong tim thay Python. Hay tao backend\.venv va cai requirements truoc khi chay backend."
  }
  return $pythonCommand.Source
}

function Start-BackendWorker {
  Write-Title "TriageFlow Backend"
  $passwordFile = Join-Path $ProjectRoot ".app-db-secret.tmp"
  if (-not (Test-Path $passwordFile)) { throw "Khong tim thay file cau hinh database: $passwordFile" }

  $env:POSTGRES_HOST = "localhost"
  $env:POSTGRES_PORT = "5432"
  $env:POSTGRES_DB = "ai_emergency"
  $env:POSTGRES_USER = "ai_admin"
  $env:POSTGRES_PASSWORD = (Get-Content -Raw $passwordFile).Trim()
  $env:POSTGRES_SCHEMA = "ai_emergency_research"
  $env:SECRET_KEY = "local-development-secret-change-me"

  $python = Get-BackendPython
  Set-Location (Join-Path $ProjectRoot "backend")
  Write-Host "Backend: http://localhost:8000/docs" -ForegroundColor Cyan
  & $python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
}

function Start-FrontendWorker {
  Write-Title "TriageFlow Frontend"
  Ensure-FrontendDependencies
  Set-Location (Join-Path $ProjectRoot "frontend")
  Write-Host "Frontend: http://localhost:3000" -ForegroundColor Green
  & npm run dev
}

function Start-WorkerWindow {
  param(
    [ValidateSet("BackendWorker", "FrontendWorker")]
    [string]$Worker,
    [int]$Port,
    [string]$Label
  )
  if (Test-ListeningPort -Port $Port) {
    Write-Host "$Label dang chay tai http://localhost:$Port" -ForegroundColor Yellow
    return
  }

  Start-Process -FilePath "powershell.exe" -WorkingDirectory $ProjectRoot -ArgumentList @(
    "-NoExit", "-NoProfile", "-ExecutionPolicy", "Bypass",
    "-File", $PSCommandPath, "-Mode", $Worker
  ) | Out-Null
  Write-Host "Da mo cua so $Label." -ForegroundColor Green
}

function Start-ProjectMenu {
  Clear-Host
  Write-Title "TriageFlow Project Launcher"
  [void](Ensure-PostgreSql)

  do {
    Write-Host ""
    Write-Host "Chon dich vu can chay:" -ForegroundColor White
    Write-Host "  [1] Frontend  (http://localhost:3000)"
    Write-Host "  [2] Backend   (http://localhost:8000/docs)"
    Write-Host "  [3] Ca hai"
    Write-Host "  [0] Thoat"
    $selection = (Read-Host "Lua chon").Trim()
    if ([string]::IsNullOrWhiteSpace($selection)) { $selection = "0" }
    switch ($selection) {
      "1" {
        Ensure-FrontendDependencies
        Start-WorkerWindow -Worker "FrontendWorker" -Port 3000 -Label "Frontend"
      }
      "2" { Start-WorkerWindow -Worker "BackendWorker" -Port 8000 -Label "Backend" }
      "3" {
        Ensure-FrontendDependencies
        Start-WorkerWindow -Worker "BackendWorker" -Port 8000 -Label "Backend"
        Start-WorkerWindow -Worker "FrontendWorker" -Port 3000 -Label "Frontend"
      }
      "0" { Write-Host "Da thoat launcher." -ForegroundColor Cyan }
      default { Write-Host "Lua chon khong hop le. Hay chon 0, 1, 2 hoac 3." -ForegroundColor Yellow }
    }
  } while ($selection -ne "0" -and $selection -notin @("1", "2", "3"))
}

try {
  switch ($Mode) {
    "BackendWorker" { Start-BackendWorker }
    "FrontendWorker" { Start-FrontendWorker }
    default { Start-ProjectMenu }
  }
} catch {
  Write-Host ""
  Write-Host "LOI: $($_.Exception.Message)" -ForegroundColor Red
  exit 1
}

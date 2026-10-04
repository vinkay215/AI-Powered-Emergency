$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$passwordFile = Join-Path $Root ".app-db-secret.tmp"
if (-not (Test-Path $passwordFile)) { Write-Error "Không tìm thấy $passwordFile" }
$env:POSTGRES_HOST = "localhost"
$env:POSTGRES_PORT = "5432"
$env:POSTGRES_DB = "ai_emergency"
$env:POSTGRES_USER = "ai_admin"
$env:POSTGRES_PASSWORD = (Get-Content -Raw $passwordFile).Trim()
$env:POSTGRES_SCHEMA = "ai_emergency_research"
$env:SECRET_KEY = "local-development-secret-change-me"
$service = Get-Service -Name "postgresql-x64-16" -ErrorAction SilentlyContinue
if ($service -and $service.Status -ne "Running") { Start-Service -Name "postgresql-x64-16" }
$python = Join-Path $Root "backend\.venv\Scripts\python.exe"
if (-not (Test-Path $python)) { $python = "python" }
$backendCommand = "Set-Location '$Root\backend'; `$env:POSTGRES_HOST='localhost'; `$env:POSTGRES_PORT='5432'; `$env:POSTGRES_DB='ai_emergency'; `$env:POSTGRES_USER='ai_admin'; `$env:POSTGRES_PASSWORD='$($env:POSTGRES_PASSWORD)'; `$env:POSTGRES_SCHEMA='ai_emergency_research'; `$env:SECRET_KEY='local-development-secret-change-me'; & '$python' -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000"
Start-Process powershell -ArgumentList @("-NoExit", "-Command", $backendCommand) | Out-Null
$frontendCommand = "Set-Location '$Root\frontend'; npm run dev"
Start-Process powershell -ArgumentList @("-NoExit", "-Command", $frontendCommand) | Out-Null
Write-Host "Backend:  http://localhost:8000/docs" -ForegroundColor Cyan
Write-Host "Frontend: http://localhost:3000" -ForegroundColor Green

@echo off
chcp 65001 >nul
setlocal

set "ROOT=%~dp0"
if "%ROOT:~-1%"=="\" set "ROOT=%ROOT:~0,-1%"

echo ========================================================
echo   TriageFlow ED - Khoi chay Backend (8001) + Frontend (3001)
echo ========================================================
echo.

if not exist "%ROOT%\backend\.venv\Scripts\python.exe" (
  echo [LOI] Khong tim thay Python venv tai: %ROOT%\backend\.venv\Scripts\python.exe
  pause
  exit /b 1
)

if not exist "%ROOT%\frontend\.next\BUILD_ID" (
  echo [INFO] Chua co ban build frontend, dang chay pnpm build...
  pushd "%ROOT%\frontend"
  set "BACKEND_API_URL=http://127.0.0.1:8001"
  set "NEXT_PUBLIC_REALTIME_URL=ws://localhost:8001/api/v1/realtime"
  set "APP_ORIGIN=http://localhost:3001,http://127.0.0.1:3001"
  set "NEXT_PUBLIC_APP_URL=http://localhost:3001"
  call pnpm build
  if errorlevel 1 (
    popd
    echo [LOI] Build frontend that bai!
    pause
    exit /b 1
  )
  popd
)

echo [1/2] Dang khoi dong Backend API tren cong 8001...
start "TriageFlow Backend :8001" /D "%ROOT%\backend" cmd /k ""%ROOT%\backend\.venv\Scripts\python.exe" -m uvicorn app.main:app --host 127.0.0.1 --port 8001"

timeout /t 2 /nobreak >nul

echo [2/2] Dang khoi dong Frontend Production tren cong 3001...
start "TriageFlow Frontend :3001" /D "%ROOT%\frontend" cmd /k "set PORT=3001&& set NODE_ENV=production&& set BACKEND_API_URL=http://127.0.0.1:8001&& set NEXT_PUBLIC_REALTIME_URL=ws://localhost:8001/api/v1/realtime&& set APP_ORIGIN=http://localhost:3001,http://127.0.0.1:3001&& set NEXT_PUBLIC_APP_URL=http://localhost:3001&& pnpm exec next start --hostname 0.0.0.0 --port 3001"

timeout /t 3 /nobreak >nul

echo.
echo [OK] He thong da san sang:
echo   - Frontend: http://localhost:3001
echo   - Backend:  http://127.0.0.1:8001
echo.
start "" "http://localhost:3001"

echo Nhan phim bat ky trong cua so nay de TAT ca Backend (8001) va Frontend (3001)...
pause >nul

echo.
echo Dang tat Backend va Frontend...
powershell -NoProfile -Command "foreach ($p in @(3001, 8001)) { Get-NetTCPConnection -LocalPort $p -State Listen -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue } }"
taskkill /FI "WINDOWTITLE eq TriageFlow Backend :8001*" /T /F >nul 2>&1
taskkill /FI "WINDOWTITLE eq TriageFlow Frontend :3001*" /T /F >nul 2>&1
echo Da tat xong!
timeout /t 2 /nobreak >nul
endlocal

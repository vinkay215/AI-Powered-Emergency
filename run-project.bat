@echo off
setlocal EnableExtensions

set "PROJECT_ROOT=%~dp0"

if /I "%~1"=="backend" goto run_backend
if /I "%~1"=="frontend" goto run_frontend
if /I "%~1"=="check" goto check_only

call :check_requirements
if errorlevel 1 (
  echo.
  echo [ERROR] Cannot start TriageFlow. Fix the problems above and run this file again.
  pause
  exit /b 1
)

echo Starting TriageFlow in two log windows...
start "TriageFlow Backend" "%ComSpec%" /k call "%~f0" backend
if errorlevel 1 (
  echo [ERROR] Could not open the backend window.
  pause
  exit /b 1
)

start "TriageFlow Frontend" "%ComSpec%" /k call "%~f0" frontend
if errorlevel 1 (
  echo [ERROR] Could not open the frontend window.
  pause
  exit /b 1
)

echo Backend:  http://127.0.0.1:8000 (LAN: http://192.168.1.208:8000)
echo Frontend: http://localhost:3000 (LAN: http://YOUR-PC-IP:3000)
echo Keep both log windows open. Close them to stop the project.
exit /b 0

:check_only
call :check_requirements
exit /b %errorlevel%

:check_requirements
if not exist "%PROJECT_ROOT%backend\.venv\Scripts\python.exe" (
  echo [ERROR] Backend virtual environment is missing.
  echo Create it and install backend\requirements.txt first.
  exit /b 1
)
if not exist "%PROJECT_ROOT%frontend\node_modules\.bin\next.cmd" (
  echo [ERROR] Frontend dependencies are missing.
  echo Run pnpm install in the frontend directory first.
  exit /b 1
)
where node >nul 2>&1
if errorlevel 1 (
  echo [ERROR] Node.js is not available in PATH.
  exit /b 1
)
echo [OK] Backend Python and frontend dependencies are available.
if not exist "%PROJECT_ROOT%.env" echo [WARN] .env is missing. Sessions may reset when the backend restarts.
exit /b 0

:run_backend
cd /d "%PROJECT_ROOT%backend"
if errorlevel 1 goto backend_error
if not exist ".venv\Scripts\python.exe" goto backend_error

echo [BACKEND] Applying database migrations...
call ".venv\Scripts\python.exe" -m alembic upgrade head
if errorlevel 1 (
  echo [BACKEND ERROR] Database migration failed. Backend was not started.
  exit /b 1
)

echo [BACKEND] Starting at http://0.0.0.0:8000
echo [BACKEND] LAN address: http://192.168.1.208:8000
call ".venv\Scripts\python.exe" -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
set "RUN_EXIT=%errorlevel%"
echo [BACKEND] Exited with code %RUN_EXIT%.
exit /b %RUN_EXIT%

:backend_error
echo [BACKEND ERROR] Could not enter the backend directory or find its Python environment.
exit /b 1

:run_frontend
cd /d "%PROJECT_ROOT%frontend"
if errorlevel 1 goto frontend_error
if not exist "node_modules\.bin\next.cmd" goto frontend_error

echo [FRONTEND] Starting at http://0.0.0.0:3000
echo [FRONTEND] Open from another device using your PC LAN IP, for example http://192.168.1.208:3000
call "node_modules\.bin\next.cmd" dev --webpack --hostname 0.0.0.0 --port 3000
set "RUN_EXIT=%errorlevel%"
echo [FRONTEND] Exited with code %RUN_EXIT%.
exit /b %RUN_EXIT%

:frontend_error
echo [FRONTEND ERROR] Could not enter the frontend directory or find Next.js.
exit /b 1

@echo off
setlocal EnableExtensions

set "PROJECT_ROOT=%~dp0"
cd /d "%PROJECT_ROOT%"

if /I "%~1"=="postgres" goto run_postgres
if /I "%~1"=="down" goto stop_project
if /I "%~1"=="logs" goto show_logs

call :check_requirements
if errorlevel 1 goto failed

echo Starting TriageFlow with Docker Compose...
docker compose -f compose.yaml up --build
goto finish

:run_postgres
call :check_requirements
if errorlevel 1 goto failed
if not defined POSTGRES_PASSWORD (
    for /f "usebackq tokens=1,* delims==" %%A in (".env") do if "%%A"=="POSTGRES_PASSWORD" set "POSTGRES_PASSWORD=%%B"
)
if not defined POSTGRES_PASSWORD (
    echo [ERROR] POSTGRES_PASSWORD is missing from .env.
    echo Add a password, for example: POSTGRES_PASSWORD=change-me
    goto failed
)
echo Starting TriageFlow with PostgreSQL...
docker compose -f compose.yaml -f compose.postgres.yaml up --build
goto finish

:stop_project
echo Stopping TriageFlow containers...
docker compose -f compose.yaml -f compose.postgres.yaml down
goto finish

:show_logs
docker compose -f compose.yaml -f compose.postgres.yaml logs -f
goto finish

:check_requirements
where docker >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Docker is not installed or not available in PATH.
    exit /b 1
)
docker info >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Docker Desktop is not running.
    exit /b 1
)
if not exist "%PROJECT_ROOT%.env" (
    echo [INFO] Creating .env from .env.example...
    copy /Y "%PROJECT_ROOT%.env.example" "%PROJECT_ROOT%.env" >nul
    echo [WARN] Please set SECRET_KEY in .env, then run this file again.
    exit /b 1
)
findstr /R /C:"^SECRET_KEY=$" /C:"^SECRET_KEY= *$" "%PROJECT_ROOT%.env" >nul
if not errorlevel 1 (
    echo [ERROR] SECRET_KEY is empty in .env.
    echo Generate one with: python -c "import secrets; print(secrets.token_urlsafe(48))"
    exit /b 1
)
exit /b 0

:failed
echo.
echo Project was not started. Fix the error above and try again.
pause
exit /b 1

:finish
set "RUN_EXIT=%errorlevel%"
if not "%RUN_EXIT%"=="0" pause
exit /b %RUN_EXIT%

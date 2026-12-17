@echo off
setlocal
cd /d "%~dp0"
chcp 65001 >nul

where py >nul 2>&1
if not errorlevel 1 (
    py "%~dp0scripts\view_database.py"
    goto :end
)

where python >nul 2>&1
if not errorlevel 1 (
    python "%~dp0scripts\view_database.py"
    goto :end
)

echo Khong tim thay Python. Hay cai Python hoac them Python vao PATH.

:end
echo.
pause

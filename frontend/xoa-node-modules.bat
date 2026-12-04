@echo off
setlocal

cd /d "%~dp0"

if not exist "node_modules" (
    echo Khong tim thay node_modules.
    pause
    exit /b 0
)

echo Dang xoa node_modules trong:
echo %CD%
rmdir /s /q "node_modules"

if exist "node_modules" (
    echo Xoa that bai. Hay dong cac ung dung dang su dung thu muc nay va thu lai.
    pause
    exit /b 1
)

echo Da xoa node_modules.
echo Khi can cai lai thu vien, chay: npm install
pause
endlocal

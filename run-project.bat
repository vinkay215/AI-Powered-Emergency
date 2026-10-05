@echo off
setlocal
title TriageFlow - Project Launcher
PowerShell -NoProfile -ExecutionPolicy Bypass -File "%~dp0run-project.ps1"
set "EXIT_CODE=%ERRORLEVEL%"
endlocal & exit /b %EXIT_CODE%

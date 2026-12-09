@echo off
rem Double-click to set or change the password everyone types to open Noor Dashboard.
cd /d "%~dp0"
set "NODE=node"
where node >nul 2>nul
if errorlevel 1 set "NODE=%ProgramFiles%\nodejs\node.exe"
if not "%NODE%"=="node" if not exist "%NODE%" (
  echo Node.js is not installed. Install it from https://nodejs.org first.
  pause
  exit /b 1
)
"%NODE%" set-password.js
echo.
pause

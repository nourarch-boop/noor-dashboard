@echo off
rem Double-click to start Noor Dashboard on this computer. Needs Node.js.
rem The server runs in a minimised window called "Noor Dashboard server";
rem closing that window stops the dashboard for everyone.
rem "Start-Dashboard.bat background" starts it without opening the browser (used at Windows sign-in).
cd /d "%~dp0"
set "NODE=node"
where node >nul 2>nul
if errorlevel 1 set "NODE=%ProgramFiles%\nodejs\node.exe"
if not "%NODE%"=="node" if not exist "%NODE%" (
  echo Node.js is not installed. Install it from https://nodejs.org, or open index.html instead.
  pause
  exit /b 1
)
if not exist "data\password.json" (
  echo No dashboard password is set yet. Double-click Set-Password.bat first.
  if /i not "%~1"=="background" pause
  exit /b 1
)
start "Noor Dashboard server" /min "%NODE%" server.js
if /i "%~1"=="background" exit /b 0
timeout /t 2 /nobreak >nul
start "" http://localhost:4790

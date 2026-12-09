@echo off
setlocal
where node.exe >nul 2>&1
if errorlevel 1 (
    echo Node.js is required. Install Node.js and run this file again.
    pause
    exit /b 1
)
set "BROWSER_FLAG=--open"
if /i "%~1"=="--no-browser" set "BROWSER_FLAG="
node.exe "%~dp0server.mjs" %BROWSER_FLAG%
if errorlevel 1 (
    pause
    exit /b 1
)

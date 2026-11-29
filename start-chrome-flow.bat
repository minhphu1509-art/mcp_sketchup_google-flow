@echo off
setlocal
set "ROOT_DIR=%~dp0"
set "PROFILE_DIR=%ROOT_DIR%.chrome-profile"
if not exist "%PROFILE_DIR%" mkdir "%PROFILE_DIR%"

set "CHROME_EXE="
if exist "C:\Program Files\Google\Chrome\Application\chrome.exe" set "CHROME_EXE=C:\Program Files\Google\Chrome\Application\chrome.exe"
if not defined CHROME_EXE if exist "C:\Program Files (x86)\Google\Chrome\Application\chrome.exe" set "CHROME_EXE=C:\Program Files (x86)\Google\Chrome\Application\chrome.exe"
if not defined CHROME_EXE if exist "%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe" set "CHROME_EXE=%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe"

if not defined CHROME_EXE (
  echo [ERROR] Google Chrome not found in standard installation paths.
  pause
  exit /b 1
)

start "" "%CHROME_EXE%" --remote-debugging-port=9222 --no-first-run --no-default-browser-check --user-data-dir="%PROFILE_DIR%" "https://flow.google.com"

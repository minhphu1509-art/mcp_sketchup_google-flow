@echo off
setlocal
cd /d "%~dp0"

echo ============================================================
echo   SketchUp x Google Flow Render MCP - One-Click Setup
echo ============================================================

where node >nul 2>&1
if errorlevel 1 (
  echo [ERROR] Node.js is not installed. Please install Node.js 20+ first.
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo [1/4] Installing npm dependencies...
  call npm.cmd install
  if errorlevel 1 goto :error
)

echo [2/4] Building TypeScript MCP Server...
set NODE_OPTIONS=--max-old-space-size=1024
call npm.cmd run build
if errorlevel 1 goto :error

echo [3/4] Packing SketchUp Ruby Extension (.rbz)...
call npm.cmd run pack:rbz
if errorlevel 1 goto :error

echo [4/4] Installing Extension & Generating MCP Client Config...
call npm.cmd run setup
if errorlevel 1 goto :error

echo.
echo Setup complete!
echo  - Launch Chrome CDP via: start-chrome-flow.bat
echo  - Paste MCP JSON from:   dist\mcp-client-config.json
echo  - Restart SketchUp if it was already open.
pause
exit /b 0

:error
echo [FAILED] Setup encountered an error.
pause
exit /b 1

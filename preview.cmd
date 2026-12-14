@echo off
setlocal
where node.exe >nul 2>nul
if errorlevel 1 (
  echo This preview needs Node.js. Please install Node.js or open the offline HTML instead.
  pause
  exit /b 1
)
node "%~dp0tools\preview.mjs" --open
if errorlevel 1 pause

@echo off
setlocal DisableDelayedExpansion
cd /d "%~dp0"
node import-gallery.cjs
if errorlevel 1 (
  echo Import failed. Your source files are still in gallery-inbox.
  pause
  exit /b 1
)
pause

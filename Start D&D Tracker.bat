@echo off
rem Starts the D&D 5e Tracker helper (minimized) and opens the app in your browser.
where python >nul 2>nul
if errorlevel 1 (
  echo Python was not found. Install it from the Microsoft Store or python.org, then try again.
  pause
  exit /b 1
)
start "D&D Tracker - close this window to stop" /min python "%~dp0App files\server.py"

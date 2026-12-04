@echo off
rem Makes a zip of the tracker to give to someone else (in the Share folder). Your settings and PIN are never included.
where python >nul 2>nul
if errorlevel 1 (
  echo Python was not found. Install it from the Microsoft Store or python.org, then try again.
  pause
  exit /b 1
)
python -I "%~dp0Dev tools\make_share_copy.py" "%~dp0."
pause

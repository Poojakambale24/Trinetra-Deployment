@echo off
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" (
  echo Run setup.bat first to install the model dependencies.
  pause
  exit /b 1
)
echo Open http://127.0.0.1:5500/dashboard.html#replay after the server says Ready.
.venv\Scripts\python.exe server.py --open
pause

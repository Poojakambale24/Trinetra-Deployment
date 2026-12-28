@echo off
cd /d "%~dp0"
echo Setting up Trinetra. Python 3.12 64-bit is recommended.
py -3.12 -m venv .venv
if errorlevel 1 goto failed
.venv\Scripts\python.exe -m pip install --upgrade pip
if errorlevel 1 goto failed
.venv\Scripts\python.exe -m pip install torch==2.6.0 --index-url https://download.pytorch.org/whl/cpu
if errorlevel 1 goto failed
.venv\Scripts\python.exe -m pip install -r requirements.txt
if errorlevel 1 goto failed
echo Setup complete. Run start.bat.
pause
exit /b 0
:failed
echo Setup failed. Install 64-bit Python 3.12 and check your internet connection.
pause
exit /b 1

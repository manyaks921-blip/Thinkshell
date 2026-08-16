@echo off
setlocal
cd /d "%~dp0"

echo ========================================
echo Thinkshell LMS - Backend Runner
echo ========================================
echo.
if not exist "venv" (
    echo Creating virtual environment...
    python -m venv venv
)

echo Activating virtual environment...
call "venv\Scripts\activate"

echo Installing dependencies...
pip install -r requirements.txt

echo ========================================
echo Setup complete! Starting server...
echo ========================================
echo.
python run.py
endlocal

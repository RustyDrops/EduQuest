@echo off
echo ===================================================
echo   Kyutai PocketTTS Server Setup & Start
echo ===================================================
echo.
echo This script will install the necessary text-to-speech
echo library and start the local server for EduQuest.
echo.
echo Press any key to start extraction and installation...
pause

echo.
echo [1/3] Installing Flask and SoundFile...
pip install flask flask-cors soundfile numpy

echo.
echo [2/3] Installing Kyutai PocketTTS...
echo (If this fails, ensure you have Python 3.10+ and rust compiler)
pip install pocket-tts

echo.
echo [3/3] Starting Voice Server...
echo Keep this window OPEN while using EduQuest.
echo.
python scripts/server_pocket_tts.py

pause

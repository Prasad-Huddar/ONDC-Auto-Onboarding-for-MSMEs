@echo off
echo.
echo ===============================================
echo Setting up PaddleOCR Models for Offline Use
echo ===============================================
echo.

echo Removing offline restrictions temporarily...
set HUB_OFFLINE=0
set DISABLE_MODEL_SOURCE_CHECK=False

echo Installing/updating PaddleOCR with models...
python -c "from paddleocr import PaddleOCR; print('Downloading models...'); ocr = PaddleOCR(use_angle_cls=True, lang='en', show_log=False); print('Models downloaded successfully!')"

echo.
echo Setting offline mode for future use...
set HUB_OFFLINE=1
set DISABLE_MODEL_SOURCE_CHECK=True

echo.
echo ===============================================
echo Setup Complete!
echo You can now use OCR in offline mode.
echo ===============================================
echo.

pause
@echo off
echo ============================================================
echo Installing PaddleOCR and Dependencies
echo ============================================================
echo.

echo [1/6] Upgrading pip...
python -m pip install --upgrade pip

echo.
echo [2/6] Installing NumPy...
python -m pip install numpy

echo.
echo [3/6] Installing Pillow...
python -m pip install Pillow

echo.
echo [4/6] Installing OpenCV...
python -m pip install opencv-python

echo.
echo [5/6] Installing PaddlePaddle...
python -m pip install paddlepaddle

echo.
echo [6/6] Installing PaddleOCR...
python -m pip install paddleocr

echo.
echo ============================================================
echo Testing Installation...
echo ============================================================
python python\test_paddleocr.py

echo.
echo ============================================================
echo Installation Complete!
echo ============================================================
echo.
echo Next steps:
echo 1. Refresh your browser (Ctrl + Shift + R)
echo 2. Upload your PDF in Business Documents
echo 3. Check extracted fields - they should be complete now!
echo.
pause

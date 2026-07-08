@echo off
echo ========================================
echo PaddleOCR Diagnostic and Repair Tool
echo ========================================
echo.

echo [1/5] Checking Python installation...
python --version
if %errorlevel% neq 0 (
    echo ERROR: Python not found!
    pause
    exit /b 1
)
echo OK: Python is installed
echo.

echo [2/5] Checking PaddlePaddle installation...
python -c "import paddle; print(f'PaddlePaddle version: {paddle.__version__}')" 2>nul
if %errorlevel% neq 0 (
    echo WARNING: PaddlePaddle not found or corrupted
    echo Attempting to reinstall...
    pip uninstall -y paddlepaddle paddlepaddle-gpu
    pip install paddlepaddle==2.6.0 -i https://mirror.baidu.com/pypi/simple
) else (
    echo OK: PaddlePaddle is installed
)
echo.

echo [3/5] Checking PaddleOCR installation...
python -c "from paddleocr import PaddleOCR; print('PaddleOCR is installed')" 2>nul
if %errorlevel% neq 0 (
    echo WARNING: PaddleOCR not found or corrupted
    echo Attempting to reinstall...
    pip uninstall -y paddleocr
    pip install paddleocr==2.7.0.3
) else (
    echo OK: PaddleOCR is installed
)
echo.

echo [4/5] Checking required dependencies...
python -c "import cv2; print('OpenCV OK')" 2>nul
python -c "import PIL; print('Pillow OK')" 2>nul
python -c "import numpy; print('NumPy OK')" 2>nul
echo.

echo [5/5] Running PaddleOCR test...
python python\test_paddle.py
if %errorlevel% neq 0 (
    echo.
    echo ========================================
    echo DIAGNOSTIC RESULTS
    echo ========================================
    echo PaddleOCR test FAILED
    echo.
    echo Common fixes:
    echo 1. Install Visual C++ Redistributable 2015-2022
    echo    Download from: https://aka.ms/vs/17/release/vc_redist.x64.exe
    echo.
    echo 2. Reinstall PaddlePaddle:
    echo    pip uninstall paddlepaddle paddlepaddle-gpu
    echo    pip install paddlepaddle==2.6.0
    echo.
    echo 3. Check Windows Event Viewer for DLL errors
    echo.
    echo For now, the system will use fallback OCR with sample data.
    echo ========================================
) else (
    echo.
    echo ========================================
    echo SUCCESS: PaddleOCR is working correctly!
    echo ========================================
)
echo.
pause

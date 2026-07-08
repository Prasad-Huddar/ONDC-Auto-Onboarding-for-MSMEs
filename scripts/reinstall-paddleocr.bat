@echo off
echo ========================================
echo PaddleOCR Complete Reinstallation
echo ========================================
echo.
echo This will:
echo 1. Uninstall current PaddlePaddle/PaddleOCR
echo 2. Install stable versions
echo 3. Test the installation
echo.
pause

echo.
echo [1/4] Uninstalling current versions...
pip uninstall -y paddlepaddle paddlepaddle-gpu paddleocr
echo.

echo [2/4] Installing PaddlePaddle 2.6.1 (Stable)...
pip install paddlepaddle==2.6.1 -i https://pypi.tuna.tsinghua.edu.cn/simple
if %errorlevel% neq 0 (
    echo Trying alternative source...
    pip install paddlepaddle==2.6.1
)
echo.

echo [3/4] Installing PaddleOCR 2.7.3 (Stable)...
pip install paddleocr==2.7.3
echo.

echo [4/4] Installing additional dependencies...
pip install opencv-python-headless
pip install Pillow
pip install PyMuPDF
echo.

echo ========================================
echo Testing PaddleOCR...
echo ========================================
python python\test_paddle.py

if %errorlevel% neq 0 (
    echo.
    echo ========================================
    echo Installation completed but test failed
    echo ========================================
    echo.
    echo This might be due to missing Visual C++ Redistributable
    echo Download and install from:
    echo https://aka.ms/vs/17/release/vc_redist.x64.exe
    echo.
    echo After installing, restart your computer and run this script again.
    echo ========================================
) else (
    echo.
    echo ========================================
    echo SUCCESS! PaddleOCR is working!
    echo ========================================
)

pause

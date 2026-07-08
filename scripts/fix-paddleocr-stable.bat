@echo off
echo ========================================
echo PaddleOCR Stability Fix
echo Downgrading to stable versions
echo ========================================
echo.
echo Current versions:
python -m pip show paddlepaddle paddleocr
echo.
echo Target versions:
echo - PaddlePaddle: 2.6.1 (stable, no PIR issues)
echo - PaddleOCR: 2.7.3 (stable, tested)
echo.
echo This will fix the DLL error (code 3221225477)
echo.
pause

echo.
echo [Step 1/5] Uninstalling current versions...
python -m pip uninstall -y paddlepaddle paddlepaddle-gpu paddleocr paddlex
echo Done.
echo.

echo [Step 2/5] Installing PaddlePaddle 2.6.1...
python -m pip install paddlepaddle==2.6.1
if errorlevel 1 (
    echo Failed to install from default source, trying mirror...
    python -m pip install paddlepaddle==2.6.1 -i https://pypi.tuna.tsinghua.edu.cn/simple
)
echo Done.
echo.

echo [Step 3/5] Installing PaddleOCR 2.7.3...
python -m pip install paddleocr==2.7.3
echo Done.
echo.

echo [Step 4/5] Installing required dependencies...
python -m pip install opencv-python-headless
python -m pip install Pillow
python -m pip install PyMuPDF
python -m pip install "numpy<2.0.0"
echo Done.
echo.

echo [Step 5/5] Testing PaddleOCR...
echo.
python python\test_paddle.py

if errorlevel 1 (
    echo.
    echo ========================================
    echo Test failed - Additional steps needed
    echo ========================================
    echo.
    echo The installation completed but PaddleOCR test failed.
    echo This is usually due to missing Visual C++ Redistributable.
    echo.
    echo Please:
    echo 1. Download VC++ Redistributable from:
    echo    https://aka.ms/vs/17/release/vc_redist.x64.exe
    echo.
    echo 2. Install it
    echo.
    echo 3. Restart your computer
    echo.
    echo 4. Run this script again
    echo.
    echo ========================================
) else (
    echo.
    echo ========================================
    echo SUCCESS! PaddleOCR is now working!
    echo ========================================
    echo.
    echo Installed versions:
    python -m pip show paddlepaddle paddleocr
    echo.
    echo You can now use PaddleOCR for document processing.
    echo ========================================
)

echo.
pause

@echo off
echo ========================================
echo  PaddleOCR Setup for ONDC Auto-OnBoarder
echo ========================================
echo.

cd python

echo [1/5] Checking Python installation...
python --version
if %errorlevel% neq 0 (
    echo ERROR: Python is not installed or not in PATH
    echo Please install Python 3.8+ from https://www.python.org/
    pause
    exit /b 1
)
echo ✓ Python found
echo.

echo [2/5] Creating virtual environment...
if exist venv (
    echo Virtual environment already exists, skipping...
) else (
    python -m venv venv
    echo ✓ Virtual environment created
)
echo.

echo [3/5] Activating virtual environment...
call venv\Scripts\activate.bat
echo ✓ Virtual environment activated
echo.

echo [4/5] Installing PaddleOCR and dependencies...
echo This may take 5-10 minutes...
echo.

pip install --upgrade pip
pip install paddleocr==2.7.0 paddlepaddle==2.6.2 --no-deps
pip install numpy==1.26.4 Pillow==10.1.0 attrdict beautifulsoup4 cython fire fonttools imgaug lmdb lxml opencv-python==4.6.0.66 opencv-contrib-python==4.6.0.66 openpyxl pdf2docx premailer pyclipper python-docx rapidfuzz scikit-image shapely tqdm visualdl scipy==1.15.3 matplotlib==3.10.9 pandas==2.3.3 PyMuPDF>=1.23.0

if %errorlevel% neq 0 (
    echo.
    echo ERROR: Failed to install dependencies
    echo Please check your internet connection and try again
    pause
    exit /b 1
)

echo.
echo ✓ All dependencies installed successfully
echo.

echo [5/5] Testing PaddleOCR installation...
python -c "from paddleocr import PaddleOCR; print('✓ PaddleOCR imported successfully')"
if %errorlevel% neq 0 (
    echo ERROR: PaddleOCR test failed
    pause
    exit /b 1
)

echo.
echo ========================================
echo  ✓ PaddleOCR Setup Complete!
echo ========================================
echo.
echo PaddleOCR is now ready to use.
echo The system will automatically use PaddleOCR for document processing.
echo.
echo To manually activate the environment later:
echo   cd python
echo   venv\Scripts\activate
echo.

cd ..
pause

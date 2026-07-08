#!/bin/bash

echo "========================================"
echo "ONDC AI Services - Quick Setup"
echo "========================================"
echo ""
echo "This script will install Python AI dependencies:"
echo "- YOLOv8 (ultralytics) for product detection"
echo "- PaddleOCR for text extraction"
echo "- HuggingFace Transformers for NLP"
echo "- PyTorch for deep learning"
echo ""
read -p "Press Enter to continue..."

echo ""
echo "[1/4] Checking Python installation..."
python3 --version || python --version
if [ $? -ne 0 ]; then
    echo "ERROR: Python is not installed"
    echo "Please install Python 3.8+ from https://www.python.org/downloads/"
    exit 1
fi

echo ""
echo "[2/4] Upgrading pip..."
python3 -m pip install --upgrade pip || python -m pip install --upgrade pip

echo ""
echo "[3/4] Installing AI dependencies..."
echo "This may take 5-10 minutes depending on your internet connection..."
cd python
python3 -m pip install -r requirements.txt || python -m pip install -r requirements.txt

if [ $? -ne 0 ]; then
    echo ""
    echo "WARNING: Some packages failed to install"
    echo "Trying to install core packages individually..."
    
    echo "Installing YOLOv8..."
    python3 -m pip install ultralytics opencv-python pillow numpy || python -m pip install ultralytics opencv-python pillow numpy
    
    echo "Installing PaddleOCR..."
    python3 -m pip install paddleocr paddlepaddle || python -m pip install paddleocr paddlepaddle
    
    echo "Installing HuggingFace..."
    python3 -m pip install transformers torch torchvision || python -m pip install transformers torch torchvision
fi

echo ""
echo "[4/4] Verifying installation..."
python3 setup.py || python setup.py

echo ""
echo "========================================"
echo "Setup Complete!"
echo "========================================"
echo ""
echo "Next steps:"
echo "1. Restart your Node.js server (npm run dev)"
echo "2. Go to Product Catalog page"
echo "3. Upload product images and descriptions"
echo "4. Watch AI analyze your products!"
echo ""
echo "For detailed guide, see: SETUP_AI_SERVICES.md"
echo ""

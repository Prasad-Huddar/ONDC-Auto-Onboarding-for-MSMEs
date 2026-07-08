#!/bin/bash

echo ""
echo "==============================================="
echo "Setting up PaddleOCR Models for Offline Use"
echo "==============================================="
echo ""

echo "Removing offline restrictions temporarily..."
unset HUB_OFFLINE
unset DISABLE_MODEL_SOURCE_CHECK

echo "Installing/updating PaddleOCR with models..."
python3 -c "
from paddleocr import PaddleOCR
print('Downloading models...')
ocr = PaddleOCR(use_angle_cls=True, lang='en', show_log=False)
print('Models downloaded successfully!')
"

echo ""
echo "Setting offline mode for future use..."
export HUB_OFFLINE=1
export DISABLE_MODEL_SOURCE_CHECK=True

echo ""
echo "==============================================="
echo "Setup Complete!"
echo "You can now use OCR in offline mode."
echo "==============================================="
echo ""
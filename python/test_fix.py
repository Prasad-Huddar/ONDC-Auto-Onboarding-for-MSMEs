#!/usr/bin/env python3
"""Test script to verify the PaddleOCR fix"""

import sys
import os

# Add the current directory to Python path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

# Import the BusinessDocumentOCR class
from paddle_ocr import BusinessDocumentOCR

print("Testing BusinessDocumentOCR initialization...")
try:
    ocr_service = BusinessDocumentOCR()
    print("✅ BusinessDocumentOCR initialized successfully!")
    print("✅ PaddleOCR show_log fix is working correctly!")
except Exception as e:
    print(f"❌ Initialization failed: {e}")
    import traceback
    traceback.print_exc()
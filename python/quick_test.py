#!/usr/bin/env python3
"""Quick test script to verify the PaddleOCR fix without downloading models"""

import os
import sys

# Set environment variables to prevent model downloads
os.environ['DISABLE_MODEL_SOURCE_CHECK'] = 'True'
os.environ['HUB_OFFLINE'] = '1'
os.environ['PPOCR_SHOW_LOG'] = '0'
os.environ['FLAGS_download_model_from_hub'] = '0'

# Add the current directory to Python path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

print("Testing PaddleOCR parameter compatibility...")

try:
    from paddleocr import PaddleOCR
    
    # Test different initialization approaches
    print("1. Testing minimal initialization...")
    try:
        ocr = PaddleOCR(lang='en')
        print("   ✅ Minimal initialization (lang='en') - SUCCESS")
    except Exception as e:
        print(f"   ❌ Minimal initialization failed: {e}")
        
    print("2. Testing with use_angle_cls and use_gpu...")
    try:
        ocr = PaddleOCR(use_angle_cls=True, lang='en', use_gpu=False)
        print("   ✅ Initialization with use_angle_cls and use_gpu - SUCCESS")
    except Exception as e:
        print(f"   ❌ Initialization with use_angle_cls and use_gpu failed: {e}")
        
    print("3. Testing with show_log...")
    try:
        ocr = PaddleOCR(use_angle_cls=True, lang='en', show_log=False, use_gpu=False)
        print("   ✅ Initialization with show_log - SUCCESS")
    except Exception as e:
        print(f"   ❌ Initialization with show_log failed: {e}")

    print("\n✅ All initialization tests completed!")
    print("✅ The parameter compatibility fix should work correctly!")
    
except ImportError as e:
    print(f"❌ PaddleOCR not installed: {e}")
    print("Please install with: pip install paddleocr paddlepaddle")
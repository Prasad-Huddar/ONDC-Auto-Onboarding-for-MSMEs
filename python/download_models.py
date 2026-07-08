#!/usr/bin/env python3
"""
Script to pre-download PaddleOCR models for offline use
Run this script to download all required models before using OCR in offline mode
"""

import os
import sys
from paddleocr import PaddleOCR

def download_models():
    """Download all required PaddleOCR models"""
    print("📦 Downloading PaddleOCR models for offline use...")
    print("This may take several minutes depending on your internet connection.")
    
    try:
        # Set environment to allow downloads
        os.environ.pop('HUB_OFFLINE', None)  # Remove offline restriction temporarily
        os.environ.pop('DISABLE_MODEL_SOURCE_CHECK', None)
        
        # Initialize PaddleOCR - this will trigger model downloads
        print("\n🔄 Initializing PaddleOCR (this will download required models)...")
        ocr = PaddleOCR(lang='en')
        
        print("✅ Models downloaded successfully!")
        print("💡 You can now use OCR in offline mode.")
        
        return True
        
    except Exception as e:
        print(f"❌ Error downloading models: {e}")
        print("💡 Try installing with: pip install paddlepaddle paddleocr --force-reinstall")
        return False

def main():
    print("="*60)
    print("PaddleOCR Model Downloader")
    print("Pre-download models for offline OCR processing")
    print("="*60)
    
    success = download_models()
    
    if success:
        print("\n🎉 Model download completed!")
        print("\n📝 You can now run OCR in offline mode.")
        print("📝 If you encounter issues, make sure to set:")
        print("   HUB_OFFLINE=1 and DISABLE_MODEL_SOURCE_CHECK=True")
    else:
        print("\n❌ Model download failed!")
        print("💡 Please check your internet connection and try again.")
        print("💡 Or install with: pip install paddlepaddle paddleocr --force-reinstall")
    
    return 0 if success else 1

if __name__ == '__main__':
    sys.exit(main())
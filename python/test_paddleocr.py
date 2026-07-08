#!/usr/bin/env python3
"""
Quick test script to verify PaddleOCR installation and functionality
"""

import sys
import json

def test_imports():
    """Test if all required packages are installed"""
    print("🔍 Testing Python dependencies...")
    
    try:
        import paddleocr
        print("✅ PaddleOCR installed")
    except ImportError as e:
        print(f"❌ PaddleOCR not installed: {e}")
        return False
    
    try:
        import cv2
        print("✅ OpenCV installed")
    except ImportError as e:
        print(f"❌ OpenCV not installed: {e}")
        return False
    
    try:
        import numpy
        print("✅ NumPy installed")
    except ImportError as e:
        print(f"❌ NumPy not installed: {e}")
        return False
    
    try:
        from PIL import Image
        print("✅ Pillow installed")
    except ImportError as e:
        print(f"❌ Pillow not installed: {e}")
        return False
    
    return True

def test_paddleocr():
    """Test PaddleOCR initialization"""
    print("\n🔍 Testing PaddleOCR initialization...")
    
    try:
        from paddleocr import PaddleOCR
        try:
            # Try initializing without show_log for newer versions
            ocr = PaddleOCR(
                use_angle_cls=True,
                lang='en',
                use_gpu=False
            )
        except TypeError:
            # Fall back to older version with show_log
            ocr = PaddleOCR(
                use_angle_cls=True,
                lang='en',
                use_gpu=False,
                show_log=False
            )
        print("✅ PaddleOCR initialized successfully")
        return True
    except Exception as e:
        print(f"❌ PaddleOCR initialization failed: {e}")
        return False

def main():
    print("=" * 60)
    print("PaddleOCR Installation Test")
    print("=" * 60)
    
    # Test imports
    if not test_imports():
        print("\n❌ Some dependencies are missing!")
        print("\n📝 To install dependencies, run:")
        print("   pip install -r requirements.txt")
        sys.exit(1)
    
    # Test PaddleOCR
    if not test_paddleocr():
        print("\n❌ PaddleOCR initialization failed!")
        print("\n📝 Try reinstalling:")
        print("   pip install paddleocr paddlepaddle --force-reinstall")
        sys.exit(1)
    
    print("\n" + "=" * 60)
    print("✅ All tests passed! PaddleOCR is ready to use.")
    print("=" * 60)
    print("\n📝 Next steps:")
    print("   1. Upload a PDF in the Business Documents page")
    print("   2. Check extracted fields in the UI")
    print("   3. If fields are incomplete, check terminal logs")
    
    return 0

if __name__ == '__main__':
    sys.exit(main())

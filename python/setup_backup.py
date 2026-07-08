#!/usr/bin/env python3
"""
Quick setup script for AI services
Checks dependencies and downloads required models
"""

import sys
import subprocess
import os
from pathlib import Path

def print_header(text):
    print("\n" + "="*60)
    print(f"  {text}")
    print("="*60 + "\n")

def check_python_version():
    """Check if Python version is 3.8+"""
    print_header("Checking Python Version")
    
    version = sys.version_info
    print(f"Python version: {version.major}.{version.minor}.{version.micro}")
    
    if version.major < 3 or (version.major == 3 and version.minor < 8):
        print("❌ Python 3.8+ is required")
        return False
    
    print("✅ Python version OK")
    return True

def install_dependencies():
    """Install Python dependencies"""
    print_header("Installing Dependencies")
    
    requirements_file = Path(__file__).parent / "requirements.txt"
    
    if not requirements_file.exists():
        print("❌ requirements.txt not found")
        return False
    
    try:
        print("Installing packages from requirements.txt...")
        subprocess.check_call([
            sys.executable, "-m", "pip", "install", "-r", str(requirements_file)
        ])
        print("✅ Dependencies installed successfully")
        return True
    except subprocess.CalledProcessError as e:
        print(f"❌ Failed to install dependencies: {e}")
        return False

def download_models():
    """Download required AI models"""
    print_header("Downloading AI Models")
    
    models_downloaded = []
    
    # Download YOLOv8 model
    try:
        print("Downloading YOLOv8 model...")
        from ultralytics import YOLO
        model = YOLO('yolov8n.pt')  # This will auto-download
        print("✅ YOLOv8 model downloaded")
        models_downloaded.append("YOLOv8")
    except Exception as e:
        print(f"⚠️  YOLOv8 download failed: {e}")
    
    # Test PaddleOCR
    try:
        print("Testing PaddleOCR...")
        from paddleocr import PaddleOCR
        try:
            # Try initializing without show_log for newer versions
            ocr = PaddleOCR(use_angle_cls=True, lang='en')
        except TypeError:
            # Fall back to older version with show_log
            ocr = PaddleOCR(use_angle_cls=True, lang='en', show_log=False)
        print("✅ PaddleOCR initialized")
        models_downloaded.append("PaddleOCR")
    except Exception as e:
        print(f"⚠️  PaddleOCR test failed: {e}")
    
    # Test HuggingFace Transformers
    try:
        print("Testing HuggingFace Transformers...")
        from transformers import pipeline
        print("✅ HuggingFace Transformers ready")
        models_downloaded.append("HuggingFace")
    except Exception as e:
        print(f"⚠️  HuggingFace test failed: {e}")
    
    return len(models_downloaded) > 0

def create_directories():
    """Create necessary directories"""
    print_header("Creating Directories")
    
    base_dir = Path(__file__).parent.parent
    dirs_to_create = [
        base_dir / "temp",
        base_dir / "models",
        base_dir / "models" / "huggingface",
    ]
    
    for dir_path in dirs_to_create:
        dir_path.mkdir(parents=True, exist_ok=True)
        print(f"✅ Created: {dir_path}")
    
    return True

def test_services():
    """Test if all services are working"""
    print_header("Testing Services")
    
    all_tests_passed = True
    
    # Test PaddleOCR
    try:
        print("Testing PaddleOCR script...")
        result = subprocess.run(
            [sys.executable, str(Path(__file__).parent / "paddle_ocr.py"), "--help"],
            capture_output=True,
            timeout=10
        )
        if result.returncode == 0:
            print("✅ PaddleOCR script OK")
        else:
            print("⚠️  PaddleOCR script has issues")
            all_tests_passed = False
    except Exception as e:
        print(f"⚠️  PaddleOCR script test failed: {e}")
        all_tests_passed = False
    
    # Test YOLOv8
    try:
        print("Testing YOLOv8 script...")
        result = subprocess.run(
            [sys.executable, str(Path(__file__).parent / "yolo_detect.py"), "--help"],
            capture_output=True,
            timeout=10
        )
        if result.returncode == 0:
            print("✅ YOLOv8 script OK")
        else:
            print("⚠️  YOLOv8 script has issues")
            all_tests_passed = False
    except Exception as e:
        print(f"⚠️  YOLOv8 script test failed: {e}")
        all_tests_passed = False
    
    # Test HuggingFace
    try:
        print("Testing HuggingFace script...")
        result = subprocess.run(
            [sys.executable, str(Path(__file__).parent / "huggingface_nlp.py"), "--help"],
            capture_output=True,
            timeout=10
        )
        if result.returncode == 0:
            print("✅ HuggingFace script OK")
        else:
            print("⚠️  HuggingFace script has issues")
            all_tests_passed = False
    except Exception as e:
        print(f"⚠️  HuggingFace script test failed: {e}")
        all_tests_passed = False
    
    return all_tests_passed

def print_summary(results):
    """Print setup summary"""
    print_header("Setup Summary")
    
    for step, success in results.items():
        status = "✅" if success else "❌"
        print(f"{status} {step}")
    
    all_success = all(results.values())
    
    if all_success:
        print("\n🎉 All setup steps completed successfully!")
        print("\nNext steps:")
        print("1. Update your .env file with PYTHON_PATH")
        print("2. Run database migrations (see AI_IMPLEMENTATION_GUIDE.md)")
        print("3. Start your Node.js server: npm run dev")
        print("4. Test the API endpoints")
    else:
        print("\n⚠️  Some setup steps failed. Please check the errors above.")
        print("Refer to AI_IMPLEMENTATION_GUIDE.md for troubleshooting.")

def main():
    """Main setup function"""
    print_header("AI Services Setup")
    print("This script will set up PaddleOCR, YOLOv8, and HuggingFace NLP")
    
    results = {}
    
    # Check Python version
    results["Python Version Check"] = check_python_version()
    if not results["Python Version Check"]:
        print("\n❌ Setup cannot continue with incompatible Python version")
        return 1
    
    # Install dependencies
    results["Install Dependencies"] = install_dependencies()
    
    # Create directories
    results["Create Directories"] = create_directories()
    
    # Download models
    results["Download Models"] = download_models()
    
    # Test services
    results["Test Services"] = test_services()
    
    # Print summary
    print_summary(results)
    
    return 0 if all(results.values()) else 1

if __name__ == "__main__":
    try:
        sys.exit(main())
    except KeyboardInterrupt:
        print("\n\n⚠️  Setup interrupted by user")
        sys.exit(1)
    except Exception as e:
        print(f"\n\n❌ Unexpected error: {e}")
        sys.exit(1)

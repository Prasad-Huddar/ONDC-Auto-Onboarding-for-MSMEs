#!/usr/bin/env python3
import subprocess
import sys

def run_command(command):
    print(f"Executing: {' '.join(command)}")
    try:
        subprocess.check_call(command)
        return True
    except subprocess.CalledProcessError as e:
        print(f"Error executing command: {e}")
        return False

def main():
    print("🚀 Downloading AI Models for Document Analysis...")
    
    # 1. Download spaCy English model
    print("\n📦 Downloading spaCy model (en_core_web_sm)...")
    if not run_command([sys.executable, "-m", "spacy", "download", "en_core_web_sm"]):
        print("⚠️ Failed to download spaCy model. NER might be limited.")
    
    # 2. Pre-verify Transformers (optional, they download on first use)
    # We could pre-cache them here if needed
    
    print("\n✅ Setup complete!")

if __name__ == "__main__":
    main()

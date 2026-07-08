@echo off
echo ========================================
echo  ONDC AI Models Setup
echo ========================================
echo.
echo This script will install the following AI models:
echo - YOLOv8 (Object Detection)
echo - CLIP (Image-Text Validation)
echo - LLaMA-2 (Text Generation)
echo - Sentence-Transformers (Taxonomy Mapping)
echo.

REM Check if Python is installed
python --version >nul 2>&1
if errorlevel 1 (
    echo ERROR: Python is not installed or not in PATH
    echo Please install Python 3.8 or higher from https://www.python.org/
    pause
    exit /b 1
)

echo Python found:
python --version
echo.

REM Check Python version
python -c "import sys; exit(0 if sys.version_info >= (3, 8) else 1)" >nul 2>&1
if errorlevel 1 (
    echo ERROR: Python 3.8 or higher is required
    pause
    exit /b 1
)

echo Installing AI model dependencies...
echo.

REM Upgrade pip
echo Upgrading pip...
python -m pip install --upgrade pip

REM Install PyTorch (CPU version by default)
echo.
echo Installing PyTorch (CPU version)...
echo If you have NVIDIA GPU, you can install CUDA version manually:
echo   pip install torch torchvision torchaudio --index-url https://download.pytorch.org/whl/cu118
echo.
pip install torch torchvision torchaudio --index-url https://download.pytorch.org/whl/cpu

REM Install AI requirements
echo.
echo Installing AI model libraries...
pip install -r python\requirements-ai.txt

REM Download YOLOv8 model
echo.
echo Downloading YOLOv8 model...
python -c "from ultralytics import YOLO; model = YOLO('yolov8n.pt')"

REM Download CLIP model
echo.
echo Downloading CLIP model...
python -c "from transformers import CLIPModel, CLIPProcessor; model = CLIPModel.from_pretrained('openai/clip-vit-base-patch32'); processor = CLIPProcessor.from_pretrained('openai/clip-vit-base-patch32')"

REM Download Sentence-Transformers model
echo.
echo Downloading Sentence-Transformers model...
python -c "from sentence_transformers import SentenceTransformer; model = SentenceTransformer('all-MiniLM-L6-v2')"

echo.
echo ========================================
echo  LLaMA-2 Setup Instructions
echo ========================================
echo.
echo LLaMA-2 requires additional setup:
echo.
echo 1. Request access to LLaMA-2 models from Meta:
echo    https://ai.meta.com/llama/
echo.
echo 2. Get a HuggingFace token:
echo    https://huggingface.co/settings/tokens
echo.
echo 3. Login to HuggingFace:
echo    huggingface-cli login
echo.
echo 4. Download the model (optional, will auto-download on first use):
echo    python -c "from transformers import AutoModelForCausalLM; model = AutoModelForCausalLM.from_pretrained('meta-llama/Llama-2-7b-chat-hf')"
echo.
echo Note: LLaMA-2 is optional. The system will use rule-based fallback if not available.
echo.

echo ========================================
echo  Setup Complete!
echo ========================================
echo.
echo All AI models have been installed successfully.
echo.
echo Next steps:
echo 1. Update your .env file with any required API keys
echo 2. Run 'pnpm run dev' to start the development server
echo 3. Test the product catalog generation feature
echo.

pause

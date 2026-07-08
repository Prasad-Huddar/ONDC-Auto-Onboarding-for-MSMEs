# 🚀 Open Source AI Stack Setup Guide

You have requested to replace the cloud-based AI (GPT-4) with a fully open-source, local AI stack using LLaMA-2, YOLOv8, and CLIP.

## ✅ Implementation Status

1.  **Node.js Bridge Created**: `server/services/pythonAIService.ts`
    *   Bridges your backend to Python scripts.
    *   Handles image inputs and text outputs.

2.  **Product Route Updated**: `server/routes/products.ts`
    *   **Primary**: Python AI (YOLOv8 + LLaMA-2)
    *   **Fallback**: GPT-4 Vision (if Python fails)
    *   **Last Resort**: TensorFlow.js

3.  **Python Scripts Ready**:
    *   `python/yolo_detect.py`: Object detection & CLIP validation
    *   `python/llama2_service.py`: Text generation
    *   `python/ondc_catalog_generator.py`: JSON structuring

## 🛠️ Required Setup (Realism Check)

For this "Realistic" implementation to work, you **MUST** install the Python dependencies. The system will automatically fall back to GPT-4 if these are missing.

### 1. Install Python Requirements

Run this command in your terminal:

```bash
cd python
pip install -r requirements.txt
```

*Note: This might require ~2-3GB of downloads for PyTorch, Transformers, and YOLO models.*

### 2. Download Models (Optional but Recommended)

The scripts will try to download models on the first run, but you can pre-download them:

```bash
# YOLOv8 model (Small and fast)
wget https://github.com/ultralytics/assets/releases/download/v0.0.0/yolov8n.pt -O python/yolov8n.pt
```

## 🔄 How It Works Now

1.  **Image Upload**: Passed to `yolo_detect.py`
    *   **YOLOv8**: Detects objects (e.g., "laptop", "bottle")
    *   **CLIP**: Validates if image matches description (Consistency Score)

2.  **Text Processing**: Passed to `llama2_service.py`
    *   **LLaMA-2/Mistral**: Generates professional title, description, and attributes.
    *   **Sentence-Transformers**: Maps to ONDC taxonomy (e.g., "nic2004:26401")

3.  **Result Integration**:
    *   Node.js receives JSON from Python.
    *   Merges with user input (User description still takes priority if valid).
    *   Generates final ONDC catalog.

## ⚠️ Performance Note

Running LLaMA-2 locally requires significant RAM (8GB+ recommended) and optional GPU. If your local machine is slow, the system defaults to smaller models (`flan-t5`) or falls back to GPT-4 Vision ensure responsiveness.

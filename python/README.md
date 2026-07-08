# Python AI Services

This directory contains Python scripts for advanced AI processing using PaddleOCR, YOLOv8, and HuggingFace Transformers.

## 📁 Files

- `paddle_ocr.py` - PaddleOCR document processing script
- `yolo_detect.py` - YOLOv8 object detection script
- `huggingface_nlp.py` - HuggingFace NLP processing script
- `requirements.txt` - Python dependencies
- `setup.py` - Automated setup script
- `README.md` - This file

## 🚀 Quick Setup

### Option 1: Automated Setup (Recommended)

```bash
# Run the setup script
python setup.py
```

This will:
- ✅ Check Python version
- ✅ Install all dependencies
- ✅ Download required models
- ✅ Create necessary directories
- ✅ Test all services

### Option 2: Manual Setup

```bash
# Create virtual environment (recommended)
python -m venv venv

# Activate virtual environment
# Windows:
venv\Scripts\activate
# Linux/Mac:
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Download YOLOv8 model
python -c "from ultralytics import YOLO; YOLO('yolov8n.pt')"

# Test installations
python -c "import paddleocr; print('PaddleOCR OK')"
python -c "from ultralytics import YOLO; print('YOLOv8 OK')"
python -c "import transformers; print('HuggingFace OK')"
```

## 📦 Dependencies

### Core Libraries
- **PaddleOCR** (2.7.0+) - Advanced OCR
- **Ultralytics** (8.0.0+) - YOLOv8 object detection
- **Transformers** (4.30.0+) - HuggingFace NLP models
- **PyTorch** (2.0.0+) - Deep learning framework
- **OpenCV** (4.5.0+) - Computer vision

### Optional
- **paddlepaddle-gpu** - GPU acceleration for PaddleOCR
- **CUDA** - GPU support for PyTorch

## 🔧 Usage

### PaddleOCR

```bash
# Basic usage
python paddle_ocr.py image.jpg

# With options
python paddle_ocr.py image.jpg \
  --lang en,hi \
  --use_angle_cls true \
  --use_gpu false
```

**Options:**
- `--lang` - Language(s): `en`, `hi`, or `en,hi`
- `--use_angle_cls` - Enable text angle classification
- `--use_gpu` - Use GPU acceleration
- `--preprocess` - Enable image preprocessing

**Output:** JSON lines with text, confidence, and bounding boxes

### YOLOv8

```bash
# Basic usage
python yolo_detect.py image.jpg

# With options
python yolo_detect.py image.jpg \
  --model yolov8n.pt \
  --conf 0.25 \
  --iou 0.45 \
  --max-det 50
```

**Options:**
- `--model` - Model path (yolov8n/s/m/l/x.pt)
- `--conf` - Confidence threshold (0-1)
- `--iou` - IoU threshold for NMS
- `--max-det` - Maximum detections
- `--save-viz` - Save visualization

**Output:** JSON lines with class, confidence, and bounding boxes

### HuggingFace NLP

```bash
# Create params file
echo '{"task": "ner", "text": "GSTIN: 29ABCDE1234F1Z5"}' > params.json

# Run NLP task
python huggingface_nlp.py --params params.json
```

**Supported Tasks:**
- `ner` - Named Entity Recognition
- `zero-shot-classification` - Document classification
- `text-generation` - Generate text
- `summarization` - Summarize text
- `translation` - Translate text
- `question-answering` - Answer questions
- `sentiment-analysis` - Analyze sentiment

**Output:** JSON with task-specific results

## 🎯 Integration with Node.js

These scripts are called from Node.js services:

```typescript
// Example: Call PaddleOCR from Node.js
import { spawn } from 'child_process';

const pythonProcess = spawn('python', [
  'python/paddle_ocr.py',
  imagePath,
  '--lang', 'en,hi'
]);

pythonProcess.stdout.on('data', (data) => {
  const result = JSON.parse(data.toString());
  console.log('OCR Result:', result);
});
```

## 🐛 Troubleshooting

### Import Errors

```bash
# Ensure virtual environment is activated
venv\Scripts\activate  # Windows
source venv/bin/activate  # Linux/Mac

# Reinstall dependencies
pip install -r requirements.txt --force-reinstall
```

### Model Download Fails

```bash
# Set proxy if needed
export HTTP_PROXY=http://proxy:port
export HTTPS_PROXY=http://proxy:port

# Download manually
python -c "from ultralytics import YOLO; YOLO('yolov8n.pt')"
```

### GPU Not Detected

```bash
# Install GPU versions
pip install paddlepaddle-gpu
pip install torch torchvision --index-url https://download.pytorch.org/whl/cu118

# Verify CUDA
python -c "import torch; print(torch.cuda.is_available())"
```

### Out of Memory

```bash
# Use smaller models
# YOLOv8: yolov8n.pt (smallest)
# Reduce batch size in scripts
# Close other applications
```

## 📊 Performance Tips

### For Best Speed
1. Use GPU if available
2. Use smaller models (yolov8n, distilbert)
3. Enable model caching
4. Batch process multiple items

### For Best Accuracy
1. Use larger models (yolov8x, bert-large)
2. Enable preprocessing
3. Adjust confidence thresholds
4. Fine-tune models on your data

## 🔒 Security

- Scripts validate input paths
- No arbitrary code execution
- Sandboxed in virtual environment
- All outputs are JSON (safe to parse)

## 📈 Monitoring

Check script logs in `../temp/` directory:
- `paddle_ocr_*.log`
- `yolo_detect_*.log`
- `huggingface_nlp_*.log`

## 🆘 Support

For issues:
1. Check this README
2. Review `../AI_IMPLEMENTATION_GUIDE.md`
3. Enable debug mode: `--verbose` flag
4. Check Python version: `python --version`
5. Verify dependencies: `pip list`

## 📚 Resources

- [PaddleOCR Docs](https://github.com/PaddlePaddle/PaddleOCR)
- [YOLOv8 Docs](https://docs.ultralytics.com/)
- [HuggingFace Docs](https://huggingface.co/docs/transformers)
- [PyTorch Docs](https://pytorch.org/docs/)

---

**Last Updated**: January 9, 2026  
**Python Version**: 3.8+  
**Status**: Production Ready

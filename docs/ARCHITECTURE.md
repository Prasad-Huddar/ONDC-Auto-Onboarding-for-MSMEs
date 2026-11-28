# ONDC Product Catalog AI - System Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│                         USER INPUT                                       │
│                                                                          │
│  ┌──────────────┐                    ┌──────────────┐                  │
│  │ Product Image│                    │  Description │                  │
│  │   (Buffer)   │                    │    (Text)    │                  │
│  └──────┬───────┘                    └──────┬───────┘                  │
│         │                                    │                          │
└─────────┼────────────────────────────────────┼──────────────────────────┘
          │                                    │
          ▼                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│              UNIFIED PRODUCT CATALOG SERVICE                             │
│                 (unifiedProductCatalogService.ts)                        │
└─────────────────────────────────────────────────────────────────────────┘
          │
          ├──────────────────┬──────────────────┬──────────────────┐
          ▼                  ▼                  ▼                  ▼
┌─────────────────┐ ┌─────────────────┐ ┌─────────────────┐ ┌─────────────────┐
│  STEP 1:        │ │  STEP 2:        │ │  STEP 3:        │ │  STEP 4:        │
│  Image Analysis │ │  Image          │ │  Metadata       │ │  Taxonomy       │
│                 │ │  Validation     │ │  Generation     │ │  Mapping        │
└─────────────────┘ └─────────────────┘ └─────────────────┘ └─────────────────┘
          │                  │                  │                  │
          ▼                  ▼                  ▼                  ▼
┌─────────────────┐ ┌─────────────────┐ ┌─────────────────┐ ┌─────────────────┐
│ YOLOv11 / SigLIP│ │ Cloud & SigLIP  │ │ ONDC Metadata   │ │ NIC-2004 / HSN  │
│ (Detection/BBox)│ │ (Open-Vocab AI) │ │ & Color KMeans  │ │ Taxonomy Engine │
└─────────────────┘ └─────────────────┘ └─────────────────┘ └─────────────────┘
          │                  │                  │                  │
          └──────────────────┴──────────────────┴──────────────────┘
                                      │
                                      ▼
          ┌────────────────────────────────────────────────────────┐
          │              STEP 5: ONDC Catalog Generation           │
          │                                                        │
          │  • Combine all AI results                             │
          │  • Calculate confidence scores                        │
          │  • Generate HSN codes                                 │
          │  • Estimate specifications                            │
          │  • Create ONDC-compliant JSON                         │
          └────────────────────────────────────────────────────────┘
                                      │
                                      ▼
          ┌────────────────────────────────────────────────────────┐
          │              STEP 6: Database Storage                  │
          │                                                        │
          │  • Save to PostgreSQL                                 │
          │  • Store metadata                                     │
          │  • Track processing methods                           │
          └────────────────────────────────────────────────────────┘
                                      │
                                      ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                         OUTPUT                                           │
│                                                                          │
│  {                                                                       │
│    "id": "uuid",                                                         │
│    "name": "Premium Wireless Headphones",                               │
│    "description": "High-quality wireless headphones...",                │
│    "category": "Electronics & Appliances",                              │
│    "subcategory": "Audio",                                              │
│    "taxonomy_code": "nic2004:26401",                                    │
│    "hsn_code": "8517",                                                  │
│    "price": 999,                                                        │
│    "mrp": 1199,                                                         │
│    "metadata": {                                                        │
│      "ai_generated": true,                                              │
│      "confidence_score": 0.85,                                          │
│      "processing_methods": [                                            │
│        "YOLOv8",                                                        │
│        "CLIP Validation",                                               │
│        "LLaMA-2",                                                       │
│        "Sentence-Transformers"                                          │
│      ],                                                                 │
│      "image_validation": {                                              │
│        "is_valid": true,                                                │
│        "similarity": 0.78,                                              │
│        "recommendation": "accept"                                       │
│      }                                                                  │
│    }                                                                    │
│  }                                                                      │
└─────────────────────────────────────────────────────────────────────────┘
```

## 4-Tier Product Vision Engine Hierarchy

1. **YOLOv11 (Optional Local Python)**: `python/product_detect.py` (`yolo11s.pt` + `yolo11s-cls.pt` + OpenCV K-Means colors)
2. **Cloud Vision (Optional API Key)**: `Gemini 3.5 Flash-Lite` → `OpenAI GPT-4o-mini`
3. **Open-Vocabulary SigLIP ONNX (Built-in Node Zero-Key Engine)**: `Xenova/siglip-base-patch16-224` (`q8`) with precomputed `server/data/retailSiglipEmbeddings.json` (109+ Indian retail categories) + `sharp` foreground bounding boxes (~180 ms/image, ~244 MB RSS)
4. **TensorFlow.js Last-Resort Fallback**: `@tensorflow-models/coco-ssd` + `@tensorflow-models/mobilenet` (direct GCS CDN) + `sharp` K-Means palette extraction

## Data Flow

```
┌─────────────────────────────────────────────────────────────────────────┐
│                         DATA FLOW                                        │
└─────────────────────────────────────────────────────────────────────────┘

Input:
  Image Buffer + Text Description
         │
         ▼
  ┌─────────────┐
  │   YOLOv8    │ → Detected Objects, Categories, Attributes
  └─────────────┘
         │
         ▼
  ┌─────────────┐
  │    CLIP     │ → Similarity Score, Quality Flags, Recommendation
  └─────────────┘
         │
         ▼
  ┌─────────────┐
  │  LLaMA-2    │ → Title, Description, Attributes, Features, Keywords
  └─────────────┘
         │
         ▼
  ┌─────────────┐
  │  Sentence   │ → Category, Subcategory, Taxonomy Code, Confidence
  │ Transformers│
  └─────────────┘
         │
         ▼
  ┌─────────────┐
  │   Combine   │ → ONDC Product Catalog
  │   Results   │
  └─────────────┘
         │
         ▼
  ┌─────────────┐
  │  Database   │ → Stored Product
  └─────────────┘
```

## Technology Stack

```
┌─────────────────────────────────────────────────────────────────────────┐
│                      TECHNOLOGY STACK                                    │
└─────────────────────────────────────────────────────────────────────────┘

Backend (Node.js/TypeScript):
  • Express.js - API server
  • PostgreSQL - Database
  • Multer - File uploads
  • Sharp - Image processing

AI/ML (Python):
  • PyTorch - Deep learning framework
  • Transformers - HuggingFace models
  • Sentence-Transformers - Semantic similarity
  • Ultralytics - YOLOv8
  • Pillow - Image processing

Models:
  • YOLOv8n - Object detection
  • CLIP (openai/clip-vit-base-patch32) - Image-text validation
  • LLaMA-2 (meta-llama/Llama-2-7b-chat-hf) - Text generation
  • all-MiniLM-L6-v2 - Sentence embeddings

Integration:
  • Child Process (spawn) - Python script execution
  • JSON - Data exchange format
  • File System - Temporary file storage
```

## Confidence Scoring

```
┌─────────────────────────────────────────────────────────────────────────┐
│                    CONFIDENCE CALCULATION                                │
└─────────────────────────────────────────────────────────────────────────┘

Overall Confidence = Weighted Average of:

  ┌─────────────────────┐
  │ Metadata Confidence │ × 40%
  │   (LLaMA-2)        │
  └─────────────────────┘
           +
  ┌─────────────────────┐
  │ Taxonomy Confidence │ × 30%
  │(Sentence-Transform) │
  └─────────────────────┘
           +
  ┌─────────────────────┐
  │ Image Validation    │ × 30%
  │   (CLIP)           │
  └─────────────────────┘
           =
  ┌─────────────────────┐
  │ Overall Confidence  │
  │    (0.0 - 1.0)     │
  └─────────────────────┘

Thresholds:
  • 0.8 - 1.0: Excellent
  • 0.6 - 0.8: Good
  • 0.4 - 0.6: Moderate
  • 0.0 - 0.4: Low (review recommended)
```

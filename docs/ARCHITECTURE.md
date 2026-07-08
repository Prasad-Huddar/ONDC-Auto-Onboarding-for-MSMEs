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
│  YOLOv8 Service │ │  CLIP Service   │ │ LLaMA-2 Service │ │ Sentence-Trans  │
│  (Primary)      │ │  (Validation)   │ │  (Primary)      │ │ Service         │
│                 │ │                 │ │                 │ │  (Primary)      │
│  ┌───────────┐  │ │  ┌───────────┐  │ │  ┌───────────┐  │ │  ┌───────────┐  │
│  │  YOLOv8   │  │ │  │   CLIP    │  │ │  │  LLaMA-2  │  │ │  │ Sentence  │  │
│  │  Python   │  │ │  │  Python   │  │ │  │  Python   │  │ │  │Transform  │  │
│  │  Script   │  │ │  │  Script   │  │ │  │  Script   │  │ │  │  Python   │  │
│  └───────────┘  │ │  └───────────┘  │ │  └───────────┘  │ │  └───────────┘  │
│                 │ │                 │ │                 │ │                 │
│  Detects:       │ │  Validates:     │ │  Generates:     │ │  Maps to:       │
│  • Objects      │ │  • Similarity   │ │  • Title        │ │  • Category     │
│  • Categories   │ │  • Quality      │ │  • Description  │ │  • Subcategory  │
│  • Attributes   │ │  • Consistency  │ │  • Attributes   │ │  • Taxonomy Code│
│  • Colors       │ │  • Flags        │ │  • Features     │ │  • Confidence   │
│                 │ │                 │ │  • Keywords     │ │                 │
│  ↓ Fallback     │ │  ↓ Fallback     │ │  ↓ Fallback     │ │  ↓ Fallback     │
│  Basic Analysis │ │  Skip           │ │  Rule-based     │ │  Keyword-based  │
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

## Backup Strategy Flow

```
┌─────────────────────────────────────────────────────────────────────────┐
│                    BACKUP STRATEGY FLOW                                  │
└─────────────────────────────────────────────────────────────────────────┘

Image Analysis:
┌──────────┐    Success?    ┌──────────┐
│ YOLOv8   │───────Yes─────▶│ Continue │
│ (Primary)│                └──────────┘
└──────────┘
     │
     No
     ▼
┌──────────┐    Success?    ┌──────────┐
│  Basic   │───────Yes─────▶│ Continue │
│ Analysis │                └──────────┘
│ (Backup) │
└──────────┘

Image Validation:
┌──────────┐    Success?    ┌──────────┐
│   CLIP   │───────Yes─────▶│ Validate │
│(Primary) │                └──────────┘
└──────────┘
     │
     No
     ▼
┌──────────┐
│   Skip   │
│Validation│
│ (Backup) │
└──────────┘

Text Generation:
┌──────────┐    Success?    ┌──────────┐
│ LLaMA-2  │───────Yes─────▶│ Use AI   │
│(Primary) │                │ Metadata │
└──────────┘                └──────────┘
     │
     No
     ▼
┌──────────┐    Success?    ┌──────────┐
│Rule-based│───────Yes─────▶│ Use      │
│Extraction│                │ Extracted│
│ (Backup) │                │ Metadata │
└──────────┘                └──────────┘

Taxonomy Mapping:
┌──────────┐    Success?    ┌──────────┐
│Sentence  │───────Yes─────▶│ Use      │
│Transform │                │ Semantic │
│(Primary) │                │ Mapping  │
└──────────┘                └──────────┘
     │
     No
     ▼
┌──────────┐    Success?    ┌──────────┐
│ Keyword  │───────Yes─────▶│ Use      │
│  Based   │                │ Keyword  │
│ (Backup) │                │ Mapping  │
└──────────┘                └──────────┘
```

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

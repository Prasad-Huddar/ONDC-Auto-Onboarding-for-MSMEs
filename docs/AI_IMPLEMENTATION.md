# ONDC Product Catalog AI Implementation

## Overview

This implementation provides a comprehensive, production-ready AI system for generating ONDC-compliant product catalogs with multiple backup strategies.

## Architecture

### 1. Image Processing (Multi-Strategy with Backups)

#### Primary: YOLOv8
- **Purpose**: State-of-the-art object detection
- **Advantages**: 
  - Real-time processing
  - High accuracy
  - Better small object detection
  - Multi-scale detection
- **Fallback**: Basic image analysis

#### Validation: CLIP (OpenAI)
- **Purpose**: Image-text consistency validation
- **Advantages**:
  - Zero-shot classification
  - Image-text similarity scoring
  - Quality assessment
- **Features**:
  - Reject mismatched images
  - Flag low-quality images
  - Provide confidence scores

### 2. Text Generation

#### Primary: LLaMA-2 (Meta)
- **Purpose**: Product metadata generation
- **Advantages**:
  - High-quality text generation
  - Context-aware understanding
  - Open-source and free
- **Generates**:
  - Product titles
  - Detailed descriptions
  - Product attributes
  - Features and keywords
  - Specifications
- **Fallback**: Rule-based extraction

### 3. Taxonomy Mapping

#### Primary: Sentence-Transformers
- **Purpose**: ONDC category mapping
- **Advantages**:
  - Semantic similarity matching
  - State-of-the-art accuracy
  - Fast inference
  - Supports 100+ languages
- **Fallback**: Keyword-based matching

## Services

### 1. `clipService.ts`
- Image-text consistency validation
- Zero-shot image classification
- Quality assessment (blur, darkness)
- Recommendation system (accept/review/reject)

### 2. `llama2Service.ts`
- Product metadata generation
- Title and description generation
- Attribute extraction
- Automatic fallback to rule-based generation

### 3. `sentenceTransformerService.ts`
- Semantic taxonomy mapping
- ONDC category classification
- Confidence scoring
- Alternative category suggestions

### 4. `unifiedProductCatalogService.ts`
- Orchestrates all AI services
- Manages backup strategies
- Generates ONDC-compliant catalogs
- Database integration

## Python Scripts

### 1. `clip_analysis.py`
```bash
python python/clip_analysis.py \
  --image path/to/image.jpg \
  --text "Product description" \
  --labels "electronics,clothing,food"
```

### 2. `llama2_generation.py`
```bash
python python/llama2_generation.py \
  --prompt "Generate product listing for: smartphone" \
  --model meta-llama/Llama-2-7b-chat-hf \
  --max-tokens 1000
```

### 3. `sentence_transformer.py`
```bash
python python/sentence_transformer.py \
  --text "Product description" \
  --categories '[{"category":"Electronics","description":"..."}]' \
  --top-k 3
```

## Setup Instructions

### 1. Install Dependencies

#### Windows:
```bash
.\setup-new-ai-models.bat
```

#### Manual Installation:
```bash
# Install Python dependencies
pip install -r python/requirements-ai.txt

# Install PyTorch (CPU)
pip install torch torchvision torchaudio --index-url https://download.pytorch.org/whl/cpu

# Or PyTorch (CUDA 11.8) for GPU support
pip install torch torchvision torchaudio --index-url https://download.pytorch.org/whl/cu118
```

### 2. Install Node.js Dependencies
```bash
pnpm install
```

### 3. Configure Environment Variables

Add to `.env`:
```env
# Python path (optional, defaults to 'python')
PYTHON_PATH=python

# Model paths (optional, will auto-download)
LLAMA2_MODEL_PATH=meta-llama/Llama-2-7b-chat-hf
SENTENCE_TRANSFORMER_MODEL=all-MiniLM-L6-v2

# HuggingFace token (required for LLaMA-2)
HUGGINGFACE_TOKEN=your_token_here
```

### 4. LLaMA-2 Setup (Optional)

LLaMA-2 is optional. The system will use rule-based fallback if not available.

To use LLaMA-2:

1. Request access: https://ai.meta.com/llama/
2. Get HuggingFace token: https://huggingface.co/settings/tokens
3. Login to HuggingFace:
   ```bash
   huggingface-cli login
   ```

## Usage

### Generate Product Catalog

```typescript
import { unifiedProductCatalogService } from './services/unifiedProductCatalogService';

const result = await unifiedProductCatalogService.generateProductCatalog({
  imageBuffer: productImageBuffer,
  rawDescription: "Premium wireless headphones with noise cancellation",
  imageName: "headphones.jpg",
  userId: "user123"
});

if (result.success) {
  console.log('Product:', result.product);
  console.log('Confidence:', result.product.metadata.confidence_score);
  console.log('Processing methods:', result.product.metadata.processing_methods);
}
```

### Validate Image-Text Consistency

```typescript
import { clipService } from './services/clipService';

const validation = await clipService.validateImageTextConsistency(
  imageBuffer,
  "Blue wireless headphones",
  ["headphones", "electronics", "audio"]
);

console.log('Valid:', validation.validation.isValid);
console.log('Similarity:', validation.validation.similarity);
console.log('Recommendation:', validation.validation.recommendation);
```

### Generate Product Description

```typescript
import { llama2Service } from './services/llama2Service';

const metadata = await llama2Service.generateProductMetadata(
  "Wireless headphones, Bluetooth 5.0, 30-hour battery",
  imageAnalysis
);

console.log('Title:', metadata.metadata.title);
console.log('Description:', metadata.metadata.description);
```

### Map to ONDC Taxonomy

```typescript
import { sentenceTransformerService } from './services/sentenceTransformerService';

const mapping = await sentenceTransformerService.mapToTaxonomy(
  "Premium wireless headphones with active noise cancellation",
  "Sony WH-1000XM5",
  imageAnalysis
);

console.log('Category:', mapping.mapping.category);
console.log('Subcategory:', mapping.mapping.subcategory);
console.log('Confidence:', mapping.mapping.confidence);
```

## Backup Strategies

### Image Processing
1. **YOLOv8** (Primary) → Object detection
2. **Basic Analysis** (Backup) → Color extraction, simple classification

### Image Validation
1. **CLIP** (Primary) → Image-text similarity
2. **Skip validation** (Backup) → Accept all images

### Text Generation
1. **LLaMA-2** (Primary) → AI-generated metadata
2. **Rule-based** (Backup) → Regex extraction and templates

### Taxonomy Mapping
1. **Sentence-Transformers** (Primary) → Semantic similarity
2. **Keyword-based** (Backup) → Pattern matching

## ONDC Compliance

The generated product catalogs are fully ONDC-compliant and include:

- ✅ Product ID (UUID)
- ✅ Name and Description
- ✅ Category and Subcategory
- ✅ Taxonomy Code (NIC 2004)
- ✅ HSN Code
- ✅ Price and MRP
- ✅ Currency (INR)
- ✅ SKU
- ✅ Weight and Dimensions
- ✅ Images
- ✅ Attributes
- ✅ Features
- ✅ Keywords
- ✅ Specifications
- ✅ Metadata (AI-generated, confidence scores, processing methods)

## Performance

### Processing Times (Approximate)

- **YOLOv8**: 200-500ms per image
- **CLIP**: 300-600ms per validation
- **LLaMA-2**: 2-5s per generation (CPU), 500ms-1s (GPU)
- **Sentence-Transformers**: 100-300ms per mapping
- **Total**: 3-7s per product (CPU), 1-3s (GPU)

### Optimization Tips

1. **Use GPU**: Install CUDA-enabled PyTorch for 5-10x speedup
2. **Batch Processing**: Use batch methods for multiple products
3. **Model Caching**: Models are loaded once and reused
4. **Quantization**: Use 8-bit quantization for LLaMA-2 to reduce memory

## Troubleshooting

### Python not found
```bash
# Windows: Add Python to PATH
# Or set in .env:
PYTHON_PATH=C:\Python311\python.exe
```

### CUDA out of memory
```bash
# Use CPU version or reduce batch size
# Or use 8-bit quantization for LLaMA-2
```

### Model download fails
```bash
# Check internet connection
# Or manually download models and set paths in .env
```

### LLaMA-2 access denied
```bash
# Request access from Meta
# Login to HuggingFace with token
huggingface-cli login
```

## Removed Components

The following TensorFlow-based components have been removed:

- ❌ `@tensorflow/tfjs`
- ❌ `@tensorflow/tfjs-node`
- ❌ `@tensorflow/tfjs-backend-cpu`
- ❌ `@tensorflow-models/coco-ssd`
- ❌ `@tensorflow-models/mobilenet`
- ❌ `tensorflowJSService.ts`
- ❌ `computerVisionService.ts` (TensorFlow-based)

These have been replaced with superior Python-based alternatives.

## Benefits of New Implementation

### 1. Better Accuracy
- YOLOv8 > COCO-SSD for object detection
- CLIP provides image-text validation
- LLaMA-2 generates human-like descriptions
- Sentence-Transformers provides semantic understanding

### 2. Open Source
- All models are open-source and free
- No API costs (except optional OpenAI for advanced features)
- Can be self-hosted

### 3. Production Ready
- Comprehensive error handling
- Automatic fallbacks
- Confidence scoring
- Quality validation

### 4. ONDC Compliant
- Generates complete ONDC-compliant catalogs
- Proper taxonomy mapping
- HSN code assignment
- All required fields

### 5. Extensible
- Easy to add new models
- Modular architecture
- Clear separation of concerns

## Future Enhancements

- [ ] Fine-tune models on ONDC product data
- [ ] Add multi-language support
- [ ] Implement product image generation
- [ ] Add batch processing API
- [ ] Implement model versioning
- [ ] Add A/B testing for different models
- [ ] Implement caching for common products
- [ ] Add analytics dashboard

## License

This implementation uses the following open-source models:

- **YOLOv8**: AGPL-3.0
- **CLIP**: MIT
- **LLaMA-2**: Custom Meta License (commercial use allowed)
- **Sentence-Transformers**: Apache 2.0

## Support

For issues or questions:
1. Check the troubleshooting section
2. Review the Python script logs
3. Check the service logs in the console
4. Ensure all dependencies are installed correctly

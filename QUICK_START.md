# Quick Start Guide - New AI Services

## Installation

### 1. Run Setup Script (Windows)
```bash
.\setup-new-ai-models.bat
```

### 2. Manual Installation
```bash
# Install PyTorch (CPU)
pip install torch torchvision torchaudio --index-url https://download.pytorch.org/whl/cpu

# Install AI dependencies
pip install -r python/requirements-ai.txt

# Install Node.js dependencies
pnpm install
```

## Usage Examples

### 1. Generate Product Catalog (Unified Service)

```typescript
import { unifiedProductCatalogService } from './server/services/unifiedProductCatalogService';

// Generate ONDC-compliant product catalog
const result = await unifiedProductCatalogService.generateProductCatalog({
  imageBuffer: productImageBuffer,
  rawDescription: "Premium wireless headphones with active noise cancellation, 30-hour battery life",
  imageName: "headphones.jpg",
  userId: "user123"
});

if (result.success) {
  console.log('Product generated:', result.product);
  console.log('Confidence:', result.product.metadata.confidence_score);
  console.log('Methods used:', result.product.metadata.processing_methods);
  
  if (result.warnings) {
    console.log('Warnings:', result.warnings);
  }
}
```

### 2. Validate Image-Text Consistency (CLIP)

```typescript
import { clipService } from './server/services/clipService';

const validation = await clipService.validateImageTextConsistency(
  imageBuffer,
  "Blue wireless headphones with noise cancellation",
  ["headphones", "electronics", "audio", "wireless"]
);

if (validation.success) {
  const v = validation.validation;
  console.log('Valid:', v.isValid);
  console.log('Similarity:', v.similarity);
  console.log('Recommendation:', v.recommendation);
  console.log('Flags:', v.flags);
  
  if (v.recommendation === 'reject') {
    console.log('Reason:', v.reason);
  }
}
```

### 3. Generate Product Metadata (LLaMA-2)

```typescript
import { llama2Service } from './server/services/llama2Service';

const result = await llama2Service.generateProductMetadata(
  "Wireless headphones, Bluetooth 5.0, 30-hour battery, noise cancellation",
  imageAnalysis,  // Optional
  "Electronics"   // Optional
);

if (result.success) {
  const meta = result.metadata;
  console.log('Title:', meta.title);
  console.log('Description:', meta.description);
  console.log('Attributes:', meta.attributes);
  console.log('Features:', meta.features);
  console.log('Keywords:', meta.keywords);
}
```

### 4. Map to ONDC Taxonomy (Sentence-Transformers)

```typescript
import { sentenceTransformerService } from './server/services/sentenceTransformerService';

const result = await sentenceTransformerService.mapToTaxonomy(
  "Premium wireless headphones with active noise cancellation and 30-hour battery life",
  "Sony WH-1000XM5",
  imageAnalysis  // Optional
);

if (result.success) {
  const mapping = result.mapping;
  console.log('Category:', mapping.category);
  console.log('Subcategory:', mapping.subcategory);
  console.log('Taxonomy Code:', mapping.taxonomyCode);
  console.log('Confidence:', mapping.confidence);
  
  if (mapping.alternativeMappings) {
    console.log('Alternatives:', mapping.alternativeMappings);
  }
}
```

## API Endpoints

### Generate Product Catalog
```http
POST /api/products/generate
Content-Type: multipart/form-data

images: [File, File, ...]  (min 10 images)
description: "Product 1 - Description - Rs 999\nProduct 2 - Description - Rs 1499"
```

**Response:**
```json
{
  "success": true,
  "products": [
    {
      "id": "uuid",
      "name": "Product Name",
      "description": "Detailed description",
      "category": "Electronics & Appliances",
      "subcategory": "Audio",
      "taxonomy_code": "nic2004:26401",
      "hsn_code": "8517",
      "price": 999,
      "mrp": 1199,
      "metadata": {
        "ai_generated": true,
        "confidence_score": 0.85,
        "processing_methods": ["YOLOv8", "CLIP Validation", "LLaMA-2", "Sentence-Transformers"],
        "image_validation": {
          "is_valid": true,
          "similarity": 0.78,
          "recommendation": "accept"
        }
      }
    }
  ]
}
```

## Testing

### Test CLIP Validation
```bash
python python/clip_analysis.py \
  --image test.jpg \
  --text "Blue wireless headphones" \
  --labels "headphones,electronics,audio"
```

### Test LLaMA-2 Generation
```bash
python python/llama2_generation.py \
  --prompt "Generate product listing for: wireless headphones" \
  --max-tokens 500
```

### Test Sentence-Transformers Mapping
```bash
python python/sentence_transformer.py \
  --text "Premium wireless headphones" \
  --categories '[{"category":"Electronics","description":"Electronics and appliances"}]'
```

## Environment Variables

```env
# Python path (optional)
PYTHON_PATH=python

# Model paths (optional, will auto-download)
LLAMA2_MODEL_PATH=meta-llama/Llama-2-7b-chat-hf
SENTENCE_TRANSFORMER_MODEL=all-MiniLM-L6-v2

# HuggingFace token (optional, for LLaMA-2)
HUGGINGFACE_TOKEN=your_token_here
```

## Common Issues

### 1. Python not found
```bash
# Set in .env
PYTHON_PATH=C:\Python311\python.exe
```

### 2. Model download fails
- Check internet connection
- Models will auto-download on first use
- Can take 5-10 minutes for first run

### 3. LLaMA-2 not working
- It's optional! System will use rule-based fallback
- To enable: Request access from Meta and login to HuggingFace

### 4. CUDA errors
- Use CPU version (default)
- Or install CUDA-enabled PyTorch

## Performance Tips

### 1. Use GPU (if available)
```bash
# Install CUDA version
pip install torch torchvision torchaudio --index-url https://download.pytorch.org/whl/cu118
```

### 2. Batch Processing
```typescript
// Process multiple products at once
const results = await unifiedProductCatalogService.batchGenerateCatalogs([
  { imageBuffer: img1, rawDescription: desc1 },
  { imageBuffer: img2, rawDescription: desc2 },
  // ...
]);
```

### 3. Model Caching
- Models are loaded once and reused
- First request is slower (model loading)
- Subsequent requests are faster

## Monitoring

### Check Processing Methods
```typescript
const result = await unifiedProductCatalogService.generateProductCatalog({...});

// See which AI services were used
console.log('Methods:', result.product.metadata.processing_methods);
// Example: ["YOLOv8", "CLIP Validation", "LLaMA-2", "Sentence-Transformers"]
```

### Check Confidence Scores
```typescript
// Overall confidence
console.log('Confidence:', result.product.metadata.confidence_score);

// Image validation
console.log('Image similarity:', result.product.metadata.image_validation.similarity);
```

### Check Warnings
```typescript
if (result.warnings) {
  console.log('Warnings:', result.warnings);
  // Example: ["Image-text similarity is low, please review"]
}
```

## Support

For issues:
1. Check `AI_IMPLEMENTATION.md` for detailed documentation
2. Check `IMPLEMENTATION_SUMMARY.md` for overview
3. Review Python script logs for errors
4. Ensure all dependencies are installed

## Next Steps

1. ✅ Install dependencies
2. ✅ Configure environment variables
3. ✅ Test with sample images
4. ✅ Review generated products
5. ✅ Adjust confidence thresholds if needed
6. ✅ Deploy to production

Enjoy your new AI-powered product catalog system! 🚀

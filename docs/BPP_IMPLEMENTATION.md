# ONDC BPP Implementation - Complete Guide

## Overview
This implementation provides a **production-ready ONDC Seller App (BPP)** with:
- ✅ All mandatory ONDC APIs
- ✅ Compliance validation with LightGBM
- ✅ Auto-generation from business data
- ✅ Automated testing with Newman
- ✅ Certification readiness

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    ONDC AUTO-ONBOARDER                       │
└─────────────────────────────────────────────────────────────┘
                            │
        ┌───────────────────┼───────────────────┐
        │                   │                   │
        ▼                   ▼                   ▼
┌──────────────┐    ┌──────────────┐    ┌──────────────┐
│   Business   │    │   Product    │    │  Compliance  │
│   Profile    │    │   Catalog    │    │  Validation  │
│  Extraction  │    │  Generation  │    │              │
└──────┬───────┘    └──────┬───────┘    └──────┬───────┘
       │                   │                   │
       └───────────────────┼───────────────────┘
                           │
                           ▼
               ┌───────────────────────┐
               │  BPP Auto-Generation  │
               │  Service              │
               └───────────┬───────────┘
                           │
        ┌──────────────────┼──────────────────┐
        │                  │                  │
        ▼                  ▼                  ▼
┌──────────────┐   ┌──────────────┐   ┌──────────────┐
│ BPP Config   │   │ BPP Catalog  │   │ BPP Backend  │
│ (JSON)       │   │ (JSON)       │   │ (FastAPI)    │
└──────────────┘   └──────────────┘   └──────┬───────┘
                                              │
                                              ▼
                                    ┌──────────────────┐
                                    │  ONDC Network    │
                                    │  Integration     │
                                    └──────────────────┘
```

## Components Created

### 1. BPP Backend (`python/bpp_server.py`)
**FastAPI-based ONDC Seller App**

**Endpoints:**
- `POST /search` - Product search
- `POST /select` - Item selection with quote
- `POST /init` - Order initialization
- `POST /confirm` - Order confirmation
- `POST /status` - Order status
- `POST /track` - Order tracking
- `POST /cancel` - Order cancellation
- `POST /update` - Order updates
- `POST /rating` - Product rating
- `POST /support` - Customer support

**Features:**
- ✅ ONDC-compliant request/response
- ✅ Auto-loads config from `bpp_config.json`
- ✅ Auto-loads catalog from `bpp_catalog.json`
- ✅ Context management
- ✅ Quote calculation
- ✅ Order state management
- ✅ OpenAPI documentation at `/api/docs`

### 2. Compliance Validator (`python/compliance_validator.py`)
**JSON Schema + LightGBM Validation**

**Features:**
- ✅ JSON Schema validation
- ✅ Mandatory field checks
- ✅ Format validation (GSTIN, PAN, IFSC, etc.)
- ✅ LightGBM risk prediction
- ✅ Automatic fix suggestions
- ✅ Compliance scoring (0-100)

**Validation Types:**
- `business_profile` - Business information
- `product` - Product data
- `catalog` - ONDC catalog
- `bpp_config` - BPP configuration
- `search` - Search requests

### 3. BPP Auto-Generation Service (`server/services/bppAutoGenerationService.ts`)
**Automatic BPP Setup**

**Methods:**
- `generateBPPConfig()` - Generate BPP configuration
- `generateBPPCatalog()` - Generate product catalog
- `validateBPPConfig()` - Validate configuration
- `validateBPPCatalog()` - Validate catalog
- `generateCompleteBPP()` - Complete BPP generation

**Auto-generates:**
- ✅ BPP ID and URI
- ✅ Provider information
- ✅ Location details
- ✅ Product categories
- ✅ Fulfillment options
- ✅ Contact information
- ✅ ONDC-compliant catalog

## Setup Instructions

### 1. Install Python Dependencies

```bash
pip install fastapi uvicorn pydantic jsonschema lightgbm numpy scikit-learn
```

### 2. Start BPP Backend

```bash
# Start the FastAPI server
python python/bpp_server.py

# Server will run on http://localhost:5555
# API docs available at http://localhost:5555/api/docs
```

### 3. Generate BPP Configuration

```typescript
import { bppAutoGenerationService } from './server/services/bppAutoGenerationService';
import { getPool } from './server/db';

// Get business profile and products from database
const pool = getPool();
const businessResult = await pool.query(
  'SELECT * FROM business_profiles WHERE user_id = $1',
  [userId]
);
const productsResult = await pool.query(
  'SELECT * FROM products WHERE user_id = $1',
  [userId]
);

const businessProfile = businessResult.rows[0];
const products = productsResult.rows;

// Generate complete BPP
const result = await bppAutoGenerationService.generateCompleteBPP(
  businessProfile,
  products
);

console.log('BPP Config:', result.config);
console.log('BPP Catalog:', result.catalog);
console.log('Config Validation:', result.configValidation);
console.log('Catalog Validation:', result.catalogValidation);
console.log('Certification Ready:', result.certificationReady);
```

### 4. Test BPP APIs

```bash
# Test search endpoint
curl -X POST http://localhost:5555/search \
  -H "Content-Type: application/json" \
  -d '{
    "context": {
      "domain": "ONDC:RET10",
      "action": "search",
      "bap_id": "buyer-app.com",
      "bap_uri": "https://buyer-app.com",
      "transaction_id": "123",
      "message_id": "456",
      "timestamp": "2024-01-01T00:00:00Z"
    },
    "message": {
      "intent": {
        "item": {
          "descriptor": {
            "name": "shirt"
          }
        }
      }
    }
  }'
```

## Compliance Validation

### Business Profile Validation

```python
from compliance_validator import validate_ondc_payload

business_data = {
    "business_name": "My Store",
    "gstin": "29ABCDE1234F1Z5",
    "pan": "ABCDE1234F",
    "email": "store@example.com",
    "phone": "+91-9876543210",
    "registered_address": "123 Main St, Bangalore",
    "bank_account_number": "1234567890",
    "bank_ifsc": "SBIN0001234"
}

result = validate_ondc_payload(business_data, "business_profile")

print(f"Compliant: {result['compliant']}")
print(f"Score: {result['score']}/100")
print(f"Errors: {result['errors']}")
print(f"Suggestions: {result['suggestions']}")
print(f"Risk: {result['risk_assessment']}")
```

### Catalog Validation

```python
catalog_data = {
    "bpp/providers": [{
        "id": "P1",
        "descriptor": {"name": "My Store"},
        "items": [{
            "id": "I1",
            "descriptor": {"name": "Product 1"},
            "price": {"currency": "INR", "value": "100"},
            "category_id": "CAT1"
        }]
    }]
}

result = validate_ondc_payload(catalog_data, "catalog")
```

## Automated Testing with Newman

### 1. Create Postman Collection

Create `postman/ondc_bpp_tests.json`:

```json
{
  "info": {
    "name": "ONDC BPP API Tests",
    "schema": "https://schema.getpostman.com/json/collection/v2.1.0/collection.json"
  },
  "item": [
    {
      "name": "Search API",
      "request": {
        "method": "POST",
        "header": [{"key": "Content-Type", "value": "application/json"}],
        "url": "{{base_url}}/search",
        "body": {
          "mode": "raw",
          "raw": "{\n  \"context\": {\n    \"domain\": \"ONDC:RET10\",\n    \"action\": \"search\",\n    \"bap_id\": \"test-bap.com\",\n    \"bap_uri\": \"https://test-bap.com\",\n    \"transaction_id\": \"{{$guid}}\",\n    \"message_id\": \"{{$guid}}\",\n    \"timestamp\": \"{{$isoTimestamp}}\"\n  },\n  \"message\": {\n    \"intent\": {}\n  }\n}"
        }
      },
      "event": [
        {
          "listen": "test",
          "script": {
            "exec": [
              "pm.test(\"Status code is 200\", function () {",
              "    pm.response.to.have.status(200);",
              "});",
              "",
              "pm.test(\"Response has context\", function () {",
              "    var jsonData = pm.response.json();",
              "    pm.expect(jsonData).to.have.property('context');",
              "});",
              "",
              "pm.test(\"Response has catalog\", function () {",
              "    var jsonData = pm.response.json();",
              "    pm.expect(jsonData.message).to.have.property('catalog');",
              "});"
            ]
          }
        }
      ]
    }
  ],
  "variable": [
    {
      "key": "base_url",
      "value": "http://localhost:5555"
    }
  ]
}
```

### 2. Run Tests with Newman

```bash
# Install Newman
npm install -g newman

# Run tests
newman run postman/ondc_bpp_tests.json

# Run with HTML report
newman run postman/ondc_bpp_tests.json \
  --reporters cli,html \
  --reporter-html-export newman-report.html
```

## Integration with Node.js Backend

### Create BPP Route

```typescript
// server/routes/bpp.ts
import { Router } from 'express';
import { bppAutoGenerationService } from '../services/bppAutoGenerationService';
import { getPool } from '../db';

const router = Router();

router.post('/generate', async (req, res) => {
  try {
    const userId = req.headers['x-user-id'] as string;
    const pool = getPool();
    
    // Get business profile
    const businessResult = await pool.query(
      'SELECT * FROM business_profiles WHERE user_id = $1',
      [userId]
    );
    
    // Get products
    const productsResult = await pool.query(
      'SELECT * FROM products WHERE user_id = $1',
      [userId]
    );
    
    if (businessResult.rows.length === 0) {
      return res.status(404).json({ error: 'Business profile not found' });
    }
    
    if (productsResult.rows.length === 0) {
      return res.status(400).json({ error: 'No products found. Please add products first.' });
    }
    
    // Generate BPP
    const result = await bppAutoGenerationService.generateCompleteBPP(
      businessResult.rows[0],
      productsResult.rows
    );
    
    // Save to database
    await pool.query(
      `INSERT INTO bpp_configurations (
        id, user_id, bpp_id, bpp_uri, domain, config_json, catalog_json, 
        status, compliance_score
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      ON CONFLICT (user_id) DO UPDATE SET
        bpp_id = $3, bpp_uri = $4, domain = $5, config_json = $6,
        catalog_json = $7, status = $8, compliance_score = $9,
        updated_at = CURRENT_TIMESTAMP`,
      [
        `bpp-${userId}`,
        userId,
        result.config.bpp_id,
        result.config.bpp_uri,
        result.config.domain,
        JSON.stringify(result.config),
        JSON.stringify(result.catalog),
        result.certificationReady ? 'ready' : 'draft',
        Math.min(result.configValidation.score, result.catalogValidation.score)
      ]
    );
    
    res.json({
      success: true,
      ...result
    });
    
  } catch (error: any) {
    console.error('BPP generation error:', error);
    res.status(500).json({ error: error.message });
  }
});

router.get('/config', async (req, res) => {
  try {
    const userId = req.headers['x-user-id'] as string;
    const pool = getPool();
    
    const result = await pool.query(
      'SELECT * FROM bpp_configurations WHERE user_id = $1',
      [userId]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'BPP configuration not found' });
    }
    
    res.json(result.rows[0]);
    
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
```

### Register Route

```typescript
// server/index.ts
import bppRouter from './routes/bpp';

app.use('/api/bpp', bppRouter);
```

## Certification Readiness Checklist

### Configuration Requirements
- ✅ Valid BPP ID (domain format)
- ✅ Valid BPP URI (HTTPS)
- ✅ ONDC domain specified
- ✅ Provider information complete
- ✅ Location details with GPS
- ✅ Contact information
- ✅ Fulfillment types defined

### Catalog Requirements
- ✅ All products have unique IDs
- ✅ Product names and descriptions
- ✅ Valid prices (currency + value)
- ✅ Category IDs mapped to ONDC taxonomy
- ✅ Images (recommended)
- ✅ Stock availability
- ✅ HSN codes (for tax)

### API Requirements
- ✅ All mandatory endpoints implemented
- ✅ Proper ONDC context in all responses
- ✅ Schema-compliant payloads
- ✅ Error handling
- ✅ Response time < 3 seconds

### Compliance Score
- ✅ Config score ≥ 80/100
- ✅ Catalog score ≥ 80/100
- ✅ No critical errors
- ✅ All mandatory fields present
- ✅ Valid formats (GSTIN, PAN, IFSC)

## Next Steps

1. **Start BPP Server**
   ```bash
   python python/bpp_server.py
   ```

2. **Generate BPP Configuration**
   - Use the `/api/bpp/generate` endpoint
   - Or call `bppAutoGenerationService.generateCompleteBPP()`

3. **Validate Compliance**
   - Check validation scores
   - Fix any errors using suggestions
   - Re-validate until score ≥ 80

4. **Test APIs**
   - Use Postman collection
   - Run Newman tests
   - Verify all endpoints work

5. **Deploy**
   - Deploy BPP server to production
   - Update BPP URI in configuration
   - Register with ONDC network

6. **Monitor**
   - Track API performance
   - Monitor compliance scores
   - Handle customer orders

## Troubleshooting

### BPP Server Won't Start
```bash
# Check if port 5555 is in use
netstat -ano | findstr :5555

# Kill process if needed
taskkill /PID <process_id> /F

# Try different port
# Edit bpp_server.py, change port to 5556
```

### Validation Fails
- Check all mandatory fields are present
- Verify GSTIN/PAN/IFSC formats
- Ensure prices are > 0
- Check category IDs match ONDC taxonomy

### Low Compliance Score
- Review error messages
- Apply suggested fixes
- Add missing fields
- Correct invalid formats

## Support

For issues:
1. Check logs in console
2. Review validation errors
3. Verify data formats
4. Test with Postman
5. Check ONDC documentation

## References

- [ONDC Seller App Specifications](https://github.com/ONDC-Official/ONDC-Protocol-Specs)
- [ONDC API Documentation](https://ondc-official.github.io/ONDC-Protocol-Specs/)
- [FastAPI Documentation](https://fastapi.tiangolo.com/)
- [Newman Documentation](https://learning.postman.com/docs/running-collections/using-newman-cli/command-line-integration-with-newman/)

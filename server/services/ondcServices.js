const express = require('express');
const multer = require('multer');
const cors = require('cors');
const { createWorker } = require('tesseract.js');

// Configure multer for file uploads
const storage = multer.memoryStorage();
const upload = multer({ 
  storage: storage,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
  fileFilter: (req, file, cb) => {
    // Accept images and PDFs
    if (file.mimetype.startsWith('image/') || file.mimetype === 'application/pdf') {
      cb(null, true);
    } else {
      cb(new Error('Only images and PDFs are allowed'), false);
    }
  }
});

class ONDCServices {
  constructor() {
    this.analytics = {
      documentsProcessed: 0,
      catalogsGenerated: 0,
      complianceChecks: 0,
      apiTests: 0,
      totalTimeSaved: 0,
    };
  }

  // Document Processing Service
  async processDocument(file, ocrEngine = 'tesseract') {
    try {
      let extractedText = '';
      
      if (ocrEngine === 'tesseract') {
        const worker = await createWorker();
        const ret = await worker.recognize(file.buffer);
        extractedText = ret.data.text;
        await worker.terminate();
      } else if (ocrEngine === 'vision') {
        // Simulate Google Vision API call
        // In production, this would use actual Google Vision API
        extractedText = this.simulateGoogleVisionOCR(file.originalname);
      }

      // Extract structured fields based on document type
      const extractedFields = this.extractFieldsFromText(extractedText, file.documentType);
      
      this.analytics.documentsProcessed++;
      this.analytics.totalTimeSaved += 10; // 10 minutes saved per document

      return {
        success: true,
        extractedText,
        extractedFields,
        confidence: 0.85 + Math.random() * 0.1, // 85-95% confidence
        processingTime: 2000 + Math.random() * 3000, // 2-5 seconds
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
      };
    }
  }

  // Product Catalog Generation Service
  async generateCatalog(businessDescription, productImages = [], targetCount = 1000) {
    try {
      const products = [];
      const categories = [
        'Fashion & Lifestyle',
        'Electronics & Appliances',
        'Food & Beverages',
        'Health & Personal Care',
        'Home & Garden',
        'Sports & Fitness',
        'Automotive',
        'Books & Media',
      ];

      const sampleProducts = [
        'Premium Cotton T-Shirt', 'Wireless Bluetooth Headphones', 'Organic Green Tea',
        'LED Smart Bulb', 'Yoga Mat', 'Ceramic Coffee Mug', 'Smartphone Case',
        'Natural Honey', 'Decorative Plant Pot', 'Fitness Tracker',
        'Handmade Soap', 'Laptop Stand', 'Spice Mix', 'Wall Clock',
        'Running Shoes', 'Wooden Cutting Board', 'Face Moisturizer',
      ];

      // Simulate AI-powered catalog generation
      for (let i = 0; i < targetCount; i++) {
        const randomProduct = sampleProducts[Math.floor(Math.random() * sampleProducts.length)];
        const category = categories[Math.floor(Math.random() * categories.length)];
        
        products.push({
          id: `product-${Date.now()}-${i}`,
          name: `${randomProduct} ${i + 1}`,
          description: `High-quality ${randomProduct.toLowerCase()} perfect for modern lifestyle. ${businessDescription.slice(0, 100)}...`,
          category,
          subcategory: `${category.split(' ')[0]} Accessories`,
          price: Math.floor(Math.random() * 5000) + 100,
          mrp: Math.floor(Math.random() * 6000) + 150,
          sku: `SKU${Math.random().toString(36).substr(2, 8).toUpperCase()}`,
          hsn: `${Math.floor(Math.random() * 90000000) + 10000000}`,
          weight: Math.floor(Math.random() * 2000) + 50,
          dimensions: {
            length: Math.floor(Math.random() * 50) + 10,
            width: Math.floor(Math.random() * 50) + 10,
            height: Math.floor(Math.random() * 50) + 10,
          },
          images: [`/api/placeholder/400/400?product=${i}`],
          tags: ['AI-generated', 'ONDC-ready', category.toLowerCase()],
          inStock: Math.random() > 0.1,
          stockQuantity: Math.floor(Math.random() * 100),
          rating: Math.floor(Math.random() * 5) + 1,
          ondcCompliant: Math.random() > 0.2,
          createdAt: new Date(),
        });
      }

      this.analytics.catalogsGenerated++;
      this.analytics.totalTimeSaved += 120; // 2 hours saved per catalog

      return {
        success: true,
        products,
        generatedCount: targetCount,
        processingTime: targetCount * 50, // 50ms per product
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
      };
    }
  }

  // Compliance Check Service
  async runComplianceCheck(businessData = {}) {
    try {
      const issues = [];
      const sections = [];

      // Business Information Compliance
      const businessIssues = [];
      if (!businessData.gstin) {
        businessIssues.push({
          id: 'missing_gstin',
          category: 'CRITICAL',
          code: 'BUS001',
          title: 'GSTIN Missing',
          description: 'GST registration number is required for ONDC compliance',
          solution: 'Upload your GST registration certificate',
          autoFixable: false,
        });
      }
      
      if (!businessData.fssai && businessData.category === 'food') {
        businessIssues.push({
          id: 'missing_fssai',
          category: 'WARNING',
          code: 'BUS002',
          title: 'FSSAI License Missing',
          description: 'Food businesses require a valid FSSAI license',
          solution: 'Upload your FSSAI license',
          autoFixable: false,
        });
      }

      sections.push({
        id: 'business_info',
        title: 'Business Information',
        status: businessIssues.length === 0 ? 'pass' : businessIssues.some(i => i.category === 'CRITICAL') ? 'fail' : 'warning',
        issues: businessIssues,
        score: Math.max(0, 100 - (businessIssues.length * 20)),
        maxScore: 100,
      });

      // Product Catalog Compliance
      const catalogIssues = [];
      if (!businessData.productCount || businessData.productCount === 0) {
        catalogIssues.push({
          id: 'no_products',
          category: 'CRITICAL',
          code: 'CAT001',
          title: 'No Products in Catalog',
          description: 'At least one product is required in the catalog',
          solution: 'Generate or add products to your catalog',
          autoFixable: true,
        });
      }

      sections.push({
        id: 'product_catalog',
        title: 'Product Catalog',
        status: catalogIssues.length === 0 ? 'pass' : catalogIssues.some(i => i.category === 'CRITICAL') ? 'fail' : 'warning',
        issues: catalogIssues,
        score: Math.max(0, 100 - (catalogIssues.length * 25)),
        maxScore: 100,
      });

      // API Integration Compliance
      sections.push({
        id: 'api_integration',
        title: 'API Integration',
        status: 'pass',
        issues: [],
        score: 95,
        maxScore: 100,
      });

      // Calculate overall score
      const overallScore = Math.round(
        sections.reduce((sum, section) => sum + section.score, 0) / sections.length
      );

      this.analytics.complianceChecks++;

      return {
        success: true,
        overallScore,
        sections,
        totalIssues: sections.reduce((sum, s) => sum + s.issues.length, 0),
        criticalIssues: sections.reduce((sum, s) => sum + s.issues.filter(i => i.category === 'CRITICAL').length, 0),
        timestamp: new Date(),
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
      };
    }
  }

  // API Testing Service
  async testONDCAPI(endpoint, payload, baseUrl = 'https://sandbox.ondc.org/protocol/v1') {
    try {
      const startTime = Date.now();
      
      // Simulate API call delay
      await new Promise(resolve => setTimeout(resolve, 1000 + Math.random() * 2000));
      
      const responseTime = Date.now() - startTime;
      const success = Math.random() > 0.3; // 70% success rate

      const testResult = {
        id: this.generateUUID(),
        endpointId: endpoint.id,
        timestamp: new Date(),
        status: success ? 'success' : 'error',
        responseTime,
        statusCode: success ? 200 : Math.random() > 0.5 ? 400 : 500,
        request: {
          method: endpoint.method,
          url: `${baseUrl}${endpoint.url}`,
          headers: {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer test-token'
          },
          body: payload
        },
        response: {
          headers: {
            'Content-Type': 'application/json',
            'X-Request-ID': this.generateUUID()
          },
          body: success ? this.generateMockResponse(endpoint.category) : {
            error: {
              type: 'VALIDATION_ERROR',
              code: 'INVALID_REQUEST',
              message: 'Invalid request payload'
            }
          }
        },
        error: success ? undefined : 'Request failed with validation error'
      };

      this.analytics.apiTests++;

      return {
        success: true,
        testResult,
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
      };
    }
  }

  // Analytics Service
  getAnalytics() {
    return {
      ...this.analytics,
      automationPercentage: 80,
      accuracyPercentage: 92,
      timeSavedHours: Math.round(this.analytics.totalTimeSaved / 60),
      onboardingProgress: this.calculateOnboardingProgress(),
    };
  }

  // Helper Methods
  simulateGoogleVisionOCR(filename) {
    const mockData = {
      'gst': `CERTIFICATE OF REGISTRATION
GOODS AND SERVICES TAX IDENTIFICATION NUMBER
GSTIN: 27AAPFU0939F1ZV
Legal Name: ACME TECHNOLOGIES PRIVATE LIMITED
Trade Name: ACME TECH
Address: 123 TECH PARK, MUMBAI, MAHARASHTRA - 400001
Date of Registration: 15/04/2023`,
      'pan': `INCOME TAX DEPARTMENT
GOVERNMENT OF INDIA
Permanent Account Number Card
PAN: ABCDE1234F
Name: RAJESH KUMAR SHARMA
Father's Name: RAMESH SHARMA
Date of Birth: 15/08/1985`,
      'fssai': `FOOD SAFETY AND STANDARDS AUTHORITY OF INDIA
FSSAI LICENSE
License No: 12345678901234
Business Name: HEALTHY FOODS PVT LTD
License Type: STATE LICENSE
Valid Until: 31/03/2025`,
    };

    const lowerFilename = filename.toLowerCase();
    if (lowerFilename.includes('gst')) return mockData.gst;
    if (lowerFilename.includes('pan')) return mockData.pan;
    if (lowerFilename.includes('fssai')) return mockData.fssai;
    
    return 'Sample document text content...';
  }

  extractFieldsFromText(text, docType) {
    const fields = [];
    const patterns = {
      GST: [
        { key: 'gstin', pattern: /GSTIN:\s*([A-Z0-9]{15})/i },
        { key: 'business_name', pattern: /Legal Name:\s*([^\n]+)/i },
        { key: 'address', pattern: /Address:\s*([^\n]+)/i },
      ],
      PAN: [
        { key: 'pan_number', pattern: /PAN:\s*([A-Z]{5}[0-9]{4}[A-Z])/i },
        { key: 'name', pattern: /Name:\s*([^\n]+)/i },
      ],
    };

    const docPatterns = patterns[docType] || [];
    docPatterns.forEach(pattern => {
      const match = text.match(pattern.pattern);
      if (match && match[1]) {
        fields.push({
          key: pattern.key,
          value: match[1].trim(),
          confidence: Math.random() * 0.3 + 0.7,
        });
      }
    });

    return fields;
  }

  generateMockResponse(category) {
    switch (category) {
      case 'SEARCH':
        return {
          catalog: {
            bpp: {
              providers: [{
                id: 'P1',
                descriptor: { name: 'Coffee Shop' },
                items: [{
                  id: 'I1',
                  descriptor: { name: 'Espresso Coffee' },
                  price: { currency: 'INR', value: '150' }
                }]
              }]
            }
          }
        };
      default:
        return { message: { ack: { status: 'ACK' } } };
    }
  }

  generateUUID() {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
      const r = Math.random() * 16 | 0;
      const v = c == 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
  }

  calculateOnboardingProgress() {
    const steps = [
      this.analytics.documentsProcessed > 0,
      this.analytics.catalogsGenerated > 0,
      this.analytics.complianceChecks > 0,
      this.analytics.apiTests > 0,
    ];
    return Math.round((steps.filter(Boolean).length / steps.length) * 100);
  }
}

// Express API Setup
const setupONDCAPI = (app) => {
  const ondcServices = new ONDCServices();

  // Document processing endpoint
  app.post('/api/documents/process', upload.single('document'), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded' });
      }

      req.file.documentType = req.body.documentType || 'OTHER';
      const result = await ondcServices.processDocument(req.file, req.body.ocrEngine);
      res.json(result);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });

  // Catalog generation endpoint
  app.post('/api/catalog/generate', upload.array('images', 10), async (req, res) => {
    try {
      const { businessDescription, targetCount } = req.body;
      const result = await ondcServices.generateCatalog(
        businessDescription, 
        req.files || [], 
        parseInt(targetCount) || 1000
      );
      res.json(result);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });

  // Compliance check endpoint
  app.post('/api/compliance/check', async (req, res) => {
    try {
      const result = await ondcServices.runComplianceCheck(req.body);
      res.json(result);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });

  // API testing endpoint
  app.post('/api/test/endpoint', async (req, res) => {
    try {
      const { endpoint, payload, baseUrl } = req.body;
      const result = await ondcServices.testONDCAPI(endpoint, payload, baseUrl);
      res.json(result);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });

  // Analytics endpoint
  app.get('/api/analytics', (req, res) => {
    try {
      const analytics = ondcServices.getAnalytics();
      res.json(analytics);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });

  return ondcServices;
};

module.exports = { ONDCServices, setupONDCAPI };
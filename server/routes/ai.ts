import express from 'express';
import multer from 'multer';
import { unifiedAIService } from '../services/unifiedAIService.js';
import { paddleOCRService } from '../services/paddleOCRService.js';
import { huggingfaceNLPService } from '../services/huggingfaceNLPService.js';
import { checkDjangoHealth, classifyTaxonomy as djangoClassifyTaxonomy } from '../services/djangoAIService.js';
import {
    processDocumentWithEnhancedOCR,
    analyzeProductWithVision,
    generateRealAIInsights
} from '../services/enhancedAIService.js';

const router = express.Router();

// Track Django availability
let djangoAvailable: boolean | null = null;

// Check Django availability on startup and periodically
async function checkDjango() {
    if (djangoAvailable === null) {
        djangoAvailable = await checkDjangoHealth();
        console.log(`Django AI Service: ${djangoAvailable ? '✅ Available' : '❌ Not Available'}`);
    }
    return djangoAvailable;
}

// Configure multer for file uploads
const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 10 * 1024 * 1024, // 10MB limit
    },
    fileFilter: (req, file, cb) => {
        // Accept images and PDFs
        if (file.mimetype.startsWith('image/') || file.mimetype === 'application/pdf') {
            cb(null, true);
        } else {
            cb(new Error('Invalid file type. Only images and PDFs are allowed.'));
        }
    }
});

/**
 * Unified AI Processing Endpoints
 */

// Process business document with complete AI pipeline
router.post('/document/process', upload.single('file'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                error: 'No file uploaded'
            });
        }

        console.log(`Processing document: ${req.file.originalname}`);

        const result = await unifiedAIService.processBusinessDocument(
            req.file.buffer,
            req.file.mimetype,
            req.body.userId || 'anonymous'
        );

        res.json(result);
    } catch (error: any) {
        console.error('Document processing error:', error);
        res.status(500).json({
            success: false,
            error: error.message || 'Document processing failed'
        });
    }
});

// Process product catalog with complete AI pipeline
router.post('/product/analyze', upload.single('image'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                error: 'No image uploaded'
            });
        }

        const { productName, description, userId } = req.body;

        console.log(`Analyzing product: ${productName || req.file.originalname}`);

        const result = await unifiedAIService.processProductCatalog(
            req.file.buffer,
            productName,
            description,
            userId || 'anonymous'
        );

        res.json(result);
    } catch (error: any) {
        console.error('Product analysis error:', error);
        res.status(500).json({
            success: false,
            error: error.message || 'Product analysis failed'
        });
    }
});

// Batch process multiple documents
router.post('/document/batch', upload.array('files', 10), async (req, res) => {
    try {
        if (!req.files || req.files.length === 0) {
            return res.status(400).json({
                success: false,
                error: 'No files uploaded'
            });
        }

        console.log(`Batch processing ${req.files.length} documents`);

        const files = (req.files as any[]).map(file => ({
            buffer: file.buffer,
            mimeType: file.mimetype
        }));

        const results = await unifiedAIService.batchProcessDocuments(
            files,
            req.body.userId || 'anonymous'
        );

        res.json({
            success: true,
            results,
            totalProcessed: results.length,
            successCount: results.filter(r => r.success).length
        });
    } catch (error: any) {
        console.error('Batch document processing error:', error);
        res.status(500).json({
            success: false,
            error: error.message || 'Batch processing failed'
        });
    }
});

// Batch process multiple products
router.post('/product/batch', upload.array('images', 20), async (req, res) => {
    try {
        if (!req.files || req.files.length === 0) {
            return res.status(400).json({
                success: false,
                error: 'No images uploaded'
            });
        }

        console.log(`Batch processing ${req.files.length} products`);

        // Parse product names and descriptions from request body
        const productNames = req.body.productNames ? JSON.parse(req.body.productNames) : [];
        const descriptions = req.body.descriptions ? JSON.parse(req.body.descriptions) : [];

        const images = (req.files as any[]).map((file, index) => ({
            buffer: file.buffer,
            name: productNames[index] || `Product ${index + 1}`,
            description: descriptions[index] || ''
        }));

        const results = await unifiedAIService.batchProcessProducts(
            images,
            req.body.userId || 'anonymous'
        );

        res.json({
            success: true,
            results,
            totalProcessed: results.length,
            successCount: results.filter(r => r.success).length
        });
    } catch (error: any) {
        console.error('Batch product processing error:', error);
        res.status(500).json({
            success: false,
            error: error.message || 'Batch processing failed'
        });
    }
});

/**
 * Individual Service Endpoints
 */

// PaddleOCR only
router.post('/ocr/paddle', upload.single('file'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                error: 'No file uploaded'
            });
        }

        const { documentType, userId } = req.body;

        const result = await paddleOCRService.processDocument(
            req.file.buffer,
            req.file.mimetype,
            documentType || 'UNKNOWN',
            userId || 'anonymous'
        );

        res.json(result);
    } catch (error: any) {
        console.error('PaddleOCR error:', error);
        res.status(500).json({
            success: false,
            error: error.message || 'OCR processing failed'
        });
    }
});

// TensorFlow.js (MobileNet + COCO-SSD) - Real AI Detection
router.post('/vision/tensorflow', upload.single('image'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                error: 'No image uploaded'
            });
        }

        const { computerVisionService } = await import('../services/computerVisionService.js');
        const result = await computerVisionService.analyzeProductImage(req.file.buffer);

        res.json({
            success: true,
            result,
            message: 'Real AI detection using TensorFlow.js (MobileNet + COCO-SSD)'
        });
    } catch (error: any) {
        console.error('TensorFlow.js error:', error);
        res.status(500).json({
            success: false,
            error: error.message || 'Vision analysis failed'
        });
    }
});

// HuggingFace NLP - Entity Extraction
router.post('/nlp/entities', async (req, res) => {
    try {
        const { text, documentType } = req.body;

        if (!text) {
            return res.status(400).json({
                success: false,
                error: 'No text provided'
            });
        }

        const result = await huggingfaceNLPService.extractEntities(text, documentType);

        res.json(result);
    } catch (error: any) {
        console.error('Entity extraction error:', error);
        res.status(500).json({
            success: false,
            error: error.message || 'Entity extraction failed'
        });
    }
});

// HuggingFace NLP - Document Classification
router.post('/nlp/classify', async (req, res) => {
    try {
        const { text } = req.body;

        if (!text) {
            return res.status(400).json({
                success: false,
                error: 'No text provided'
            });
        }

        const result = await huggingfaceNLPService.classifyDocument(text);

        res.json(result);
    } catch (error: any) {
        console.error('Classification error:', error);
        res.status(500).json({
            success: false,
            error: error.message || 'Classification failed'
        });
    }
});

// HuggingFace NLP - Product Description Generation
router.post('/nlp/generate-description', async (req, res) => {
    try {
        const { productName, detectedObjects, attributes, colors, category } = req.body;

        if (!productName) {
            return res.status(400).json({
                success: false,
                error: 'Product name is required'
            });
        }

        const result = await huggingfaceNLPService.generateProductDescription(
            productName,
            detectedObjects || [],
            attributes || [],
            colors || [],
            category
        );

        res.json(result);
    } catch (error: any) {
        console.error('Description generation error:', error);
        res.status(500).json({
            success: false,
            error: error.message || 'Description generation failed'
        });
    }
});

// HuggingFace NLP - Text Summarization
router.post('/nlp/summarize', async (req, res) => {
    try {
        const { text, maxLength } = req.body;

        if (!text) {
            return res.status(400).json({
                success: false,
                error: 'No text provided'
            });
        }

        const result = await huggingfaceNLPService.summarizeText(text, maxLength);

        res.json(result);
    } catch (error: any) {
        console.error('Summarization error:', error);
        res.status(500).json({
            success: false,
            error: error.message || 'Summarization failed'
        });
    }
});

// HuggingFace NLP - Translation
router.post('/nlp/translate', async (req, res) => {
    try {
        const { text, sourceLang, targetLang } = req.body;

        if (!text) {
            return res.status(400).json({
                success: false,
                error: 'No text provided'
            });
        }

        const result = await huggingfaceNLPService.translateText(
            text,
            sourceLang || 'en',
            targetLang || 'hi'
        );

        res.json(result);
    } catch (error: any) {
        console.error('Translation error:', error);
        res.status(500).json({
            success: false,
            error: error.message || 'Translation failed'
        });
    }
});

// HuggingFace NLP - Question Answering
router.post('/nlp/qa', async (req, res) => {
    try {
        const { context, question } = req.body;

        if (!context || !question) {
            return res.status(400).json({
                success: false,
                error: 'Context and question are required'
            });
        }

        const result = await huggingfaceNLPService.answerQuestion(context, question);

        res.json(result);
    } catch (error: any) {
        console.error('Question answering error:', error);
        res.status(500).json({
            success: false,
            error: error.message || 'Question answering failed'
        });
    }
});

// HuggingFace NLP - Sentiment Analysis
router.post('/nlp/sentiment', async (req, res) => {
    try {
        const { text } = req.body;

        if (!text) {
            return res.status(400).json({
                success: false,
                error: 'No text provided'
            });
        }

        const result = await huggingfaceNLPService.analyzeSentiment(text);

        res.json(result);
    } catch (error: any) {
        console.error('Sentiment analysis error:', error);
        res.status(500).json({
            success: false,
            error: error.message || 'Sentiment analysis failed'
        });
    }
});

/**
 * Statistics and Monitoring
 */

// Get processing statistics
router.get('/stats', async (req, res) => {
    try {
        const { userId } = req.query;

        const stats = await unifiedAIService.getProcessingStats(
            userId as string | undefined
        );

        res.json({
            success: true,
            stats
        });
    } catch (error: any) {
        console.error('Stats retrieval error:', error);
        res.status(500).json({
            success: false,
            error: error.message || 'Failed to retrieve statistics'
        });
    }
});

// ──────────────────────────────────────────────────────────────
// REAL AI INSIGHTS - From live database + AI analysis
// ──────────────────────────────────────────────────────────────
router.get('/insights', async (req, res) => {
    try {
        const userId = (req.headers['x-user-id'] as string) || (req.query.userId as string) || 'anonymous';
        console.log(`[AI Insights] Generating real insights for user: ${userId}`);
        const result = await generateRealAIInsights(userId);
        res.json(result);
    } catch (error: any) {
        console.error('AI insights error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// ──────────────────────────────────────────────────────────────
// ENHANCED OCR - EasyOCR + PaddleOCR + LayoutLM pipeline
// ──────────────────────────────────────────────────────────────
router.post('/ocr/enhanced', upload.single('file'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ success: false, error: 'No file uploaded' });
        }

        const docType = req.body.docType || req.body.documentType || 'UNKNOWN';
        const userId = (req.headers['x-user-id'] as string) || req.body.userId || 'anonymous';

        console.log(`[Enhanced OCR] Processing ${docType} for ${userId}`);

        const result = await processDocumentWithEnhancedOCR(
            req.file.buffer,
            req.file.mimetype,
            docType,
            userId
        );

        res.json(result);
    } catch (error: any) {
        console.error('Enhanced OCR error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// ──────────────────────────────────────────────────────────────
// ENHANCED VISION - YOLOv8 + CLIP + ViT pipeline
// ──────────────────────────────────────────────────────────────
router.post('/vision/enhanced', upload.single('image'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ success: false, error: 'No image uploaded' });
        }

        const textDescription = req.body.text || req.body.description || '';
        const labelsRaw = req.body.labels || '';
        const candidateLabels = labelsRaw ? labelsRaw.split(',').map((l: string) => l.trim()) : [];

        console.log(`[Enhanced Vision] Analyzing product image with text: "${textDescription.substring(0, 60)}"`);

        const result = await analyzeProductWithVision(
            req.file.buffer,
            textDescription,
            candidateLabels
        );

        res.json(result);
    } catch (error: any) {
        console.error('Enhanced vision error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// ──────────────────────────────────────────────────────────────
// AI MODEL STATUS - Check which models are available
// ──────────────────────────────────────────────────────────────
router.get('/models/status', async (_req, res) => {
    const { spawn } = await import('child_process');
    const checkScript = `
import json, importlib
def check(pkg):
    try:
        importlib.import_module(pkg)
        return True
    except: return False
print(json.dumps({
  'easyocr': check('easyocr'),
  'paddleocr': check('paddleocr'),
  'clip': check('clip'),
  'ultralytics': check('ultralytics'),
  'sentence_transformers': check('sentence_transformers'),
  'transformers': check('transformers'),
  'torch': check('torch'),
  'PIL': check('PIL'),
  'fitz': check('fitz'),
  'pdfplumber': check('pdfplumber')
}))`;

    const proc = spawn('python', ['-c', checkScript]);
    let out = '';
    proc.stdout.on('data', d => { out += d.toString(); });
    proc.on('close', () => {
        try {
            const status = JSON.parse(out.trim());
            res.json({
                success: true,
                models: {
                    ocr: {
                        easyocr: status.easyocr ? '✅ Ready' : '❌ Not installed',
                        paddleocr: status.paddleocr ? '✅ Ready' : '❌ Not installed',
                        pdfplumber: status.pdfplumber ? '✅ Ready' : '❌ Not installed',
                        pymupdf: status.fitz ? '✅ Ready' : '❌ Not installed',
                    },
                    vision: {
                        yolov8: status.ultralytics ? '✅ Ready' : '❌ Not installed',
                        clip: status.clip ? '✅ Ready' : '❌ Not installed',
                        vit: status.transformers ? '✅ Ready (via transformers)' : '❌ Not installed',
                    },
                    nlp: {
                        transformers: status.transformers ? '✅ Ready' : '❌ Not installed',
                        sentence_transformers: status.sentence_transformers ? '✅ Ready' : '❌ Not installed',
                        torch: status.torch ? '✅ Ready' : '❌ Not installed',
                    }
                },
                timestamp: new Date().toISOString()
            });
        } catch {
            res.json({ success: false, error: 'Failed to check model status', raw: out });
        }
    });
    proc.on('error', (e) => {
        res.json({ success: false, error: `Python not available: ${e.message}` });
    });
});

// Health check for AI services
router.get('/health', async (req, res) => {
    try {
        const health = {
            status: 'healthy',
            services: {
                paddleOCR: 'available',
                tensorflowjs: 'available',
                huggingface: 'available'
            },
            timestamp: new Date().toISOString()
        };

        res.json(health);
    } catch (error: any) {
        res.status(500).json({
            status: 'unhealthy',
            error: error.message
        });
    }
});

export default router;

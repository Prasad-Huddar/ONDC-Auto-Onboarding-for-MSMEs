import { paddleOCRService } from './paddleOCRService.js';
import { productVisionService } from './productVisionService.js';
import { huggingfaceNLPService } from './huggingfaceNLPService.js';
import { getPool } from '../db.js';
import { v4 as uuidv4 } from 'uuid';

/**
 * Unified AI Service - Integrates PaddleOCR, YOLOv11, and HuggingFace NLP
 * 
 * This service provides a complete AI pipeline for:
 * 1. Business Document Processing (PaddleOCR + ONDC NLP)
 * 2. Product Catalog Generation (YOLOv11 + Perceptual Color + ONDC NLP)
 * 3. Multi-modal Analysis (Vision + Language)
 */

interface BusinessDocumentResult {
    documentId: string;
    documentType: string;
    extractedFields: Record<string, any>;
    confidence: number;
    ocrResults: any;
    nlpAnalysis: any;
    validationStatus: 'valid' | 'invalid' | 'warning';
    processingTime: number;
}

interface ProductCatalogResult {
    productId: string;
    title: string;
    description: string;
    category: string;
    subcategory: string;
    attributes: string[];
    colors: string[];
    features: string[];
    specifications: Record<string, string>;
    keywords: string[];
    detectedObjects: any[];
    confidence: number;
    processingTime: number;
}

interface UnifiedAIResponse {
    success: boolean;
    data?: BusinessDocumentResult | ProductCatalogResult;
    error?: string;
}

class UnifiedAIService {

    /**
     * Process Business Document - Complete Pipeline
     * 
     * Pipeline:
     * 1. PaddleOCR: Extract text and fields from document
     * 2. HuggingFace NLP: Classify document type
     * 3. HuggingFace NLP: Extract entities (GSTIN, PAN, etc.)
     * 4. HuggingFace NLP: Validate and enhance extracted data
     */
    async processBusinessDocument(
        fileBuffer: Buffer,
        mimeType: string,
        userId?: string
    ): Promise<UnifiedAIResponse> {
        const startTime = Date.now();
        const documentId = uuidv4();

        try {
            console.log('Starting unified business document processing...');

            // Step 1: OCR with PaddleOCR
            console.log('Step 1: Running PaddleOCR...');
            const ocrResult = await paddleOCRService.processDocument(
                fileBuffer,
                mimeType,
                'UNKNOWN', // Will be classified by NLP
                userId
            );

            if (!ocrResult.success || !ocrResult.text) {
                throw new Error('OCR processing failed');
            }

            // Step 2: Classify document type using NLP
            console.log('Step 2: Classifying document type...');
            const classificationResult = await huggingfaceNLPService.classifyDocument(
                ocrResult.text
            );

            const documentType = classificationResult.success
                ? classificationResult.result?.documentType
                : 'Unknown';

            // Step 3: Extract entities using NLP
            console.log('Step 3: Extracting entities with NLP...');
            const entityResult = await huggingfaceNLPService.extractEntities(
                ocrResult.text,
                documentType
            );

            // Step 4: Merge OCR fields with NLP entities
            console.log('Step 4: Merging and validating data...');
            const mergedFields = this.mergeOCRAndNLP(
                ocrResult.extractedFields || [],
                entityResult.success ? entityResult.result?.entities : []
            );

            // Step 5: Validate overall document
            const validationStatus = this.validateDocument(mergedFields, documentType);

            // Step 6: Save to database
            await this.saveBusinessDocument(
                documentId,
                documentType,
                mergedFields,
                ocrResult.confidence || 0,
                userId
            );

            const processingTime = Date.now() - startTime;

            return {
                success: true,
                data: {
                    documentId,
                    documentType,
                    extractedFields: mergedFields,
                    confidence: ocrResult.confidence || 0,
                    ocrResults: ocrResult,
                    nlpAnalysis: {
                        classification: classificationResult.result,
                        entities: entityResult.result
                    },
                    validationStatus,
                    processingTime
                }
            };

        } catch (error: any) {
            console.error('Unified business document processing error:', error);
            return {
                success: false,
                error: error.message || 'Document processing failed'
            };
        }
    }

    /**
     * Process Product Catalog - Complete Pipeline
     * 
     * Pipeline:
     * 1. YOLOv8: Detect products and extract visual features
     * 2. HuggingFace NLP: Generate product title
     * 3. HuggingFace NLP: Generate product description
     * 4. HuggingFace NLP: Extract keywords and features
     */
    async processProductCatalog(
        imageBuffer: Buffer,
        productName?: string,
        userDescription?: string,
        userId?: string
    ): Promise<UnifiedAIResponse> {
        const startTime = Date.now();
        const productId = uuidv4();

        try {
            console.log('Starting unified product catalog processing...');

            // Step 1: Object detection and vision analysis with Enhanced AI Service
            console.log('Step 1: Running Enhanced Vision analysis...');
            const { analyzeProductWithVision } = await import('./enhancedAIService.js');
            const visionResult = await analyzeProductWithVision(
                imageBuffer,
                userDescription || productName || '',
                []
            );

            let analysis: any;

            if (visionResult.success) {
                // Map enhanced vision result to expected analysis structure
                analysis = {
                    productId,
                    detectedObjects: visionResult.detections || [],
                    primaryProduct: visionResult.detections?.[0] || null,
                    productCount: visionResult.detections?.length || 0,
                    categories: visionResult.taxonomy?.category ? [visionResult.taxonomy.category] : [],
                    attributes: visionResult.summary?.attributes || [],
                    colors: visionResult.summary?.dominant_colors || [],
                    confidence: visionResult.overallConfidence || 0.5,
                    imageMetadata: visionResult.imageProperties || {}
                };

                // Ensure primary product has category/subcategory from taxonomy
                if (analysis.primaryProduct) {
                    analysis.primaryProduct.category = visionResult.taxonomy?.category || 'General';
                    analysis.primaryProduct.subcategory = visionResult.taxonomy?.subcategory || 'Miscellaneous';
                    // Map class if not present
                    if (!analysis.primaryProduct.class && analysis.primaryProduct.label) {
                        analysis.primaryProduct.class = analysis.primaryProduct.label;
                    }
                }
            } else {
                // Fallback to direct YOLOv11 pipeline if enhanced wrapper fails
                console.warn('Enhanced vision failed, falling back to direct YOLOv11');
                const detectionResult = await productVisionService.analyzeWithYOLOv11(
                    imageBuffer,
                    userId
                );

                if (!detectionResult.success || !detectionResult.analysis) {
                    throw new Error('All vision services failed');
                }
                analysis = detectionResult.analysis;
            }

            // Step 2: Generate product description using NLP
            console.log('Step 2: Generating product description with NLP...');
            const descriptionResult = await huggingfaceNLPService.generateProductDescription(
                productName || analysis.primaryProduct?.class || 'Product',
                analysis.detectedObjects.map(obj => obj.class),
                analysis.attributes,
                analysis.colors,
                analysis.primaryProduct?.category
            );

            if (!descriptionResult.success) {
                throw new Error('Description generation failed');
            }

            const productDesc = descriptionResult.result as any;

            // Step 3: Enhance with user description if provided
            let finalDescription = productDesc.description;
            if (userDescription) {
                console.log('Step 3: Enhancing with user description...');
                const summaryResult = await huggingfaceNLPService.summarizeText(
                    `${productDesc.description}\n\nAdditional details: ${userDescription}`,
                    300
                );

                if (summaryResult.success) {
                    finalDescription = summaryResult.result?.summary || productDesc.description;
                }
            }

            // Step 4: Translate to Hindi for Indian market (optional)
            console.log('Step 4: Generating multilingual content...');
            const translationResult = await huggingfaceNLPService.translateText(
                productDesc.title,
                'en',
                'hi'
            );

            // Step 5: Save to database
            await this.saveProductCatalog(
                productId,
                {
                    ...productDesc,
                    description: finalDescription,
                    titleHindi: translationResult.success ? translationResult.result?.translatedText : ''
                },
                analysis,
                userId
            );

            const processingTime = Date.now() - startTime;

            return {
                success: true,
                data: {
                    productId,
                    title: productDesc.title,
                    description: finalDescription,
                    category: analysis.primaryProduct?.category || 'General',
                    subcategory: analysis.primaryProduct?.subcategory || 'Miscellaneous',
                    attributes: analysis.attributes,
                    colors: analysis.colors,
                    features: productDesc.features,
                    specifications: productDesc.specifications,
                    keywords: productDesc.keywords,
                    detectedObjects: analysis.detectedObjects,
                    confidence: analysis.confidence,
                    processingTime
                }
            };

        } catch (error: any) {
            console.error('Unified product catalog processing error:', error);
            return {
                success: false,
                error: error.message || 'Product processing failed'
            };
        }
    }

    /**
     * Batch process multiple business documents
     */
    async batchProcessDocuments(
        files: Array<{ buffer: Buffer; mimeType: string }>,
        userId?: string
    ): Promise<UnifiedAIResponse[]> {
        console.log(`Batch processing ${files.length} documents...`);

        const results = await Promise.all(
            files.map(file =>
                this.processBusinessDocument(file.buffer, file.mimeType, userId)
            )
        );

        return results;
    }

    /**
     * Batch process multiple product images
     */
    async batchProcessProducts(
        images: Array<{ buffer: Buffer; name?: string; description?: string }>,
        userId?: string
    ): Promise<UnifiedAIResponse[]> {
        console.log(`Batch processing ${images.length} products...`);

        const results = await Promise.all(
            images.map(img =>
                this.processProductCatalog(img.buffer, img.name, img.description, userId)
            )
        );

        return results;
    }

    /**
     * Merge OCR fields with NLP entities
     */
    private mergeOCRAndNLP(ocrFields: any[], nlpEntities: any[]): Record<string, any> {
        const merged: Record<string, any> = {};

        // Add OCR fields
        for (const field of ocrFields) {
            merged[field.key] = {
                value: field.value,
                confidence: field.confidence,
                source: 'OCR',
                validationStatus: field.validationStatus,
                validationMessage: field.validationMessage,
                autoCorrected: field.autoCorrected
            };
        }

        // Enhance with NLP entities
        for (const entity of nlpEntities) {
            const key = this.normalizeEntityType(entity.type);

            // If field already exists from OCR, enhance it
            if (merged[key]) {
                merged[key].nlpConfidence = entity.confidence;
                merged[key].nlpValue = entity.entity;

                // If NLP has higher confidence, prefer NLP value
                if (entity.confidence > merged[key].confidence) {
                    merged[key].value = entity.entity;
                    merged[key].confidence = entity.confidence;
                    merged[key].source = 'NLP';
                }
            } else {
                // Add new field from NLP
                merged[key] = {
                    value: entity.entity,
                    confidence: entity.confidence,
                    source: 'NLP',
                    type: entity.type
                };
            }
        }

        return merged;
    }

    /**
     * Normalize entity type to field name
     */
    private normalizeEntityType(entityType: string): string {
        const mapping: Record<string, string> = {
            'BUSINESS_NAME': 'business_name',
            'PERSON_NAME': 'owner_name',
            'GSTIN': 'gstin',
            'PAN': 'pan',
            'PHONE': 'phone',
            'EMAIL': 'email',
            'ADDRESS': 'address',
            'PINCODE': 'pincode',
            'DATE': 'registration_date',
            'AMOUNT': 'amount',
            'LICENSE_NUMBER': 'license_number'
        };

        return mapping[entityType] || entityType.toLowerCase();
    }

    /**
     * Validate document based on extracted fields
     */
    private validateDocument(
        fields: Record<string, any>,
        documentType: string
    ): 'valid' | 'invalid' | 'warning' {
        const requiredFields: Record<string, string[]> = {
            'GST Certificate': ['gstin', 'business_name', 'address'],
            'PAN Card': ['pan', 'name'],
            'FSSAI License': ['fssai_license', 'business_name'],
            'Udyam Registration': ['udyam_id', 'business_name']
        };

        const required = requiredFields[documentType] || [];
        const missing = required.filter(field => !fields[field] || !fields[field].value);

        if (missing.length === 0) {
            return 'valid';
        } else if (missing.length < required.length / 2) {
            return 'warning';
        } else {
            return 'invalid';
        }
    }

    /**
     * Save business document to database
     */
    private async saveBusinessDocument(
        documentId: string,
        documentType: string,
        fields: Record<string, any>,
        confidence: number,
        userId?: string
    ): Promise<void> {
        const pool = getPool();

        try {
            await pool.query(
                `INSERT INTO unified_documents (
          id, user_id, document_type, extracted_fields, 
          confidence_score, processing_method, created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, NOW())
        ON CONFLICT (id) DO UPDATE SET
          extracted_fields = EXCLUDED.extracted_fields,
          confidence_score = EXCLUDED.confidence_score,
          updated_at = NOW()`,
                [documentId, userId || 'anonymous', documentType,
                    JSON.stringify(fields), confidence, 'PaddleOCR+HuggingFace']
            );
        } catch (error) {
            console.error('Error saving business document:', error);
            // Don't throw - processing was successful
        }
    }

    /**
     * Save product catalog to database
     */
    private async saveProductCatalog(
        productId: string,
        productData: any,
        analysis: any,
        userId?: string
    ): Promise<void> {
        const pool = getPool();
        if (!pool) return;

        try {
            // 1. Save to unified_products (the new table)
            await pool.query(
                `INSERT INTO unified_products (
          id, user_id, title, description, category, subcategory,
          attributes, colors, features, specifications, keywords,
          detected_objects, confidence_score, processing_method, created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, NOW())
        ON CONFLICT (id) DO UPDATE SET
          title = EXCLUDED.title,
          description = EXCLUDED.description,
          attributes = EXCLUDED.attributes,
          updated_at = NOW()`,
                [
                    productId,
                    userId || 'anonymous',
                    productData.title || productData.name,
                    productData.description,
                    analysis.primaryProduct?.category || 'General',
                    analysis.primaryProduct?.subcategory || 'Miscellaneous',
                    JSON.stringify(analysis.attributes),
                    JSON.stringify(analysis.colors),
                    JSON.stringify(productData.features),
                    JSON.stringify(productData.specifications),
                    JSON.stringify(productData.keywords),
                    JSON.stringify(analysis.detectedObjects),
                    analysis.confidence,
                    'Enhanced-Vision (YOLOv8+CLIP+ViT)'
                ]
            );

            // 2. Save to products (the main table used by frontend)
            await pool.query(
                `INSERT INTO products (
                    id, user_id, name, description, category, subcategory, 
                    price, images, tags, attributes, cv_analysis, nlp_analysis, 
                    ai_confidence, processing_status, created_at, updated_at
                ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, NOW(), NOW())
                ON CONFLICT (id) DO UPDATE SET
                    name = EXCLUDED.name,
                    description = EXCLUDED.description,
                    category = EXCLUDED.category,
                    cv_analysis = EXCLUDED.cv_analysis,
                    ai_confidence = EXCLUDED.ai_confidence,
                    updated_at = NOW()`,
                [
                    productId,
                    userId || 'anonymous',
                    productData.title || productData.name,
                    productData.description,
                    analysis.primaryProduct?.category || 'General',
                    analysis.primaryProduct?.subcategory || 'Miscellaneous',
                    productData.price || 0,
                    JSON.stringify(productData.images || []),
                    JSON.stringify(productData.keywords || []),
                    JSON.stringify(analysis.attributes || []),
                    JSON.stringify(analysis.detectedObjects || []),
                    JSON.stringify({ description: productData.description }),
                    analysis.confidence,
                    'completed'
                ]
            );

            // 3. Save to taxonomy_mappings (for v_products_complete view)
            await pool.query(
                `INSERT INTO taxonomy_mappings (
                    id, user_id, product_id, merchant_category, 
                    ondc_category_id, ondc_category_name, confidence, created_at
                ) VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
                ON CONFLICT (user_id, product_id) DO UPDATE SET
                    ondc_category_id = EXCLUDED.ondc_category_id,
                    ondc_category_name = EXCLUDED.ondc_category_name,
                    confidence = EXCLUDED.confidence`,
                [
                    uuidv4(),
                    userId || 'anonymous',
                    productId,
                    analysis.primaryProduct?.category || 'General',
                    analysis.primaryProduct?.category_id || 'ret-10', // Default to Grocery if missing
                    analysis.primaryProduct?.category || 'General',
                    analysis.confidence
                ]
            );

            console.log(`✅ AI analysis saved for product: ${productId}`);
        } catch (error) {
            console.error('Error saving product catalog:', error);
            // Don't throw - processing was successful
        }
    }

    /**
     * Get processing statistics
     */
    async getProcessingStats(userId?: string): Promise<any> {
        const pool = getPool();

        try {
            const docStats = await pool.query(
                `SELECT 
          COUNT(*) as total_documents,
          AVG(confidence_score) as avg_confidence,
          COUNT(CASE WHEN confidence_score > 0.8 THEN 1 END) as high_confidence_docs
        FROM unified_documents
        ${userId ? 'WHERE user_id = $1' : ''}`,
                userId ? [userId] : []
            );

            const prodStats = await pool.query(
                `SELECT 
          COUNT(*) as total_products,
          AVG(confidence_score) as avg_confidence,
          COUNT(DISTINCT category) as unique_categories
        FROM unified_products
        ${userId ? 'WHERE user_id = $1' : ''}`,
                userId ? [userId] : []
            );

            return {
                documents: docStats.rows[0],
                products: prodStats.rows[0]
            };
        } catch (error) {
            console.error('Error getting stats:', error);
            return null;
        }
    }
}

export const unifiedAIService = new UnifiedAIService();
export default unifiedAIService;

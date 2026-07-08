import { spawn } from 'child_process';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import { v4 as uuidv4 } from 'uuid';
import sharp from 'sharp';
import { getPool } from '../db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * YOLOv8 Service - Advanced Object Detection for Product Catalogs
 * 
 * YOLOv8 advantages:
 * - State-of-the-art object detection accuracy
 * - Real-time processing speed
 * - Better small object detection
 * - Multi-scale detection
 * - Support for custom training on product datasets
 */

interface BoundingBox {
    x: number;
    y: number;
    width: number;
    height: number;
}

interface DetectedObject {
    class: string;
    confidence: number;
    bbox: BoundingBox;
    category?: string;
    subcategory?: string;
    attributes?: string[];
}

interface ProductAnalysis {
    productId: string;
    detectedObjects: DetectedObject[];
    primaryProduct?: DetectedObject;
    productCount: number;
    categories: string[];
    attributes: string[];
    colors: string[];
    confidence: number;
    imageMetadata: {
        width: number;
        height: number;
        format: string;
        hasAlpha: boolean;
    };
}

interface YOLOv8Response {
    success: boolean;
    productId?: string;
    analysis?: ProductAnalysis;
    error?: string;
    processingTime?: number;
}

// Product category mapping based on YOLO classes
const YOLO_TO_PRODUCT_CATEGORY: Record<string, { category: string; subcategory: string }> = {
    // Electronics
    'cell phone': { category: 'Electronics', subcategory: 'Mobile Phones' },
    'laptop': { category: 'Electronics', subcategory: 'Computers' },
    'keyboard': { category: 'Electronics', subcategory: 'Computer Accessories' },
    'mouse': { category: 'Electronics', subcategory: 'Computer Accessories' },
    'remote': { category: 'Electronics', subcategory: 'TV Accessories' },
    'tv': { category: 'Electronics', subcategory: 'Televisions' },

    // Fashion & Apparel
    'handbag': { category: 'Fashion', subcategory: 'Bags & Luggage' },
    'tie': { category: 'Fashion', subcategory: 'Accessories' },
    'suitcase': { category: 'Fashion', subcategory: 'Bags & Luggage' },
    'umbrella': { category: 'Fashion', subcategory: 'Accessories' },
    'backpack': { category: 'Fashion', subcategory: 'Bags & Luggage' },

    // Sports & Outdoor
    'sports ball': { category: 'Sports', subcategory: 'Sports Equipment' },
    'baseball bat': { category: 'Sports', subcategory: 'Sports Equipment' },
    'baseball glove': { category: 'Sports', subcategory: 'Sports Equipment' },
    'skateboard': { category: 'Sports', subcategory: 'Sports Equipment' },
    'surfboard': { category: 'Sports', subcategory: 'Water Sports' },
    'tennis racket': { category: 'Sports', subcategory: 'Sports Equipment' },
    'frisbee': { category: 'Sports', subcategory: 'Sports Equipment' },
    'skis': { category: 'Sports', subcategory: 'Winter Sports' },
    'snowboard': { category: 'Sports', subcategory: 'Winter Sports' },
    'kite': { category: 'Sports', subcategory: 'Outdoor Recreation' },

    // Home & Kitchen
    'bottle': { category: 'Home & Kitchen', subcategory: 'Drinkware' },
    'wine glass': { category: 'Home & Kitchen', subcategory: 'Drinkware' },
    'cup': { category: 'Home & Kitchen', subcategory: 'Drinkware' },
    'fork': { category: 'Home & Kitchen', subcategory: 'Cutlery' },
    'knife': { category: 'Home & Kitchen', subcategory: 'Cutlery' },
    'spoon': { category: 'Home & Kitchen', subcategory: 'Cutlery' },
    'bowl': { category: 'Home & Kitchen', subcategory: 'Tableware' },
    'vase': { category: 'Home & Kitchen', subcategory: 'Home Decor' },
    'scissors': { category: 'Home & Kitchen', subcategory: 'Tools' },
    'clock': { category: 'Home & Kitchen', subcategory: 'Home Decor' },

    // Food & Beverage
    'banana': { category: 'Food & Beverage', subcategory: 'Fresh Fruits' },
    'apple': { category: 'Food & Beverage', subcategory: 'Fresh Fruits' },
    'orange': { category: 'Food & Beverage', subcategory: 'Fresh Fruits' },
    'broccoli': { category: 'Food & Beverage', subcategory: 'Fresh Vegetables' },
    'carrot': { category: 'Food & Beverage', subcategory: 'Fresh Vegetables' },
    'hot dog': { category: 'Food & Beverage', subcategory: 'Prepared Foods' },
    'pizza': { category: 'Food & Beverage', subcategory: 'Prepared Foods' },
    'donut': { category: 'Food & Beverage', subcategory: 'Bakery' },
    'cake': { category: 'Food & Beverage', subcategory: 'Bakery' },
    'sandwich': { category: 'Food & Beverage', subcategory: 'Prepared Foods' },

    // Books & Stationery
    'book': { category: 'Books & Stationery', subcategory: 'Books' },

    // Toys & Games
    'teddy bear': { category: 'Toys & Games', subcategory: 'Soft Toys' },

    // Furniture
    'chair': { category: 'Furniture', subcategory: 'Seating' },
    'couch': { category: 'Furniture', subcategory: 'Seating' },
    'bed': { category: 'Furniture', subcategory: 'Bedroom Furniture' },
    'dining table': { category: 'Furniture', subcategory: 'Tables' },

    // Default fallback
    'default': { category: 'General', subcategory: 'Miscellaneous' }
};

class YOLOv8Service {
    private pythonPath: string;
    private yoloScriptPath: string;
    private tempDir: string;
    private modelPath: string;

    constructor() {
        this.pythonPath = process.env.PYTHON_PATH || 'python';
        this.yoloScriptPath = path.join(__dirname, '..', '..', 'python', 'yolo_detect.py');
        this.modelPath = path.join(__dirname, '..', '..', 'models', 'yolov8n.pt'); // Nano model for speed
        this.tempDir = path.join(__dirname, '..', '..', 'temp');
        this.ensureTempDir();
    }

    private async ensureTempDir() {
        try {
            await fs.mkdir(this.tempDir, { recursive: true });
        } catch (error) {
            console.error('Error creating temp directory:', error);
        }
    }

    /**
     * Analyze product image using YOLOv8
     */
    async analyzeProductImage(
        imageBuffer: Buffer,
        userId?: string
    ): Promise<YOLOv8Response> {
        const startTime = Date.now();
        const productId = uuidv4();
        const tempImagePath = path.join(this.tempDir, `${productId}.jpg`);

        try {
            // Preprocess image
            const processedImage = await this.preprocessImage(imageBuffer);
            await fs.writeFile(tempImagePath, processedImage.buffer);

            // Run YOLOv8 detection
            const detections = await this.runYOLOv8Detection(tempImagePath);

            // Extract colors from image
            const colors = await this.extractDominantColors(imageBuffer);

            // Analyze detections
            const analysis = this.analyzeDetections(
                detections,
                colors,
                processedImage.metadata,
                productId
            );

            // Save to database
            await this.saveToDatabase(productId, analysis, userId);

            // Cleanup
            await fs.unlink(tempImagePath).catch(() => { });

            const processingTime = Date.now() - startTime;

            return {
                success: true,
                productId,
                analysis,
                processingTime
            };

        } catch (error: any) {
            console.error('YOLOv8 processing error:', error);

            // Cleanup on error
            await fs.unlink(tempImagePath).catch(() => { });

            return {
                success: false,
                error: error.message || 'Product analysis failed'
            };
        }
    }

    /**
     * Preprocess image for optimal YOLO detection
     */
    private async preprocessImage(imageBuffer: Buffer): Promise<{
        buffer: Buffer;
        metadata: { width: number; height: number; format: string; hasAlpha: boolean };
    }> {
        const image = sharp(imageBuffer);
        const metadata = await image.metadata();

        // Resize if too large (max 1280px for YOLOv8)
        let processedImage = image;
        if (metadata.width && metadata.width > 1280) {
            processedImage = processedImage.resize(1280, null, {
                fit: 'inside',
                withoutEnlargement: true
            });
        }

        // Convert to RGB if needed
        if (metadata.channels === 4) {
            processedImage = processedImage.removeAlpha();
        }

        const buffer = await processedImage.jpeg({ quality: 90 }).toBuffer();

        return {
            buffer,
            metadata: {
                width: metadata.width || 0,
                height: metadata.height || 0,
                format: metadata.format || 'unknown',
                hasAlpha: (metadata.channels || 0) === 4
            }
        };
    }

    /**
     * Run YOLOv8 detection using Python script
     */
    private async runYOLOv8Detection(imagePath: string): Promise<DetectedObject[]> {
        return new Promise((resolve, reject) => {
            const detections: DetectedObject[] = [];
            let errorOutput = '';

            const pythonProcess = spawn(this.pythonPath, [
                this.yoloScriptPath,
                imagePath,
                '--model', this.modelPath,
                '--conf', '0.25', // Confidence threshold
                '--iou', '0.45', // IoU threshold for NMS
                '--max-det', '50' // Maximum detections
            ]);

            pythonProcess.stdout.on('data', (data) => {
                try {
                    const output = data.toString();
                    const lines = output.split('\n').filter(line => line.trim());

                    for (const line of lines) {
                        if (line.startsWith('{')) {
                            const detection = JSON.parse(line);

                            // Map YOLO class to product category
                            const categoryMapping = YOLO_TO_PRODUCT_CATEGORY[detection.class] ||
                                YOLO_TO_PRODUCT_CATEGORY['default'];

                            detections.push({
                                class: detection.class,
                                confidence: detection.confidence,
                                bbox: {
                                    x: detection.bbox[0],
                                    y: detection.bbox[1],
                                    width: detection.bbox[2],
                                    height: detection.bbox[3]
                                },
                                category: categoryMapping.category,
                                subcategory: categoryMapping.subcategory,
                                attributes: this.extractAttributesFromClass(detection.class)
                            });
                        }
                    }
                } catch (error) {
                    console.error('Error parsing YOLOv8 output:', error);
                }
            });

            pythonProcess.stderr.on('data', (data) => {
                errorOutput += data.toString();
            });

            pythonProcess.on('close', (code) => {
                if (code === 0) {
                    resolve(detections);
                } else {
                    reject(new Error(`YOLOv8 detection failed: ${errorOutput || 'Unknown error'}`));
                }
            });

            pythonProcess.on('error', (error) => {
                reject(new Error(`Failed to start YOLOv8: ${error.message}`));
            });
        });
    }

    /**
     * Extract product attributes from detected class
     */
    private extractAttributesFromClass(className: string): string[] {
        const attributes: string[] = [];

        // Material hints based on object type
        if (['bottle', 'wine glass', 'cup'].includes(className)) {
            attributes.push('glass', 'plastic', 'ceramic');
        }
        if (['chair', 'couch', 'bed', 'dining table'].includes(className)) {
            attributes.push('wooden', 'metal', 'fabric', 'leather');
        }
        if (['handbag', 'backpack', 'suitcase'].includes(className)) {
            attributes.push('leather', 'canvas', 'nylon', 'synthetic');
        }
        if (['cell phone', 'laptop', 'keyboard', 'mouse'].includes(className)) {
            attributes.push('electronic', 'plastic', 'metal', 'aluminum');
        }
        if (['book'].includes(className)) {
            attributes.push('paper', 'hardcover', 'paperback');
        }
        if (['sports ball', 'tennis racket', 'baseball bat'].includes(className)) {
            attributes.push('rubber', 'synthetic', 'composite', 'wood');
        }

        // Size and form hints
        if (['laptop', 'tv'].includes(className)) {
            attributes.push('portable', 'electronic', 'screen');
        }
        if (['cell phone'].includes(className)) {
            attributes.push('compact', 'touchscreen', 'wireless');
        }
        if (['couch', 'bed', 'dining table'].includes(className)) {
            attributes.push('large', 'furniture', 'indoor');
        }

        // Usage and category hints
        if (['sports ball', 'tennis racket', 'skateboard', 'surfboard'].includes(className)) {
            attributes.push('outdoor', 'fitness', 'recreational');
        }
        if (['fork', 'knife', 'spoon', 'bowl'].includes(className)) {
            attributes.push('kitchen', 'dining', 'utensil');
        }
        if (['vase', 'clock'].includes(className)) {
            attributes.push('decorative', 'home-decor');
        }
        if (['umbrella'].includes(className)) {
            attributes.push('waterproof', 'portable', 'outdoor');
        }
        if (['teddy bear'].includes(className)) {
            attributes.push('soft', 'plush', 'toy');
        }

        // Quality indicators
        if (['laptop', 'cell phone', 'tv', 'camera'].includes(className)) {
            attributes.push('high-tech', 'modern');
        }

        return attributes;
    }

    /**
     * Analyze detections and create product analysis
     */
    private analyzeDetections(
        detections: DetectedObject[],
        colors: string[],
        imageMetadata: any,
        productId: string
    ): ProductAnalysis {
        // Find primary product (highest confidence)
        const primaryProduct = detections.reduce((max, obj) =>
            obj.confidence > (max?.confidence || 0) ? obj : max
            , detections[0]);

        // Extract unique categories
        const categories = [...new Set(detections.map(d => d.category))];

        // Aggregate attributes
        const attributes = [...new Set(detections.flatMap(d => d.attributes || []))];

        // Calculate overall confidence
        const avgConfidence = detections.reduce((sum, d) => sum + d.confidence, 0) /
            (detections.length || 1);

        return {
            productId,
            detectedObjects: detections,
            primaryProduct,
            productCount: detections.length,
            categories,
            attributes,
            colors,
            confidence: avgConfidence,
            imageMetadata
        };
    }

    /**
     * Extract dominant colors from image
     */
    private async extractDominantColors(imageBuffer: Buffer): Promise<string[]> {
        try {
            const { dominant } = await sharp(imageBuffer)
                .resize(100, 100, { fit: 'cover' })
                .stats();

            // Simple color extraction (can be enhanced with k-means clustering)
            const colors = new Set<string>();

            // Add basic color detection
            if (dominant) {
                colors.add(this.rgbToColorName(dominant));
            } else {
                colors.add('multicolor');
            }

            return Array.from(colors);
        } catch (error) {
            console.error('Error extracting colors:', error);
            return ['multicolor'];
        }
    }

    /**
     * Convert RGB to color name
     */
    private rgbToColorName(rgb: any): string {
        if (!rgb) return 'multicolor';

        // Simple color mapping (can be enhanced)
        const r = rgb.r || 0;
        const g = rgb.g || 0;
        const b = rgb.b || 0;

        if (r > 200 && g > 200 && b > 200) return 'white';
        if (r < 50 && g < 50 && b < 50) return 'black';
        if (r > g && r > b) return 'red';
        if (g > r && g > b) return 'green';
        if (b > r && b > g) return 'blue';
        if (r > 150 && g > 150 && b < 100) return 'yellow';
        if (r > 150 && g < 100 && b > 150) return 'purple';
        if (r < 100 && g > 150 && b > 150) return 'cyan';

        return 'multicolor';
    }

    /**
     * Save analysis to database
     */
    private async saveToDatabase(
        productId: string,
        analysis: ProductAnalysis,
        userId?: string
    ): Promise<void> {
        const pool = getPool();

        try {
            await pool.query(
                `INSERT INTO product_analysis (
          id, user_id, detected_objects, primary_category, 
          attributes, colors, confidence_score, processing_method, created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())
        ON CONFLICT (id) DO UPDATE SET
          detected_objects = EXCLUDED.detected_objects,
          primary_category = EXCLUDED.primary_category,
          attributes = EXCLUDED.attributes,
          colors = EXCLUDED.colors,
          confidence_score = EXCLUDED.confidence_score,
          updated_at = NOW()`,
                [
                    productId,
                    userId || 'anonymous',
                    JSON.stringify(analysis.detectedObjects),
                    analysis.primaryProduct?.category || 'General',
                    JSON.stringify(analysis.attributes),
                    JSON.stringify(analysis.colors),
                    analysis.confidence,
                    'YOLOv8'
                ]
            );
        } catch (error) {
            console.error('Error saving to database:', error);
            // Don't throw - analysis was successful even if DB save fails
        }
    }

    /**
     * Batch process multiple product images
     */
    async batchAnalyzeProducts(
        images: Array<{ buffer: Buffer; productName?: string }>,
        userId?: string
    ): Promise<YOLOv8Response[]> {
        const results = await Promise.all(
            images.map(img => this.analyzeProductImage(img.buffer, userId))
        );
        return results;
    }

    /**
     * Get product analysis by ID
     */
    async getProductAnalysis(productId: string, userId?: string): Promise<any> {
        const pool = getPool();

        const result = await pool.query(
            `SELECT * FROM product_analysis WHERE id = $1 ${userId ? 'AND user_id = $2' : ''}`,
            userId ? [productId, userId] : [productId]
        );

        return result.rows[0] || null;
    }

    /**
     * Custom product detection with fine-tuned model
     * (Placeholder for future custom model integration)
     */
    async detectCustomProducts(
        imageBuffer: Buffer,
        customModelPath: string,
        userId?: string
    ): Promise<YOLOv8Response> {
        // This would use a custom-trained YOLOv8 model for specific product categories
        // For now, falls back to standard detection
        return this.analyzeProductImage(imageBuffer, userId);
    }
}

export const yolov8Service = new YOLOv8Service();
export default yolov8Service;

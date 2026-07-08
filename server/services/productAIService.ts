// import * as tf from '@tensorflow/tfjs-node'; // Static import removed checking logic
import { openAIService } from './openAIService.js';
import sharp from 'sharp';
import axios from 'axios';

/**
 * Advanced Product AI Service
 * Uses TensorFlow.js, OpenAI, and computer vision for product analysis
 */

interface ProductAnalysisResult {
    category: string;
    subcategory: string;
    description: string;
    tags: string[];
    colors: string[];
    specifications: Record<string, string>;
    suggestedPrice: number;
    confidence: number;
    aiGenerated: boolean;
}

interface ImageQualityCheck {
    isValid: boolean;
    width: number;
    height: number;
    format: string;
    size: number;
    issues: string[];
    suggestions: string[];
}

class ProductAIService {
    private model: any = null; // Changed to any to support dynamic TF
    private isModelLoaded: boolean = false;
    private tfInstance: any = null;

    constructor() {
        this.initializeModel();
    }

    /**
     * Initialize TensorFlow model
     */
    private async initializeModel() {
        try {
            console.log('🔄 Loading TensorFlow model...');

            // 1. Initialize Backend
            if (!this.tfInstance) {
                try {
                    this.tfInstance = await import('@tensorflow/tfjs-node');
                    await this.tfInstance.ready();
                    console.log('   ✅ TensorFlow.js Node backend loaded');
                } catch (e: any) {
                    console.warn('   ⚠️ Failed to load @tensorflow/tfjs-node, falling back to @tensorflow/tfjs (CPU). Error:', e.message);
                    this.tfInstance = await import('@tensorflow/tfjs');
                    await this.tfInstance.setBackend('cpu');
                    await this.tfInstance.ready();
                    console.log('   ✅ TensorFlow.js CPU backend loaded');
                }
            }

            // For now, we'll use a lightweight approach
            // In production, load your custom model:
            // this.model = await this.tfInstance.loadGraphModel('file://./models/product-classifier/model.json');

            this.isModelLoaded = true;
            console.log('✅ TensorFlow model ready');
        } catch (error) {
            console.error('❌ Failed to load TensorFlow model:', error);
            this.isModelLoaded = false;
        }
    }

    /**
     * Analyze product image comprehensively
     */
    async analyzeProductImage(
        imageBuffer: Buffer,
        productName?: string,
        userDescription?: string
    ): Promise<ProductAnalysisResult> {
        try {
            // Step 1: Quality check
            const qualityCheck = await this.checkImageQuality(imageBuffer);
            if (!qualityCheck.isValid) {
                throw new Error(`Image quality issues: ${qualityCheck.issues.join(', ')}`);
            }

            // Step 2: Preprocess image
            const processedImage = await this.preprocessImage(imageBuffer);

            // Step 3: TensorFlow classification (if model loaded)
            let tfCategory = 'General';
            let tfConfidence = 0.7;

            if (this.isModelLoaded && this.model) {
                const classification = await this.classifyWithTensorFlow(processedImage);
                tfCategory = classification.category;
                tfConfidence = classification.confidence;
            }

            // Step 4: OpenAI Vision analysis (if available)
            let aiAnalysis = null;
            if (openAIService.isAvailable()) {
                // Convert buffer to base64 for OpenAI
                const base64Image = imageBuffer.toString('base64');
                const dataUrl = `data:image/jpeg;base64,${base64Image}`;

                aiAnalysis = await openAIService.analyzeProductImage(dataUrl);
            }

            // Step 5: Generate comprehensive description
            const description = await this.generateDescription(
                productName,
                userDescription,
                tfCategory,
                aiAnalysis
            );

            // Step 6: Extract colors
            const colors = await this.extractDominantColors(imageBuffer);

            // Step 7: Combine results
            return {
                category: aiAnalysis?.category || tfCategory,
                subcategory: this.determineSubcategory(aiAnalysis?.category || tfCategory),
                description,
                tags: aiAnalysis?.tags || this.generateTags(tfCategory, productName),
                colors: aiAnalysis?.colors || colors,
                specifications: aiAnalysis?.specifications || {},
                suggestedPrice: aiAnalysis?.suggestedPrice || this.estimatePrice(tfCategory),
                confidence: Math.max(tfConfidence, aiAnalysis?.confidence || 0.7),
                aiGenerated: true
            };
        } catch (error) {
            console.error('Product analysis error:', error);

            // Fallback analysis
            return {
                category: 'General',
                subcategory: 'Other',
                description: userDescription || productName || 'Product available for purchase',
                tags: productName ? [productName] : ['product'],
                colors: ['unknown'],
                specifications: {},
                suggestedPrice: 0,
                confidence: 0.5,
                aiGenerated: false
            };
        }
    }

    /**
     * Check image quality and validity
     */
    async checkImageQuality(imageBuffer: Buffer): Promise<ImageQualityCheck> {
        try {
            const metadata = await sharp(imageBuffer).metadata();

            const issues: string[] = [];
            const suggestions: string[] = [];

            // Check dimensions
            const width = metadata.width || 0;
            const height = metadata.height || 0;

            if (width < 300 || height < 300) {
                issues.push('Image resolution too low');
                suggestions.push('Use images with minimum 300x300 pixels');
            }

            if (width > 4000 || height > 4000) {
                suggestions.push('Consider resizing image for faster processing');
            }

            // Check file size
            const size = imageBuffer.length;
            if (size > 10 * 1024 * 1024) {
                issues.push('Image file size too large');
                suggestions.push('Compress image to under 10MB');
            }

            // Check format
            const format = metadata.format || 'unknown';
            const validFormats = ['jpeg', 'jpg', 'png', 'webp'];
            if (!validFormats.includes(format)) {
                issues.push(`Invalid format: ${format}`);
                suggestions.push('Use JPEG, PNG, or WebP format');
            }

            return {
                isValid: issues.length === 0,
                width,
                height,
                format,
                size,
                issues,
                suggestions
            };
        } catch (error) {
            return {
                isValid: false,
                width: 0,
                height: 0,
                format: 'unknown',
                size: 0,
                issues: ['Failed to read image'],
                suggestions: ['Ensure image is valid and not corrupted']
            };
        }
    }

    /**
     * Preprocess image for TensorFlow
     */
    /**
     * Preprocess image for TensorFlow - Returns Object compatible with classifyWithTensorFlow
     */
    private async preprocessImage(imageBuffer: Buffer): Promise<any> {
        try {
            // Resize to standard size, convert to RGB Raw Data
            const { data, info } = await sharp(imageBuffer)
                .resize(224, 224, { fit: 'cover' })
                .removeAlpha()
                .raw()
                .toBuffer({ resolveWithObject: true });

            return { data, info };
        } catch (error) {
            console.error('Image preprocessing error:', error);
            return null;
        }
    }

    /**
     * Classify image using TensorFlow
     */
    private async classifyWithTensorFlow(processedImage: any): Promise<{
        category: string;
        confidence: number;
    }> {
        if (!processedImage || !this.tfInstance) {
            return { category: 'General', confidence: 0.5 };
        }

        try {
            const tf = this.tfInstance;

            // Create tensor from raw pixel data
            // Expecting processedImage to be { data: Uint8Array, info: { width, height, ... } }
            const imageTensor = tf.tensor3d(
                new Uint8Array(processedImage.data),
                [processedImage.info.height, processedImage.info.width, 3]
            );

            const normalized = imageTensor.div(255.0).expandDims(0);

            // In production, use your trained model
            // const predictions = this.model.predict(normalized) as tf.Tensor;
            // const probabilities = await predictions.data();

            // Cleanup
            imageTensor.dispose();
            normalized.dispose();

            // For now, return placeholder
            return {
                category: 'General',
                confidence: 0.75
            };
        } catch (error) {
            console.error('TensorFlow classification error:', error);
            return {
                category: 'General',
                confidence: 0.5
            };
        }
    }

    /**
     * Extract dominant colors from image
     */
    private async extractDominantColors(imageBuffer: Buffer): Promise<string[]> {
        try {
            const { dominant } = await sharp(imageBuffer)
                .resize(100, 100)
                .stats();

            // Simple color extraction (in production, use k-means clustering)
            return ['primary', 'secondary'];
        } catch (error) {
            console.error('Color extraction error:', error);
            return ['unknown'];
        }
    }

    /**
     * Generate product description
     */
    private async generateDescription(
        productName?: string,
        userDescription?: string,
        category?: string,
        aiAnalysis?: any
    ): Promise<string> {
        // If user provided description and it's good enough, enhance it
        if (userDescription && userDescription.length > 50) {
            if (openAIService.isAvailable()) {
                return await openAIService.generateProductDescription({
                    productName,
                    category,
                    tone: 'professional'
                });
            }
            return userDescription;
        }

        // Generate new description
        if (openAIService.isAvailable()) {
            return await openAIService.generateProductDescription({
                productName,
                category: aiAnalysis?.category || category,
                features: aiAnalysis?.tags || [],
                tone: 'professional'
            });
        }

        // Fallback description
        let desc = productName || 'Quality product';
        if (category && category !== 'General') {
            desc += ` in ${category} category`;
        }
        desc += '. Perfect for your needs. High quality and reliable.';

        return desc;
    }

    /**
     * Determine subcategory based on category
     */
    private determineSubcategory(category: string): string {
        const subcategoryMap: Record<string, string> = {
            'Electronics': 'Consumer Electronics',
            'Clothing': 'Apparel',
            'Food': 'Packaged Food',
            'Books': 'Literature',
            'Toys': 'Children Toys',
            'Furniture': 'Home Furniture',
            'Beauty': 'Personal Care',
            'Sports': 'Sports Equipment'
        };

        return subcategoryMap[category] || 'Other';
    }

    /**
     * Generate tags based on category and name
     */
    private generateTags(category: string, productName?: string): string[] {
        const tags: string[] = [category.toLowerCase()];

        if (productName) {
            const words = productName.toLowerCase().split(/\s+/);
            tags.push(...words.filter(w => w.length > 3));
        }

        return [...new Set(tags)].slice(0, 5);
    }

    /**
     * Estimate price based on category
     */
    private estimatePrice(category: string): number {
        const priceRanges: Record<string, number> = {
            'Electronics': 5000,
            'Clothing': 500,
            'Food': 200,
            'Books': 300,
            'Toys': 400,
            'Furniture': 3000,
            'Beauty': 400,
            'Sports': 1000,
            'General': 500
        };

        return priceRanges[category] || 500;
    }

    /**
     * Batch analyze multiple product images
     */
    async batchAnalyzeProducts(
        products: Array<{ imageBuffer: Buffer; name?: string; description?: string }>
    ): Promise<ProductAnalysisResult[]> {
        const results = await Promise.all(
            products.map(product =>
                this.analyzeProductImage(product.imageBuffer, product.name, product.description)
            )
        );

        return results;
    }

    /**
     * Validate product data before export
     */
    validateProductForExport(product: any): {
        isValid: boolean;
        errors: string[];
        warnings: string[];
    } {
        const errors: string[] = [];
        const warnings: string[] = [];

        // Required fields
        if (!product.name || product.name.trim().length === 0) {
            errors.push('Product name is required');
        }

        if (!product.description || product.description.trim().length < 20) {
            errors.push('Product description must be at least 20 characters');
        }

        if (!product.images || product.images.length === 0) {
            errors.push('At least one product image is required');
        }

        if (!product.price || product.price <= 0) {
            errors.push('Valid product price is required');
        }

        if (!product.category || product.category === 'General') {
            warnings.push('Product category should be more specific');
        }

        // Warnings
        if (product.description && product.description.length < 50) {
            warnings.push('Consider adding a more detailed description');
        }

        if (product.images && product.images.length < 3) {
            warnings.push('Adding more images improves product visibility');
        }

        if (!product.stock_quantity || product.stock_quantity === 0) {
            warnings.push('Stock quantity not set');
        }

        return {
            isValid: errors.length === 0,
            errors,
            warnings
        };
    }
}

// Export singleton instance
export const productAIService = new ProductAIService();
export default productAIService;

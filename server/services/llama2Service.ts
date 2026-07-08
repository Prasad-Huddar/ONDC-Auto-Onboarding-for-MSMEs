import { spawn } from 'child_process';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import { v4 as uuidv4 } from 'uuid';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * LLaMA-2 Service - Product Description Generation
 * 
 * Uses Meta's LLaMA-2 model (open-source) to:
 * 1. Generate product titles from raw text
 * 2. Generate detailed product descriptions
 * 3. Extract product attributes
 * 4. Generate ONDC-compliant metadata
 * 
 * LLaMA-2 advantages:
 * - Open-source and free to use
 * - High-quality text generation
 * - Context-aware understanding
 * - Fine-tunable for specific domains
 */

interface ProductMetadata {
    title: string;
    description: string;
    attributes: Record<string, string>;
    features: string[];
    keywords: string[];
    specifications: Record<string, string>;
    confidence: number;
}

interface LLaMAResponse {
    success: boolean;
    productId: string;
    metadata?: ProductMetadata;
    error?: string;
    processingTime?: number;
}

class LLaMA2Service {
    private pythonPath: string;
    private llamaScriptPath: string;
    private modelPath: string;
    private isModelLoaded: boolean = false;

    constructor() {
        this.pythonPath = process.env.PYTHON_PATH || 'python';
        this.llamaScriptPath = path.join(__dirname, '../../python/llama2_generation.py');
        this.modelPath = process.env.LLAMA2_MODEL_PATH || 'meta-llama/Llama-2-7b-chat-hf';
    }

    /**
     * Generate product metadata from raw text input
     */
    async generateProductMetadata(
        rawText: string,
        imageAnalysis?: any,
        category?: string
    ): Promise<LLaMAResponse> {
        const startTime = Date.now();
        const productId = uuidv4();

        try {
            console.log('🤖 Starting LLaMA-2 product metadata generation...');

            // Prepare context
            const context = this.prepareContext(rawText, imageAnalysis, category);

            // Run LLaMA-2 generation
            const metadata = await this.runLLaMAGeneration(context, productId);

            const processingTime = Date.now() - startTime;

            return {
                success: true,
                productId,
                metadata,
                processingTime
            };
        } catch (error: any) {
            console.error('❌ LLaMA-2 generation failed:', error);

            // Fallback to rule-based generation
            console.log('⚠️ Falling back to rule-based generation...');
            const fallbackMetadata = this.generateFallbackMetadata(rawText, imageAnalysis, category);

            return {
                success: true,
                productId,
                metadata: fallbackMetadata,
                processingTime: Date.now() - startTime
            };
        }
    }

    /**
     * Prepare context for LLaMA-2 generation
     */
    private prepareContext(
        rawText: string,
        imageAnalysis?: any,
        category?: string
    ): string {
        let context = `Generate a professional product listing for an e-commerce platform.\n\n`;

        if (category) {
            context += `Product Category: ${category}\n`;
        }

        context += `Raw Product Information:\n${rawText}\n\n`;

        if (imageAnalysis) {
            context += `Image Analysis:\n`;
            if (imageAnalysis.detectedObjects) {
                context += `- Detected Objects: ${imageAnalysis.detectedObjects.map((o: any) => o.class).join(', ')}\n`;
            }
            if (imageAnalysis.colors) {
                context += `- Colors: ${imageAnalysis.colors.join(', ')}\n`;
            }
            if (imageAnalysis.attributes) {
                context += `- Attributes: ${imageAnalysis.attributes.join(', ')}\n`;
            }
            context += '\n';
        }

        context += `Please generate:\n`;
        context += `1. A compelling product title (max 100 characters)\n`;
        context += `2. A detailed product description (150-300 words)\n`;
        context += `3. Key product attributes (brand, color, size, material, etc.)\n`;
        context += `4. Product features (bullet points)\n`;
        context += `5. SEO keywords\n`;
        context += `6. Technical specifications\n\n`;
        context += `Format the response as JSON.`;

        return context;
    }

    /**
     * Run LLaMA-2 generation using Python script
     */
    private async runLLaMAGeneration(
        context: string,
        productId: string
    ): Promise<ProductMetadata> {
        return new Promise((resolve, reject) => {
            const args = [
                this.llamaScriptPath,
                '--prompt', context,
                '--model', this.modelPath,
                '--max-tokens', '1000',
                '--temperature', '0.7'
            ];

            let stdout = '';
            let stderr = '';

            const pythonProcess = spawn(this.pythonPath, args);

            pythonProcess.stdout.on('data', (data) => {
                stdout += data.toString();
            });

            pythonProcess.stderr.on('data', (data) => {
                stderr += data.toString();
            });

            pythonProcess.on('close', (code) => {
                if (code !== 0) {
                    console.error('LLaMA-2 Python stderr:', stderr);
                    reject(new Error(`LLaMA-2 generation failed with code ${code}: ${stderr}`));
                    return;
                }

                try {
                    const result = JSON.parse(stdout);

                    const metadata: ProductMetadata = {
                        title: result.title || 'Product',
                        description: result.description || '',
                        attributes: result.attributes || {},
                        features: result.features || [],
                        keywords: result.keywords || [],
                        specifications: result.specifications || {},
                        confidence: result.confidence || 0.7
                    };

                    resolve(metadata);
                } catch (error: any) {
                    reject(new Error(`Failed to parse LLaMA-2 output: ${error.message}`));
                }
            });

            pythonProcess.on('error', (error) => {
                reject(new Error(`Failed to start LLaMA-2 process: ${error.message}`));
            });
        });
    }

    /**
     * Generate fallback metadata using rule-based approach
     */
    private generateFallbackMetadata(
        rawText: string,
        imageAnalysis?: any,
        category?: string
    ): ProductMetadata {
        console.log('📝 Generating fallback metadata...');

        // Extract basic information from raw text
        const lines = rawText.split('\n').filter(line => line.trim());

        // Generate title
        let title = lines[0] || 'Product';
        if (title.length > 100) {
            title = title.substring(0, 97) + '...';
        }

        // Generate description
        let description = rawText;
        if (imageAnalysis?.detectedObjects) {
            const objects = imageAnalysis.detectedObjects.map((o: any) => o.class).join(', ');
            description += `\n\nThis product features: ${objects}.`;
        }

        // Extract attributes
        const attributes: Record<string, string> = {};

        // Try to extract price
        const priceMatch = rawText.match(/(?:₹|Rs\.?|INR)\s*(\d+(?:,\d+)*(?:\.\d{2})?)/i);
        if (priceMatch) {
            attributes.price = priceMatch[1].replace(/,/g, '');
        }

        // Try to extract brand
        const brandMatch = rawText.match(/(?:brand|manufacturer):\s*([^\n]+)/i);
        if (brandMatch) {
            attributes.brand = brandMatch[1].trim();
        }

        // Try to extract color
        const colorMatch = rawText.match(/(?:color|colour):\s*([^\n]+)/i);
        if (colorMatch) {
            attributes.color = colorMatch[1].trim();
        } else if (imageAnalysis?.colors && imageAnalysis.colors.length > 0) {
            attributes.color = imageAnalysis.colors[0];
        }

        // Try to extract size
        const sizeMatch = rawText.match(/(?:size):\s*([^\n]+)/i);
        if (sizeMatch) {
            attributes.size = sizeMatch[1].trim();
        }

        // Try to extract material
        const materialMatch = rawText.match(/(?:material):\s*([^\n]+)/i);
        if (materialMatch) {
            attributes.material = materialMatch[1].trim();
        }

        if (category) {
            attributes.category = category;
        }

        // Generate features
        const features: string[] = [];
        if (imageAnalysis?.attributes) {
            features.push(...imageAnalysis.attributes);
        }

        // Add generic features based on category
        if (category) {
            features.push(...this.getCategoryFeatures(category));
        }

        // Generate keywords
        const keywords: string[] = [];
        if (category) {
            keywords.push(category.toLowerCase());
        }
        if (attributes.brand) {
            keywords.push(attributes.brand.toLowerCase());
        }
        if (attributes.color) {
            keywords.push(attributes.color.toLowerCase());
        }

        // Extract words from title
        const titleWords = title.toLowerCase().split(/\s+/).filter(w => w.length > 3);
        keywords.push(...titleWords);

        // Generate specifications
        const specifications: Record<string, string> = { ...attributes };

        return {
            title,
            description,
            attributes,
            features: features.slice(0, 10),
            keywords: [...new Set(keywords)].slice(0, 15),
            specifications,
            confidence: 0.6
        };
    }

    /**
     * Get category-specific features
     */
    private getCategoryFeatures(category: string): string[] {
        const categoryFeatures: Record<string, string[]> = {
            'Electronics': [
                'High-quality materials',
                'Durable construction',
                'Latest technology',
                'Energy efficient'
            ],
            'Fashion': [
                'Comfortable fit',
                'Premium quality fabric',
                'Stylish design',
                'Easy to maintain'
            ],
            'Home & Kitchen': [
                'Durable and long-lasting',
                'Easy to clean',
                'Space-saving design',
                'Multi-functional'
            ],
            'Food & Beverage': [
                'Fresh and hygienic',
                'Natural ingredients',
                'No artificial preservatives',
                'Rich in nutrients'
            ],
            'Beauty & Personal Care': [
                'Dermatologically tested',
                'Suitable for all skin types',
                'Long-lasting effect',
                'Natural ingredients'
            ],
            'Sports & Fitness': [
                'Professional grade',
                'Ergonomic design',
                'Durable construction',
                'Lightweight'
            ]
        };

        for (const [key, features] of Object.entries(categoryFeatures)) {
            if (category.toLowerCase().includes(key.toLowerCase())) {
                return features;
            }
        }

        return [
            'High quality',
            'Durable',
            'Reliable',
            'Value for money'
        ];
    }

    /**
     * Generate product title only
     */
    async generateTitle(rawText: string, maxLength: number = 100): Promise<string> {
        try {
            const result = await this.generateProductMetadata(rawText);
            return result.metadata?.title || rawText.substring(0, maxLength);
        } catch (error) {
            return rawText.substring(0, maxLength);
        }
    }

    /**
     * Generate product description only
     */
    async generateDescription(
        rawText: string,
        imageAnalysis?: any,
        minWords: number = 50
    ): Promise<string> {
        try {
            const result = await this.generateProductMetadata(rawText, imageAnalysis);
            return result.metadata?.description || rawText;
        } catch (error) {
            return rawText;
        }
    }

    /**
     * Extract product attributes only
     */
    async extractAttributes(rawText: string): Promise<Record<string, string>> {
        try {
            const result = await this.generateProductMetadata(rawText);
            return result.metadata?.attributes || {};
        } catch (error) {
            return {};
        }
    }
}

export const llama2Service = new LLaMA2Service();
export default llama2Service;

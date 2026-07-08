import OpenAI from 'openai';

/**
 * Advanced AI Vision Service using OpenAI GPT-4 Vision
 * 
 * This service provides state-of-the-art image analysis capabilities:
 * - Accurate object detection for ANY product type
 * - Detailed attribute extraction
 * - Category classification
 * - Material and color detection
 * - Works for toys, games, electronics, fashion, food, etc.
 */

interface ProductAnalysis {
    productName: string;
    category: string;
    subcategory: string;
    description: string;
    attributes: {
        color?: string;
        material?: string;
        brand?: string;
        size?: string;
        type?: string;
    };
    tags: string[];
    confidence: number;
}

class OpenAIVisionService {
    private openai: OpenAI | null = null;
    private apiKey: string | null = null;

    constructor() {
        // Extract OpenAI API key from environment (handles the weird encoding)
        const rawKey = process.env.OPENAI_API_KEY;
        if (rawKey) {
            // Remove null bytes and clean the key
            this.apiKey = rawKey.replace(/\0/g, '').trim();
            if (this.apiKey && this.apiKey.startsWith('sk-')) {
                this.openai = new OpenAI({ apiKey: this.apiKey });
                console.log('✅ OpenAI Vision Service initialized');
            } else {
                console.warn('⚠️  Invalid OpenAI API key format');
            }
        } else {
            console.warn('⚠️  OpenAI API key not found in environment');
        }
    }

    /**
     * Analyze product image using GPT-4 Vision
     */
    async analyzeProductImage(imageBuffer: Buffer): Promise<ProductAnalysis | null> {
        if (!this.openai) {
            console.warn('OpenAI Vision not available - API key missing');
            return null;
        }

        try {
            // Convert image to base64
            const base64Image = imageBuffer.toString('base64');
            const mimeType = this.detectMimeType(imageBuffer);

            console.log('   🤖 Analyzing with GPT-4 Vision (Advanced AI)...');

            const response = await this.openai.chat.completions.create({
                model: 'gpt-4o-mini', // Using gpt-4o-mini for cost efficiency with vision
                messages: [
                    {
                        role: 'user',
                        content: [
                            {
                                type: 'text',
                                text: `Analyze this product image and provide detailed information in JSON format.

IMPORTANT: Be very specific and accurate. Identify the EXACT product type.

Return ONLY valid JSON with this structure:
{
  "productName": "specific product name (e.g., 'Teddy Bear', 'Cricket Bat', 'Blue Shirt')",
  "category": "one of: Electronics & Appliances, Fashion & Lifestyle, Food & Beverages, Health & Personal Care, Home & Garden, Sports & Fitness, Toys & Games, Books & Media, Automotive, Office & Business, Pet Supplies, or General",
  "subcategory": "specific subcategory",
  "description": "detailed 2-3 sentence description",
  "attributes": {
    "color": "primary color if visible",
    "material": "material if identifiable",
    "brand": "brand if visible",
    "size": "size if apparent",
    "type": "specific type/variant"
  },
  "tags": ["relevant", "keywords", "for", "search"],
  "confidence": 0.95
}

Be accurate and specific. If it's a toy, say "Teddy Bear" not "stuffed animal". If it's a shirt, say "Shirt" not "clothing".`
                            },
                            {
                                type: 'image_url',
                                image_url: {
                                    url: `data:${mimeType};base64,${base64Image}`,
                                    detail: 'high'
                                }
                            }
                        ]
                    }
                ],
                max_tokens: 500,
                temperature: 0.3 // Lower temperature for more consistent results
            });

            const content = response.choices[0]?.message?.content;
            if (!content) {
                console.warn('   ⚠️  No response from GPT-4 Vision');
                return null;
            }

            // Parse JSON response
            const jsonMatch = content.match(/\{[\s\S]*\}/);
            if (!jsonMatch) {
                console.warn('   ⚠️  Could not parse GPT-4 Vision response');
                return null;
            }

            const analysis: ProductAnalysis = JSON.parse(jsonMatch[0]);

            console.log(`   ✅ GPT-4 Vision detected: ${analysis.productName}`);
            console.log(`   → Category: ${analysis.category}`);
            console.log(`   → Confidence: ${(analysis.confidence * 100).toFixed(1)}%`);
            if (analysis.attributes.color) {
                console.log(`   → Color: ${analysis.attributes.color}`);
            }
            if (analysis.attributes.material) {
                console.log(`   → Material: ${analysis.attributes.material}`);
            }

            return analysis;
        } catch (error: any) {
            console.error('   ❌ GPT-4 Vision error:', error.message);
            return null;
        }
    }

    /**
     * Detect MIME type from image buffer
     */
    private detectMimeType(buffer: Buffer): string {
        const header = buffer.toString('hex', 0, 4);

        if (header.startsWith('ffd8ff')) return 'image/jpeg';
        if (header.startsWith('89504e47')) return 'image/png';
        if (header.startsWith('47494638')) return 'image/gif';
        if (header.startsWith('52494646')) return 'image/webp';

        return 'image/jpeg'; // Default
    }

    /**
     * Check if service is available
     */
    isAvailable(): boolean {
        return this.openai !== null;
    }
}

export const openAIVisionService = new OpenAIVisionService();
export default openAIVisionService;

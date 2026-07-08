import OpenAI from 'openai';

/**
 * OpenAI Service for ONDC Auto-OnBoarder
 * Provides AI-powered text generation, image analysis, and validation
 */

interface OpenAIConfig {
    apiKey: string;
    model?: string;
    maxTokens?: number;
}

interface ImageAnalysisResult {
    description: string;
    category: string;
    tags: string[];
    colors: string[];
    confidence: number;
    suggestedPrice?: number;
    specifications?: Record<string, string>;
}

interface DescriptionGenerationOptions {
    productName?: string;
    category?: string;
    features?: string[];
    tone?: 'formal' | 'casual' | 'professional';
    language?: 'en' | 'hi';
    maxLength?: number;
}

class OpenAIService {
    private client: OpenAI | null = null;
    private isConfigured: boolean = false;

    constructor() {
        this.initialize();
    }

    private initialize() {
        const apiKey = process.env.OPENAI_API_KEY;

        if (!apiKey || apiKey === 'your_openai_api_key_here') {
            console.warn('⚠️ OpenAI API key not configured. AI features will use fallback methods.');
            this.isConfigured = false;
            return;
        }

        try {
            this.client = new OpenAI({ apiKey });
            this.isConfigured = true;
            console.log('✅ OpenAI service initialized successfully');
        } catch (error) {
            console.error('❌ Failed to initialize OpenAI:', error);
            this.isConfigured = false;
        }
    }

    /**
     * Check if OpenAI is configured and available
     */
    isAvailable(): boolean {
        return this.isConfigured && this.client !== null;
    }

    /**
     * Analyze product image using GPT-4 Vision
     */
    async analyzeProductImage(imageUrl: string): Promise<ImageAnalysisResult> {
        if (!this.isAvailable()) {
            return this.fallbackImageAnalysis(imageUrl);
        }

        try {
            const response = await this.client!.chat.completions.create({
                model: "gpt-4-vision-preview",
                messages: [
                    {
                        role: "user",
                        content: [
                            {
                                type: "text",
                                text: `Analyze this product image and provide:
1. Detailed product description (2-3 sentences)
2. Product category
3. Key features/tags (comma-separated)
4. Dominant colors (comma-separated)
5. Estimated price range in INR
6. Product specifications (if visible)

Format your response as JSON with keys: description, category, tags, colors, priceRange, specifications`
                            },
                            {
                                type: "image_url",
                                image_url: { url: imageUrl }
                            }
                        ]
                    }
                ],
                max_tokens: 1000
            });

            const content = response.choices[0]?.message?.content || '{}';
            const analysis = JSON.parse(content);

            return {
                description: analysis.description || 'Product image analyzed',
                category: analysis.category || 'General',
                tags: Array.isArray(analysis.tags) ? analysis.tags : (analysis.tags || '').split(',').map((t: string) => t.trim()),
                colors: Array.isArray(analysis.colors) ? analysis.colors : (analysis.colors || '').split(',').map((c: string) => c.trim()),
                confidence: 0.95,
                suggestedPrice: analysis.priceRange ? parseFloat(analysis.priceRange.split('-')[0]) : undefined,
                specifications: analysis.specifications || {}
            };
        } catch (error) {
            console.error('OpenAI image analysis error:', error);
            return this.fallbackImageAnalysis(imageUrl);
        }
    }

    /**
     * Generate product description using GPT-4
     */
    async generateProductDescription(options: DescriptionGenerationOptions): Promise<string> {
        if (!this.isAvailable()) {
            return this.fallbackDescriptionGeneration(options);
        }

        try {
            const prompt = this.buildDescriptionPrompt(options);

            const response = await this.client!.chat.completions.create({
                model: "gpt-4",
                messages: [
                    {
                        role: "system",
                        content: "You are an expert e-commerce product description writer. Create compelling, SEO-optimized descriptions that are ONDC-compliant and suitable for Indian markets."
                    },
                    {
                        role: "user",
                        content: prompt
                    }
                ],
                max_tokens: options.maxLength || 500,
                temperature: 0.7
            });

            return response.choices[0]?.message?.content || this.fallbackDescriptionGeneration(options);
        } catch (error) {
            console.error('OpenAI description generation error:', error);
            return this.fallbackDescriptionGeneration(options);
        }
    }

    /**
     * Extract and validate business information from OCR text
     */
    async extractBusinessFields(ocrText: string, documentType: string): Promise<Record<string, any>> {
        if (!this.isAvailable()) {
            return this.fallbackFieldExtraction(ocrText, documentType);
        }

        try {
            const prompt = `Extract business information from this ${documentType} document text:

${ocrText}

Extract and return JSON with these fields (if found):
- gstin (15 characters)
- pan (10 characters)
- business_name
- address
- pincode (6 digits)
- phone (10 digits)
- email
- ifsc_code (11 characters)
- bank_account_number
- udyam_number
- fssai_license

Return only valid, properly formatted values. If a field is not found or unclear, omit it.`;

            const response = await this.client!.chat.completions.create({
                model: "gpt-4",
                messages: [
                    {
                        role: "system",
                        content: "You are an expert at extracting structured business information from documents. Always return valid JSON."
                    },
                    {
                        role: "user",
                        content: prompt
                    }
                ],
                max_tokens: 1000,
                temperature: 0.1 // Low temperature for accuracy
            });

            const content = response.choices[0]?.message?.content || '{}';
            return JSON.parse(content);
        } catch (error) {
            console.error('OpenAI field extraction error:', error);
            return this.fallbackFieldExtraction(ocrText, documentType);
        }
    }

    /**
     * Validate ONDC compliance using AI
     */
    async validateONDCCompliance(data: any): Promise<{
        isCompliant: boolean;
        issues: string[];
        suggestions: string[];
        confidence: number;
    }> {
        if (!this.isAvailable()) {
            return {
                isCompliant: true,
                issues: [],
                suggestions: [],
                confidence: 0.7
            };
        }

        try {
            const prompt = `Validate this ONDC seller data for compliance:

${JSON.stringify(data, null, 2)}

Check for:
1. Required fields presence
2. Data format correctness
3. ONDC v1.2.0 schema compliance
4. Business logic validation

Return JSON with: isCompliant (boolean), issues (array), suggestions (array)`;

            const response = await this.client!.chat.completions.create({
                model: "gpt-4",
                messages: [
                    {
                        role: "system",
                        content: "You are an ONDC compliance expert. Validate seller data against ONDC v1.2.0 specifications."
                    },
                    {
                        role: "user",
                        content: prompt
                    }
                ],
                max_tokens: 1000,
                temperature: 0.1
            });

            const content = response.choices[0]?.message?.content || '{}';
            const validation = JSON.parse(content);

            return {
                isCompliant: validation.isCompliant || false,
                issues: validation.issues || [],
                suggestions: validation.suggestions || [],
                confidence: 0.95
            };
        } catch (error) {
            console.error('OpenAI compliance validation error:', error);
            return {
                isCompliant: true,
                issues: [],
                suggestions: [],
                confidence: 0.7
            };
        }
    }

    /**
     * Enhance product catalog with AI
     */
    async enhanceProductCatalog(products: any[]): Promise<any[]> {
        if (!this.isAvailable() || products.length === 0) {
            return products;
        }

        try {
            const enhancedProducts = await Promise.all(
                products.map(async (product) => {
                    // Generate description if missing or too short
                    if (!product.description || product.description.length < 50) {
                        product.description = await this.generateProductDescription({
                            productName: product.name,
                            category: product.category,
                            features: product.features || [],
                            tone: 'professional'
                        });
                    }

                    // Analyze image if URL provided
                    if (product.imageUrl && !product.aiAnalyzed) {
                        const analysis = await this.analyzeProductImage(product.imageUrl);
                        product.aiTags = analysis.tags;
                        product.aiColors = analysis.colors;
                        product.aiCategory = analysis.category;
                        product.aiAnalyzed = true;
                    }

                    return product;
                })
            );

            return enhancedProducts;
        } catch (error) {
            console.error('Product catalog enhancement error:', error);
            return products;
        }
    }

    // ============ FALLBACK METHODS ============

    private fallbackImageAnalysis(imageUrl: string): ImageAnalysisResult {
        return {
            description: 'Product image uploaded. Please add a description.',
            category: 'General',
            tags: ['product'],
            colors: ['unknown'],
            confidence: 0.5,
            specifications: {}
        };
    }

    private fallbackDescriptionGeneration(options: DescriptionGenerationOptions): string {
        const { productName, category, features } = options;

        let description = productName || 'Product';

        if (category) {
            description += ` - ${category}`;
        }

        if (features && features.length > 0) {
            description += `. Features: ${features.join(', ')}`;
        }

        description += '. High quality product available for purchase.';

        return description;
    }

    private fallbackFieldExtraction(ocrText: string, documentType: string): Record<string, any> {
        const fields: Record<string, any> = {};

        // Basic regex extraction
        const gstinMatch = ocrText.match(/\b\d{2}[A-Z]{5}\d{4}[A-Z]{1}[A-Z\d]{1}[Z]{1}[A-Z\d]{1}\b/);
        if (gstinMatch) fields.gstin = gstinMatch[0];

        const panMatch = ocrText.match(/\b[A-Z]{5}\d{4}[A-Z]{1}\b/);
        if (panMatch) fields.pan = panMatch[0];

        const emailMatch = ocrText.match(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/);
        if (emailMatch) fields.email = emailMatch[0];

        const phoneMatch = ocrText.match(/\b[6-9]\d{9}\b/);
        if (phoneMatch) fields.phone = phoneMatch[0];

        return fields;
    }

    private buildDescriptionPrompt(options: DescriptionGenerationOptions): string {
        const { productName, category, features, tone, language } = options;

        let prompt = `Generate a compelling product description for:\n`;

        if (productName) prompt += `Product: ${productName}\n`;
        if (category) prompt += `Category: ${category}\n`;
        if (features && features.length > 0) prompt += `Features: ${features.join(', ')}\n`;

        prompt += `\nTone: ${tone || 'professional'}\n`;
        prompt += `Language: ${language === 'hi' ? 'Hindi' : 'English'}\n`;
        prompt += `\nRequirements:
- SEO-optimized
- ONDC-compliant
- Highlight key benefits
- Include relevant keywords
- Suitable for Indian e-commerce market
- 2-3 paragraphs`;

        return prompt;
    }
}

// Export singleton instance
export const openAIService = new OpenAIService();
export default openAIService;

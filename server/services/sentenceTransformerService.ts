import { spawn } from 'child_process';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Sentence-Transformers Service - Taxonomy Mapping
 * 
 * Uses Sentence-Transformers (open-source) to:
 * 1. Map products to ONDC-compliant taxonomy categories
 * 2. Calculate semantic similarity between product descriptions and categories
 * 3. Provide confidence scores for category mappings
 * 
 * Sentence-Transformers advantages:
 * - State-of-the-art semantic similarity
 * - Fast inference
 * - Pre-trained on large corpora
 * - Supports 100+ languages
 */

interface TaxonomyMapping {
    category: string;
    subcategory: string;
    taxonomyCode: string;
    confidence: number;
    alternativeMappings?: Array<{
        category: string;
        subcategory: string;
        taxonomyCode: string;
        confidence: number;
    }>;
}

interface SentenceTransformerResponse {
    success: boolean;
    mapping?: TaxonomyMapping;
    error?: string;
    processingTime?: number;
}

// ONDC Taxonomy Categories
const ONDC_TAXONOMY = [
    {
        category: 'Fashion & Lifestyle',
        subcategories: [
            'Apparel',
            'Footwear',
            'Accessories',
            'Jewelry',
            'Watches',
            'Bags & Luggage'
        ],
        code: 'nic2004:18101'
    },
    {
        category: 'Electronics & Appliances',
        subcategories: [
            'Mobile Phones',
            'Computers & Laptops',
            'Cameras',
            'Audio & Video',
            'Home Appliances',
            'Kitchen Appliances'
        ],
        code: 'nic2004:26401'
    },
    {
        category: 'Home & Kitchen',
        subcategories: [
            'Furniture',
            'Home Decor',
            'Kitchen & Dining',
            'Bedding & Linen',
            'Storage & Organization',
            'Lighting'
        ],
        code: 'nic2004:36101'
    },
    {
        category: 'Food & Beverage',
        subcategories: [
            'Fresh Fruits',
            'Fresh Vegetables',
            'Dairy Products',
            'Bakery',
            'Beverages',
            'Packaged Foods',
            'Snacks'
        ],
        code: 'nic2004:15101'
    },
    {
        category: 'Beauty & Personal Care',
        subcategories: [
            'Skincare',
            'Haircare',
            'Makeup',
            'Fragrances',
            'Personal Hygiene',
            'Bath & Body'
        ],
        code: 'nic2004:24520'
    },
    {
        category: 'Health & Wellness',
        subcategories: [
            'Vitamins & Supplements',
            'Medical Devices',
            'Fitness Equipment',
            'Health Monitors',
            'First Aid'
        ],
        code: 'nic2004:24231'
    },
    {
        category: 'Sports & Fitness',
        subcategories: [
            'Sports Equipment',
            'Fitness Accessories',
            'Outdoor Recreation',
            'Cycling',
            'Yoga & Meditation'
        ],
        code: 'nic2004:36309'
    },
    {
        category: 'Books & Media',
        subcategories: [
            'Books',
            'Magazines',
            'Stationery',
            'Office Supplies',
            'Art Supplies'
        ],
        code: 'nic2004:22110'
    },
    {
        category: 'Toys & Games',
        subcategories: [
            'Action Figures',
            'Educational Toys',
            'Board Games',
            'Outdoor Toys',
            'Baby Toys'
        ],
        code: 'nic2004:36501'
    },
    {
        category: 'Baby & Kids',
        subcategories: [
            'Baby Care',
            'Baby Clothing',
            'Baby Gear',
            'Diapers',
            'Feeding'
        ],
        code: 'nic2004:18101'
    },
    {
        category: 'Pet Supplies',
        subcategories: [
            'Pet Food',
            'Pet Accessories',
            'Pet Grooming',
            'Pet Toys',
            'Pet Health'
        ],
        code: 'nic2004:15330'
    },
    {
        category: 'Automotive',
        subcategories: [
            'Car Accessories',
            'Bike Accessories',
            'Car Care',
            'Tools & Equipment'
        ],
        code: 'nic2004:34300'
    },
    {
        category: 'General',
        subcategories: [
            'Miscellaneous'
        ],
        code: 'nic2004:52110'
    }
];

class SentenceTransformerService {
    private pythonPath: string;
    private transformerScriptPath: string;
    private modelName: string;

    constructor() {
        this.pythonPath = process.env.PYTHON_PATH || 'python';
        this.transformerScriptPath = path.join(__dirname, '../../python/sentence_transformer.py');
        this.modelName = process.env.SENTENCE_TRANSFORMER_MODEL || 'all-MiniLM-L6-v2';
    }

    /**
     * Map product to ONDC taxonomy using semantic similarity
     */
    async mapToTaxonomy(
        productDescription: string,
        productTitle?: string,
        imageAnalysis?: any
    ): Promise<SentenceTransformerResponse> {
        const startTime = Date.now();

        try {
            console.log('🗂️ Starting Sentence-Transformer taxonomy mapping...');

            // Prepare product text
            const productText = this.prepareProductText(
                productDescription,
                productTitle,
                imageAnalysis
            );

            // Run semantic similarity analysis
            const mapping = await this.runSemanticMapping(productText);

            const processingTime = Date.now() - startTime;

            return {
                success: true,
                mapping,
                processingTime
            };
        } catch (error: any) {
            console.error('❌ Sentence-Transformer mapping failed:', error);

            // Fallback to keyword-based mapping
            console.log('⚠️ Falling back to keyword-based mapping...');
            const fallbackMapping = this.keywordBasedMapping(
                productDescription,
                productTitle,
                imageAnalysis
            );

            return {
                success: true,
                mapping: fallbackMapping,
                processingTime: Date.now() - startTime
            };
        }
    }

    /**
     * Prepare product text for semantic analysis
     */
    private prepareProductText(
        description: string,
        title?: string,
        imageAnalysis?: any
    ): string {
        let text = '';

        if (title) {
            text += title + '. ';
        }

        text += description;

        if (imageAnalysis) {
            if (imageAnalysis.detectedObjects) {
                const objects = imageAnalysis.detectedObjects.map((o: any) => o.class).join(', ');
                text += ` Detected objects: ${objects}.`;
            }

            if (imageAnalysis.attributes) {
                text += ` Attributes: ${imageAnalysis.attributes.join(', ')}.`;
            }
        }

        return text;
    }

    /**
     * Run semantic mapping using Sentence-Transformers
     */
    private async runSemanticMapping(productText: string): Promise<TaxonomyMapping> {
        return new Promise((resolve, reject) => {
            // Prepare category descriptions for comparison
            const categoryDescriptions = ONDC_TAXONOMY.map(cat => ({
                category: cat.category,
                description: `${cat.category}: ${cat.subcategories.join(', ')}`,
                code: cat.code,
                subcategories: cat.subcategories
            }));

            const args = [
                this.transformerScriptPath,
                '--text', productText,
                '--categories', JSON.stringify(categoryDescriptions),
                '--model', this.modelName,
                '--top-k', '3'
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
                    console.error('Sentence-Transformer Python stderr:', stderr);
                    reject(new Error(`Sentence-Transformer failed with code ${code}: ${stderr}`));
                    return;
                }

                try {
                    const result = JSON.parse(stdout);

                    // Get best match
                    const bestMatch = result.matches[0];
                    const categoryInfo = ONDC_TAXONOMY.find(c => c.category === bestMatch.category);

                    // Determine best subcategory
                    const subcategory = this.determineBestSubcategory(
                        productText,
                        categoryInfo?.subcategories || []
                    );

                    const mapping: TaxonomyMapping = {
                        category: bestMatch.category,
                        subcategory,
                        taxonomyCode: bestMatch.code,
                        confidence: bestMatch.score,
                        alternativeMappings: result.matches.slice(1).map((match: any) => {
                            const altCategoryInfo = ONDC_TAXONOMY.find(c => c.category === match.category);
                            return {
                                category: match.category,
                                subcategory: altCategoryInfo?.subcategories[0] || 'Miscellaneous',
                                taxonomyCode: match.code,
                                confidence: match.score
                            };
                        })
                    };

                    resolve(mapping);
                } catch (error: any) {
                    reject(new Error(`Failed to parse Sentence-Transformer output: ${error.message}`));
                }
            });

            pythonProcess.on('error', (error) => {
                reject(new Error(`Failed to start Sentence-Transformer process: ${error.message}`));
            });
        });
    }

    /**
     * Determine best subcategory based on product text
     */
    private determineBestSubcategory(productText: string, subcategories: string[]): string {
        const lowerText = productText.toLowerCase();

        // Find subcategory with most keyword matches
        let bestSubcategory = subcategories[0] || 'Miscellaneous';
        let maxMatches = 0;

        for (const subcategory of subcategories) {
            const keywords = subcategory.toLowerCase().split(/\s+/);
            const matches = keywords.filter(keyword => lowerText.includes(keyword)).length;

            if (matches > maxMatches) {
                maxMatches = matches;
                bestSubcategory = subcategory;
            }
        }

        return bestSubcategory;
    }

    /**
     * Fallback keyword-based mapping
     */
    private keywordBasedMapping(
        description: string,
        title?: string,
        imageAnalysis?: any
    ): TaxonomyMapping {
        console.log('📝 Using keyword-based taxonomy mapping...');

        const text = this.prepareProductText(description, title, imageAnalysis).toLowerCase();

        // Define keyword patterns for each category
        const categoryKeywords: Record<string, string[]> = {
            'Fashion & Lifestyle': ['clothing', 'apparel', 'fashion', 'dress', 'shirt', 'pants', 'shoes', 'footwear', 'accessories', 'jewelry', 'watch', 'bag'],
            'Electronics & Appliances': ['electronics', 'phone', 'mobile', 'laptop', 'computer', 'camera', 'tv', 'appliance', 'refrigerator', 'washing machine'],
            'Home & Kitchen': ['furniture', 'home', 'kitchen', 'decor', 'bedding', 'dining', 'table', 'chair', 'sofa', 'lighting'],
            'Food & Beverage': ['food', 'beverage', 'fruit', 'vegetable', 'dairy', 'bakery', 'snack', 'drink', 'juice', 'milk'],
            'Beauty & Personal Care': ['beauty', 'skincare', 'haircare', 'makeup', 'cosmetic', 'perfume', 'fragrance', 'shampoo', 'lotion'],
            'Health & Wellness': ['health', 'wellness', 'vitamin', 'supplement', 'medical', 'fitness', 'medicine', 'healthcare'],
            'Sports & Fitness': ['sports', 'fitness', 'exercise', 'gym', 'yoga', 'cycling', 'outdoor', 'athletic'],
            'Books & Media': ['book', 'magazine', 'stationery', 'office', 'pen', 'paper', 'notebook'],
            'Toys & Games': ['toy', 'game', 'puzzle', 'doll', 'action figure', 'board game'],
            'Baby & Kids': ['baby', 'kids', 'children', 'infant', 'toddler', 'diaper', 'feeding'],
            'Pet Supplies': ['pet', 'dog', 'cat', 'animal', 'pet food', 'pet toy'],
            'Automotive': ['car', 'automotive', 'vehicle', 'bike', 'motorcycle', 'auto']
        };

        // Calculate scores for each category
        let bestCategory = 'General';
        let bestScore = 0;

        for (const [category, keywords] of Object.entries(categoryKeywords)) {
            const score = keywords.filter(keyword => text.includes(keyword)).length;
            if (score > bestScore) {
                bestScore = score;
                bestCategory = category;
            }
        }

        // Get category info
        const categoryInfo = ONDC_TAXONOMY.find(c => c.category === bestCategory) || ONDC_TAXONOMY[ONDC_TAXONOMY.length - 1];

        // Determine subcategory
        const subcategory = this.determineBestSubcategory(text, categoryInfo.subcategories);

        // Calculate confidence based on keyword matches
        const confidence = Math.min(0.95, 0.5 + (bestScore * 0.1));

        return {
            category: categoryInfo.category,
            subcategory,
            taxonomyCode: categoryInfo.code,
            confidence
        };
    }

    /**
     * Batch map multiple products
     */
    async batchMapToTaxonomy(
        products: Array<{
            id: string;
            description: string;
            title?: string;
            imageAnalysis?: any;
        }>
    ): Promise<Array<{ id: string; mapping: TaxonomyMapping }>> {
        const results = await Promise.all(
            products.map(async (product) => {
                const result = await this.mapToTaxonomy(
                    product.description,
                    product.title,
                    product.imageAnalysis
                );
                return {
                    id: product.id,
                    mapping: result.mapping!
                };
            })
        );

        return results;
    }

    /**
     * Get all available taxonomy categories
     */
    getTaxonomyCategories(): typeof ONDC_TAXONOMY {
        return ONDC_TAXONOMY;
    }
}

export const sentenceTransformerService = new SentenceTransformerService();
export default sentenceTransformerService;

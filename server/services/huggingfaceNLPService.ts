import { spawn } from 'child_process';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import { v4 as uuidv4 } from 'uuid';
import { getPool } from '../db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * HuggingFace NLP Service - Advanced NLP for Document Understanding & Product Descriptions
 * 
 * Uses transformer models from HuggingFace:
 * - BERT for document classification and entity extraction
 * - T5/BART for text generation and summarization
 * - DistilBERT for fast inference
 * - Custom fine-tuned models for Indian business documents
 */

interface EntityExtraction {
    entity: string;
    type: string;
    confidence: number;
    start: number;
    end: number;
}

interface DocumentClassification {
    documentType: string;
    confidence: number;
    subType?: string;
}

interface ProductDescription {
    title: string;
    description: string;
    features: string[];
    specifications: Record<string, string>;
    keywords: string[];
    confidence: number;
}

interface SentimentAnalysis {
    sentiment: 'positive' | 'negative' | 'neutral';
    score: number;
    confidence: number;
}

interface HuggingFaceNLPResponse {
    success: boolean;
    taskId?: string;
    result?: any;
    error?: string;
    processingTime?: number;
}

// Model configurations
const MODELS = {
    // Document Understanding
    DOCUMENT_CLASSIFIER: 'distilbert-base-uncased-finetuned-sst-2-english',
    ENTITY_EXTRACTION: 'dslim/bert-base-NER',
    INDIAN_NER: 'ai4bharat/indic-bert', // For Indian names, places

    // Text Generation
    PRODUCT_DESCRIPTION: 'facebook/bart-large-cnn',
    TEXT_GENERATION: 'gpt2',
    SUMMARIZATION: 'facebook/bart-large-cnn',

    // Specialized
    QUESTION_ANSWERING: 'deepset/roberta-base-squad2',
    ZERO_SHOT_CLASSIFICATION: 'facebook/bart-large-mnli',
    TRANSLATION: 'Helsinki-NLP/opus-mt-en-hi' // English to Hindi
};

// Business document field types for NER
const BUSINESS_ENTITY_TYPES = [
    'BUSINESS_NAME',
    'PERSON_NAME',
    'ADDRESS',
    'PHONE',
    'EMAIL',
    'GSTIN',
    'PAN',
    'PINCODE',
    'DATE',
    'AMOUNT',
    'PERCENTAGE',
    'LICENSE_NUMBER'
];

class HuggingFaceNLPService {
    private pythonPath: string;
    private nlpScriptPath: string;
    private tempDir: string;
    private modelsDir: string;

    constructor() {
        this.pythonPath = process.env.PYTHON_PATH || 'python';
        this.nlpScriptPath = path.join(__dirname, '..', '..', 'python', 'huggingface_nlp.py');
        this.modelsDir = path.join(__dirname, '..', '..', 'models', 'huggingface');
        this.tempDir = path.join(__dirname, '..', '..', 'temp');
        this.ensureDirs();
    }

    private async ensureDirs() {
        try {
            await fs.mkdir(this.tempDir, { recursive: true });
            await fs.mkdir(this.modelsDir, { recursive: true });
        } catch (error) {
            console.error('Error creating directories:', error);
        }
    }

    /**
     * Extract entities from business documents
     */
    async extractEntities(
        text: string,
        documentType?: string
    ): Promise<HuggingFaceNLPResponse> {
        const startTime = Date.now();
        const taskId = uuidv4();

        try {
            // Choose appropriate model based on document type
            const model = documentType?.includes('Indian') || documentType?.includes('GST')
                ? MODELS.INDIAN_NER
                : MODELS.ENTITY_EXTRACTION;

            const entities = await this.runNLPTask('ner', {
                text,
                model,
                aggregation_strategy: 'simple'
            });

            // Post-process entities for business context
            const processedEntities = this.processBusinessEntities(entities, text);

            const processingTime = Date.now() - startTime;

            return {
                success: true,
                taskId,
                result: {
                    entities: processedEntities,
                    rawEntities: entities,
                    documentType
                },
                processingTime
            };

        } catch (error: any) {
            console.error('Entity extraction error:', error);
            return {
                success: false,
                error: error.message || 'Entity extraction failed'
            };
        }
    }

    /**
     * Classify product into ONDC taxonomy categories
     */
    async classifyProduct(
        productName: string,
        productDescription: string,
        candidateLabels: string[]
    ): Promise<HuggingFaceNLPResponse> {
        const startTime = Date.now();
        const taskId = uuidv4();

        try {
            const textToClassify = `Product Name: ${productName}\nDescription: ${productDescription}`;

            const classification = await this.runNLPTask('zero-shot-classification', {
                text: textToClassify.substring(0, 512),
                candidate_labels: candidateLabels,
                model: MODELS.ZERO_SHOT_CLASSIFICATION
            });

            const processingTime = Date.now() - startTime;

            return {
                success: true,
                taskId,
                result: {
                    category: classification.labels[0],
                    confidence: classification.scores[0],
                    allPredictions: classification.labels.map((label: string, idx: number) => ({
                        label: label,
                        confidence: classification.scores[idx]
                    }))
                },
                processingTime
            };

        } catch (error: any) {
            console.error('Product classification error:', error);
            return {
                success: false,
                error: error.message || 'Product classification failed'
            };
        }
    }

    /**
     * Classify document type
     */
    async classifyDocument(text: string): Promise<HuggingFaceNLPResponse> {
        const startTime = Date.now();
        const taskId = uuidv4();

        try {
            // Use zero-shot classification for document type detection
            const candidateLabels = [
                'GST Certificate',
                'PAN Card',
                'FSSAI License',
                'Udyam Registration',
                'Shop License',
                'Business License',
                'Invoice',
                'Receipt',
                'Contract',
                'Agreement'
            ];

            const classification = await this.runNLPTask('zero-shot-classification', {
                text: text.substring(0, 512), // Limit text length
                candidate_labels: candidateLabels,
                model: MODELS.ZERO_SHOT_CLASSIFICATION
            });

            const processingTime = Date.now() - startTime;

            return {
                success: true,
                taskId,
                result: {
                    documentType: classification.labels[0],
                    confidence: classification.scores[0],
                    allPredictions: classification.labels.map((label: string, idx: number) => ({
                        type: label,
                        confidence: classification.scores[idx]
                    }))
                },
                processingTime
            };

        } catch (error: any) {
            console.error('Document classification error:', error);
            return {
                success: false,
                error: error.message || 'Document classification failed'
            };
        }
    }

    /**
     * Generate product description from image analysis and keywords
     */
    async generateProductDescription(
        productName: string,
        detectedObjects: string[],
        attributes: string[],
        colors: string[],
        category?: string
    ): Promise<HuggingFaceNLPResponse> {
        const startTime = Date.now();
        const taskId = uuidv4();

        try {
            // Create context for generation
            const context = `Product: ${productName}
Category: ${category || 'General'}
Detected Features: ${detectedObjects.join(', ')}
Attributes: ${attributes.join(', ')}
Colors: ${colors.join(', ')}`;

            // Generate title
            const title = await this.generateProductTitle(productName, category, attributes);

            // Generate description
            const description = await this.runNLPTask('text-generation', {
                prompt: `Generate a compelling product description for:\n${context}\n\nDescription:`,
                model: MODELS.TEXT_GENERATION,
                max_length: 200,
                temperature: 0.7,
                top_p: 0.9
            });

            // Extract features
            const features = this.extractProductFeatures(detectedObjects, attributes, colors);

            // Generate specifications
            const specifications = this.generateSpecifications(attributes, colors, category);

            // Extract keywords
            const keywords = this.extractKeywords([productName, ...detectedObjects, ...attributes]);

            const processingTime = Date.now() - startTime;

            return {
                success: true,
                taskId,
                result: {
                    title,
                    // GPT-2 includes the prompt in the output, so we need to strip it
                    description: (description.generated_text || description[0]?.generated_text || '')
                        .replace(`Generate a compelling product description for:\n${context}\n\nDescription:`, '')
                        .trim(),
                    features,
                    specifications,
                    keywords,
                    confidence: 0.85
                } as ProductDescription,
                processingTime
            };

        } catch (error: any) {
            console.error('Product description generation error:', error);
            return {
                success: false,
                error: error.message || 'Product description generation failed'
            };
        }
    }

    /**
     * Generate product title
     */
    private async generateProductTitle(
        productName: string,
        category?: string,
        attributes?: string[]
    ): Promise<string> {
        // Smart title generation
        const parts = [productName];

        if (attributes && attributes.length > 0) {
            // Add top 2 attributes
            parts.push(...attributes.slice(0, 2));
        }

        if (category && category !== 'General') {
            parts.push(`- ${category}`);
        }

        return parts.join(' ');
    }

    /**
     * Extract product features from analysis
     */
    private extractProductFeatures(
        detectedObjects: string[],
        attributes: string[],
        colors: string[]
    ): string[] {
        const features: string[] = [];

        // Add color features
        if (colors.length > 0) {
            features.push(`Available in ${colors.join(', ')} color${colors.length > 1 ? 's' : ''}`);
        }

        // Add attribute features
        attributes.forEach(attr => {
            features.push(`${attr.charAt(0).toUpperCase() + attr.slice(1)} construction`);
        });

        // Add object-based features
        detectedObjects.forEach(obj => {
            if (obj !== 'unknown') {
                features.push(`Includes ${obj}`);
            }
        });

        return features.slice(0, 5); // Limit to top 5 features
    }

    /**
     * Generate product specifications
     */
    private generateSpecifications(
        attributes: string[],
        colors: string[],
        category?: string
    ): Record<string, string> {
        const specs: Record<string, string> = {};

        if (category) {
            specs['Category'] = category;
        }

        if (colors.length > 0) {
            specs['Color'] = colors.join(', ');
        }

        if (attributes.length > 0) {
            specs['Material'] = attributes.join(', ');
        }

        specs['Condition'] = 'New';
        specs['Warranty'] = 'As per manufacturer';

        return specs;
    }

    /**
     * Extract keywords for SEO
     */
    private extractKeywords(terms: string[]): string[] {
        // Remove duplicates and common words
        const commonWords = ['the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for'];

        const keywords = terms
            .flatMap(term => term.toLowerCase().split(/\s+/))
            .filter(word => word.length > 2 && !commonWords.includes(word))
            .filter((word, index, self) => self.indexOf(word) === index);

        return keywords.slice(0, 10); // Top 10 keywords
    }

    /**
     * Summarize long text
     */
    async summarizeText(
        text: string,
        maxLength: number = 150
    ): Promise<HuggingFaceNLPResponse> {
        const startTime = Date.now();
        const taskId = uuidv4();

        try {
            const summary = await this.runNLPTask('summarization', {
                text,
                model: MODELS.SUMMARIZATION,
                max_length: maxLength,
                min_length: Math.floor(maxLength / 3)
            });

            const processingTime = Date.now() - startTime;

            return {
                success: true,
                taskId,
                result: {
                    summary: summary.summary_text || summary[0]?.summary_text || '',
                    originalLength: text.length,
                    summaryLength: (summary.summary_text || '').length
                },
                processingTime
            };

        } catch (error: any) {
            console.error('Summarization error:', error);
            return {
                success: false,
                error: error.message || 'Summarization failed'
            };
        }
    }

    /**
     * Translate text (English to Hindi for Indian market)
     */
    async translateText(
        text: string,
        sourceLang: string = 'en',
        targetLang: string = 'hi'
    ): Promise<HuggingFaceNLPResponse> {
        const startTime = Date.now();
        const taskId = uuidv4();

        try {
            const translation = await this.runNLPTask('translation', {
                text,
                model: MODELS.TRANSLATION,
                src_lang: sourceLang,
                tgt_lang: targetLang
            });

            const processingTime = Date.now() - startTime;

            return {
                success: true,
                taskId,
                result: {
                    translatedText: translation.translation_text || translation[0]?.translation_text || '',
                    sourceLang,
                    targetLang
                },
                processingTime
            };

        } catch (error: any) {
            console.error('Translation error:', error);
            return {
                success: false,
                error: error.message || 'Translation failed'
            };
        }
    }

    /**
     * Answer questions about documents
     */
    async answerQuestion(
        context: string,
        question: string
    ): Promise<HuggingFaceNLPResponse> {
        const startTime = Date.now();
        const taskId = uuidv4();

        try {
            const answer = await this.runNLPTask('question-answering', {
                context,
                question,
                model: MODELS.QUESTION_ANSWERING
            });

            const processingTime = Date.now() - startTime;

            return {
                success: true,
                taskId,
                result: {
                    answer: answer.answer,
                    confidence: answer.score,
                    start: answer.start,
                    end: answer.end
                },
                processingTime
            };

        } catch (error: any) {
            console.error('Question answering error:', error);
            return {
                success: false,
                error: error.message || 'Question answering failed'
            };
        }
    }

    /**
     * Process business entities with domain knowledge
     */
    private processBusinessEntities(entities: any[], text: string): EntityExtraction[] {
        const processed: EntityExtraction[] = [];

        for (const entity of entities) {
            // Map generic NER labels to business-specific types
            let entityType = entity.entity_group || entity.entity;

            // Enhance entity type based on content
            const entityText = entity.word || text.substring(entity.start, entity.end);

            if (/\d{2}[A-Z]{5}\d{4}[A-Z]{1}[A-Z\d]{1}[Z]{1}[A-Z\d]{1}/.test(entityText)) {
                entityType = 'GSTIN';
            } else if (/[A-Z]{5}\d{4}[A-Z]{1}/.test(entityText)) {
                entityType = 'PAN';
            } else if (/\d{6}/.test(entityText)) {
                entityType = 'PINCODE';
            } else if (/\d{10}/.test(entityText)) {
                entityType = 'PHONE';
            } else if (/@/.test(entityText)) {
                entityType = 'EMAIL';
            }

            processed.push({
                entity: entityText,
                type: entityType,
                confidence: entity.score || 0.8,
                start: entity.start || 0,
                end: entity.end || 0
            });
        }

        return processed;
    }

    /**
     * Run NLP task using Python HuggingFace script
     */
    private async runNLPTask(task: string, params: any): Promise<any> {
        return new Promise((resolve, reject) => {
            let resultData = '';
            let errorOutput = '';

            // Create params file
            const paramsFile = path.join(this.tempDir, `${uuidv4()}.json`);

            fs.writeFile(paramsFile, JSON.stringify({ task, ...params }))
                .then(() => {
                    const pythonProcess = spawn(this.pythonPath, [
                        this.nlpScriptPath,
                        '--params', paramsFile
                    ]);

                    pythonProcess.stdout.on('data', (data) => {
                        resultData += data.toString();
                    });

                    pythonProcess.stderr.on('data', (data) => {
                        errorOutput += data.toString();
                    });

                    pythonProcess.on('close', async (code) => {
                        // Cleanup params file
                        await fs.unlink(paramsFile).catch(() => { });

                        if (code === 0 && resultData) {
                            try {
                                const result = JSON.parse(resultData);
                                resolve(result);
                            } catch (error) {
                                reject(new Error('Failed to parse NLP result'));
                            }
                        } else {
                            reject(new Error(`NLP task failed: ${errorOutput || 'Unknown error'}`));
                        }
                    });

                    pythonProcess.on('error', (error) => {
                        reject(new Error(`Failed to start NLP process: ${error.message}`));
                    });
                })
                .catch(reject);
        });
    }

    /**
     * Batch process multiple texts
     */
    async batchProcessTexts(
        texts: string[],
        task: 'ner' | 'classification' | 'summarization',
        params?: any
    ): Promise<HuggingFaceNLPResponse[]> {
        const results = await Promise.all(
            texts.map(text => {
                switch (task) {
                    case 'ner':
                        return this.extractEntities(text);
                    case 'classification':
                        return this.classifyDocument(text);
                    case 'summarization':
                        return this.summarizeText(text);
                    default:
                        return Promise.resolve({ success: false, error: 'Unknown task' });
                }
            })
        );
        return results;
    }

    /**
     * Analyze sentiment (useful for product reviews)
     */
    async analyzeSentiment(text: string): Promise<HuggingFaceNLPResponse> {
        const startTime = Date.now();
        const taskId = uuidv4();

        try {
            const sentiment = await this.runNLPTask('sentiment-analysis', {
                text,
                model: MODELS.DOCUMENT_CLASSIFIER
            });

            const processingTime = Date.now() - startTime;

            return {
                success: true,
                taskId,
                result: {
                    sentiment: sentiment[0].label.toLowerCase(),
                    score: sentiment[0].score,
                    confidence: sentiment[0].score
                } as SentimentAnalysis,
                processingTime
            };

        } catch (error: any) {
            console.error('Sentiment analysis error:', error);
            return {
                success: false,
                error: error.message || 'Sentiment analysis failed'
            };
        }
    }
}

export const huggingfaceNLPService = new HuggingFaceNLPService();
export default huggingfaceNLPService;

import { GoogleGenAI, Type, Schema } from '@google/genai';
import { v4 as uuidv4 } from 'uuid';

// Initialize Gemini Client
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });
const MODEL_NAME = 'gemini-2.5-flash';

/**
 * Robust OCR and Document Extraction using Gemini Multimodal
 */
export async function processDocumentWithRealAI(
    fileBuffer: Buffer,
    mimeType: string,
    docType: string = 'UNKNOWN',
    userId: string = 'anonymous'
): Promise<any> {
    const documentId = uuidv4();
    
    if (!process.env.GEMINI_API_KEY) {
        console.warn('⚠️ GEMINI_API_KEY is not set. Using fallback mock data.');
        return generateMockDocResult(documentId, docType);
    }

    try {
        console.log(`[RealAI] Processing document of type ${docType} using ${MODEL_NAME}...`);
        
        const responseSchema: Schema = {
            type: Type.OBJECT,
            properties: {
                business_name: { type: Type.STRING, description: "The exact legal name of the business or entity." },
                address: { type: Type.STRING, description: "The complete registered address." },
                gstin: { type: Type.STRING, description: "15-character GST Identification Number if present." },
                pan: { type: Type.STRING, description: "10-character PAN number if present." },
                document_type: { type: Type.STRING, description: "Classify this document (e.g., 'GST Certificate', 'PAN Card', 'Bank Statement', 'Udyam Certificate', 'FSSAI License')" }
            },
            required: ["document_type", "business_name"]
        };

        const response = await ai.models.generateContent({
            model: MODEL_NAME,
            contents: [
                {
                    role: 'user',
                    parts: [
                        { text: `Extract the business information from this document. Expected type might be: ${docType}. Extract accurately.` },
                        { inlineData: { data: fileBuffer.toString('base64'), mimeType: mimeType } }
                    ]
                }
            ],
            config: {
                responseMimeType: "application/json",
                responseSchema: responseSchema,
                temperature: 0.1 // Low temperature for factual extraction
            }
        });

        const textRes = response.text;
        if (!textRes) throw new Error("Gemini returned empty text.");
        
        const extractedData = JSON.parse(textRes);
        
        // Format into fields expected by the frontend
        const fields: Record<string, any> = {};
        for (const [key, value] of Object.entries(extractedData)) {
            if (value && key !== 'document_type') {
                fields[key] = { value, confidence: 0.95 };
            }
        }

        return {
            success: true,
            documentId,
            rawText: JSON.stringify(extractedData),
            fields,
            confidence: 0.95,
            ocrMethod: 'Gemini-2.5-Flash Vision',
            documentType: extractedData.document_type || docType
        };

    } catch (error: any) {
        console.error('[RealAI] Document extraction failed:', error);
        return {
            success: false,
            documentId,
            rawText: '',
            fields: {},
            confidence: 0,
            ocrMethod: 'failed',
            documentType: docType,
            error: error.message
        };
    }
}

/**
 * Robust Product Analysis & Taxonomy Mapping using Gemini Multimodal
 */
export async function analyzeProductWithRealAI(
    imageBuffer: Buffer,
    textDescription: string = '',
    mimeType: string = 'image/jpeg'
): Promise<any> {
    if (!process.env.GEMINI_API_KEY) {
        console.warn('⚠️ GEMINI_API_KEY is not set. Using fallback mock data.');
        return generateMockProductResult();
    }

    try {
        console.log(`[RealAI] Analyzing product using ${MODEL_NAME}...`);
        
        const responseSchema: Schema = {
            type: Type.OBJECT,
            properties: {
                productName: { type: Type.STRING, description: "A clean, descriptive name for the product based on the image." },
                category: { type: Type.STRING, description: "The broad e-commerce category (e.g., 'Electronics', 'Grocery', 'Fashion')." },
                subcategory: { type: Type.STRING, description: "The specific subcategory." },
                dominantColors: { type: Type.ARRAY, items: { type: Type.STRING }, description: "List of main colors visible." },
                attributes: { type: Type.OBJECT, description: "Key specifications (e.g., brand, weight, material, size)." }
            },
            required: ["productName", "category", "subcategory"]
        };

        const response = await ai.models.generateContent({
            model: MODEL_NAME,
            contents: [
                {
                    role: 'user',
                    parts: [
                        { text: `Analyze this product image. ${textDescription ? 'User description: ' + textDescription : ''}. Provide a clear product name, category mapping, and extract visual attributes.` },
                        { inlineData: { data: imageBuffer.toString('base64'), mimeType: mimeType } }
                    ]
                }
            ],
            config: {
                responseMimeType: "application/json",
                responseSchema: responseSchema,
                temperature: 0.2
            }
        });

        const textRes = response.text;
        if (!textRes) throw new Error("Gemini returned empty text.");
        
        const result = JSON.parse(textRes);

        return {
            success: true,
            productName: result.productName,
            category: result.category,
            subcategory: result.subcategory,
            taxonomyCode: generateTaxonomyCode(result.category),
            confidence: 0.92,
            dominantColors: result.dominantColors || [],
            detectedObjects: [{ class: result.productName, confidence: 0.95 }],
            attributes: result.attributes || {}
        };
    } catch (error: any) {
        console.error('[RealAI] Product analysis failed:', error);
        return {
            success: false,
            productName: 'Unknown Product',
            category: 'General',
            subcategory: 'Uncategorized',
            confidence: 0,
            dominantColors: [],
            detectedObjects: [],
            attributes: {},
            error: error.message
        };
    }
}

function generateTaxonomyCode(category: string): string {
    const cat = category.toLowerCase();
    if (cat.includes('grocery') || cat.includes('food')) return 'RET10';
    if (cat.includes('fashion') || cat.includes('cloth')) return 'RET12';
    if (cat.includes('electronic')) return 'RET14';
    if (cat.includes('health') || cat.includes('pharma')) return 'RET13';
    if (cat.includes('home') || cat.includes('decor')) return 'RET16';
    return 'RET11';
}

function generateMockDocResult(documentId: string, docType: string) {
    return {
        success: true,
        documentId,
        rawText: "Mock Data (API Key missing)",
        fields: {
            business_name: { value: "Mock Business Pvt Ltd", confidence: 1.0 },
            gstin: { value: "27AADCM9999M1Z9", confidence: 1.0 }
        },
        confidence: 1.0,
        ocrMethod: 'Mock Data',
        documentType: docType
    };
}

function generateMockProductResult() {
    return {
        success: true,
        productName: 'Sample Product (API Key missing)',
        category: 'General',
        subcategory: 'Sample',
        taxonomyCode: 'RET10',
        confidence: 1.0,
        dominantColors: ['White'],
        detectedObjects: [],
        attributes: { Brand: "MockBrand" }
    };
}

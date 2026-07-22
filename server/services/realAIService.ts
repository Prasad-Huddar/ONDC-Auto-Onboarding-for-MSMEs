import Groq from 'groq-sdk';
import { v4 as uuidv4 } from 'uuid';

// Initialize Groq Client
const groq = new Groq({ apiKey: process.env.GROQ_API_KEY || '' });
const VISION_MODEL = 'llama-3.2-11b-vision-preview'; // Ultra-fast free vision model

/**
 * Robust OCR and Document Extraction using Groq Multimodal
 */
export async function processDocumentWithRealAI(
    fileBuffer: Buffer,
    mimeType: string,
    docType: string = 'UNKNOWN',
    userId: string = 'anonymous'
): Promise<any> {
    const documentId = uuidv4();
    
    if (!process.env.GROQ_API_KEY) {
        console.warn('⚠️ GROQ_API_KEY is not set. Using fallback mock data.');
        return generateMockDocResult(documentId, docType);
    }

    try {
        console.log(`[RealAI] Processing document of type ${docType} using ${VISION_MODEL}...`);
        
        const base64Image = fileBuffer.toString('base64');
        const dataUrl = `data:${mimeType};base64,${base64Image}`;

        const prompt = `You are a strict data extraction AI. Look at this document (expected type: ${docType}). 
Extract the following information and output ONLY valid JSON without any markdown formatting.
Required JSON format:
{
  "business_name": "The exact legal name of the business",
  "address": "The complete registered address",
  "gstin": "15-character GST Identification Number if present, otherwise null",
  "pan": "10-character PAN number if present, otherwise null",
  "document_type": "Classify this document (e.g., GST Certificate, PAN Card, Udyam Certificate)"
}`;

        const completion = await groq.chat.completions.create({
            model: VISION_MODEL,
            messages: [
                {
                    role: 'user',
                    content: [
                        { type: 'text', text: prompt },
                        { type: 'image_url', image_url: { url: dataUrl } }
                    ]
                }
            ],
            temperature: 0.1, // Low temperature for factual extraction
        });

        let textRes = completion.choices[0]?.message?.content || '{}';
        
        // Strip markdown if Groq accidentally includes it
        if (textRes.startsWith('```json')) textRes = textRes.substring(7);
        if (textRes.endsWith('```')) textRes = textRes.slice(0, -3);
        
        const extractedData = JSON.parse(textRes.trim());
        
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
            ocrMethod: 'Groq Llama-3.2 Vision',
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
 * Robust Product Analysis & Taxonomy Mapping using Groq Multimodal
 */
export async function analyzeProductWithRealAI(
    imageBuffer: Buffer,
    textDescription: string = '',
    mimeType: string = 'image/jpeg'
): Promise<any> {
    if (!process.env.GROQ_API_KEY) {
        console.warn('⚠️ GROQ_API_KEY is not set. Using fallback mock data.');
        return generateMockProductResult();
    }

    try {
        console.log(`[RealAI] Analyzing product using ${VISION_MODEL}...`);
        
        const base64Image = fileBuffer.toString('base64');
        const dataUrl = `data:${mimeType};base64,${base64Image}`;

        const prompt = `You are an e-commerce product analysis AI. Look at this product image. ${textDescription ? 'User description: ' + textDescription : ''}.
Extract product details and output ONLY valid JSON without markdown formatting.
Required JSON format:
{
  "productName": "A clean, descriptive name for the product based on the image",
  "category": "The broad e-commerce category (e.g., Electronics, Grocery, Fashion)",
  "subcategory": "The specific subcategory",
  "dominantColors": ["List", "of", "main", "colors"],
  "attributes": {"Brand": "...", "Material": "...", "Type": "..."}
}`;

        const completion = await groq.chat.completions.create({
            model: VISION_MODEL,
            messages: [
                {
                    role: 'user',
                    content: [
                        { type: 'text', text: prompt },
                        { type: 'image_url', image_url: { url: dataUrl } }
                    ]
                }
            ],
            temperature: 0.2,
        });

        let textRes = completion.choices[0]?.message?.content || '{}';
        
        // Strip markdown
        if (textRes.startsWith('```json')) textRes = textRes.substring(7);
        if (textRes.endsWith('```')) textRes = textRes.slice(0, -3);
        
        const result = JSON.parse(textRes.trim());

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
    const cat = (category || '').toLowerCase();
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

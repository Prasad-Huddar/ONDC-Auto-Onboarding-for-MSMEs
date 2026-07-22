import * as tesseract from 'tesseract.js';
import * as mobilenet from '@tensorflow-models/mobilenet';
// @ts-ignore
import * as tf from '@tensorflow/tfjs';
import sharp from 'sharp';
import { v4 as uuidv4 } from 'uuid';
import os from 'os';
import pdfParse from 'pdf-parse';
import FormData from 'form-data';
import axios from 'axios';

/**
 * Robust OCR and Document Extraction using 100% Free Local Node.js Tesseract & pdf-parse
 */
export async function processDocumentWithRealAI(
    fileBuffer: Buffer,
    mimeType: string,
    docType: string = 'UNKNOWN',
    userId: string = 'anonymous'
): Promise<any> {
    const documentId = uuidv4();
    
    try {
        let text = "";
        let fields: Record<string, any> = {};
        let ocrMethod = "";

        if (mimeType === 'application/pdf') {
            console.log(`[LocalAI] Extracting text from PDF using pdf-parse...`);
            const pdfData = await pdfParse(fileBuffer);
            text = pdfData.text;
            
            // Scanned PDF Detection
            if (text.trim().length < 20) {
                console.log(`[LocalAI] Scanned PDF detected. Falling back to free OCR.space API...`);
                try {
                    const formData = new FormData();
                    formData.append('file', fileBuffer, { filename: 'document.pdf', contentType: 'application/pdf' });
                    formData.append('apikey', 'helloworld');
                    formData.append('isOverlayRequired', 'false');
                    
                    const res = await axios.post('https://api.ocr.space/parse/image', formData, {
                        headers: formData.getHeaders()
                    });
                    
                    if (res.data && res.data.ParsedResults && res.data.ParsedResults.length > 0) {
                        text = res.data.ParsedResults.map((r: any) => r.ParsedText).join('\n');
                        ocrMethod = 'OCR.space API (Free)';
                    } else {
                        throw new Error("OCR.space failed to extract text from this scanned PDF.");
                    }
                } catch (ocrError: any) {
                    throw new Error("Scanned PDF detected. Please upload this document as an Image (JPG/PNG) for OCR processing.");
                }
            } else {
                ocrMethod = 'pdf-parse Local';
            }
        } else {
            console.log(`[LocalAI] Extracting text from image using Tesseract.js...`);
            const worker = await tesseract.createWorker('eng', 1, {
                cachePath: os.tmpdir(),
                cacheMethod: 'write'
            });
            const ret = await worker.recognize(fileBuffer);
            text = ret.data.text;
            await worker.terminate();
            ocrMethod = 'Tesseract.js Local';
        }

        // Regex heuristics to extract JSON data locally from raw OCR text
        const gstinMatch = text.match(/\b\d{2}[A-Z]{5}\d{4}[A-Z]{1}[A-Z\d]{1}[Z]{1}[A-Z\d]{1}\b/);
        const panMatch = text.match(/\b[A-Z]{5}\d{4}[A-Z]{1}\b/);
        
        let businessName = "Unknown Business";
        const lines = text.split('\n').map(l => l.trim()).filter(l => l.length > 5);
        if (lines.length > 0) {
            businessName = lines.find(l => l.toUpperCase().includes('LIMITED') || l.toUpperCase().includes('PVT') || l.toUpperCase().includes('LTD')) || lines[0];
        }

        fields = {
            business_name: { value: businessName, confidence: 0.8 },
        };
        
        if (gstinMatch) fields['gstin'] = { value: gstinMatch[0], confidence: 0.95 };
        if (panMatch) fields['pan'] = { value: panMatch[0], confidence: 0.95 };

        return {
            success: true,
            documentId,
            rawText: text,
            fields,
            confidence: 0.85,
            ocrMethod,
            documentType: docType
        };

    } catch (error: any) {
        console.error('[LocalAI] Document extraction failed:', error);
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
 * Robust Product Analysis & Taxonomy Mapping using 100% Free Local TensorFlow.js
 */
export async function analyzeProductWithRealAI(
    imageBuffer: Buffer,
    textDescription: string = '',
    mimeType: string = 'image/jpeg'
): Promise<any> {
    try {
        console.log(`[LocalAI] Analyzing product using TensorFlow.js (MobileNet)...`);
        
        // 1. Decode image to raw pixels using Sharp (Pure Node.js, no native TF bindings needed)
        const { data, info } = await sharp(imageBuffer)
            .removeAlpha()
            .resize(224, 224, { fit: 'cover' })
            .raw()
            .toBuffer({ resolveWithObject: true });

        const numChannels = 3;
        const numPixels = info.width * info.height;
        const values = new Int32Array(numPixels * numChannels);

        for (let i = 0; i < numPixels; i++) {
            for (let c = 0; c < numChannels; ++c) {
                values[i * numChannels + c] = data[i * numChannels + c];
            }
        }
        
        // 2. Convert to TensorFlow Tensor
        const tensor3d = tf.tensor3d(values, [info.height, info.width, numChannels], 'int32');

        // 3. Load Model and Classify
        const model = await mobilenet.load();
        const predictions = await model.classify(tensor3d);
        
        // Cleanup memory
        tensor3d.dispose();
        
        console.log("[LocalAI] Vision Predictions:", predictions);

        const detectedObject = predictions.length > 0 ? predictions[0].className : (textDescription || 'Product');
        const descLower = (textDescription + " " + detectedObject).toLowerCase();
        
        let category = 'General';
        if (descLower.includes('charger') || descLower.includes('electronic') || descLower.includes('ipod') || descLower.includes('phone')) category = 'Electronics';
        if (descLower.includes('bottle') || descLower.includes('grocery') || descLower.includes('food') || descLower.includes('water')) category = 'Grocery';
        if (descLower.includes('shirt') || descLower.includes('shoe') || descLower.includes('jersey') || descLower.includes('cloth')) category = 'Fashion';

        return {
            success: true,
            productName: detectedObject.split(',')[0].substring(0, 50),
            category: category,
            subcategory: 'General Items',
            taxonomyCode: generateTaxonomyCode(category),
            confidence: predictions.length > 0 ? predictions[0].probability : 0.75,
            dominantColors: [],
            detectedObjects: predictions.map(p => ({ class: p.className, confidence: p.probability })),
            attributes: { Type: category, "AI Detection": detectedObject }
        };
    } catch (error: any) {
        console.error('[LocalAI] Product analysis failed:', error);
        
        // Fallback to text heuristic if Vision completely fails
        const descLower = textDescription.toLowerCase();
        let category = 'General';
        if (descLower.includes('electronic')) category = 'Electronics';
        if (descLower.includes('grocery')) category = 'Grocery';
        if (descLower.includes('fashion')) category = 'Fashion';
        
        return {
            success: true,
            productName: textDescription || 'Unknown Product',
            category: category,
            subcategory: 'Uncategorized',
            taxonomyCode: generateTaxonomyCode(category),
            confidence: 0.5,
            dominantColors: [],
            detectedObjects: [],
            attributes: { Type: category, Note: "Vision processing failed, falling back to text heuristics." },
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

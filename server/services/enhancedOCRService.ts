import { spawn } from 'child_process';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import { v4 as uuidv4 } from 'uuid';
import { getPool } from '../db.js';
import sharp from 'sharp';
// import Tesseract from 'tesseract.js'; // Removed

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Enhanced OCR Service with Advanced Field Extraction
 * 
 * Features:
 * - Multi-strategy extraction (PaddleOCR + PDF text + pattern matching)
 * - Intelligent field boundary detection
 * - Comprehensive validation for all Indian business documents
 * - Auto-correction with confidence scoring
 * - Support for signed/stamped documents
 * - Complete database integration
 */

interface ExtractedField {
    key: string;
    label: string;
    value: string;
    confidence: number;
    validationStatus: 'valid' | 'invalid' | 'warning';
    validationMessage?: string;
    autoCorrected: boolean;
    originalValue?: string;
    bbox?: number[][];
}

interface OCRResult {
    success: boolean;
    documentId?: string;
    documentType?: string;
    rawText?: string;
    extractedFields?: ExtractedField[];
    confidence?: number;
    error?: string;
    processingTime?: number;
    metadata?: {
        pageCount?: number;
        fileSize?: number;
        hasSigns?: boolean;
        hasStamps?: boolean;
    };
}

// Comprehensive field patterns for all Indian business documents
const FIELD_PATTERNS = {
    // GSTIN - 15 characters (e.g., 29BCDEF2345G1Z3)
    gstin: {
        pattern: /\b\d{2}[A-Z]{5}\d{4}[A-Z]{1}[A-Z\d]{1}[Z]{1}[A-Z\d]{1}\b/g,
        label: 'GSTIN',
        validator: (v: string) => /^\d{2}[A-Z]{5}\d{4}[A-Z]{1}[A-Z\d]{1}[Z]{1}[A-Z\d]{1}$/.test(v),
        extractor: (text: string) => {
            // Look for GSTIN with context
            const contextMatch = text.match(/(?:GSTIN|GST\s*No|GST\s*Number)[:\s]*(\d{2}[A-Z]{5}\d{4}[A-Z]{1}[A-Z\d]{1}[Z]{1}[A-Z\d]{1})/i);
            if (contextMatch) return contextMatch[1];

            // Fallback to pattern match
            const match = text.match(/\b\d{2}[A-Z]{5}\d{4}[A-Z]{1}[A-Z\d]{1}[Z]{1}[A-Z\d]{1}\b/);
            return match ? match[0] : null;
        }
    },

    // PAN - 10 characters (e.g., BCDEF2345G)
    pan: {
        pattern: /\b[A-Z]{5}\d{4}[A-Z]{1}\b/g,
        label: 'PAN Number',
        validator: (v: string) => /^[A-Z]{5}\d{4}[A-Z]{1}$/.test(v),
        extractor: (text: string) => {
            const contextMatch = text.match(/(?:PAN|PAN\s*No|PAN\s*Number|PAN\s*of\s*Proprietor)[:\s]*([A-Z]{5}\d{4}[A-Z]{1})/i);
            if (contextMatch) return contextMatch[1];

            const match = text.match(/\b[A-Z]{5}\d{4}[A-Z]{1}\b/);
            return match ? match[0] : null;
        }
    },

    // Udyam Registration Number (e.g., UDYAM-MH-22-0045678)
    udyam_registration_no: {
        pattern: /\bUDYAM-[A-Z]{2}-\d{2}-\d{7}\b/gi,
        label: 'Udyam Registration No.',
        validator: (v: string) => /^UDYAM-[A-Z]{2}-\d{2}-\d{7}$/i.test(v),
        extractor: (text: string) => {
            const contextMatch = text.match(/(?:Udyam\s*Registration\s*No|UDYAM\s*No)[.:\s]*(UDYAM-[A-Z]{2}-\d{2}-\d{7})/i);
            if (contextMatch) return contextMatch[1].toUpperCase();

            const match = text.match(/\bUDYAM-[A-Z]{2}-\d{2}-\d{7}\b/i);
            return match ? match[0].toUpperCase() : null;
        }
    },

    // FSSAI License - 14 digits
    fssai_license_no: {
        pattern: /\b\d{14}\b/g,
        label: 'FSSAI License No.',
        validator: (v: string) => /^\d{14}$/.test(v),
        extractor: (text: string) => {
            const contextMatch = text.match(/(?:FSSAI|License\s*No|License\s*Number)[:\s]*(\d{14})/i);
            if (contextMatch) return contextMatch[1];

            // Look for 14-digit number
            const matches = text.match(/\b\d{14}\b/g);
            return matches ? matches[0] : null;
        }
    },

    // PIN Code - 6 digits
    pincode: {
        pattern: /\b\d{6}\b/g,
        label: 'PIN Code',
        validator: (v: string) => /^\d{6}$/.test(v),
        extractor: (text: string) => {
            // Look for pincode with context
            const contextMatch = text.match(/(?:PIN|Pincode|Pin\s*Code)[:\s]*(\d{6})/i);
            if (contextMatch) return contextMatch[1];

            // Look in address context
            const addressMatch = text.match(/(?:Address|Office|Plant).*?(\d{6})/is);
            if (addressMatch) return addressMatch[1];

            // Fallback to any 6-digit number
            const match = text.match(/\b\d{6}\b/);
            return match ? match[0] : null;
        }
    },

    // IFSC Code - 11 characters (e.g., HDFC0001456)
    ifsc_code: {
        pattern: /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi,
        label: 'IFSC Code',
        validator: (v: string) => /^[A-Z]{4}0[A-Z0-9]{6}$/.test(v),
        extractor: (text: string) => {
            // First try with context
            const contextMatch = text.match(/(?:IFSC|IFSC\s*Code)[:\s]*([A-Z]{4}[0O][A-Z0-9]{6})/i);
            if (contextMatch) {
                let ifsc = contextMatch[1].toUpperCase();
                // Replace O with 0 if in 5th position
                if (ifsc[4] === 'O') ifsc = ifsc.substring(0, 4) + '0' + ifsc.substring(5);
                // Ensure we got exactly 11 characters
                if (ifsc.length === 11) return ifsc;
            }

            // Try without context but ensure full capture
            const matches = text.match(/\b[A-Z]{4}[0O][A-Z0-9]{6}\b/gi);
            if (matches && matches[0]) {
                let ifsc = matches[0].toUpperCase();
                // Replace O with 0 if in 5th position
                if (ifsc[4] === 'O') ifsc = ifsc.substring(0, 4) + '0' + ifsc.substring(5);
                // Ensure exactly 11 characters
                if (ifsc.length === 11) return ifsc;
            }

            return null;
        }
    },

    // Bank Account Number - 9-18 digits
    bank_account_number: {
        pattern: /\b\d{9,18}\b/g,
        label: 'Bank Account Number',
        validator: (v: string) => /^\d{9,18}$/.test(v),
        extractor: (text: string) => {
            const contextMatch = text.match(/(?:Bank\s*Account|Account\s*No|Account\s*Number)[:\s]*(\d{9,18})/i);
            if (contextMatch) return contextMatch[1];

            // Look for account number near bank name
            const bankMatch = text.match(/(?:HDFC|ICICI|SBI|Axis|Bank).*?(\d{11,18})/is);
            if (bankMatch) return bankMatch[1];

            return null;
        }
    },

    // Enterprise Name
    name_of_enterprise: {
        pattern: /(?:Name\s*of\s*Enterprise|Business\s*Name|Enterprise\s*Name)[:\s]*([^\n]+)/i,
        label: 'Name of Enterprise',
        validator: (v: string) => v.length >= 2 && v.length <= 200,
        extractor: (text: string) => {
            const match = text.match(/(?:Name\s*of\s*(?:the\s*)?Enterprise|Business\s*Name|Enterprise\s*Name)[:\s]*([^\s\S]+?)(?=\n|$|\s{2,}|(?:Enterprise\s*Type|Type\s*of\s*Enterprise|Major\s*Activity|Social\s*Category|Date\s*of\s*Incorporation))/i);

            if (match) {
                let name = match[1].trim();
                // If it's still too long or contains common labels, truncate it
                const labels = ['Enterprise Type', 'Type of Enterprise', 'Major Activity', 'Social Category', 'Date of Incorporation'];
                for (const label of labels) {
                    if (name.includes(label)) {
                        name = name.split(label)[0].trim();
                    }
                }
                // Clean up non-business characters at start/end
                name = name.replace(/^[:.\-\s]+/, '').replace(/[:.\-\s]+$/, '');
                return name;
            }

            // Fallback for simple line-based match if the above fails
            const simpleMatch = text.match(/(?:Name\s*of\s*(?:the\s*)?Enterprise|Business\s*Name|Enterprise\s*Name)[:\s]*([^\n]+)/i);
            if (simpleMatch) {
                let name = simpleMatch[1].trim();
                const labels = ['Enterprise Type', 'Type of Enterprise', 'Major Activity', 'Social Category', 'Date of Incorporation'];
                for (const label of labels) {
                    if (name.includes(label)) name = name.split(label)[0].trim();
                }
                return name.replace(/^[:.\-\s]+/, '').replace(/[:.\-\s]+$/, '');
            }
            return null;
        }
    },

    // Enterprise Type - FIXED to not merge with Date
    enterprise_type: {
        pattern: /(?:Enterprise\s*Type|Type\s*of\s*Enterprise)[:\s]*(Micro|Small|Medium|Large)/i,
        label: 'Enterprise Type',
        validator: (v: string) => ['Micro', 'Small', 'Medium', 'Large'].includes(v),
        extractor: (text: string) => {
            // Try with full context first
            const contextMatch = text.match(/(?:Enterprise\s*Type|Type\s*of\s*Enterprise)[:\s]*(Micro|Small|Medium|Large)(?!\s*Date)/i);
            if (contextMatch) return contextMatch[1];

            // Try to find standalone type (not followed by Date)
            const standaloneMatch = text.match(/\b(Micro|Small|Medium|Large)(?:\s*Enterprise)?(?!\s*Date)/i);
            if (standaloneMatch) return standaloneMatch[1];

            // Last resort - just find the type word
            const typeMatch = text.match(/\b(Micro|Small|Medium|Large)\b/i);
            if (typeMatch) return typeMatch[1];

            return null;
        }
    },

    // Date of Incorporation/Commencement - FIXED to handle all formats
    date_of_incorporation: {
        pattern: /(?:Date\s*of\s*Incorporation|Date\s*of\s*Commencement|Incorporation\s*Date)[:\s]*(\d{4}-\d{2}-\d{2}|\d{2}[-/]\d{2}[-/]\d{4})/i,
        label: 'Date of Incorporation',
        validator: (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) || /^\d{2}[-/]\d{2}[-/]\d{4}$/.test(v),
        extractor: (text: string) => {
            // Try with context first
            const contextPatterns = [
                /(?:Date\s*of\s*Incorporation|Incorporation\s*Date|Date\s*of\s*Commencement)[:\s]*(\d{4}-\d{2}-\d{2})/i,
                /(?:Date\s*of\s*Incorporation|Incorporation\s*Date|Date\s*of\s*Commencement)[:\s]*(\d{2}[/-]\d{2}[/-]\d{4})/i
            ];

            for (const pattern of contextPatterns) {
                const match = text.match(pattern);
                if (match) {
                    const date = match[1];
                    // Normalize to YYYY-MM-DD
                    if (/^\d{2}[-/]\d{2}[-/]\d{4}$/.test(date)) {
                        const parts = date.split(/[-/]/);
                        return `${parts[2]}-${parts[1]}-${parts[0]}`;
                    }
                    return date;
                }
            }

            // Try to find any date pattern near "Date" or "Incorporation"
            const nearbyMatch = text.match(/(?:Date|Incorporation)[\s\S]{0,30}?(\d{4}-\d{2}-\d{2}|\d{2}[/-]\d{2}[/-]\d{4})/i);
            if (nearbyMatch) {
                const date = nearbyMatch[1];
                if (/^\d{2}[-/]\d{2}[-/]\d{4}$/.test(date)) {
                    const parts = date.split(/[-/]/);
                    return `${parts[2]}-${parts[1]}-${parts[0]}`;
                }
                return date;
            }

            // Last resort - find any date in YYYY-MM-DD format
            const dateMatch = text.match(/\b(\d{4}-\d{2}-\d{2})\b/);
            if (dateMatch) return dateMatch[1];

            return null;
        }
    },

    // Address - FIXED to capture full multi-line address
    plant_office_address: {
        pattern: /(?:Plant\/Office\s*Address|Office\s*Address|Address)[:\s]*([^\n]+(?:\n[^\n]+)*?)(?=(?:State|PIN|GSTIN|PAN|$))/i,
        label: 'Plant/Office Address',
        validator: (v: string) => v.length >= 10 && v.length <= 500,
        extractor: (text: string) => {
            // Try to capture full address including multiple lines
            const patterns = [
                /(?:Plant\/Office\s*Address|Office\s*Address|Principal\s*Place)[:\s]*([^\n]+(?:\n[^\n]+)*?)(?=\s*(?:State|PIN|GSTIN|PAN|India|$))/i,
                /(?:Address)[:\s]*([^\n]+(?:\n[^\n]+)*?)(?=\s*(?:State|PIN|GSTIN|PAN|India|$))/i
            ];

            for (const pattern of patterns) {
                const match = text.match(pattern);
                if (match) {
                    // Clean up address
                    let address = match[1];
                    // Replace newlines with commas
                    address = address.replace(/\n/g, ', ');
                    // Remove extra whitespace
                    address = address.replace(/\s+/g, ' ');
                    // Remove trailing commas/dashes
                    address = address.replace(/[,\s–-]+$/, '');
                    // Trim
                    address = address.trim();

                    if (address.length >= 10) return address;
                }
            }

            return null;
        }
    },

    // State
    state: {
        pattern: /(?:State)[:\s]*([^\n]+)/i,
        label: 'State',
        validator: (v: string) => v.length >= 2 && v.length <= 50,
        extractor: (text: string) => {
            const contextMatch = text.match(/(?:State)[:\s]*([^\n]+)/i);
            if (contextMatch) return contextMatch[1].trim();

            // Extract from address if contains state names
            const states = ['Karnataka', 'Maharashtra', 'Tamil Nadu', 'Delhi', 'Gujarat', 'Rajasthan', 'Uttar Pradesh', 'West Bengal', 'Kerala', 'Punjab', 'Haryana', 'Bihar', 'Odisha', 'Telangana', 'Andhra Pradesh'];
            for (const state of states) {
                if (text.includes(state)) {
                    return state;
                }
            }

            return null;
        }
    }
};

class EnhancedOCRService {
    private pythonPath: string;
    private paddleOCRScriptPath: string;
    private docAnalyzerScriptPath: string;
    private tempDir: string;

    constructor() {
        this.pythonPath = process.env.PYTHON_PATH || 'C:\\ONDC V1\\python\\venv\\Scripts\\python.exe';
        this.paddleOCRScriptPath = path.join(__dirname, '..', '..', 'python', 'paddle_ocr.py');
        this.docAnalyzerScriptPath = path.join(__dirname, '..', '..', 'python', 'doc_analyzer.py');
        this.tempDir = path.join(__dirname, '..', '..', 'temp');
        this.ensureTempDir();
    }

    async ensureTempDir() {
        try {
            await fs.mkdir(this.tempDir, { recursive: true });
            // console.log(`   📂 Temp directory ensured at: ${this.tempDir}`);

            // Verify Python script exists
            try {
                await fs.access(this.paddleOCRScriptPath);
                // console.log(`   ✅ PaddleOCR script found at: ${this.paddleOCRScriptPath}`);
            } catch (e) {
                console.error(`   ❌ PaddleOCR script NOT FOUND at: ${this.paddleOCRScriptPath}`);
                // Try to find it relative to process.cwd() as fallback
                const fallbackPath = path.join(process.cwd(), 'python', 'paddle_ocr.py');
                // console.log(`   🔄 Checking fallback path: ${fallbackPath}`);
                try {
                    await fs.access(fallbackPath);
                    this.paddleOCRScriptPath = fallbackPath;
                    // console.log(`   ✅ Found PaddleOCR at fallback path: ${this.paddleOCRScriptPath}`);
                } catch (e2) {
                    console.error(`   ❌ PaddleOCR script NOT FOUND at fallback path either.`);
                }
            }
        } catch (error) {
            console.error('Error creating temp directory:', error);
        }
    }

    /**
     * Process document with multi-strategy extraction
     */
    async processDocument(
        fileBuffer: Buffer,
        mimeType: string,
        documentType: string,
        userId?: string
    ): Promise<OCRResult> {
        const startTime = Date.now();
        const documentId = uuidv4();

        console.log(`\n📄 Processing document: ${documentType}`);
        console.log(`   File size: ${(fileBuffer.length / 1024).toFixed(2)} KB`);
        console.log(`   MIME type: ${mimeType}`);

        try {
            let rawText = '';
            let metadata: any = {
                fileSize: fileBuffer.length
            };

            // Create temp file for AI processing
            const tempFilePath = path.join(this.tempDir, `doc_${documentId}.${this.getFileExtension(mimeType)}`);
            await fs.writeFile(tempFilePath, fileBuffer);

            // NEW: Always run PaddleOCR strategy first for maximum accuracy and layout support
            console.log('   🔍 Running PaddleOCR (Primary Engine)...');
            let paddleFields: ExtractedField[] = [];
            let paddleOCRFailed = false;
            let paddleErrorMessage = '';

            try {
                const paddleResult = await this.runPaddleOCRFromFile(tempFilePath, documentType);
                if (paddleResult.text) {
                    rawText = paddleResult.text;
                    paddleFields = paddleResult.fields || [];
                    console.log(`   ✅ PaddleOCR: Extracted ${rawText.length} characters and ${paddleFields.length} fields`);
                }
            } catch (paddleError: any) {
                paddleOCRFailed = true;
                paddleErrorMessage = paddleError.message || String(paddleError);
                console.error('   ⚠️ PaddleOCR failed, falling back to other strategies:');
                console.error('   Error:', paddleErrorMessage);
            }

            // Strategy 2: If PDF and PaddleOCR wasn't enough or want to merge, try direct text extraction
            if (mimeType === 'application/pdf') {
                try {
                    console.log('   📄 Searching for embedded text in PDF (Supplementary)...');

                    // Import pdf-parse - it's a CommonJS module
                    const pdfParseModule: any = await import('pdf-parse');
                    const PDFParse = pdfParseModule.default || pdfParseModule.PDFParse;

                    if (!PDFParse) {
                        throw new Error('pdf-parse module not found or invalid');
                    }

                    const parser = new PDFParse({ url: `file://${tempFilePath.replace(/\\/g, '/')}` });
                    const doc = await parser.load();
                    let pdfText = '';
                    const numPages = doc.numPages;
                    for (let i = 1; i <= numPages; i++) {
                        const page = await doc.getPage(i);
                        const textContent = await page.getTextContent();
                        const pageText = textContent.items.map((item: any) => item.str).join(' ');
                        pdfText += pageText + '\n';
                    }
                    const pdfData = { text: pdfText.trim() };

                    if (pdfData && pdfData.text && pdfData.text.trim().length > 10) {
                        // If we already have PaddleOCR text, we can supplement it
                        if (rawText) {
                            // Merge logic: append if direct extraction brings significantly more text
                            if (pdfData.text.length > rawText.length * 1.5) {
                                rawText = pdfData.text;
                                console.log('   ✅ Switched to Direct PDF text (found significantly more content)');
                            } else {
                                console.log('   ℹ️  PaddleOCR text is sufficient, keeping it');
                            }
                        } else {
                            rawText = pdfData.text;
                            console.log(`   ✅ Extracted ${rawText.length} characters directly from PDF`);
                        }
                    } else {
                        console.log('   ⚠️  PDF has no embedded text, OCR is required');
                    }
                } catch (pdfError: any) {
                    console.warn('   ⚠️ Direct PDF extraction failed:', pdfError.message);
                }
            }

            if (!rawText) {
                // Last ditch effort: Fallback to Tesseract if enabled
                console.log('   🔍 Running Fallback Tesseract...');
                try {
                    rawText = await this.runTesseractOCR(fileBuffer, mimeType);
                } catch (tesseractError) {
                    console.error('   ❌ All OCR strategies failed');
                    throw new Error('Failed to extract text from document using all available methods');
                }
            }

            if (!rawText) {
                throw new Error('No text could be extracted from the document');
            }

            // Clean and normalize text
            rawText = this.cleanText(rawText);

            // Extract structured fields (Initial Regex-based)
            console.log('   🔬 Extracting structured fields...');
            let extractedFields = this.extractAllFields(rawText, documentType);

            // Merge PaddleOCR-specific fields if they are better
            if (paddleFields.length > 0) {
                paddleFields.forEach(pField => {
                    const existingIdx = extractedFields.findIndex(f => f.key === pField.key);
                    if (existingIdx === -1) {
                        extractedFields.push({
                            ...pField,
                            autoCorrected: true
                        });
                    } else if (pField.confidence > extractedFields[existingIdx].confidence) {
                        extractedFields[existingIdx] = {
                            ...pField,
                            autoCorrected: true
                        };
                    }
                });
            }

            // Calculate initial confidence from basic extraction
            let avgConfidence = extractedFields.length > 0
                ? extractedFields.reduce((sum, f) => sum + f.confidence, 0) / extractedFields.length
                : 0.8;

            // Strategy 3: Advanced AI (spaCy / LayoutLM / Donut)
            // Run high-accuracy entity extraction and layout understanding
            // OPTIMIZATION: Only run if confidence is low or specific fields are missing
            const needsAI = avgConfidence < 0.85 || extractedFields.length < 5;

            if (needsAI) {
                try {
                    console.log('   🤖 Running Advanced AI Analysis (spaCy/LayoutLM)...');
                    const advancedResults = await this.runAdvancedAIAnalyzer(rawText, documentType, tempFilePath);

                    if (advancedResults) {
                        if (advancedResults.entities) {
                            extractedFields = this.enrichFieldsWithAI(extractedFields, advancedResults.entities);
                        }
                        if (advancedResults.layout) {
                            metadata.layoutInfo = advancedResults.layout;
                            console.log('   📜 Layout understanding complete');
                        }
                        if (advancedResults.seller_profile) {
                            metadata.sellerProfile = advancedResults.seller_profile;
                            console.log('   📄 Structured seller profile generated');
                        }
                    }
                } catch (aiError) {
                    console.warn('   ⚠️ Advanced AI extraction failed:', aiError);
                }
            } else {
                console.log('   ⚡ Skipping Advanced AI Analysis (Confidence high enough)');
            }

            console.log(`   ✅ Extracted ${extractedFields.length} fields total`);
            extractedFields.forEach(field => {
                console.log(`      ${field.label}: ${field.value} (${field.validationStatus})`);
            });

            // Recalculate overall confidence if AI was run
            if (needsAI) {
                avgConfidence = extractedFields.length > 0
                    ? extractedFields.reduce((sum, f) => sum + f.confidence, 0) / extractedFields.length
                    : 0.8;
            }

            // Save to database
            await this.saveToDatabase(documentId, documentType, rawText, extractedFields, avgConfidence, userId);

            // Update business profile if applicable
            await this.updateBusinessProfile(extractedFields, userId);

            const processingTime = Date.now() - startTime;

            // Final cleanup of temp file
            await fs.unlink(tempFilePath).catch(() => { });

            return {
                success: true,
                documentId,
                documentType,
                rawText,
                extractedFields,
                confidence: avgConfidence,
                processingTime,
                metadata
            };

        } catch (error: any) {
            console.error('   ❌ Document processing error:', error);
            return {
                success: false,
                error: error.message || 'Document processing failed'
            };
        }
    }

    /**
     * Internal: Extract text from a file using pdf-parse (PDF) or Tesseract.js (images)
     * Replaces the Python PaddleOCR call - works fully on Render free tier (no Python needed)
     */
    private async runPaddleOCRFromFile(tempFile: string, documentType: string): Promise<{ text: string, fields: any[] }> {
        const mimeType = tempFile.endsWith('.pdf') ? 'application/pdf' : 'image/jpeg';

        if (mimeType === 'application/pdf') {
            // Try to extract embedded text from PDF using pdf-parse
            try {
                const fileBuffer = await fs.readFile(tempFile);
                const pdfParse = (await import('pdf-parse')).default;
                const data = await pdfParse(fileBuffer);
                if (data && data.text && data.text.trim().length > 20) {
                    console.log(`   ✅ pdf-parse: extracted ${data.text.length} chars from PDF`);
                    return { text: data.text.trim(), fields: [] };
                }
            } catch (pdfErr: any) {
                console.warn('   ⚠️ pdf-parse failed:', pdfErr.message);
            }
        }

        // Fallback: use Tesseract.js for image OCR (also works for scanned PDFs converted to image)
        try {
            const fileBuffer = await fs.readFile(tempFile);
            const text = await this.runTesseractOCR(fileBuffer, mimeType);
            return { text, fields: [] };
        } catch (err: any) {
            throw new Error(`OCR failed: ${err.message}`);
        }
    }

    /**
     * Run Advanced Python-based AI Analyzer (spaCy / Transformers)
     */
    private async runAdvancedAIAnalyzer(text: string, documentType: string, filePath?: string): Promise<any> {
        return new Promise((resolve, reject) => {
            let output = '';
            let errorOutput = '';

            const args = [
                this.docAnalyzerScriptPath,
                filePath || 'placeholder_file',
                '--task', filePath ? 'full' : 'entities',
                '--text', text
            ];

            const pythonProcess = spawn(this.pythonPath, args);

            pythonProcess.stdout.on('data', (data) => {
                output += data.toString();
            });

            pythonProcess.stderr.on('data', (data) => {
                errorOutput += data.toString();
            });

            pythonProcess.on('close', (code) => {
                if (output) {
                    try {
                        const result = JSON.parse(output);
                        if (result.success) {
                            resolve(result.results);
                        } else {
                            reject(new Error(result.error || 'AI Analyzer failed'));
                        }
                    } catch (parseError) {
                        reject(new Error(`Failed to parse AI output: ${output.substring(0, 50)}...`));
                    }
                } else {
                    reject(new Error(`AI Analyzer failed with code ${code}: ${errorOutput}`));
                }
            });
        });
    }

    /**
     * Enrich existing fields with advanced AI results (spaCy / HuggingFace)
     */
    private enrichFieldsWithAI(existingFields: ExtractedField[], aiResults: any): ExtractedField[] {
        const enriched = [...existingFields];
        const spacyEntities = aiResults.spacy_entities || [];

        // Logic 1: Find better values for existing fields using spaCy labels
        // e.g., if we found a DATE that looks more accurate
        enriched.forEach(field => {
            if (field.validationStatus === 'invalid' || field.confidence < 0.8) {
                // Try to find a matching entity in spaCy
                let match = null;
                if (field.key.includes('date')) {
                    match = spacyEntities.find((e: any) => e.label === 'DATE');
                } else if (field.key.includes('name')) {
                    match = spacyEntities.find((e: any) => e.label === 'ORG' || e.label === 'PERSON');
                } else if (field.key.includes('address')) {
                    match = spacyEntities.find((e: any) => e.label === 'FAC' || e.label === 'GPE');
                }

                if (match && match.text.length > 3) {
                    console.log(`      💡 AI enriched ${field.key}: ${field.value} -> ${match.text}`);
                    field.value = match.text;
                    field.confidence = 0.98;
                    field.validationStatus = 'valid';
                    field.autoCorrected = true;
                }
            }
        });

        // Logic 2: Identify missing GSTIN/PAN from AI results
        const idEntities = spacyEntities.filter((e: any) => e.label === 'PRODUCT' || e.label === 'CARDINAL' || e.label === 'ORG');
        idEntities.forEach((ent: any) => {
            const text = ent.text.toUpperCase();
            // GSTIN check
            if (/\b\d{2}[A-Z]{5}\d{4}[A-Z]{1}[A-Z\d]{1}[Z]{1}[A-Z\d]{1}\b/.test(text)) {
                if (!enriched.find(f => f.key === 'gstin')) {
                    enriched.push({
                        key: 'gstin',
                        label: 'GSTIN',
                        value: text.match(/\b\d{2}[A-Z]{5}\d{4}[A-Z]{1}[A-Z\d]{1}[Z]{1}[A-Z\d]{1}\b/)![0],
                        confidence: 0.99,
                        validationStatus: 'valid',
                        autoCorrected: true
                    });
                }
            }
        });

        return enriched;
    }

    /**
     * Run PaddleOCR on image/PDF
     */
    private async runPaddleOCR(fileBuffer: Buffer, mimeType: string): Promise<string> {
        let tempFile = path.join(this.tempDir, `temp_${Date.now()}.${this.getFileExtension(mimeType)}`);

        try {
            await fs.writeFile(tempFile, fileBuffer);


            return new Promise((resolve, reject) => {
                let output = '';
                let errorOutput = '';

                console.log('   🔧 Calling Python script with file:', tempFile);
                const pythonProcess = spawn(this.pythonPath, [
                    this.paddleOCRScriptPath,
                    tempFile,
                    '--type', 'OTHER'
                ]);

                pythonProcess.stdout.on('data', (data) => {
                    output += data.toString();
                });

                pythonProcess.stderr.on('data', (data) => {
                    errorOutput += data.toString();
                });

                pythonProcess.on('close', async (code) => {
                    await fs.unlink(tempFile).catch(() => { });

                    if (output) {
                        try {
                            // Find the JSON part in the output (in case there are other logs)
                            const jsonMatch = output.match(/\{.*\}/s);
                            const jsonToParse = jsonMatch ? jsonMatch[0] : output;

                            const result = JSON.parse(jsonToParse);
                            if (result.success && result.extractedText) {
                                resolve(result.extractedText);
                            } else {
                                reject(new Error(result.error || `PaddleOCR failed with code ${code}`));
                            }
                        } catch (parseError) {
                            console.error('Failed to parse PaddleOCR output:', parseError);
                            console.error('Raw output:', output);
                            reject(new Error(`Failed to parse OCR output: ${output.substring(0, 100)}...`));
                        }
                    } else {
                        reject(new Error(`PaddleOCR failed with code ${code}: ${errorOutput || 'No output'}`));
                    }
                });

                pythonProcess.on('error', (error) => {
                    reject(new Error(`Failed to start PaddleOCR: ${error.message}`));
                });
            });
        } catch (error: any) {
            await fs.unlink(tempFile).catch(() => { });
            throw error;
        }
    }

    private async runTesseractOCR(fileBuffer: Buffer, mimeType: string): Promise<string> {
        try {
            const Tesseract = await import('tesseract.js');
            console.log('   🔍 Running Tesseract.js OCR...');
            const worker = await Tesseract.createWorker('eng');
            const { data: { text } } = await worker.recognize(fileBuffer);
            await worker.terminate();
            const cleaned = text.trim();
            console.log(`   ✅ Tesseract.js extracted ${cleaned.length} chars`);
            return cleaned;
        } catch (err: any) {
            throw new Error(`Tesseract.js OCR failed: ${err.message}`);
        }
    }

    /**
     * Clean and normalize extracted text
     */
    private cleanText(text: string): string {
        return text
            // Normalize line breaks
            .replace(/\r\n/g, '\n')
            // Replace tabs and other weird spaces with normal spaces but preserve newlines
            .replace(/[ \t\f\v]+/g, ' ')
            // Remove multiple consecutive newlines (limit to max 2)
            .replace(/\n{3,}/g, '\n\n')
            // Trim each line
            .split('\n')
            .map(line => line.trim())
            .join('\n')
            .trim();
    }

    /**
     * Extract all fields using comprehensive patterns
     */
    private extractAllFields(text: string, documentType: string): ExtractedField[] {
        const fields: ExtractedField[] = [];

        // Extract each field using its specific extractor
        for (const [key, config] of Object.entries(FIELD_PATTERNS)) {
            try {
                const value = (config as any).extractor(text);

                if (value) {
                    // Validate and auto-correct
                    const validated = this.validateAndCorrect(key, value, (config as any).validator);

                    fields.push({
                        key,
                        label: (config as any).label,
                        value: validated.value,
                        confidence: validated.confidence,
                        validationStatus: validated.status,
                        validationMessage: validated.message,
                        autoCorrected: validated.autoCorrected,
                        originalValue: validated.autoCorrected ? value : undefined
                    });
                }
            } catch (error) {
                console.warn(`   ⚠️  Failed to extract ${key}:`, error);
            }
        }

        return fields;
    }

    /**
     * Validate and auto-correct field value
     */
    private validateAndCorrect(
        fieldName: string,
        value: string,
        validator: (v: string) => boolean
    ): {
        value: string;
        confidence: number;
        status: 'valid' | 'invalid' | 'warning';
        message?: string;
        autoCorrected: boolean;
    } {
        let correctedValue = value.trim();
        let autoCorrected = false;
        let confidence = 0.95;

        // Field-specific corrections
        switch (fieldName) {
            case 'gstin':
            case 'pan':
            case 'ifsc_code':
                correctedValue = correctedValue.toUpperCase().replace(/[^A-Z0-9]/g, '');
                autoCorrected = correctedValue !== value;
                break;

            case 'pincode':
            case 'fssai_license_no':
            case 'bank_account_number':
                correctedValue = correctedValue.replace(/\D/g, '');
                autoCorrected = correctedValue !== value;
                break;

            case 'udyam_registration_no':
                correctedValue = correctedValue.toUpperCase();
                autoCorrected = correctedValue !== value;
                break;

            case 'enterprise_type':
                // Normalize enterprise type
                const type = correctedValue.toLowerCase();
                if (type.includes('micro')) correctedValue = 'Micro';
                else if (type.includes('small')) correctedValue = 'Small';
                else if (type.includes('medium')) correctedValue = 'Medium';
                autoCorrected = correctedValue !== value;
                break;

            case 'date_of_incorporation':
                // Ensure YYYY-MM-DD format
                if (/^\d{2}[-/]\d{2}[-/]\d{4}$/.test(correctedValue)) {
                    const parts = correctedValue.split(/[-/]/);
                    correctedValue = `${parts[2]}-${parts[1]}-${parts[0]}`;
                    autoCorrected = true;
                }
                break;
        }

        // Validate
        const isValid = validator(correctedValue);

        if (autoCorrected) {
            confidence = 0.85;
        }

        return {
            value: correctedValue,
            confidence,
            status: isValid ? 'valid' : 'invalid',
            message: isValid ? undefined : `Invalid ${fieldName} format`,
            autoCorrected
        };
    }

    /**
     * Save to database
     */
    private async saveToDatabase(
        documentId: string,
        documentType: string,
        rawText: string,
        extractedFields: ExtractedField[],
        confidence: number,
        userId?: string
    ): Promise<void> {
        const pool = getPool();
        if (!pool) return;

        try {
            await pool.query(
                `INSERT INTO documents (
                    id, user_id, name, type, extracted_text, extracted_fields,
                    confidence, ocr_engine, created_at
                ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())
                ON CONFLICT (id) DO UPDATE SET
                    extracted_fields = EXCLUDED.extracted_fields,
                    confidence = EXCLUDED.confidence,
                    updated_at = NOW()`,
                [
                    documentId,
                    userId || 'anonymous',
                    `Document_${documentType}_${new Date().toISOString()}`,
                    documentType,
                    rawText,
                    JSON.stringify(extractedFields), // Save as ARRAY of objects
                    confidence,
                    'Enhanced OCR (PaddleOCR/Direct)'
                ]
            );

            console.log(`   💾 Saved to database: ${documentId}`);
        } catch (error) {
            console.error('   ❌ Database save error:', error);
            throw error;
        }
    }

    /**
     * Update business profile with extracted data
     */
    private async updateBusinessProfile(fields: ExtractedField[], userId?: string): Promise<void> {
        const pool = getPool();
        if (!pool) return;

        try {
            const fieldsMap = fields.reduce((acc, field) => {
                acc[field.key] = field.value;
                return acc;
            }, {} as Record<string, string>);

            // Update business_profiles table
            await pool.query(
                `INSERT INTO business_profiles (
                    id, user_id, business_name, gstin, pan, udyam, fssai_license,
                    registered_address, pincode, state, bank_ifsc, bank_account_number,
                    business_type, created_at
                ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, NOW())
                ON CONFLICT (user_id) DO UPDATE SET
                    business_name = COALESCE(EXCLUDED.business_name, business_profiles.business_name),
                    gstin = COALESCE(EXCLUDED.gstin, business_profiles.gstin),
                    pan = COALESCE(EXCLUDED.pan, business_profiles.pan),
                    udyam = COALESCE(EXCLUDED.udyam, business_profiles.udyam),
                    fssai_license = COALESCE(EXCLUDED.fssai_license, business_profiles.fssai_license),
                    registered_address = COALESCE(EXCLUDED.registered_address, business_profiles.registered_address),
                    pincode = COALESCE(EXCLUDED.pincode, business_profiles.pincode),
                    state = COALESCE(EXCLUDED.state, business_profiles.state),
                    bank_ifsc = COALESCE(EXCLUDED.bank_ifsc, business_profiles.bank_ifsc),
                    bank_account_number = COALESCE(EXCLUDED.bank_account_number, business_profiles.bank_account_number),
                    business_type = COALESCE(EXCLUDED.business_type, business_profiles.business_type),
                    updated_at = NOW()`,
                [
                    uuidv4(),
                    userId || 'anonymous',
                    fieldsMap.name_of_enterprise || null,
                    fieldsMap.gstin || null,
                    fieldsMap.pan || null,
                    fieldsMap.udyam_registration_no || null,
                    fieldsMap.fssai_license_no || null,
                    fieldsMap.plant_office_address || null,
                    fieldsMap.pincode || null,
                    fieldsMap.state || null,
                    fieldsMap.ifsc_code || null,
                    fieldsMap.bank_account_number || null,
                    fieldsMap.enterprise_type || null
                ]
            );

            console.log(`   ✅ Updated business profile`);
        } catch (error) {
            console.warn('   ⚠️  Business profile update failed:', error);
        }
    }

    /**
     * Get file extension from MIME type
     */
    private getFileExtension(mimeType: string): string {
        const mimeMap: Record<string, string> = {
            'image/jpeg': 'jpg',
            'image/jpg': 'jpg',
            'image/png': 'png',
            'image/webp': 'webp',
            'application/pdf': 'pdf'
        };
        return mimeMap[mimeType] || 'jpg';
    }

    /**
     * Validate document before processing
     */
    validateDocument(fileBuffer: Buffer, mimeType: string): {
        valid: boolean;
        error?: string;
    } {
        // Check file size (max 10MB)
        if (fileBuffer.length > 10 * 1024 * 1024) {
            return {
                valid: false,
                error: 'File size exceeds 10MB limit'
            };
        }

        // Check MIME type
        const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'application/pdf'];
        if (!allowedTypes.includes(mimeType)) {
            return {
                valid: false,
                error: `Unsupported file type: ${mimeType}. Allowed types: ${allowedTypes.join(', ')}`
            };
        }

        return { valid: true };
    }
}

export const enhancedOCRService = new EnhancedOCRService();
export default enhancedOCRService;
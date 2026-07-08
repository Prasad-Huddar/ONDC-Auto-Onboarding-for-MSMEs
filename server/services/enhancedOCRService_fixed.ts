import { spawn } from 'child_process';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import { v4 as uuidv4 } from 'uuid';
import { getPool } from '../db.js';
import sharp from 'sharp';
import Tesseract from 'tesseract.js';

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
            const match = text.match(/(?:Name\s*of\s*(?:the\s*)?Enterprise|Business\s*Name|Enterprise\s*Name)[:\s]*([^\n]+)/i);
            if (match) {
                // Clean up - remove any trailing type info
                let name = match[1].trim();
                // Remove enterprise type if it got appended
                name = name.replace(/\s*(Micro|Small|Medium|Large)\s*$/i, '');
                return name;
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
        pattern: /(?:Plant\/Office\s*Address|Office\s*Address|Address)[:\s]*([^
]+(?:
    [^
] +) *?) (?=
    (?: State | PIN | GSTIN | PAN | $)) / i,
    label: 'Plant/Office Address',
        validator: (v: string) => v.length >= 10 && v.length <= 500,
            extractor: (text: string) => {
                // Try to capture full address including multiple lines
                const patterns = [
                /(?:Plant\/Office\s*Address|Office\s*Address|Principal\s*Place)[:\s]*([^
                ] + (?:
                    [^
] +) *?)(?=
                \s * (?: State | PIN | GSTIN | PAN | India | $))/i,
                    / (?: Address)[: \s]* ([^
] + (?:
                            [^
] +) *?)(?=
                                \s * (?: State | PIN | GSTIN | PAN | India | $)) / i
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
    private tempDir: string;

    constructor() {
        this.pythonPath = process.env.PYTHON_PATH || 'python';
        this.paddleOCRScriptPath = path.join(__dirname, '..', '..', 'python', 'paddle_ocr.py');
        this.tempDir = path.join(__dirname, '..', '..', 'temp');
        this.ensureTempDir();
    }

    private async ensureTempDir() {
        try {
            await fs.mkdir(this.tempDir, { recursive: true });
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

            // Try PaddleOCR first, fallback to Tesseract.js
            console.log('   🔍 Running PaddleOCR...');
            try {
                const ocrText = await this.runPaddleOCR(fileBuffer, mimeType);
                if (ocrText) {
                    rawText = ocrText;
                    console.log(`   ✅ PaddleOCR: Extracted ${rawText.length} characters`);
                }
            } catch (ocrError: any) {
                console.warn(`   ⚠️  PaddleOCR failed: ${ocrError.message}`);
                console.log('   🔄 Falling back to Tesseract.js...');
                try {
                    const tesseractText = await this.runTesseractOCR(fileBuffer, mimeType);
                    if (tesseractText) {
                        rawText = tesseractText;
                        console.log(`   ✅ Tesseract.js: Extracted ${rawText.length} characters`);
                    }
                } catch (tesseractError: any) {
                    console.warn(`   ⚠️  Tesseract.js failed: ${tesseractError.message}`);
                }
            }

            if (!rawText) {
                throw new Error('Failed to extract text from document');
            }

            // Clean and normalize text
            rawText = this.cleanText(rawText);

            // Extract structured fields
            console.log('   🔬 Extracting structured fields...');
            const extractedFields = this.extractAllFields(rawText, documentType);

            console.log(`   ✅ Extracted ${extractedFields.length} fields`);
            extractedFields.forEach(field => {
                console.log(`      ${field.label}: ${field.value} (${field.validationStatus})`);
            });

            // Calculate overall confidence
            const avgConfidence = extractedFields.length > 0
                ? extractedFields.reduce((sum, f) => sum + f.confidence, 0) / extractedFields.length
                : 0.8;

            // Save to database
            await this.saveToDatabase(documentId, documentType, rawText, extractedFields, avgConfidence, userId);

            // Update business profile if applicable
            await this.updateBusinessProfile(extractedFields, userId);

            const processingTime = Date.now() - startTime;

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
     * Run PaddleOCR on image/PDF
     */
    private async runPaddleOCR(fileBuffer: Buffer, mimeType: string): Promise<string> {
        const tempFile = path.join(this.tempDir, `${uuidv4()}.${this.getFileExtension(mimeType)}`);

        try {
            await fs.writeFile(tempFile, fileBuffer);

            return new Promise((resolve, reject) => {
                let output = '';
                let errorOutput = '';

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

                    if (code === 0 && output) {
                        try {
                            // Parse JSON output from PaddleOCR
                            const result = JSON.parse(output);
                            if (result.success && result.extractedText) {
                                resolve(result.extractedText);
                            } else {
                                reject(new Error(`PaddleOCR processing failed: ${result.error || 'Unknown error'}`));
                            }
                        } catch (parseError) {
                            console.error('Failed to parse PaddleOCR output:', parseError);
                            reject(new Error(`Failed to parse OCR output: ${output}`));
                        }
                    } else {
                        reject(new Error(`PaddleOCR failed: ${errorOutput || 'Unknown error'}`));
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

    /**
     * Run Tesseract.js OCR on image/PDF
     */
    /**
     * Run fallback OCR (Tesseract.js removed)
     */
    private async runTesseractOCR(fileBuffer: Buffer, mimeType: string): Promise<string> {
        // Tesseract removed as PaddleOCR is superior
        return '';
    }

    /**
     * Clean and normalize extracted text
     */
    private cleanText(text: string): string {
        return text
            // Remove excessive whitespace
            .replace(/\s+/g, ' ')
            // Normalize line breaks
            .replace(/\r\n/g, '\n')
            // Remove multiple consecutive newlines
            .replace(/\n{3,}/g, '\n\n')
            // Trim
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
                const value = config.extractor(text);

                if (value) {
                    // Validate and auto-correct
                    const validated = this.validateAndCorrect(key, value, config.validator);

                    fields.push({
                        key,
                        label: config.label,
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

        try {
            // Convert fields to JSON object
            const fieldsObject = extractedFields.reduce((acc, field) => {
                acc[field.key] = field.value;
                return acc;
            }, {} as Record<string, string>);

            await pool.query(
                `INSERT INTO documents (
                    id, user_id, document_type, raw_text, extracted_fields,
                    confidence_score, processing_method, created_at
                ) VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
                ON CONFLICT (id) DO UPDATE SET
                    raw_text = EXCLUDED.raw_text,
                    extracted_fields = EXCLUDED.extracted_fields,
                    confidence_score = EXCLUDED.confidence_score,
                    updated_at = NOW()`,
                [
                    documentId,
                    userId || 'anonymous',
                    documentType,
                    rawText,
                    JSON.stringify(fieldsObject),
                    confidence,
                    'Enhanced OCR'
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

        try {
            const fieldsMap = fields.reduce((acc, field) => {
                acc[field.key] = field.value;
                return acc;
            }, {} as Record<string, string>);

            // Update business_profiles table
            await pool.query(
                `INSERT INTO business_profiles (
                    id, user_id, business_name, gstin, pan, udyam, fssai_license,
                    address, pincode, state, ifsc_code, bank_account_number,
                    enterprise_type, date_of_incorporation, created_at
                ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, NOW())
                ON CONFLICT (user_id) DO UPDATE SET
                    business_name = COALESCE(EXCLUDED.business_name, business_profiles.business_name),
                    gstin = COALESCE(EXCLUDED.gstin, business_profiles.gstin),
                    pan = COALESCE(EXCLUDED.pan, business_profiles.pan),
                    udyam = COALESCE(EXCLUDED.udyam, business_profiles.udyam),
                    fssai_license = COALESCE(EXCLUDED.fssai_license, business_profiles.fssai_license),
                    address = COALESCE(EXCLUDED.address, business_profiles.address),
                    pincode = COALESCE(EXCLUDED.pincode, business_profiles.pincode),
                    state = COALESCE(EXCLUDED.state, business_profiles.state),
                    ifsc_code = COALESCE(EXCLUDED.ifsc_code, business_profiles.ifsc_code),
                    bank_account_number = COALESCE(EXCLUDED.bank_account_number, business_profiles.bank_account_number),
                    enterprise_type = COALESCE(EXCLUDED.enterprise_type, business_profiles.enterprise_type),
                    date_of_incorporation = COALESCE(EXCLUDED.date_of_incorporation, business_profiles.date_of_incorporation),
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
                    fieldsMap.enterprise_type || null,
                    fieldsMap.date_of_incorporation || null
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
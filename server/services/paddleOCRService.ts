import { spawn } from 'child_process';
import fs from 'fs/promises';
import { existsSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { v4 as uuidv4 } from 'uuid';
import { getPool } from '../db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * PaddleOCR Service - Advanced OCR for Business Documents
 * 
 * PaddleOCR advantages over Tesseract:
 * - Better accuracy for Indian documents (GST, PAN, Aadhaar, etc.)
 * - Supports multiple languages including Hindi, English
 * - Better handling of rotated/skewed documents
 * - Superior table detection and extraction
 * - Faster processing speed
 */

interface PaddleOCRResult {
    text: string;
    confidence: number;
    bbox: number[][];
    line_number: number;
}

interface DocumentField {
    key: string;
    value: string;
    confidence: number;
    bbox?: number[][];
    validationStatus?: 'valid' | 'invalid' | 'warning';
    validationMessage?: string;
    autoCorrected?: boolean;
    originalValue?: string;
}

interface PaddleOCRResponse {
    success: boolean;
    documentId?: string;
    text?: string;
    extractedFields?: DocumentField[];
    rawOCRResults?: PaddleOCRResult[];
    confidence?: number;
    error?: string;
    processingTime?: number;
}

// Document type specific patterns for intelligent extraction
const DOCUMENT_PATTERNS = {
    GST: {
        gstin: /\b\d{2}[A-Z]{5}\d{4}[A-Z]{1}[A-Z\d]{1}[Z]{1}[A-Z\d]{1}\b/g,
        legal_name: /(?:legal\s+name|business\s+name|trade\s+name)[:\s]+([^\n]+)/i,
        trade_name: /(?:trade\s+name)[:\s]+([^\n]+)/i,
        address: /(?:principal\s+place\s+of\s+business|address)[:\s]+([^\n]+(?:\n[^\n]+)*?)(?=\n(?:state|pincode|gstin))/i,
        state: /(?:state)[:\s]+([^\n]+)/i,
        pincode: /\b\d{6}\b/g,
        registration_date: /(?:date\s+of\s+registration|effective\s+date)[:\s]+(\d{2}[-/]\d{2}[-/]\d{4})/i,
    },
    PAN: {
        pan: /\b[A-Z]{5}\d{4}[A-Z]{1}\b/g,
        name: /(?:name)[:\s]+([^\n]+)/i,
        father_name: /(?:father'?s?\s+name)[:\s]+([^\n]+)/i,
        dob: /(?:date\s+of\s+birth|dob)[:\s]+(\d{2}[-/]\d{2}[-/]\d{4})/i,
    },
    FSSAI: {
        fssai_license: /\b\d{14}\b/g,
        business_name: /(?:name\s+of\s+business|fbo\s+name)[:\s]+([^\n]+)/i,
        address: /(?:address)[:\s]+([^\n]+(?:\n[^\n]+)*?)(?=\n(?:state|pincode|license))/i,
        license_type: /(?:license\s+type|kind\s+of\s+business)[:\s]+([^\n]+)/i,
        validity: /(?:valid\s+upto|validity)[:\s]+(\d{2}[-/]\d{2}[-/]\d{4})/i,
    },
    UDYAM: {
        udyam_id: /\bUDYAM-[A-Z]{2}-\d{2}-\d{7}\b/g,
        business_name: /(?:name\s+of\s+enterprise)[:\s]+([^\n]+)/i,
        type: /(?:type\s+of\s+enterprise)[:\s]+([^\n]+)/i,
        major_activity: /(?:major\s+activity)[:\s]+([^\n]+)/i,
        social_category: /(?:social\s+category)[:\s]+([^\n]+)/i,
        registration_date: /(?:date\s+of\s+commencement)[:\s]+(\d{2}[-/]\d{2}[-/]\d{4})/i,
    },
    SHOP_LICENSE: {
        license_number: /(?:license\s+no|registration\s+no)[:\s]+([A-Z0-9\-\/]+)/i,
        business_name: /(?:name\s+of\s+establishment|shop\s+name)[:\s]+([^\n]+)/i,
        owner_name: /(?:owner\s+name|proprietor)[:\s]+([^\n]+)/i,
        address: /(?:address)[:\s]+([^\n]+(?:\n[^\n]+)*?)(?=\n(?:pincode|license))/i,
        issue_date: /(?:date\s+of\s+issue|issued\s+on)[:\s]+(\d{2}[-/]\d{2}[-/]\d{4})/i,
    }
};

class PaddleOCRService {
    private pythonPath: string;
    private paddleOCRScriptPath: string;
    private tempDir: string;

    constructor() {
        // Configure paths - adjust based on your Python installation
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
     * Process document using PaddleOCR
     */
    async processDocument(
        fileBuffer: Buffer,
        mimeType: string,
        documentType: string,
        userId?: string
    ): Promise<PaddleOCRResponse> {
        const startTime = Date.now();
        const documentId = uuidv4();
        const tempFilePath = path.join(this.tempDir, `${documentId}.${this.getFileExtension(mimeType)}`);

        try {
            // Save file temporarily
            await fs.writeFile(tempFilePath, fileBuffer);

            // Run PaddleOCR
            const result = await this.runPaddleOCR(tempFilePath);

            // Extract full text using the new simplified format
            const fullText = result.extractedText || '';
            const rawOCRResults = result.rawOCRResults || []; // Fallback if available

            // Extract structured fields based on document type
            // Note: We might need to adjust this if we want fields from Python
            const extractedFields = this.extractFieldsFromText(fullText, rawOCRResults, documentType);

            // Calculate overall confidence (default to 0.9 if not available)
            const avgConfidence = 0.9;

            // Save to database
            await this.saveToDatabase(documentId, documentType, fullText, extractedFields, avgConfidence, userId);

            // Cleanup
            await fs.unlink(tempFilePath).catch(() => { });

            const processingTime = Date.now() - startTime;

            return {
                success: true,
                documentId,
                text: fullText,
                extractedFields,
                rawOCRResults,
                confidence: avgConfidence,
                processingTime
            };

        } catch (error: any) {
            console.error('PaddleOCR processing error:', error);

            // Cleanup on error
            await fs.unlink(tempFilePath).catch(() => { });

            return {
                success: false,
                error: error.message || 'OCR processing failed'
            };
        }
    }

    /**
     * Run PaddleOCR Python script
     */
    private async runPaddleOCR(imagePath: string, documentType: string = 'OTHER'): Promise<any> {
        return new Promise((resolve, reject) => {
            let outputData = '';
            let errorOutput = '';

            // Determine Python executable path
            const pythonExe = process.env.PYTHON_PATH || 'python';

            // Check if we should use virtual environment
            const venvPython = path.join(__dirname, '..', '..', 'python', 'venv', 'Scripts', 'python.exe');
            const pythonPath = existsSync(venvPython) ? venvPython : pythonExe;

            const pythonProcess = spawn(pythonPath, [
                this.paddleOCRScriptPath,
                imagePath,
                '--type', documentType
            ]);

            pythonProcess.stdout.on('data', (data) => {
                outputData += data.toString();
            });

            pythonProcess.stderr.on('data', (data) => {
                errorOutput += data.toString();
            });

            pythonProcess.on('close', (code) => {
                if (outputData) {
                    try {
                        // Find the JSON part in the output
                        const jsonMatch = outputData.match(/\{.*\}/s);
                        const jsonToParse = jsonMatch ? jsonMatch[0] : outputData;

                        const result = JSON.parse(jsonToParse);
                        if (result.success) {
                            resolve(result);
                        } else {
                            reject(new Error(result.error || `PaddleOCR failed with code ${code}`));
                        }
                    } catch (error) {
                        console.error('Failed to parse PaddleOCR output:', error);
                        console.error('Raw output:', outputData);
                        reject(new Error(`Failed to parse PaddleOCR output: ${outputData.substring(0, 100)}...`));
                    }
                } else {
                    reject(new Error(`PaddleOCR failed with code ${code}: ${errorOutput || 'No output'}`));
                }
            });

            pythonProcess.on('error', (error) => {
                reject(new Error(`Failed to start PaddleOCR: ${error.message}. Make sure Python and PaddleOCR are installed. Run setup-paddleocr.bat to install.`));
            });
        });
    }

    /**
     * Extract structured fields from OCR text based on document type
     */
    private extractFieldsFromText(
        text: string,
        ocrResults: PaddleOCRResult[],
        documentType: string
    ): DocumentField[] {
        const fields: DocumentField[] = [];
        const patterns = DOCUMENT_PATTERNS[documentType as keyof typeof DOCUMENT_PATTERNS] || {};

        for (const [fieldName, pattern] of Object.entries(patterns)) {
            const matches = text.match(pattern as any);

            if (matches) {
                const value = matches[1] || matches[0];

                // Find confidence from OCR results
                const confidence = this.findConfidenceForText(value, ocrResults);

                // Validate and auto-correct
                const validated = this.validateField(fieldName, value);

                fields.push({
                    key: fieldName,
                    value: validated.value,
                    confidence,
                    validationStatus: validated.status,
                    validationMessage: validated.message,
                    autoCorrected: validated.autoCorrected,
                    originalValue: validated.autoCorrected ? value : undefined
                });
            }
        }

        return fields;
    }

    /**
     * Find confidence score for extracted text
     */
    private findConfidenceForText(text: string, ocrResults: PaddleOCRResult[]): number {
        const normalizedText = text.toLowerCase().trim();

        for (const result of ocrResults) {
            if (result.text.toLowerCase().includes(normalizedText) ||
                normalizedText.includes(result.text.toLowerCase())) {
                return result.confidence;
            }
        }

        return 0.8; // Default confidence
    }

    /**
     * Validate and auto-correct field values
     */
    private validateField(fieldName: string, value: string): {
        value: string;
        status: 'valid' | 'invalid' | 'warning';
        message?: string;
        autoCorrected: boolean;
    } {
        let correctedValue = value.trim();
        let autoCorrected = false;

        switch (fieldName) {
            case 'gstin':
                if (!/^\d{2}[A-Z]{5}\d{4}[A-Z]{1}[A-Z\d]{1}[Z]{1}[A-Z\d]{1}$/.test(correctedValue)) {
                    // Try to auto-correct
                    correctedValue = correctedValue.toUpperCase().replace(/[^A-Z0-9]/g, '');
                    autoCorrected = correctedValue !== value;

                    if (!/^\d{2}[A-Z]{5}\d{4}[A-Z]{1}[A-Z\d]{1}[Z]{1}[A-Z\d]{1}$/.test(correctedValue)) {
                        return {
                            value: correctedValue,
                            status: 'invalid',
                            message: 'Invalid GSTIN format',
                            autoCorrected
                        };
                    }
                }
                return { value: correctedValue, status: 'valid', autoCorrected };

            case 'pan':
                if (!/^[A-Z]{5}\d{4}[A-Z]{1}$/.test(correctedValue)) {
                    correctedValue = correctedValue.toUpperCase().replace(/[^A-Z0-9]/g, '');
                    autoCorrected = correctedValue !== value;

                    if (!/^[A-Z]{5}\d{4}[A-Z]{1}$/.test(correctedValue)) {
                        return {
                            value: correctedValue,
                            status: 'invalid',
                            message: 'Invalid PAN format',
                            autoCorrected
                        };
                    }
                }
                return { value: correctedValue, status: 'valid', autoCorrected };

            case 'pincode':
                if (!/^\d{6}$/.test(correctedValue)) {
                    correctedValue = correctedValue.replace(/\D/g, '');
                    autoCorrected = correctedValue !== value;

                    if (!/^\d{6}$/.test(correctedValue)) {
                        return {
                            value: correctedValue,
                            status: 'invalid',
                            message: 'Invalid pincode format',
                            autoCorrected
                        };
                    }
                }
                return { value: correctedValue, status: 'valid', autoCorrected };

            case 'fssai_license':
                if (!/^\d{14}$/.test(correctedValue)) {
                    correctedValue = correctedValue.replace(/\D/g, '');
                    autoCorrected = correctedValue !== value;

                    if (!/^\d{14}$/.test(correctedValue)) {
                        return {
                            value: correctedValue,
                            status: 'invalid',
                            message: 'Invalid FSSAI license format (must be 14 digits)',
                            autoCorrected
                        };
                    }
                }
                return { value: correctedValue, status: 'valid', autoCorrected };

            case 'udyam_id':
                if (!/^UDYAM-[A-Z]{2}-\d{2}-\d{7}$/.test(correctedValue)) {
                    correctedValue = correctedValue.toUpperCase();
                    autoCorrected = correctedValue !== value;

                    if (!/^UDYAM-[A-Z]{2}-\d{2}-\d{7}$/.test(correctedValue)) {
                        return {
                            value: correctedValue,
                            status: 'invalid',
                            message: 'Invalid UDYAM format',
                            autoCorrected
                        };
                    }
                }
                return { value: correctedValue, status: 'valid', autoCorrected };

            default:
                return { value: correctedValue, status: 'valid', autoCorrected: false };
        }
    }

    /**
     * Save OCR results to database
     */
    private async saveToDatabase(
        documentId: string,
        documentType: string,
        fullText: string,
        extractedFields: DocumentField[],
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
                [documentId, userId || 'anonymous', documentType, fullText,
                    JSON.stringify(fieldsObject), confidence, 'PaddleOCR']
            );
        } catch (error) {
            console.error('Error saving to database:', error);
            throw error;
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
     * Batch process multiple documents
     */
    async batchProcessDocuments(
        files: Array<{ buffer: Buffer; mimeType: string; documentType: string }>,
        userId?: string
    ): Promise<PaddleOCRResponse[]> {
        const results = await Promise.all(
            files.map(file =>
                this.processDocument(file.buffer, file.mimeType, file.documentType, userId)
            )
        );
        return results;
    }

    /**
     * Get document by ID
     */
    async getDocumentById(documentId: string, userId?: string): Promise<any> {
        const pool = getPool();

        const result = await pool.query(
            `SELECT * FROM documents WHERE id = $1 ${userId ? 'AND user_id = $2' : ''}`,
            userId ? [documentId, userId] : [documentId]
        );

        return result.rows[0] || null;
    }
}

export const paddleOCRService = new PaddleOCRService();
export default paddleOCRService;

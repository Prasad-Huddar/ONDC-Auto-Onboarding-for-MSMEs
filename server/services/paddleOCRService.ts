import { spawn } from 'child_process';
import fs from 'fs/promises';
import { existsSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { v4 as uuidv4 } from 'uuid';
import { getPool } from '../db.js';
import {
    extractFieldsFromLines,
    extractFieldsFromText,
    processDocumentWithRealAI,
} from './realAIService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface PaddleOCRResult {
    text: string;
    confidence: number;
    bbox?: { x1: number; y1: number; x2: number; y2: number };
    line_number: number;
    page?: number;
}

interface DocumentField {
    key: string;
    label: string;
    value: string;
    confidence: number;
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
    ocrMethod?: string;
    error?: string;
    processingTime?: number;
}

class PaddleOCRService {
    private pythonPath: string;
    private paddleOCRScriptPath: string;
    private tempDir: string;

    constructor() {
        this.pythonPath = this.resolvePython();
        this.paddleOCRScriptPath = path.resolve(__dirname, '../../python/paddle_ocr.py');
        this.tempDir = path.resolve(__dirname, '../../temp');
        this.ensureTempDir();
    }

    private resolvePython(): string {
        const candidates = [
            process.env.PYTHON_PATH,
            path.resolve(__dirname, '../../.venv/Scripts/python.exe'),
            path.resolve(__dirname, '../../.venv/bin/python'),
            path.resolve(__dirname, '../../python/venv/Scripts/python.exe'),
            'python',
        ].filter(Boolean) as string[];
        for (const c of candidates) {
            if (c === 'python' || existsSync(c)) return c;
        }
        return 'python';
    }

    private async ensureTempDir() {
        try {
            await fs.mkdir(this.tempDir, { recursive: true });
        } catch (error) {
            console.error('Error creating temp directory:', error);
        }
    }

    /**
     * Process document using PaddleOCR (with automatic PDF & Tesseract fallback).
     */
    async processDocument(
        fileBuffer: Buffer,
        mimeType: string,
        documentType: string,
        userId?: string
    ): Promise<PaddleOCRResponse> {
        const startTime = Date.now();
        const documentId = uuidv4();

        try {
            const aiResult = await processDocumentWithRealAI(
                fileBuffer,
                mimeType,
                documentType,
                userId || 'anonymous'
            );

            if (!aiResult.success) {
                return {
                    success: false,
                    documentId,
                    error: aiResult.error || 'OCR processing failed',
                    processingTime: Date.now() - startTime,
                };
            }

            const rawOCRResults: PaddleOCRResult[] = (aiResult.ocrLines || []).map(
                (line: any, idx: number) => ({
                    text: line.text,
                    confidence: line.score,
                    bbox: line.bbox,
                    line_number: idx + 1,
                    page: line.page || 1,
                })
            );

            const extractedFields: DocumentField[] = Object.entries(aiResult.fields || {}).map(
                ([key, field]: [string, any]) => ({
                    key,
                    label:
                        field?.label ||
                        key.replace(/_/g, ' ').replace(/\b\w/g, (l: string) => l.toUpperCase()),
                    value: field?.value == null ? '' : String(field.value),
                    confidence: typeof field?.confidence === 'number' ? field.confidence : aiResult.confidence || 0.85,
                    validationStatus: field?.validationStatus || 'valid',
                    validationMessage: field?.validationMessage,
                    autoCorrected: Boolean(field?.autoCorrected),
                    originalValue: field?.originalValue,
                })
            );

            const avgConfidence = Number(aiResult.confidence) || 0.85;

            await this.saveToDatabase(
                aiResult.documentId || documentId,
                documentType,
                aiResult.rawText || '',
                extractedFields,
                avgConfidence,
                aiResult.ocrMethod || 'PaddleOCR',
                userId
            ).catch((err) => console.warn('[PaddleOCRService] DB save skipped:', err?.message));

            return {
                success: true,
                documentId: aiResult.documentId || documentId,
                text: aiResult.rawText || '',
                extractedFields,
                rawOCRResults,
                confidence: avgConfidence,
                ocrMethod: aiResult.ocrMethod,
                processingTime: Date.now() - startTime,
            };
        } catch (error: any) {
            console.error('PaddleOCR processing error:', error);
            return {
                success: false,
                documentId,
                error: error.message || 'OCR processing failed',
                processingTime: Date.now() - startTime,
            };
        }
    }

    /**
     * Direct PaddleOCR runner used by diagnostics/unit scripts.
     */
    async runPaddleOCR(imagePath: string): Promise<any> {
        return new Promise((resolve, reject) => {
            let outputData = '';
            let errorOutput = '';

            const pythonProcess = spawn(this.pythonPath, [
                this.paddleOCRScriptPath,
                '--input',
                imagePath,
            ], { windowsHide: true });

            pythonProcess.stdout.on('data', (data) => {
                outputData += data.toString();
            });

            pythonProcess.stderr.on('data', (data) => {
                errorOutput += data.toString();
            });

            pythonProcess.on('close', (code) => {
                const marker = outputData.indexOf('@@');
                const rawJson = marker !== -1 ? outputData.slice(marker + 2).trim() : outputData.trim();
                if (rawJson) {
                    try {
                        const result = JSON.parse(rawJson);
                        if (result.success) {
                            const fields = result.lines?.length
                                ? extractFieldsFromLines(result.lines)
                                : extractFieldsFromText(result.text || '');
                            resolve({ ...result, extractedText: result.text, fields });
                        } else {
                            reject(new Error(result.error || `PaddleOCR failed with code ${code}`));
                        }
                        return;
                    } catch (error) {
                        reject(new Error(`Failed to parse PaddleOCR output: ${outputData.substring(0, 150)}`));
                        return;
                    }
                }
                reject(new Error(`PaddleOCR failed with code ${code}: ${errorOutput || 'No output'}`));
            });

            pythonProcess.on('error', (error) => {
                reject(new Error(`Failed to start PaddleOCR: ${error.message}`));
            });
        });
    }

    private async saveToDatabase(
        documentId: string,
        documentType: string,
        fullText: string,
        extractedFields: DocumentField[],
        confidence: number,
        ocrEngine: string,
        userId?: string
    ): Promise<void> {
        const pool = getPool();
        if (!pool) return;

        await pool.query(
            `INSERT INTO documents (
                id, user_id, name, type, status, extracted_text, extracted_fields,
                confidence, ocr_engine, created_at, updated_at
            ) VALUES ($1, $2, $3, $4, 'completed', $5, $6::jsonb, $7, $8, NOW(), NOW())
            ON CONFLICT (id) DO UPDATE SET
                extracted_text = EXCLUDED.extracted_text,
                extracted_fields = EXCLUDED.extracted_fields,
                confidence = EXCLUDED.confidence,
                ocr_engine = EXCLUDED.ocr_engine,
                status = 'completed',
                updated_at = NOW()`,
            [
                documentId,
                userId || 'anonymous',
                `${documentType || 'Document'}`,
                documentType || 'OTHER',
                fullText,
                JSON.stringify(extractedFields),
                confidence,
                ocrEngine,
            ]
        );
    }

    async batchProcessDocuments(
        files: Array<{ buffer: Buffer; mimeType: string; documentType: string }>,
        userId?: string
    ): Promise<PaddleOCRResponse[]> {
        return Promise.all(
            files.map((file) => this.processDocument(file.buffer, file.mimeType, file.documentType, userId))
        );
    }

    async getDocumentById(documentId: string, userId?: string): Promise<any> {
        const pool = getPool();
        if (!pool) return null;

        const result = await pool.query(
            `SELECT * FROM documents WHERE id = $1 ${userId ? 'AND user_id = $2' : ''}`,
            userId ? [documentId, userId] : [documentId]
        );

        return result.rows[0] || null;
    }
}

export const paddleOCRService = new PaddleOCRService();
export default paddleOCRService;

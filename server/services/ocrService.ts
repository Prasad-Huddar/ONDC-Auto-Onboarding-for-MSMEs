import { getPool } from "../db.js";
import { v4 as uuidv4 } from "uuid";
import { EventEmitter } from "events";
import { processDocumentWithRealAI } from "./realAIService.js";
import { documentValidationService } from "./documentValidationService.js";
import { upsertBusinessProfileFromFields } from "../routes/business-docs.js";

interface ExtractedField {
  key: string;
  label: string;
  value: string;
  confidence: number;
  validationStatus?: 'valid' | 'invalid' | 'warning';
  validationMessage?: string;
  autoCorrected?: boolean;
  originalValue?: string;
}

interface OCRResult {
  success: boolean;
  documentId?: string;
  text?: string;
  extractedFields?: ExtractedField[];
  businessInfo?: any;
  confidence?: number;
  ocrEngine?: string;
  error?: string;
  validationResult?: any;
}

interface ProgressUpdate {
  documentId: string;
  progress: number;
  status: string;
  message?: string;
}

const progressEmitter = new EventEmitter();

export function subscribeToProgress(documentId: string, callback: (update: ProgressUpdate) => void) {
  progressEmitter.on(`progress-${documentId}`, callback);
  return () => progressEmitter.removeListener(`progress-${documentId}`, callback);
}

export async function processDocument(
  fileBuffer: Buffer,
  mimeType: string,
  documentType: string,
  userId?: string,
  fileName?: string,
  fileSize?: number
): Promise<OCRResult> {
  const documentId = uuidv4();

  try {
    progressEmitter.emit(`progress-${documentId}`, {
      documentId,
      progress: 20,
      status: 'starting',
      message: 'Starting PaddleOCR extraction...'
    });

    const result = await processDocumentWithRealAI(
      fileBuffer,
      mimeType,
      documentType,
      userId
    );

    if (!result.success) {
      throw new Error(result.error || "Document processing failed");
    }

    const extractedFields: ExtractedField[] = Object.entries(result.fields || {})
      .map(([key, value]: [string, any]) => {
        if (value && typeof value === 'object' && !Array.isArray(value)) {
          return {
            key,
            label: key.replace(/_/g, ' ').replace(/\b\w/g, (l: string) => l.toUpperCase()),
            value: value.value == null ? '' : String(value.value),
            confidence: typeof value.confidence === 'number' ? value.confidence : (result.confidence || 0.85),
            validationStatus: (value.validationStatus || 'valid') as 'valid' | 'invalid' | 'warning',
            validationMessage: value.validationMessage,
            autoCorrected: Boolean(value.autoCorrected),
            originalValue: value.originalValue,
          };
        }
        return {
          key,
          label: key.replace(/_/g, ' ').replace(/\b\w/g, (l: string) => l.toUpperCase()),
          value: value == null ? '' : String(value),
          confidence: result.confidence || 0.85,
          validationStatus: 'valid' as const,
          autoCorrected: false,
        };
      })
      .filter(f => f.value.trim() !== '');

    const dataMap: Record<string, string> = {};
    extractedFields.forEach(f => { dataMap[f.key] = f.value; });
    const validationResult = await documentValidationService.validateDocument(dataMap, documentType || 'OTHER');

    const finalDocId = result.documentId || documentId;
    const pool = getPool();
    if (pool) {
      try {
        await pool.query(
          `INSERT INTO documents
             (id, user_id, name, type, file_size, mime_type, status,
              extracted_text, extracted_fields, confidence, ocr_engine, validation_result, created_at, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, 'completed', $7, $8::jsonb, $9, $10, $11::jsonb, NOW(), NOW())
           ON CONFLICT (id) DO UPDATE SET
             extracted_text = EXCLUDED.extracted_text,
             extracted_fields = EXCLUDED.extracted_fields,
             confidence = EXCLUDED.confidence,
             ocr_engine = EXCLUDED.ocr_engine,
             validation_result = EXCLUDED.validation_result,
             status = 'completed',
             updated_at = NOW()`,
          [
            finalDocId,
            userId || 'anonymous',
            fileName || `${documentType || 'document'}`,
            documentType || 'OTHER',
            fileSize || fileBuffer.length,
            mimeType,
            result.rawText || '',
            JSON.stringify(extractedFields),
            Number(result.confidence) || 0.85,
            result.ocrMethod || 'PaddleOCR',
            JSON.stringify(validationResult),
          ]
        );
      } catch (dbErr: any) {
        console.warn('[ocrService] Failed to persist document:', dbErr.message);
      }
    }

    await upsertBusinessProfileFromFields(userId || 'anonymous', extractedFields, result.confidence);

    progressEmitter.emit(`progress-${documentId}`, {
      documentId,
      progress: 100,
      status: 'completed',
      message: 'Document processed successfully'
    });

    return {
      success: true,
      documentId: finalDocId,
      text: result.rawText,
      extractedFields,
      confidence: result.confidence,
      ocrEngine: result.ocrMethod,
      validationResult,
    };
  } catch (error: any) {
    console.error("OCR processing failed:", error);

    progressEmitter.emit(`progress-${documentId}`, {
      documentId,
      progress: 0,
      status: 'failed',
      message: `Error: ${error.message}`
    });

    return {
      success: false,
      error: error.message || "OCR processing failed",
    };
  }
}

export async function getDocumentsByUserId(userId: string) {
  try {
    const pool = getPool();
    if (!pool) return [];
    const result = await pool.query(
      `SELECT id, name, type, status, extracted_fields, extracted_text, confidence, ocr_engine, validation_result, created_at
       FROM documents
       WHERE user_id = $1
       ORDER BY created_at DESC`,
      [userId]
    );
    return result.rows.map((row: any) => {
      let fields = row.extracted_fields;
      if (typeof fields === 'string') {
        try { fields = JSON.parse(fields); } catch { fields = []; }
      }
      if (fields && !Array.isArray(fields) && typeof fields === 'object') {
        fields = Object.entries(fields).map(([key, val]: [string, any]) => ({
          key,
          label: key.replace(/_/g, ' ').replace(/\b\w/g, (l: string) => l.toUpperCase()),
          value: val && typeof val === 'object' ? String(val.value ?? '') : String(val ?? ''),
          confidence: val && typeof val === 'object' && typeof val.confidence === 'number' ? val.confidence : (Number(row.confidence) || 0.85),
          validationStatus: val?.validationStatus || 'valid',
        }));
      }
      return {
        ...row,
        extracted_fields: Array.isArray(fields) ? fields : [],
      };
    });
  } catch (dbError: any) {
    console.warn("Database not available:", dbError.message);
    return [];
  }
}

export async function getDocumentById(documentId: string, userId: string) {
  try {
    const pool = getPool();
    if (!pool) return null;
    const result = await pool.query(
      `SELECT * FROM documents WHERE id = $1 AND user_id = $2`,
      [documentId, userId]
    );
    return result.rows[0] || null;
  } catch (dbError: any) {
    console.warn("Database not available:", dbError.message);
    return null;
  }
}

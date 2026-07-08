import { getPool } from "../db.js";
import { v4 as uuidv4 } from "uuid";
import { EventEmitter } from "events";
import { enhancedOCRService } from "./enhancedOCRService.js";

interface ExtractedField {
  key: string;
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
  error?: string;
  validationResult?: any;
}

interface ProgressUpdate {
  documentId: string;
  progress: number;
  status: string;
  message?: string;
}

// Progress tracking system
const progressEmitter = new EventEmitter();

export function subscribeToProgress(documentId: string, callback: (update: ProgressUpdate) => void) {
  progressEmitter.on(`progress-${documentId}`, callback);
  return () => progressEmitter.removeListener(`progress-${documentId}`, callback);
}

/**
 * Main processDocument function - NOW REDIRECTED TO PADDLEOCR PROPERLY
 */
export async function processDocument(
  fileBuffer: Buffer,
  mimeType: string,
  documentType: string,
  userId?: string
): Promise<OCRResult> {
  const documentId = uuidv4();

  try {
    console.log(`\n🚀 [ocrService] Redirecting to Enhanced PaddleOCR Service for ${documentType}`);

    // Emit initial progress
    progressEmitter.emit(`progress-${documentId}`, {
      documentId,
      progress: 20,
      status: 'starting',
      message: 'Starting PaddleOCR engine...'
    });

    // Call the new high-accuracy PaddleOCR service
    const result = await enhancedOCRService.processDocument(
      fileBuffer,
      mimeType,
      documentType,
      userId
    );

    if (result.success) {
      progressEmitter.emit(`progress-${documentId}`, {
        documentId,
        progress: 100,
        status: 'completed',
        message: 'Document processed successfully with PaddleOCR'
      });

      return {
        success: true,
        documentId: result.documentId || documentId,
        text: result.rawText,
        extractedFields: result.extractedFields,
        confidence: result.confidence,
        validationResult: result.validationResult,
        businessInfo: result.metadata?.businessInfo
      };
    } else {
      throw new Error(result.error || "PaddleOCR processing failed");
    }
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
    const result = await pool.query(
      `SELECT id, name, type, status, extracted_fields, confidence, created_at
       FROM documents
       WHERE user_id = $1
       ORDER BY created_at DESC`,
      [userId]
    );
    return result.rows;
  } catch (dbError: any) {
    console.warn("Database not available:", dbError.message);
    return [];
  }
}

export async function getDocumentById(documentId: string, userId: string) {
  try {
    const pool = getPool();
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

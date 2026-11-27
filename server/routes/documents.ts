import { RequestHandler } from "express";
import multer from "multer";
import { processDocument, getDocumentsByUserId, getDocumentById, subscribeToProgress } from "../services/ocrService.js";
import { upsertBusinessProfileFromFields } from "./business-docs.js";
import { getPool } from "../db.js";

declare global {
  namespace Express {
    interface Request {
      userId?: string;
      file?: any;
    }
  }
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 },
});

export const processDocumentRoute: RequestHandler = async (req, res) => {
  upload.single("file")(req, res, async (err) => {
    if (err) {
      return res.status(400).json({ error: err.message });
    }

    if (!req.file) {
      return res.status(400).json({ error: "No file uploaded" });
    }

    try {
      const documentType = req.body.type || req.body.documentType || "OTHER";
      const userId = (req.headers['x-user-id'] as string) || "anonymous";

      const startTime = Date.now();
      const result = await processDocument(
        req.file.buffer,
        req.file.mimetype,
        documentType,
        userId,
        req.file.originalname,
        req.file.size
      );
      const processingTime = Date.now() - startTime;

      if (result.success) {
        res.json({
          success: true,
          documentId: result.documentId,
          extractedText: result.text,
          extractedFields: result.extractedFields || [],
          confidence: result.confidence || 0.85,
          ocrEngine: result.ocrEngine || 'PaddleOCR',
          processingTime,
          validationResult: result.validationResult,
        });
      } else {
        res.status(500).json({
          success: false,
          error: result.error,
        });
      }
    } catch (error: any) {
      console.error("Document processing error:", error);
      res.status(500).json({
        success: false,
        error: error.message
      });
    }
  });
};

export const getDocumentsRoute: RequestHandler = async (req, res) => {
  try {
    const userId = (req.headers['x-user-id'] as string) || "anonymous";
    const documents = await getDocumentsByUserId(userId);
    res.json(documents);
  } catch (error: any) {
    console.error("Error getting documents:", error);
    res.status(500).json({ error: error.message });
  }
};

export const getDocumentRoute: RequestHandler = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = (req.headers['x-user-id'] as string) || "anonymous";
    const document = await getDocumentById(id, userId);

    if (!document) {
      return res.status(404).json({ error: "Document not found" });
    }

    res.json(document);
  } catch (error: any) {
    console.error("Error getting document:", error);
    res.status(500).json({ error: error.message });
  }
};

export const updateDocumentFieldRoute: RequestHandler = async (req, res) => {
  try {
    const { documentId, fieldKey, fieldValue } = req.body;
    const userId = (req.headers['x-user-id'] as string) || "anonymous";

    if (!documentId || !fieldKey) {
      return res.status(400).json({ error: "Document ID and field key are required" });
    }

    const pool = getPool();
    if (!pool) {
      return res.status(500).json({ error: "Database not available" });
    }

    const currentDoc = await pool.query(
      `SELECT extracted_fields, type FROM documents WHERE id = $1 AND user_id = $2`,
      [documentId, userId]
    );

    if (currentDoc.rows.length === 0) {
      return res.status(404).json({ error: "Document not found" });
    }

    let extractedFields = currentDoc.rows[0].extracted_fields || [];

    if (extractedFields && !Array.isArray(extractedFields)) {
      extractedFields = Object.entries(extractedFields).map(([key, val]: [string, any]) => ({
        key,
        value: val && typeof val === 'object' ? String(val.value ?? '') : String(val ?? ''),
        label: key.split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' '),
        confidence: val && typeof val === 'object' && typeof val.confidence === 'number' ? val.confidence : 0.9,
        validationStatus: 'valid',
      }));
    }

    const documentType = currentDoc.rows[0].type;

    let found = false;
    const updatedFields = extractedFields.map((field: any) => {
      if (field.key === fieldKey) {
        found = true;
        return {
          ...field,
          value: fieldValue,
          validationStatus: 'valid',
          validationMessage: undefined,
          isEdited: true,
          updated_at: new Date(),
        };
      }
      return field;
    });

    if (!found) {
      updatedFields.push({
        key: fieldKey,
        value: fieldValue,
        label: fieldKey.split('_').map((w: string) => w.charAt(0).toUpperCase() + w.slice(1)).join(' '),
        confidence: 1.0,
        validationStatus: 'valid',
        isEdited: true,
        updated_at: new Date(),
      });
    }

    const extractedData: any = {};
    updatedFields.forEach((field: any) => {
      extractedData[field.key] = field.value;
    });

    const { documentValidationService } = await import("../services/documentValidationService.js");
    const newValidationResult = await documentValidationService.validateDocument(extractedData, documentType || 'OTHER');

    const updatedFieldsWithValidation = updatedFields.map((field: any) => {
      if (field.key === fieldKey) {
        const validationKey = field.key.toLowerCase();
        let validationStatus = 'valid';
        let validationMessage = '';

        const validationResultKey = Object.keys(newValidationResult).find(key =>
          key.toLowerCase().includes(validationKey) ||
          validationKey.includes(key.toLowerCase().replace('number', '').replace('name', ''))
        );

        if (validationResultKey && newValidationResult[validationResultKey]) {
          const fieldValidation = newValidationResult[validationResultKey];
          if (fieldValidation.isValid === false) {
            validationStatus = 'invalid';
            validationMessage = fieldValidation.errors?.[0]?.message || 'Field validation failed';
          }
        }

        return {
          ...field,
          validationStatus,
          validationMessage
        };
      }
      return field;
    });

    await pool.query(
      `UPDATE documents SET extracted_fields = $1::jsonb, validation_result = $2::jsonb, updated_at = NOW() WHERE id = $3 AND user_id = $4`,
      [JSON.stringify(updatedFieldsWithValidation), JSON.stringify(newValidationResult), documentId, userId]
    );

    // Keep business_profiles in sync when the user edits any extracted field
    await upsertBusinessProfileFromFields(userId, updatedFieldsWithValidation, 0.95);

    res.json({
      success: true,
      message: "Field updated and re-validated successfully",
      validationResult: newValidationResult,
      extractedFields: updatedFieldsWithValidation
    });
  } catch (error: any) {
    console.error("Error updating document field:", error);
    res.status(500).json({ error: error.message });
  }
};

export const validateDocumentRoute: RequestHandler = async (req, res) => {
  try {
    const { documentId, documentType } = req.body;
    const userId = (req.headers['x-user-id'] as string) || "anonymous";

    if (!documentId) {
      return res.status(400).json({ error: "Document ID is required" });
    }

    const pool = getPool();
    if (!pool) {
      return res.status(500).json({ error: "Database not available" });
    }

    const docResult = await pool.query(
      `SELECT extracted_fields FROM documents WHERE id = $1 AND user_id = $2`,
      [documentId, userId]
    );

    if (docResult.rows.length === 0) {
      return res.status(404).json({ error: "Document not found" });
    }

    let extractedFields = docResult.rows[0].extracted_fields || [];
    if (!Array.isArray(extractedFields)) {
      extractedFields = Object.entries(extractedFields).map(([key, val]: [string, any]) => ({
        key,
        value: val && typeof val === 'object' ? val.value : val,
      }));
    }

    const extractedData: any = {};
    extractedFields.forEach((field: any) => {
      extractedData[field.key] = field.value;
    });

    const { documentValidationService } = await import("../services/documentValidationService.js");
    const validationResult = await documentValidationService.validateDocument(extractedData, documentType || 'OTHER');

    res.json({
      success: true,
      validationResult,
      message: "Document re-validated successfully"
    });
  } catch (error: any) {
    console.error("Error validating document:", error);
    res.status(500).json({ error: error.message });
  }
};

export const getDocumentProgressRoute: RequestHandler = async (req, res) => {
  try {
    const { documentId } = req.params;
    const userId = (req.headers['x-user-id'] as string) || "anonymous";

    const pool = getPool();
    if (pool) {
      const docResult = await pool.query(
        `SELECT id FROM documents WHERE id = $1 AND user_id = $2`,
        [documentId, userId]
      );

      if (docResult.rows.length === 0) {
        return res.status(404).json({ error: "Document not found" });
      }
    }

    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Connection': 'keep-alive',
      'Cache-Control': 'no-cache',
    });

    const unsubscribe = subscribeToProgress(documentId, (update) => {
      res.write(`data: ${JSON.stringify(update)}\n\n`);
    });

    res.write(`data: ${JSON.stringify({ documentId, progress: 0, status: 'started', message: 'Document processing started' })}\n\n`);

    req.on('close', () => { unsubscribe(); });
    req.on('disconnect', () => { unsubscribe(); });
  } catch (error: any) {
    console.error("Error in progress stream:", error);
    res.status(500).json({ error: error.message });
  }
};

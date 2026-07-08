import { RequestHandler } from "express";
import multer from "multer";
import { processDocument, getDocumentsByUserId, getDocumentById, subscribeToProgress } from "../services/ocrService.js";
import { getPool } from "../db.js";

// Auto-create business documents tables if they don't exist
async function ensureDocumentTables() {
  const pool = getPool();
  if (!pool) return;
  
  try {
    // Create business_profiles table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS business_profiles (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id VARCHAR(255) NOT NULL,
        business_name VARCHAR(255),
        legal_name VARCHAR(255),
        enterprise_type VARCHAR(100),
        registration_number VARCHAR(100),
        gstin VARCHAR(50),
        pan VARCHAR(20),
        udyam_number VARCHAR(50),
        fssai_number VARCHAR(50),
        email VARCHAR(255),
        phone VARCHAR(50),
        address TEXT,
        city VARCHAR(100),
        state VARCHAR(100),
        pincode VARCHAR(20),
        country VARCHAR(50) DEFAULT 'INDIA',
        bank_name VARCHAR(255),
        bank_account_number VARCHAR(50),
        ifsc_code VARCHAR(20),
        branch_name VARCHAR(255),
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      )
    `);
    
    // Create documents table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS documents (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id VARCHAR(255) NOT NULL,
        document_type VARCHAR(100) NOT NULL,
        file_name VARCHAR(500),
        file_path TEXT,
        file_url TEXT,
        mime_type VARCHAR(100),
        file_size BIGINT,
        status VARCHAR(50) DEFAULT 'pending',
        extracted_fields JSONB,
        ocr_text TEXT,
        validation_status VARCHAR(50),
        error_message TEXT,
        metadata JSONB,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      )
    `);
    
    console.log('✅ Business document tables ensured');
  } catch (error) {
    console.warn('⚠️ Could not create document tables:', error);
  }
}

// Initialize tables on module load
ensureDocumentTables();

// Extend Request to include userId and file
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
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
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
      const documentType = req.body.type || "OTHER";
      // Get userId from header (sent by frontend) or default to anonymous
      const userId = (req.headers['x-user-id'] as string) || "anonymous";

      const startTime = Date.now();
      const result = await processDocument(
        req.file.buffer,
        req.file.mimetype,
        documentType,
        userId
      );
      const processingTime = Date.now() - startTime;

      if (result.success) {
        res.json({
          success: true,
          documentId: result.documentId, // Return the database document ID
          extractedText: result.text,
          extractedFields: result.extractedFields || [],
          confidence: result.confidence || 0.9,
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

    // Get current document
    const currentDoc = await pool.query(
      `SELECT extracted_fields, type FROM documents WHERE id = $1 AND user_id = $2`,
      [documentId, userId]
    );

    if (currentDoc.rows.length === 0) {
      return res.status(404).json({ error: "Document not found" });
    }

    let extractedFields = currentDoc.rows[0].extracted_fields || [];

    // Ensure extractedFields is an array (handle legacy object format)
    if (extractedFields && !Array.isArray(extractedFields)) {
      console.log("   🔄 Converting legacy object fields to array format");
      extractedFields = Object.entries(extractedFields).map(([key, value]) => ({
        key,
        value,
        label: key.split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' '),
        confidence: 0.9,
        validationStatus: 'valid'
      }));
    }

    const documentType = currentDoc.rows[0].type;

    // Find the field to update and create updated fields array
    const updatedFields = extractedFields.map((field: any) => {
      if (field.key === fieldKey) {
        // Update the field value and reset validation status
        return {
          ...field,
          value: fieldValue,
          validationStatus: undefined, // Reset validation status for manual update
          validationMessage: undefined,
          isEdited: true,
          updated_at: new Date()
        };
      }
      return field;
    });

    // Update the document
    await pool.query(
      `UPDATE documents SET extracted_fields = $1, updated_at = NOW() WHERE id = $2 AND user_id = $3`,
      [JSON.stringify(updatedFields), documentId, userId]
    );

    // Re-validate the document with updated fields
    const extractedData: any = {};
    updatedFields.forEach((field: any) => {
      extractedData[field.key] = field.value;
    });

    // Import and use the validation service
    const { documentValidationService } = await import("../services/documentValidationService.js");
    const newValidationResult = await documentValidationService.validateDocument(extractedData, documentType || 'OTHER');

    // Update validation result
    await pool.query(
      `UPDATE documents SET validation_result = $1 WHERE id = $2 AND user_id = $3`,
      [JSON.stringify(newValidationResult), documentId, userId]
    );

    // Also update individual field validation status
    const updatedFieldsWithValidation = updatedFields.map((field: any) => {
      if (field.key === fieldKey) {
        // Find the corresponding validation result for this field
        const validationKey = field.key.toLowerCase();
        let validationStatus = 'valid';
        let validationMessage = '';

        // Map field keys to validation result keys
        const validationResultKey = Object.keys(newValidationResult).find(key =>
          key.toLowerCase().includes(validationKey) ||
          validationKey.includes(key.toLowerCase().replace('number', '').replace('name', ''))
        );

        if (validationResultKey && newValidationResult[validationResultKey]) {
          const fieldValidation = newValidationResult[validationResultKey];
          if (fieldValidation.isValid === false) {
            validationStatus = 'invalid';
            validationMessage = fieldValidation.errors?.[0]?.message || 'Field validation failed';
          } else if (fieldValidation.isValid === true) {
            validationStatus = 'valid';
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

    // Get the document with updated fields
    const docResult = await pool.query(
      `SELECT extracted_fields FROM documents WHERE id = $1 AND user_id = $2`,
      [documentId, userId]
    );

    if (docResult.rows.length === 0) {
      return res.status(404).json({ error: "Document not found" });
    }

    const extractedFields = docResult.rows[0].extracted_fields || [];

    // Convert fields array to object for validation
    const extractedData: any = {};
    extractedFields.forEach((field: any) => {
      extractedData[field.key] = field.value;
    });

    // Import and use the validation service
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

// Route to subscribe to real-time progress updates
export const getDocumentProgressRoute: RequestHandler = async (req, res) => {
  try {
    const { documentId } = req.params;
    const userId = (req.headers['x-user-id'] as string) || "anonymous";

    // Verify document belongs to user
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

    // Set up SSE (Server-Sent Events) for real-time updates
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Connection': 'keep-alive',
      'Cache-Control': 'no-cache',
    });

    // Subscribe to progress updates
    const unsubscribe = subscribeToProgress(documentId, (update) => {
      res.write(`data: ${JSON.stringify(update)}\n\n`);
    });

    // Send initial progress
    res.write(`data: ${JSON.stringify({ documentId, progress: 0, status: 'started', message: 'Document processing started' })}\n\n`);

    // Clean up when connection closes
    req.on('close', () => {
      unsubscribe();
    });

    // Clean up when connection closes
    req.on('disconnect', () => {
      unsubscribe();
    });

  } catch (error: any) {
    console.error("Error in progress stream:", error);
    res.status(500).json({ error: error.message });
  }
};


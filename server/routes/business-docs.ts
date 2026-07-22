import { RequestHandler } from "express";
import multer from "multer";
import { processDocumentWithRealAI } from "../services/realAIService.js";
import { workflowIntegrationService } from "../services/workflowIntegrationService.js";
import { getPool } from "../db.js";
import { v4 as uuidv4 } from "uuid";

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
  limits: { fileSize: 15 * 1024 * 1024 }, // 15MB
  fileFilter: (req, file, cb) => {
    // Accept PDFs and images
    const allowed = ['application/pdf', 'image/jpeg', 'image/png', 'image/jpg', 'image/tiff', 'image/webp'];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error(`File type not supported. Allowed: PDF, JPEG, PNG, TIFF. Got: ${file.mimetype}`));
    }
  }
});

// Upload and process a business document (GST Certificate, PAN, Shop License, Bank Proof)
export const uploadBusinessDocument: RequestHandler = async (req, res) => {
  upload.single("file")(req, res, async (err) => {
    if (err) {
      return res.status(400).json({ success: false, error: err.message });
    }

    if (!req.file) {
      return res.status(400).json({ success: false, error: "No file uploaded" });
    }

    try {
      const documentType = req.body.documentType || req.body.type || "UDYAM";
      const userId = (req.headers['x-user-id'] as string) || "anonymous";

      console.log(`[BusinessDocs] Processing ${documentType} (${req.file.mimetype}) for user: ${userId}`);

      const startTime = Date.now();
      let result: any = null;

      // ── Local AI OCR ────────────────────────
      try {
        console.log(`[BusinessDocs] Trying Local Node.js AI pipeline...`);
        const localResult = await processDocumentWithRealAI(
          req.file.buffer,
          req.file.mimetype,
          documentType,
          userId
        );

        if (localResult.success) {
          // Convert to compatible format
          const fields = Object.entries(localResult.fields || {}).map(([key, value]: [string, any]) => ({
            key,
            label: key.replace(/_/g, ' ').replace(/\b\w/g, (l: string) => l.toUpperCase()),
            value: String(value.value || value),
            confidence: value.confidence || localResult.confidence || 0.8,
            validationStatus: 'valid' as const,
            autoCorrected: false
          })).filter((f: any) => !['confidence', 'ocrMethod'].includes(f.key));

          result = {
            success: true,
            documentId: localResult.documentId,
            rawText: localResult.rawText,
            extractedFields: fields,
            confidence: localResult.confidence,
            metadata: {
              ocrMethod: localResult.ocrMethod,
              documentType: localResult.documentType,
              fileSize: req.file.size,
              enhanced: false
            }
          };
          console.log(`[BusinessDocs] Local AI success: ${fields.length} fields, confidence: ${localResult.confidence}`);
        } else {
            result = localResult;
        }
      } catch (localErr: any) {
        console.warn(`[BusinessDocs] Local AI pipeline failed: ${localErr.message}`);
        result = { success: false, error: localErr.message };
      }

      const processingTime = Date.now() - startTime;

      if (result && result.success) {
        // NEW: Update business profile with extracted fields from Python AI
        if (result.extractedFields && result.extractedFields.length > 0) {
          try {
            console.log(`[BusinessDocs] Updating business profile with ${result.extractedFields.length} AI fields...`);
            console.log(`[BusinessDocs] Could update business profile here, but not implemented yet.`);
          } catch (updateErr) {
            console.warn('[BusinessDocs] Failed to update business profile:', updateErr);
          }
        }

        // Start the workflow if it hasn't been started yet
        const dbPool = getPool();
        let workflowStarted = false;
        try {
          const workflowResult = await dbPool.query(
            'SELECT * FROM workflows WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1',
            [userId]
          );
          if (workflowResult.rows.length === 0) {
            await workflowIntegrationService.startWorkflow(userId);
            workflowStarted = true;
          }
        } catch (wfErr) {
          console.warn('[BusinessDocs] Workflow check failed (non-critical):', wfErr);
        }

        res.json({
          success: true,
          documentType,
          documentId: result.documentId,
          extractedText: result.rawText,
          extractedFields: result.extractedFields || [],
          confidence: result.confidence || 0.9,
          processingTime,
          metadata: result.metadata,
          workflowStarted,
          message: `Business document processed successfully (OCR: ${result.metadata?.ocrMethod || 'standard'})`
        });
      } else {
        res.status(500).json({
          success: false,
          error: result.error || "Document processing failed",
        });
      }
    } catch (error: any) {
      console.error("Business document processing error:", error);
      res.status(500).json({
        success: false,
        error: error.message
      });
    }
  });
};

// Get business profile for a user
export const getBusinessProfile: RequestHandler = async (req, res) => {
  try {
    const userId = (req.headers['x-user-id'] as string) || "anonymous";
    const pool = getPool();

    if (!pool) {
      return res.status(503).json({
        success: false,
        error: "Database not available"
      });
    }

    const result = await pool.query(
      `SELECT * FROM business_profiles WHERE user_id = $1`,
      [userId]
    );

    if (result.rows.length === 0) {
      return res.json({
        success: true,
        profile: null,
        message: "No business profile found"
      });
    }

    res.json({
      success: true,
      profile: result.rows[0]
    });
  } catch (error: any) {
    console.error("Error getting business profile:", error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
};

// Update business profile field manually
export const updateBusinessProfileField: RequestHandler = async (req, res) => {
  try {
    const { fieldKey, fieldValue } = req.body;
    const userId = (req.headers['x-user-id'] as string) || "anonymous";

    if (!fieldKey) {
      return res.status(400).json({
        success: false,
        error: "Field key is required"
      });
    }

    const pool = getPool();
    if (!pool) {
      return res.status(503).json({
        success: false,
        error: "Database not available"
      });
    }

    // Map field keys to database columns
    const fieldMapping: Record<string, string> = {
      'business_name': 'business_name',
      'businessName': 'business_name',
      'owner_name': 'owner_name',
      'ownerName': 'owner_name',
      'gstin': 'gstin',
      'gst_number': 'gstin',
      'pan': 'pan',
      'pan_number': 'pan',
      'fssai_license': 'fssai_license',
      'shop_license': 'shop_license',
      'address': 'registered_address',
      'registered_address': 'registered_address',
      'bank_account': 'bank_account_number',
      'bank_account_number': 'bank_account_number',
      'ifsc': 'bank_ifsc',
      'bank_ifsc': 'bank_ifsc',
      'bank_name': 'bank_name',
      'email': 'email',
      'phone': 'phone',
      'mobile': 'phone',
      'pincode': 'pincode',
      'state': 'state',
      'city': 'city'
    };

    const dbColumn = fieldMapping[fieldKey];
    if (!dbColumn) {
      return res.status(400).json({
        success: false,
        error: `Unknown field: ${fieldKey}`
      });
    }

    // Update the field
    await pool.query(
      `UPDATE business_profiles SET ${dbColumn} = $1, verified = false, updated_at = CURRENT_TIMESTAMP WHERE user_id = $2`,
      [fieldValue, userId]
    );

    res.json({
      success: true,
      message: `Field ${fieldKey} updated successfully`
    });
  } catch (error: any) {
    console.error("Error updating business profile field:", error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
};

// Confirm and verify business profile
export const confirmBusinessProfile: RequestHandler = async (req, res) => {
  try {
    const userId = (req.headers['x-user-id'] as string) || "anonymous";
    const pool = getPool();

    if (!pool) {
      return res.status(503).json({
        success: false,
        error: "Database not available"
      });
    }

    // Mark profile as verified
    await pool.query(
      `UPDATE business_profiles SET verified = true, updated_at = CURRENT_TIMESTAMP WHERE user_id = $1`,
      [userId]
    );

    // Update onboarding progress
    await pool.query(
      `INSERT INTO onboarding_progress (id, user_id, step, status, progress, completed_at)
       VALUES ($1, $2, 'business-documents', 'completed', 100, CURRENT_TIMESTAMP)
       ON CONFLICT (user_id, step) DO UPDATE SET
         status = 'completed',
         progress = 100,
         completed_at = CURRENT_TIMESTAMP,
         updated_at = CURRENT_TIMESTAMP`,
      [uuidv4(), userId]
    );

    res.json({
      success: true,
      message: "Business profile confirmed and verified",
      nextStep: "/product-catalog"
    });
  } catch (error: any) {
    console.error("Error confirming business profile:", error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
};

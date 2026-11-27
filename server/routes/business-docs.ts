import { RequestHandler } from "express";
import multer from "multer";
import { processDocumentWithRealAI } from "../services/realAIService.js";
import { documentValidationService } from "../services/documentValidationService.js";
import { workflowIntegrationService } from "../services/workflowIntegrationService.js";
import { getPool } from "../db.js";
import { v4 as uuidv4 } from "uuid";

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
  fileFilter: (_req, file, cb) => {
    const allowed = ['application/pdf', 'image/jpeg', 'image/png', 'image/jpg', 'image/tiff', 'image/webp'];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error(`File type not supported. Allowed: PDF, JPEG, PNG, WEBP, TIFF. Got: ${file.mimetype}`));
    }
  }
});

const FIELD_LABEL_MAP: Record<string, string> = {
  business_name: 'Name of Enterprise',
  legal_name: 'Legal Name',
  owner_name: 'Owner / Proprietor Name',
  gstin: 'GSTIN',
  pan: 'PAN Number',
  udyam_number: 'Udyam Registration No.',
  fssai_license: 'FSSAI License No.',
  license_number: 'License Number',
  enterprise_type: 'Enterprise Type',
  major_activity: 'Major Activity',
  incorporation_date: 'Date of Incorporation',
  address: 'Registered Address',
  city: 'City',
  state: 'State',
  pincode: 'PIN Code',
  email: 'Email Address',
  phone: 'Phone Number',
  bank_name: 'Bank Name',
  bank_account: 'Bank Account Number',
  ifsc_code: 'IFSC Code',
};

/**
 * Merge extracted document fields into business_profiles so Compliance Check,
 * BPP Config, and One-Click Seller App always have complete, real seller data.
 */
export async function upsertBusinessProfileFromFields(
  userId: string,
  fields: Array<{ key: string; value: string }>,
  confidence: number = 0.85
): Promise<void> {
  const pool = getPool();
  if (!pool || !fields || fields.length === 0) return;

  const byKey: Record<string, string> = {};
  for (const f of fields) {
    if (f?.key && f.value != null && String(f.value).trim() !== '') {
      byKey[f.key.toLowerCase()] = String(f.value).trim();
    }
  }

  const businessName = byKey.business_name || byKey.legal_name || byKey.trade_name || null;
  const ownerName = byKey.owner_name || null;
  const gstin = byKey.gstin || byKey.gst_number || null;
  const pan = byKey.pan || byKey.pan_number || null;
  const udyam = byKey.udyam_number || byKey.udyam || null;
  const fssai = byKey.fssai_license || byKey.fssai_number || null;
  const shopLicense = byKey.license_number || byKey.shop_license || null;
  const address = byKey.address || byKey.registered_address || null;
  const bankAccount = byKey.bank_account || byKey.bank_account_number || byKey.account_number || null;
  const bankIfsc = byKey.ifsc_code || byKey.bank_ifsc || byKey.ifsc || null;
  const bankName = byKey.bank_name || null;
  const email = byKey.email || null;
  const phone = byKey.phone || byKey.mobile || null;
  const pincode = byKey.pincode || null;
  const state = byKey.state || null;
  const city = byKey.city || null;
  const enterpriseType = byKey.enterprise_type || null;
  const businessType = byKey.major_activity || null;

  try {
    await pool.query(
      `INSERT INTO users (id, created_at, updated_at) VALUES ($1, NOW(), NOW()) ON CONFLICT (id) DO NOTHING`,
      [userId]
    );

    await pool.query(
      `INSERT INTO business_profiles (
        id, user_id, business_name, owner_name, gstin, pan, udyam,
        fssai_license, shop_license, registered_address, bank_account_number,
        bank_ifsc, bank_name, email, phone, pincode, state, city,
        enterprise_type, business_type, extraction_confidence, verified,
        created_at, updated_at
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7,
        $8, $9, $10, $11,
        $12, $13, $14, $15, $16, $17, $18,
        $19, $20, $21, false,
        NOW(), NOW()
      )
      ON CONFLICT (user_id) DO UPDATE SET
        business_name = COALESCE(NULLIF(EXCLUDED.business_name, ''), business_profiles.business_name),
        owner_name = COALESCE(NULLIF(EXCLUDED.owner_name, ''), business_profiles.owner_name),
        gstin = COALESCE(NULLIF(EXCLUDED.gstin, ''), business_profiles.gstin),
        pan = COALESCE(NULLIF(EXCLUDED.pan, ''), business_profiles.pan),
        udyam = COALESCE(NULLIF(EXCLUDED.udyam, ''), business_profiles.udyam),
        fssai_license = COALESCE(NULLIF(EXCLUDED.fssai_license, ''), business_profiles.fssai_license),
        shop_license = COALESCE(NULLIF(EXCLUDED.shop_license, ''), business_profiles.shop_license),
        registered_address = COALESCE(NULLIF(EXCLUDED.registered_address, ''), business_profiles.registered_address),
        bank_account_number = COALESCE(NULLIF(EXCLUDED.bank_account_number, ''), business_profiles.bank_account_number),
        bank_ifsc = COALESCE(NULLIF(EXCLUDED.bank_ifsc, ''), business_profiles.bank_ifsc),
        bank_name = COALESCE(NULLIF(EXCLUDED.bank_name, ''), business_profiles.bank_name),
        email = COALESCE(NULLIF(EXCLUDED.email, ''), business_profiles.email),
        phone = COALESCE(NULLIF(EXCLUDED.phone, ''), business_profiles.phone),
        pincode = COALESCE(NULLIF(EXCLUDED.pincode, ''), business_profiles.pincode),
        state = COALESCE(NULLIF(EXCLUDED.state, ''), business_profiles.state),
        city = COALESCE(NULLIF(EXCLUDED.city, ''), business_profiles.city),
        enterprise_type = COALESCE(NULLIF(EXCLUDED.enterprise_type, ''), business_profiles.enterprise_type),
        business_type = COALESCE(NULLIF(EXCLUDED.business_type, ''), business_profiles.business_type),
        extraction_confidence = GREATEST(COALESCE(business_profiles.extraction_confidence, 0), EXCLUDED.extraction_confidence),
        updated_at = NOW()`,
      [
        uuidv4(),
        userId,
        businessName,
        ownerName,
        gstin,
        pan,
        udyam,
        fssai,
        shopLicense,
        address,
        bankAccount,
        bankIfsc,
        bankName,
        email,
        phone,
        pincode,
        state,
        city,
        enterpriseType,
        businessType,
        Math.round((Number(confidence) || 0.85) * 100) / 100,
      ]
    );
  } catch (err: any) {
    console.warn('[BusinessDocs] Failed to upsert business_profiles:', err.message);
  }
}

export const uploadBusinessDocument: RequestHandler = async (req, res) => {
  upload.single("file")(req, res, async (err) => {
    if (err) {
      return res.status(400).json({ success: false, error: err.message });
    }

    if (!req.file) {
      return res.status(400).json({ success: false, error: "No file uploaded" });
    }

    try {
      const documentType = req.body.documentType || req.body.type || "AUTO";
      const userId = (req.headers['x-user-id'] as string) || "anonymous";

      console.log(`[BusinessDocs] Processing ${documentType} (${req.file.mimetype}) for user: ${userId}`);
      const startTime = Date.now();

      const localResult = await processDocumentWithRealAI(
        req.file.buffer,
        req.file.mimetype,
        documentType,
        userId
      );

      if (!localResult.success) {
        return res.status(500).json({
          success: false,
          error: localResult.error || "Document processing failed",
        });
      }

      const fields = Object.entries(localResult.fields || {})
        .map(([key, value]: [string, any]) => ({
          key,
          label: FIELD_LABEL_MAP[key] || key.replace(/_/g, ' ').replace(/\b\w/g, (l: string) => l.toUpperCase()),
          value: value && typeof value === 'object' ? String(value.value ?? '') : String(value ?? ''),
          confidence: value && typeof value === 'object' && typeof value.confidence === 'number'
            ? value.confidence
            : (localResult.confidence || 0.85),
          validationStatus: (value?.validationStatus || 'valid') as 'valid' | 'invalid' | 'warning',
          validationMessage: value?.validationMessage,
          autoCorrected: Boolean(value?.autoCorrected),
          originalValue: value?.originalValue,
        }))
        .filter((f: any) => !['confidence', 'ocrMethod'].includes(f.key) && f.value.trim() !== '');

      const extractedDataObj: Record<string, string> = {};
      for (const f of fields) extractedDataObj[f.key] = f.value;
      const validationResult = await documentValidationService.validateDocument(extractedDataObj, documentType);

      const processingTime = Date.now() - startTime;

      // Persist document with array extracted_fields + validation_result
      const dbPool = getPool();
      if (dbPool) {
        try {
          await dbPool.query(
            `INSERT INTO documents
               (id, user_id, name, type, file_size, mime_type, status,
                extracted_text, extracted_fields, confidence, ocr_engine, validation_result, created_at, updated_at)
             VALUES ($1, $2, $3, $4, $5, $6, 'completed', $7, $8::jsonb, $9, $10, $11::jsonb, NOW(), NOW())
             ON CONFLICT (id) DO UPDATE SET
               extracted_text   = EXCLUDED.extracted_text,
               extracted_fields = EXCLUDED.extracted_fields,
               confidence       = EXCLUDED.confidence,
               ocr_engine       = EXCLUDED.ocr_engine,
               validation_result = EXCLUDED.validation_result,
               status           = 'completed',
               updated_at       = NOW()`,
            [
              localResult.documentId,
              userId,
              req.file.originalname || 'document',
              documentType,
              req.file.size,
              req.file.mimetype,
              localResult.rawText || '',
              JSON.stringify(fields),
              Number(localResult.confidence) || 0.85,
              localResult.ocrMethod || 'PaddleOCR',
              JSON.stringify(validationResult),
            ]
          );
        } catch (persistErr: any) {
          console.warn('[BusinessDocs] Failed to persist document:', persistErr.message);
        }
      }

      // Sync extracted fields into business_profiles
      await upsertBusinessProfileFromFields(userId, fields, localResult.confidence);

      // Update onboarding progress
      if (dbPool && fields.length > 0) {
        try {
          await dbPool.query(
            `INSERT INTO onboarding_progress (id, user_id, step, status, progress, completed_at)
             VALUES ($1, $2, 'business-documents', 'completed', 100, CURRENT_TIMESTAMP)
             ON CONFLICT (user_id, step) DO UPDATE SET
               status = 'completed',
               progress = 100,
               completed_at = CURRENT_TIMESTAMP,
               updated_at = CURRENT_TIMESTAMP`,
            [uuidv4(), userId]
          );
        } catch (progressErr: any) {
          console.warn('[BusinessDocs] Progress update skipped:', progressErr.message);
        }
      }

      let workflowStarted = false;
      if (dbPool) {
        try {
          const workflowResult = await dbPool.query(
            'SELECT id FROM workflows WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1',
            [userId]
          );
          if (workflowResult.rows.length === 0) {
            await workflowIntegrationService.startWorkflow(userId);
            workflowStarted = true;
          }
        } catch (wfErr) {
          console.warn('[BusinessDocs] Workflow check failed (non-critical):', wfErr);
        }
      }

      res.json({
        success: true,
        documentType,
        documentId: localResult.documentId,
        extractedText: localResult.rawText || '',
        extractedFields: fields,
        confidence: localResult.confidence || 0.85,
        ocrEngine: localResult.ocrMethod || 'PaddleOCR',
        validationResult,
        processingTime,
        metadata: {
          ocrMethod: localResult.ocrMethod,
          documentType: localResult.documentType,
          fileSize: req.file.size,
          enhanced: true,
        },
        workflowStarted,
        message: `Business document processed successfully (${localResult.ocrMethod || 'PaddleOCR'})`,
      });
    } catch (error: any) {
      console.error("Business document processing error:", error);
      res.status(500).json({
        success: false,
        error: error.message
      });
    }
  });
};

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

    const row = result.rows[0];
    res.json({
      success: true,
      profile: {
        ...row,
        businessName: row.business_name,
        contact_email: row.email,
        contact_phone: row.phone,
        ifsc_code: row.bank_ifsc,
      }
    });
  } catch (error: any) {
    console.error("Error getting business profile:", error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
};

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

    const fieldMapping: Record<string, string> = {
      business_name: 'business_name',
      businessName: 'business_name',
      legal_name: 'business_name',
      owner_name: 'owner_name',
      ownerName: 'owner_name',
      gstin: 'gstin',
      gst_number: 'gstin',
      pan: 'pan',
      pan_number: 'pan',
      udyam: 'udyam',
      udyam_number: 'udyam',
      fssai_license: 'fssai_license',
      license_number: 'shop_license',
      shop_license: 'shop_license',
      address: 'registered_address',
      registered_address: 'registered_address',
      bank_account: 'bank_account_number',
      bank_account_number: 'bank_account_number',
      ifsc: 'bank_ifsc',
      ifsc_code: 'bank_ifsc',
      bank_ifsc: 'bank_ifsc',
      bank_name: 'bank_name',
      email: 'email',
      phone: 'phone',
      mobile: 'phone',
      pincode: 'pincode',
      state: 'state',
      city: 'city',
      enterprise_type: 'enterprise_type',
    };

    const dbColumn = fieldMapping[fieldKey];
    if (!dbColumn) {
      return res.status(400).json({
        success: false,
        error: `Unknown field: ${fieldKey}`
      });
    }

    await pool.query(
      `INSERT INTO business_profiles (id, user_id, ${dbColumn}, verified, created_at, updated_at)
       VALUES ($1, $2, $3, false, NOW(), NOW())
       ON CONFLICT (user_id) DO UPDATE SET
         ${dbColumn} = EXCLUDED.${dbColumn},
         verified = false,
         updated_at = CURRENT_TIMESTAMP`,
      [uuidv4(), userId, fieldValue]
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

    await pool.query(
      `UPDATE business_profiles SET verified = true, updated_at = CURRENT_TIMESTAMP WHERE user_id = $1`,
      [userId]
    );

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

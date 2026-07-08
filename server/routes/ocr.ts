import { RequestHandler } from "express";
import multer from "multer";
import { processDocument, getDocumentsByUserId } from "../services/ocrService.js";

// Extend Request to include file
declare global {
  namespace Express {
    interface Request {
      file?: any;
    }
  }
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
});

export const handleGoogleVisionOCR: RequestHandler = async (req, res) => {
  try {
    const apiKey = process.env.GOOGLE_VISION_API_KEY;
    if (!apiKey) {
      res.status(400).json({ error: "Missing GOOGLE_VISION_API_KEY. Set it in env and restart." });
      return;
    }
    const { imageBase64 } = req.body || {};
    if (!imageBase64) {
      res.status(400).json({ error: "imageBase64 is required" });
      return;
    }

    const payload = {
      requests: [
        {
          image: { content: imageBase64 },
          features: [{ type: "DOCUMENT_TEXT_DETECTION" }],
        },
      ],
    };

    const resp = await fetch(`https://vision.googleapis.com/v1/images:annotate?key=${apiKey}` as string, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!resp.ok) {
      const t = await resp.text();
      res.status(502).send(t);
      return;
    }
    const json = (await resp.json()) as any;
    const text = json?.responses?.[0]?.fullTextAnnotation?.text || json?.responses?.[0]?.textAnnotations?.[0]?.description || "";
    res.json({ text });
  } catch (e: any) {
    res.status(500).send(String(e?.message || e));
  }
};

export const handleDocumentUpload: RequestHandler = async (req, res) => {
  upload.single("file")(req, res, async (err) => {
    if (err) {
      return res.status(400).json({ error: err.message });
    }

    if (!req.file) {
      return res.status(400).json({ error: "No file uploaded" });
    }

    try {
      const documentType = req.body.type || "OTHER";
      const userId = (req as any).userId || "anonymous";

      const result = await processDocument(
        req.file.buffer,
        req.file.mimetype,
        documentType,
        userId
      );

      if (result.success) {
        res.json({
          success: true,
          extractedText: result.text,
          extractedFields: result.extractedFields,
          confidence: result.confidence,
          processingTime: 2000,
        });
      } else {
        res.status(500).json({
          success: false,
          error: result.error,
        });
      }
    } catch (error: any) {
      console.error("Document processing error:", error);
      res.status(500).json({ error: error.message });
    }
  });
};

export const handleGetDocuments: RequestHandler = async (req, res) => {
  try {
    const userId = (req as any).userId || "anonymous";
    const documents = await getDocumentsByUserId(userId);
    res.json(documents);
  } catch (error: any) {
    console.error("Error getting documents:", error);
    res.status(500).json({ error: error.message });
  }
};

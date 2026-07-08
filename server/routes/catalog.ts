import { RequestHandler } from "express";
import multer, { Multer } from "multer";
import { generateProductCatalog, saveProductsToDatabase } from "../services/nlpService.js";

// Extend Request to include userId and files
declare global {
  namespace Express {
    interface Request {
      userId?: string;
      files?: any;
    }
  }
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 50 }, // 10MB per file, max 50 files
});

export const generateCatalogRoute: RequestHandler = async (req, res) => {
  upload.array("images", 50)(req, res, async (err) => {
    if (err) {
      return res.status(400).json({ error: err.message });
    }

    try {
      const { description, targetCount = 1000 } = req.body;
      const userId = (req.headers['x-user-id'] as string) || "anonymous";

      if (!description) {
        return res.status(400).json({ error: "Business description is required" });
      }

      // Convert uploaded files to buffers
      const productImages = ((req.files as Multer.File[]) || []).map((file) => ({
        name: file.originalname,
        buffer: file.buffer,
      }));

      // Generate catalog using NLP
      const result = await generateProductCatalog(description, productImages, parseInt(targetCount));

      if (result.success) {
        // Save products to database
        await saveProductsToDatabase(result.products, userId);

        res.json({
          success: true,
          generatedCount: result.products.length,
          products: result.products.slice(0, 100), // Return first 100 for preview
          summary: result.summary,
          message: `Generated ${result.products.length} products successfully`,
        });
      } else {
        res.status(500).json({
          success: false,
          error: result.error,
        });
      }
    } catch (error: any) {
      console.error("Catalog generation error:", error);
      res.status(500).json({
        success: false,
        error: error.message,
      });
    }
  });
};


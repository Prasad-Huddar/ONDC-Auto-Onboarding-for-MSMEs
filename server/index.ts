import "dotenv/config";
import express from "express";
import cors from "cors";
// import swaggerUi from "swagger-ui-express"; // Removed
import path from "path";
import { fileURLToPath } from "url";
import { connectToDatabase, getDbDiagnostics } from "./db.js";
import { handleDemo } from "./routes/demo.js";
import { listProducts, getProduct, createProduct, updateProduct, deleteProduct, generateProducts, clearProducts, analyzeBatchImages } from "./routes/products.js";
import { validateProductsForExport } from "./routes/productValidation.js";
import { handleGoogleVisionOCR, handleDocumentUpload, handleGetDocuments } from "./routes/ocr.js";
import { processDocumentRoute, getDocumentsRoute, getDocumentRoute, updateDocumentFieldRoute, validateDocumentRoute, getDocumentProgressRoute } from "./routes/documents.js";
import { generateCatalogRoute } from "./routes/catalog.js";
import { uploadBusinessDocument, getBusinessProfile, updateBusinessProfileField, confirmBusinessProfile } from "./routes/business-docs.js";
import {
  runComplianceCheck,
  getComplianceReport,
  getSectionDetails,
  getLatestCompliance,
  autoMapTaxonomyRoute,
  autoMapAllTaxonomyRoute,
  saveTaxonomyMappingRoute,
  validateTaxonomyCompletenessRoute,
  getTaxonomyMappingsRoute,
  getTaxonomyTreeRoute,
  autoFixSchemaRoute,
  fixDescriptionsRoute,
} from "./routes/compliance.js";
import { generateConfig, deployBackend, checkDeploymentStatus, testConnectivity } from "./routes/deployment.js";
import { testAPI, getAPITests, getAPITestStats } from "./routes/api-testing.js";
import { testONDCEndpoint, runCompleteONDCFlow, getAPILogs, handleONDCallback, getCallbackLogs, validateONDCPayload, getONDCAutoFillContext } from "./routes/ondc-api-testing.js";
import { getSettings, updateSettings } from "./routes/settings.js";
// import { openApiSpec } from "./swagger/openapi.js"; // Removed
import workflowRouter from "./routes/workflow.js";
import aiRouter from "./routes/ai.js";
import { clearOldData, fixExtractedData } from "./routes/admin.js";
import { createProduct as createProductCatalog, getUserProducts, getProductById, updateProduct as updateProductCatalog, deleteProduct as deleteProductCatalog, bulkCreateProducts, getProductStats } from "./routes/productCatalog.js";

import bppRouter from "./routes/bpp.js";
import bppConfigRouter from "./routes/bpp-configuration.js";
import bppEndpointsRouter from "./bpp/index.js";
import { clerkAuthMiddleware } from "./middleware/auth.js";

export async function createServer(staticPath?: string) {
  // Connect to database (skip in test environment)
  if (process.env.NODE_ENV !== 'test') {
    try {
      await connectToDatabase();
    } catch (error) {
      console.error("Failed to connect to database:", error);
      // Continue anyway for development, but log the error
    }
  }

  const app = express();

  // Serve static files if path is provided (for production)
  if (staticPath) {
    app.use(express.static(staticPath));
    console.log(`📁 Serving static files from: ${staticPath}`);
  }

  // Optional: Setup Clerk Express middleware for backend authentication
  // Uncomment and configure if you want to verify auth tokens on the backend
  /*
  import { clerkMiddleware } from "@clerk/express";
  const CLERK_SECRET_KEY = process.env.CLERK_SECRET_KEY;
  if (CLERK_SECRET_KEY) {
    app.use(clerkMiddleware({
      secretKey: CLERK_SECRET_KEY,
    }));
  }
  */

  // Middleware
  app.use(cors());
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ extended: true, limit: "50mb" }));

  // Serve uploaded product images & artifacts
  const __serverDir = path.dirname(fileURLToPath(import.meta.url));
  app.use("/uploads", express.static(path.resolve(__serverDir, "../uploads")));

  // Clerk authentication middleware (optional - allows anonymous access for development)
  // Uncomment the line below to require authentication for all routes
  // app.use(clerkAuthMiddleware);

  // Health check


  // Health check
  app.get("/api/ping", async (_req, res) => {
    const ping = process.env.PING_MESSAGE ?? "ping";
    let diag = getDbDiagnostics();
    if (!diag.dbConnected && (diag.hasDatabaseUrl || diag.hasDbHost)) {
      await connectToDatabase().catch(() => {});
      diag = getDbDiagnostics();
    }
    res.json({ message: ping, status: "ok", ...diag });
  });

  app.get("/api/demo", handleDemo);

  // Product CRUD
  app.get("/api/products", listProducts);
  app.get("/api/products/:id", getProduct);
  app.post("/api/products", createProduct);
  app.put("/api/products/:id", updateProduct);
  app.delete("/api/products/:id", deleteProduct);
  app.post("/api/products/generate", generateProducts);
  app.post("/api/products/analyze-batch", analyzeBatchImages);
  app.post("/api/products/clear", clearProducts);
  app.post("/api/products/validate-export", validateProductsForExport);

  // Product Catalog routes - AI-powered product management
  app.post("/api/product-catalog", createProductCatalog);
  app.get("/api/product-catalog", getUserProducts);
  app.get("/api/product-catalog/:id", getProductById);
  app.put("/api/product-catalog/:id", updateProductCatalog);
  app.delete("/api/product-catalog/:id", deleteProductCatalog);
  app.post("/api/product-catalog/bulk-create", bulkCreateProducts);
  app.get("/api/product-catalog/stats", getProductStats);

  // OCR routes
  app.post("/api/ocr/google", handleGoogleVisionOCR);
  app.post("/api/ocr/upload", handleDocumentUpload);
  app.get("/api/ocr/documents", handleGetDocuments);

  // Document processing routes
  app.post("/api/documents/process", processDocumentRoute);
  app.get("/api/documents", getDocumentsRoute);
  app.get("/api/documents/:id", getDocumentRoute);
  app.post("/api/documents/update-field", updateDocumentFieldRoute);
  app.post("/api/documents/validate", validateDocumentRoute);
  app.get("/api/documents/:id/progress", getDocumentProgressRoute);

  // Business documents routes - Step 1
  app.post("/api/business-docs/upload", uploadBusinessDocument);
  app.get("/api/business-docs/profile", getBusinessProfile);
  app.post("/api/business-docs/update-field", updateBusinessProfileField);
  app.post("/api/business-docs/confirm", confirmBusinessProfile);

  // Catalog generation
  app.post("/api/catalog/generate", generateCatalogRoute);

  // Compliance Checks & Taxonomy Mapping
  app.get("/api/compliance/latest", getLatestCompliance);
  app.get("/api/compliance/run", runComplianceCheck);
  app.post("/api/compliance/check", runComplianceCheck);
  app.get("/api/compliance/report/:reportId", getComplianceReport);
  app.get("/api/compliance/section/:sectionId", getSectionDetails);
  app.post("/api/compliance/taxonomy/auto-map", autoMapTaxonomyRoute);
  app.post("/api/compliance/taxonomy/auto-map-all", autoMapAllTaxonomyRoute);
  app.post("/api/compliance/taxonomy/save", saveTaxonomyMappingRoute);
  app.get("/api/compliance/taxonomy/validate-completeness", validateTaxonomyCompletenessRoute);
  app.post("/api/compliance/schema/auto-fix", autoFixSchemaRoute);
  app.post("/api/compliance/fix-descriptions", fixDescriptionsRoute);
  app.get("/api/taxonomy/mappings", getTaxonomyMappingsRoute);
  app.get("/api/taxonomy/tree", getTaxonomyTreeRoute);

  // Deployment - Phase 4: One-Click Deployment
  app.post("/api/deployment/generate-config", generateConfig);
  app.post("/api/deployment/deploy-backend", deployBackend);
  app.get("/api/deployment/status", checkDeploymentStatus);
  app.post("/api/deployment/test-connectivity", testConnectivity);

  // API testing
  app.post("/api/test-api", testAPI);
  app.get("/api/api-tests", getAPITests);
  app.get("/api/api-tests/stats", getAPITestStats);
  
  // ONDC API Testing Routes
  app.get("/api/ondc/auto-fill", getONDCAutoFillContext);
  app.post("/api/ondc/test-endpoint", testONDCEndpoint);
  app.post("/api/ondc/run-flow", runCompleteONDCFlow);
  app.get("/api/ondc/logs", getAPILogs);
  app.post("/api/ondc/callback", handleONDCallback);
  app.get("/api/ondc/callbacks", getCallbackLogs);
  app.post("/api/ondc/validate-payload", validateONDCPayload);

  // Settings
  app.get("/api/settings", getSettings);
  app.post("/api/settings", updateSettings);

  // Workflow integration routes
  app.use("/api/workflow", workflowRouter);

  // AI Services routes (PaddleOCR, YOLOv8, HuggingFace NLP)
  app.use("/api/ai", aiRouter);

  // BPP routes
  app.use("/api/bpp", bppRouter);
  
  // BPP Endpoints (search, select, init, confirm, track, cancel)
  app.use("/api/bpp", bppEndpointsRouter);
  
  // BPP Configuration routes
  app.use("/api", bppConfigRouter);

  // Admin routes
  app.delete("/api/admin/clear-data", clearOldData);
  app.post("/api/admin/fix-data", fixExtractedData);


  // Onboarding progress routes
  app.get("/api/onboarding/progress", async (req, res) => {
    try {
      const { getPool } = await import("./db.js");
      const pool = getPool();
      if (!pool) {
        return res.status(503).json({ error: "Database not available. Running in offline mode.", mockData: [] });
      }
      const userId = (req.headers['x-user-id'] as string) || "anonymous";

      const result = await pool.query(
        `SELECT step, status, progress, data, completed_at
         FROM onboarding_progress
         WHERE user_id = $1
         ORDER BY created_at DESC`,
        [userId]
      );

      res.json(result.rows);
    } catch (error: any) {
      console.error("Error getting onboarding progress:", error);
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/onboarding/progress", async (req, res) => {
    try {
      const { getPool } = await import("./db.js");
      const pool = getPool();
      if (!pool) {
        return res.status(503).json({ error: "Database not available. Running in offline mode." });
      }
      const { v4: uuidv4 } = await import("uuid");
      const userId = (req.headers['x-user-id'] as string) || "anonymous";
      const { step, status, progress, data } = req.body;

      await pool.query(
        `INSERT INTO onboarding_progress (id, user_id, step, status, progress, data, completed_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (user_id, step) DO UPDATE SET
           status = EXCLUDED.status,
           progress = EXCLUDED.progress,
           data = EXCLUDED.data,
           completed_at = EXCLUDED.completed_at,
           updated_at = CURRENT_TIMESTAMP`,
        [
          uuidv4(),
          userId,
          step,
          status || "in_progress",
          progress || 0,
          JSON.stringify(data || {}),
          status === "completed" ? new Date() : null,
        ]
      );

      res.json({ success: true });
    } catch (error: any) {
      console.error("Error updating onboarding progress:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // Orders API endpoints
  app.get("/api/orders", async (req, res) => {
    try {
      const { getPool } = await import("./db.js");
      const pool = getPool();
      if (!pool) {
        return res.json({ orders: [] });
      }
      const userId = (req.headers['x-user-id'] as string) || "anonymous";
      const result = await pool.query(
        `SELECT * FROM orders WHERE user_id = $1 ORDER BY created_at DESC`,
        [userId]
      );
      res.json({ orders: result.rows });
    } catch (error: any) {
      console.error("Error fetching orders:", error);
      res.status(500).json({ error: error.message, orders: [] });
    }
  });

  app.get("/api/orders/:id", async (req, res) => {
    try {
      const { getPool } = await import("./db.js");
      const pool = getPool();
      if (!pool) {
        return res.status(404).json({ error: "Order not found" });
      }
      const userId = (req.headers['x-user-id'] as string) || "anonymous";
      const result = await pool.query(
        `SELECT * FROM orders WHERE id = $1 AND user_id = $2`,
        [req.params.id, userId]
      );
      if (result.rows.length === 0) {
        return res.status(404).json({ error: "Order not found" });
      }
      res.json(result.rows[0]);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.put("/api/orders/:id/status", async (req, res) => {
    try {
      const { getPool } = await import("./db.js");
      const pool = getPool();
      if (!pool) {
        return res.status(503).json({ error: "Database not available" });
      }
      const userId = (req.headers['x-user-id'] as string) || "anonymous";
      const { status } = req.body;

      await pool.query(
        `UPDATE orders SET state = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2 AND user_id = $3`,
        [status, req.params.id, userId]
      );
      res.json({ success: true, status });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // API 404 Handler - MUST be after all routes
  app.use("/api", (_req, res) => {
    res.status(404).json({
      success: false,
      error: `API route not found: ${_req.originalUrl}`
    });
  });

  // Global Error Handler
  app.use(((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    console.error("🔴 UNHANDLED ERROR:", err);

    // Default to 500
    const statusCode = err.status || err.statusCode || 500;

    // Always return JSON for errors
    res.status(statusCode).json({
      success: false,
      error: err.message || "Internal Server Error",
      path: req.path
    });
  }) as any);

  return app;
}

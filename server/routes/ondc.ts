import { RequestHandler } from "express";
import { ondcIntegrationService } from "../services/ondcIntegrationService.js";
import { getPool } from "../db.js";

// Extend Request to include userId
declare global {
  namespace Express {
    interface Request {
      userId?: string;
    }
  }
}

export const registerSellerApplication: RequestHandler = async (req, res) => {
  try {
    const userId = (req.headers['x-user-id'] as string) || "anonymous";
    const { businessInfo, products } = req.body;

    if (!businessInfo || !products) {
      return res.status(400).json({
        error: "Business info and products are required"
      });
    }

    // Generate ONDC seller application
    const application = ondcIntegrationService.generateSellerApplication(
      businessInfo,
      products,
      userId
    );

    // Validate compliance
    const validation = await ondcIntegrationService.validateONDCCompliance(application);

    if (!validation.isValid) {
      return res.status(400).json({
        error: "Application does not meet ONDC compliance requirements",
        issues: validation.issues,
        score: validation.score
      });
    }

    // Register with ONDC (in production, this would call real ONDC APIs)
    const registrationResult = await ondcIntegrationService.registerSellerApplication(application);

    // Save application to database
    const pool = getPool();
    await pool.query(
      `INSERT INTO ondc_applications (
        id, user_id, bpp_id, bpp_uri, domain, application_data, status, compliance_score, created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        application.bpp_id,
        userId,
        application.bpp_id,
        application.bpp_uri,
        application.domain,
        JSON.stringify(application),
        registrationResult.success ? 'registered' : 'pending',
        validation.score,
        new Date()
      ]
    );

    res.json({
      success: true,
      application,
      registration: registrationResult,
      compliance: validation
    });
  } catch (error: any) {
    console.error('Seller application registration failed:', error);
    res.status(500).json({
      error: error.message || 'Failed to register seller application'
    });
  }
};

export const updateSellerCatalog: RequestHandler = async (req, res) => {
  try {
    const userId = (req.headers['x-user-id'] as string) || "anonymous";
    const { bppId, products } = req.body;

    if (!bppId || !products) {
      return res.status(400).json({
        error: "BPP ID and products are required"
      });
    }

    // Convert products to ONDC format
    const ondcItems = products.map((product: any) => ({
      id: product.id,
      descriptor: {
        name: product.name,
        short_desc: product.description.substring(0, 100),
        long_desc: product.description
      },
      price: {
        currency: 'INR',
        value: product.price.toString(),
        maximum_value: product.mrp.toString()
      },
      category_id: product.category.toLowerCase().replace(/\s+/g, '_'),
      fulfillment_id: 'F1',
      location_id: 'L1',
      quantity: {
        available: {
          count: product.stockQuantity
        },
        maximum: {
          count: product.stockQuantity
        }
      },
      tags: product.tags || []
    }));

    // Update catalog with ONDC
    const result = await ondcIntegrationService.updateSellerCatalog(bppId, ondcItems);

    // Update database
    const pool = getPool();
    await pool.query(
      `UPDATE ondc_applications
       SET catalog_updated_at = $1, product_count = $2
       WHERE bpp_id = $3 AND user_id = $4`,
      [new Date(), products.length, bppId, userId]
    );

    res.json({
      success: true,
      result,
      productCount: products.length
    });
  } catch (error: any) {
    console.error('Catalog update failed:', error);
    res.status(500).json({
      error: error.message || 'Failed to update catalog'
    });
  }
};

export const testONDCConnection: RequestHandler = async (req, res) => {
  try {
    const result = await ondcIntegrationService.testONDCConnection();

    res.json({
      success: true,
      connection: result
    });
  } catch (error: any) {
    console.error('ONDC connection test failed:', error);
    res.status(500).json({
      error: error.message || 'ONDC connection test failed'
    });
  }
};

export const getSellerApplications: RequestHandler = async (req, res) => {
  try {
    const userId = (req.headers['x-user-id'] as string) || "anonymous";
    const pool = getPool();

    const result = await pool.query(
      `SELECT id, bpp_id, bpp_uri, domain, status, compliance_score,
              product_count, created_at, catalog_updated_at
       FROM ondc_applications
       WHERE user_id = $1
       ORDER BY created_at DESC`,
      [userId]
    );

    res.json(result.rows);
  } catch (error: any) {
    console.error('Failed to get seller applications:', error);
    res.status(500).json({
      error: error.message || 'Failed to get seller applications'
    });
  }
};

export const getONDCStatus: RequestHandler = async (req, res) => {
  try {
    const connectionTest = await ondcIntegrationService.testONDCConnection();

    res.json({
      sandbox: {
        available: connectionTest.success,
        lastChecked: new Date().toISOString()
      },
      version: '1.2.0',
      domains: [
        'nic2004:52110', // Retail
        'nic2004:55101', // Hotels
        'nic2004:49312', // Logistics
      ]
    });
  } catch (error: any) {
    console.error('ONDC status check failed:', error);
    res.status(500).json({
      error: error.message || 'Failed to check ONDC status'
    });
  }
};

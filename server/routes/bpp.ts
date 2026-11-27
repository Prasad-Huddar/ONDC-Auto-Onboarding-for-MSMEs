import { Router, RequestHandler } from 'express';
import { bppAutoGenerationService } from '../services/bppAutoGenerationService.js';
import { getPool } from '../db.js';

const router = Router();

function parseJsonSafe<T = any>(val: any, fallback: T): T {
  if (val == null) return fallback;
  if (typeof val === 'string') {
    try {
      return JSON.parse(val);
    } catch {
      return fallback;
    }
  }
  return val as T;
}

/**
 * One-click BPP Seller App generator
 * POST /api/bpp/generate
 */
export const generateBPP: RequestHandler = async (req, res) => {
  try {
    const userId = (req.headers['x-user-id'] as string) || 'anonymous';
    const pool = getPool();
    if (!pool) {
      return res.status(503).json({ success: false, error: 'Database not available' });
    }

    const [businessResult, productsResult] = await Promise.all([
      pool.query('SELECT * FROM business_profiles WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 1', [userId]),
      pool.query(
        `SELECT p.*, tm.ondc_category_name, tm.taxonomy_code AS mapped_taxonomy_code, tm.confidence
         FROM products p
         LEFT JOIN taxonomy_mappings tm ON p.id::text = tm.product_id AND tm.user_id = p.user_id
         WHERE p.user_id = $1
         ORDER BY p.created_at DESC`,
        [userId]
      ),
    ]);

    const bodyOverrides = req.body || {};
    const dbProfile = businessResult.rows[0] || {};
    const mergedProfile = {
      ...dbProfile,
      user_id: userId,
      business_name: bodyOverrides.providerName || bodyOverrides.businessName || dbProfile.business_name || dbProfile.legal_name || '',
      email: bodyOverrides.supportEmail || dbProfile.email || '',
      phone: bodyOverrides.supportPhone || dbProfile.phone || '',
      registered_address: bodyOverrides.address || dbProfile.registered_address || '',
      city: bodyOverrides.city || dbProfile.city || 'Bengaluru',
      state: bodyOverrides.state || dbProfile.state || 'Karnataka',
      pincode: bodyOverrides.pincode || dbProfile.pincode || '560001',
    };

    const products = (productsResult.rows || []).map((row: any) => ({
      ...row,
      taxonomyCode: row.mapped_taxonomy_code || row.taxonomy_code,
      hsnCode: row.hsn_code,
      stockQuantity: row.stock_quantity,
      attributes: parseJsonSafe(row.attributes, {}),
    }));

    const baseOrigin = `${req.protocol}://${req.get('host')}`;
    const result = await bppAutoGenerationService.generateCompleteBPP(mergedProfile, products, userId, {
      baseOrigin,
      bppUri: bodyOverrides.bppBaseUrl || bodyOverrides.bppUri,
      domain: bodyOverrides.ondcDomain || bodyOverrides.domain,
      supportedDomains: bodyOverrides.supportedDomains,
      supportedApis: bodyOverrides.supportedApis,
    });

    res.json({
      success: true,
      bpp_id: result.config.bpp_id,
      bpp_uri: result.config.bpp_uri,
      domain: result.config.domain,
      config: result.config,
      bppConfig: result.config,
      catalog: result.catalog,
      ondcCatalog: result.catalog,
      payloadTemplates: result.payloadTemplates,
      openApiSpec: result.openApiSpec,
      productCount: products.length,
      validation: result.validation,
      certificationReady: result.validation.overallValid,
      files: result.files,
      message: result.validation.overallValid
        ? 'One-click BPP Seller App generated and validated for ONDC v1.2.0!'
        : `BPP generated (${result.validation.overallScore}% score). Complete missing profile/catalog fields for full compliance.`,
    });
  } catch (error: any) {
    console.error('BPP generation error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
};

/**
 * Get BPP configuration, catalog, templates, and OpenAPI spec
 * GET /api/bpp/config
 */
export const getBPPConfig: RequestHandler = async (req, res) => {
  try {
    const userId = (req.headers['x-user-id'] as string) || 'anonymous';
    const pool = getPool();
    if (!pool) {
      return res.status(503).json({ success: false, error: 'Database not available' });
    }

    const result = await pool.query(
      'SELECT * FROM bpp_configurations WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 1',
      [userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'BPP not configured yet. Click Generate BPP Seller App first.',
      });
    }

    const row = result.rows[0];
    const configJson = parseJsonSafe<Record<string, any>>(row.config_json, {});
    const catalogJson = parseJsonSafe<Record<string, any>>(row.catalog_json, {});
    const payloadTemplates = configJson.payloadTemplates || bppAutoGenerationService.generatePayloadTemplates(configJson, catalogJson);
    const openApiSpec = configJson.openApiSpec || bppAutoGenerationService.generateOpenAPISpec(configJson);

    res.json({
      success: true,
      id: row.id,
      bpp_id: row.bpp_id,
      bpp_uri: row.bpp_uri,
      domain: row.domain,
      status: row.status,
      compliance_score: row.compliance_score,
      config: configJson,
      bppConfig: configJson,
      catalog: catalogJson,
      ondcCatalog: catalogJson,
      payloadTemplates,
      openApiSpec,
      updated_at: row.updated_at,
    });
  } catch (error: any) {
    console.error('Get BPP config error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
};

/**
 * Get BPP live status summary
 * GET /api/bpp/status
 */
export const getBPPStatus: RequestHandler = async (req, res) => {
  try {
    const userId = (req.headers['x-user-id'] as string) || 'anonymous';
    const pool = getPool();
    if (!pool) {
      return res.status(503).json({ success: false, error: 'Database not available' });
    }

    const [bppRes, prodRes, orderRes] = await Promise.all([
      pool.query(
        'SELECT bpp_id, bpp_uri, domain, status, compliance_score, updated_at FROM bpp_configurations WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 1',
        [userId]
      ),
      pool.query('SELECT COUNT(*)::int AS count FROM products WHERE user_id = $1', [userId]),
      pool.query('SELECT COUNT(*)::int AS count FROM orders WHERE user_id = $1', [userId]),
    ]);

    if (bppRes.rows.length === 0) {
      return res.json({
        success: true,
        configured: false,
        status: 'not_configured',
        productCount: prodRes.rows[0]?.count || 0,
        orderCount: orderRes.rows[0]?.count || 0,
      });
    }

    const row = bppRes.rows[0];
    res.json({
      success: true,
      configured: true,
      bpp_id: row.bpp_id,
      bpp_uri: row.bpp_uri,
      domain: row.domain,
      status: row.status,
      compliance_score: row.compliance_score,
      productCount: prodRes.rows[0]?.count || 0,
      orderCount: orderRes.rows[0]?.count || 0,
      updated_at: row.updated_at,
    });
  } catch (error: any) {
    console.error('Get BPP status error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
};

/**
 * Serve OpenAPI 3.0.3 API Spec for generated BPP
 * GET /api/bpp/openapi.json
 */
export const getBPPOpenAPISpec: RequestHandler = async (req, res) => {
  try {
    const userId = (req.headers['x-user-id'] as string) || (req.query.userId as string) || 'anonymous';
    const pool = getPool();
    let config: any = {
      bpp_id: `msme-${userId}.ondc-seller.local`,
      bpp_uri: `${req.protocol}://${req.get('host')}/api/bpp`,
      subscriber_id: `msme-${userId}.ondc-seller.local`,
    };

    if (pool) {
      const result = await pool.query(
        'SELECT config_json, bpp_id, bpp_uri FROM bpp_configurations WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 1',
        [userId]
      );
      if (result.rows.length > 0) {
        const cfg = parseJsonSafe<Record<string, any>>(result.rows[0].config_json, {});
        if (cfg.openApiSpec) {
          return res.json(cfg.openApiSpec);
        }
        config = { ...config, ...cfg, bpp_id: result.rows[0].bpp_id, bpp_uri: result.rows[0].bpp_uri };
      }
    }

    res.json(bppAutoGenerationService.generateOpenAPISpec(config));
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
};

/**
 * Serve ready-to-use ONDC v1.2.0 Beckn payload templates
 * GET /api/bpp/payload-templates
 */
export const getBPPPayloadTemplates: RequestHandler = async (req, res) => {
  try {
    const userId = (req.headers['x-user-id'] as string) || (req.query.userId as string) || 'anonymous';
    const pool = getPool();
    if (!pool) {
      return res.status(503).json({ success: false, error: 'Database not available' });
    }

    const result = await pool.query(
      'SELECT config_json, catalog_json, bpp_id, bpp_uri, domain FROM bpp_configurations WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 1',
      [userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'BPP configuration not found. Generate BPP first.' });
    }

    const row = result.rows[0];
    const cfg = parseJsonSafe<Record<string, any>>(row.config_json, {
      bpp_id: row.bpp_id,
      bpp_uri: row.bpp_uri,
      domain: row.domain || 'ONDC:RET12',
    });
    const cat = parseJsonSafe<Record<string, any>>(row.catalog_json, {});
    const templates = cfg.payloadTemplates || bppAutoGenerationService.generatePayloadTemplates(cfg, cat);

    res.json({ success: true, templates });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
};

router.post('/generate', generateBPP);
router.get('/config', getBPPConfig);
router.get('/status', getBPPStatus);
router.get('/openapi.json', getBPPOpenAPISpec);
router.get('/payload-templates', getBPPPayloadTemplates);

export default router;

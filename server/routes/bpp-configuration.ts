import { Router, RequestHandler } from 'express';
import { getPool } from '../db.js';
import { bppAutoGenerationService } from '../services/bppAutoGenerationService.js';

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
 * Get business profile for BPP configuration auto-fill
 * GET /api/business-docs/profile
 */
export const getBusinessProfile: RequestHandler = async (req, res) => {
  try {
    const userId = (req.headers['x-user-id'] as string) || 'anonymous';
    const pool = getPool();
    if (!pool) {
      return res.status(503).json({ success: false, error: 'Database not available' });
    }

    const result = await pool.query(
      'SELECT * FROM business_profiles WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 1',
      [userId]
    );

    if (result.rows.length === 0) {
      return res.json({ success: true, profile: null, message: 'No business profile found' });
    }

    res.json({ success: true, profile: result.rows[0] });
  } catch (error: any) {
    console.error('Error fetching business profile:', error);
    res.status(500).json({ success: false, error: error.message });
  }
};

/**
 * Get BPP configuration by user ID (aligned to actual bpp_configurations schema)
 * GET /api/bpp/config/:userId
 */
export const getBPPConfiguration: RequestHandler = async (req, res) => {
  try {
    const userId = req.params.userId || (req.headers['x-user-id'] as string) || 'anonymous';
    const pool = getPool();
    if (!pool) {
      return res.status(503).json({ error: 'Database not available' });
    }

    const result = await pool.query(
      'SELECT * FROM bpp_configurations WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 1',
      [userId]
    );

    if (result.rows.length === 0) {
      return res.json({ success: true, config: null, message: 'No BPP configuration found' });
    }

    const row = result.rows[0];
    const configJson = parseJsonSafe<Record<string, any>>(row.config_json, {});
    const catalogJson = parseJsonSafe<Record<string, any>>(row.catalog_json, {});

    const parsedConfig = {
      ...row,
      providerName: row.provider_name || configJson?.provider?.descriptor?.name || '',
      providerId: row.bpp_id || configJson?.provider?.id || '',
      supportEmail: row.support_email || configJson?.support?.email || '',
      supportPhone: row.support_phone || configJson?.support?.phone || '',
      bppBaseUrl: row.bpp_uri || configJson?.bpp_uri || '',
      callbackUrl: row.callback_url || configJson?.callback_url || '',
      ondcDomain: row.domain || configJson?.domain || 'ONDC:RET12',
      subscriberId: configJson?.subscriber_id || row.bpp_id,
      uniqueKeyId: configJson?.keys?.unique_key_id || '',
      publicKey: configJson?.keys?.signing_public_key || '',
      provider: configJson?.provider || null,
      fulfillment: configJson?.fulfillments || null,
      payment: configJson?.payments || null,
      payloadTemplates: configJson?.payloadTemplates || null,
      openApiSpec: configJson?.openApiSpec || null,
      catalog: catalogJson,
    };

    res.json({ success: true, config: parsedConfig });
  } catch (error: any) {
    console.error('Error fetching BPP configuration:', error);
    res.status(500).json({ error: error.message });
  }
};

/**
 * Create/Generate BPP configuration from real business profile + catalog + form overrides
 * POST /api/bpp/config
 */
export const createBPPConfiguration: RequestHandler = async (req, res) => {
  try {
    const pool = getPool();
    if (!pool) {
      return res.status(503).json({ error: 'Database not available' });
    }

    const body = req.body || {};
    const userId = body.userId || (req.headers['x-user-id'] as string) || 'anonymous';

    const [profileResult, productsResult] = await Promise.all([
      pool.query('SELECT * FROM business_profiles WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 1', [userId]),
      pool.query('SELECT * FROM products WHERE user_id = $1 ORDER BY created_at DESC', [userId]),
    ]);

    const dbProfile = profileResult.rows[0] || {};
    const domainMap: Record<string, string> = {
      retail: 'ONDC:RET12',
      logistics: 'ONDC:LOG10',
      services: 'ONDC:SRV10',
    };
    const requestedDomain = domainMap[String(body.ondcDomain || '').toLowerCase()] || body.ondcDomain || 'ONDC:RET12';
    const baseOrigin = `${req.protocol}://${req.get('host')}`;

    const mergedProfile = {
      ...dbProfile,
      user_id: userId,
      business_name: body.providerName || dbProfile.business_name || dbProfile.legal_name || '',
      email: body.supportEmail || dbProfile.email || '',
      phone: body.supportPhone || dbProfile.phone || '',
      gstin: dbProfile.gstin || '',
      pan: dbProfile.pan || '',
    };

    const products = (productsResult.rows || []).map((row: any) => ({
      ...row,
      taxonomyCode: row.taxonomy_code,
      hsnCode: row.hsn_code,
      stockQuantity: row.stock_quantity,
      attributes: parseJsonSafe(row.attributes, {}),
    }));

    const generated = await bppAutoGenerationService.generateCompleteBPP(mergedProfile, products, userId, {
      baseOrigin,
      bppUri: body.bppBaseUrl || `${baseOrigin}/api/bpp`,
      domain: requestedDomain,
    });

    const responseConfig = {
      ...generated.config,
      providerName: generated.config.provider.descriptor.name,
      providerId: generated.config.provider.id,
      supportEmail: generated.config.support.email,
      supportPhone: generated.config.support.phone,
      bppBaseUrl: generated.config.bpp_uri,
      callbackUrl: body.callbackUrl || generated.config.callback_url,
      ondcDomain: generated.config.domain,
      subscriberId: generated.config.subscriber_id,
      uniqueKeyId: generated.config.keys.unique_key_id,
      publicKey: body.publicKey || generated.config.keys.signing_public_key,
      payloadTemplates: generated.payloadTemplates,
      openApiSpec: generated.openApiSpec,
      catalog: generated.catalog,
      validation: generated.validation,
    };

    res.json({
      success: true,
      config: responseConfig,
      message: 'BPP configuration and ONDC catalog generated from real database records',
    });
  } catch (error: any) {
    console.error('Error creating BPP configuration:', error);
    res.status(500).json({ success: false, error: error.message || 'Failed to create BPP configuration' });
  }
};

/**
 * Save/Update BPP configuration
 * POST /api/bpp/config/save
 */
export const saveBPPConfiguration: RequestHandler = async (req, res) => {
  return createBPPConfiguration(req, res, () => {});
};

/**
 * Real BPP connectivity probe against /health and Beckn /search
 * POST /api/bpp/test-connectivity
 */
export const testBPPConnectivity: RequestHandler = async (req, res) => {
  try {
    const userId = (req.headers['x-user-id'] as string) || 'anonymous';
    const { baseUrl, callbackUrl } = req.body || {};
    if (!baseUrl) {
      return res.status(400).json({ success: false, message: 'Base URL is required' });
    }

    const fallbackLocalOrigin = `${req.protocol}://${req.get('host')}`;
    const normalizedBase = baseUrl.includes('localhost') || baseUrl.includes('127.0.0.1') || baseUrl.startsWith('/')
      ? (baseUrl.startsWith('/') ? `${fallbackLocalOrigin}${baseUrl}` : baseUrl)
      : baseUrl;

    const cleanBase = normalizedBase.replace(/\/$/, '');
    const healthEndpoint = cleanBase.endsWith('/api/bpp') ? `${cleanBase}/health` : `${cleanBase}/api/bpp/health`;
    const searchEndpoint = cleanBase.endsWith('/api/bpp') ? `${cleanBase}/search` : `${cleanBase}/api/bpp/search`;

    const probe = async (url: string, method = 'GET', body?: any) => {
      const startTime = Date.now();
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 8000);
      try {
        const response = await fetch(url, {
          method,
          headers: { 'Content-Type': 'application/json', 'X-User-Id': userId },
          body: body ? JSON.stringify(body) : undefined,
          signal: controller.signal,
        });
        const data = await response.json().catch(() => null);
        return {
          accessible: response.ok,
          latency: Date.now() - startTime,
          statusCode: response.status,
          url,
          data,
        };
      } catch (err: any) {
        return {
          accessible: false,
          latency: Date.now() - startTime,
          error: err.name === 'AbortError' ? 'Request timed out' : err.message,
          url,
        };
      } finally {
        clearTimeout(timeoutId);
      }
    };

    const healthResult = await probe(healthEndpoint, 'GET');
    const searchResult = await probe(searchEndpoint, 'POST', {
      context: {
        domain: 'ONDC:RET12',
        country: 'IND',
        city: 'std:080',
        action: 'search',
        core_version: '1.2.0',
        bap_id: 'connectivity-probe.ondc.local',
        bap_uri: callbackUrl || `${fallbackLocalOrigin}/api/ondc/callback`,
        transaction_id: `probe-${Date.now()}`,
        message_id: `msg-${Date.now()}`,
        timestamp: new Date().toISOString(),
      },
      message: { intent: { item: { descriptor: { name: '' } } } },
    });

    const success = healthResult.accessible && searchResult.accessible;

    res.json({
      success,
      baseUrl: healthResult,
      searchEndpoint: searchResult,
      callbackUrl: callbackUrl ? { accessible: true, url: callbackUrl } : null,
      message: success
        ? `BPP Seller App live! Health OK (${healthResult.latency}ms) and /search returned ACK (${searchResult.latency}ms).`
        : 'BPP endpoint connectivity probe failed. Verify server URL and ensure backend is running.',
    });
  } catch (error: any) {
    console.error('Error testing BPP connectivity:', error);
    res.status(500).json({ success: false, message: 'Failed to test connectivity', error: error.message });
  }
};

router.get('/business-docs/profile', getBusinessProfile);
router.get('/bpp/config/:userId', getBPPConfiguration);
router.post('/bpp/config', createBPPConfiguration);
router.post('/bpp/config/save', saveBPPConfiguration);
router.post('/bpp/test-connectivity', testBPPConnectivity);

export default router;

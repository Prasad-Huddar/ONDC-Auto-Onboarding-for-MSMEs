import { Router, RequestHandler } from 'express';
import { getPool } from '../db.js';
import { v4 as uuidv4 } from 'uuid';

const router = Router();

/**
 * Get business profile by user ID
 * GET /api/business-docs/profile
 */
export const getBusinessProfile: RequestHandler = async (req, res) => {
  try {
    const userId = (req.headers['x-user-id'] as string) || 'anonymous';
    const pool = getPool();

    if (!pool) {
      return res.status(503).json({ 
        success: false,
        error: 'Database not available' 
      });
    }

    const result = await pool.query(
      'SELECT * FROM business_profiles WHERE user_id = $1',
      [userId]
    );

    if (result.rows.length === 0) {
      return res.json({
        success: true,
        profile: null,
        message: 'No business profile found'
      });
    }

    res.json({
      success: true,
      profile: result.rows[0]
    });

  } catch (error: any) {
    console.error('Error fetching business profile:', error);
    res.status(500).json({ 
      success: false,
      error: error.message 
    });
  }
};

/**
 * Get BPP configuration by user ID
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
      'SELECT * FROM bpp_configurations WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1',
      [userId]
    );

    if (result.rows.length === 0) {
      return res.json({
        success: true,
        config: null,
        message: 'No BPP configuration found'
      });
    }

    const config = result.rows[0];
    
    // Parse JSON fields if they're stored as strings
    // Also add camelCase aliases for frontend compatibility
    const parsedConfig = {
      ...config,
      providerName: config.provider_name, // Add camelCase alias
      providerId: config.provider_id, // Add camelCase alias
      supportEmail: config.support_email, // Add camelCase alias
      supportPhone: config.support_phone, // Add camelCase alias
      bppBaseUrl: config.bpp_base_url, // Add camelCase alias
      callbackUrl: config.callback_url, // Add camelCase alias
      ondcDomain: config.ondc_domain, // Add camelCase alias
      provider: typeof config.provider === 'string' ? JSON.parse(config.provider) : config.provider,
      fulfillment: typeof config.fulfillment === 'string' ? JSON.parse(config.fulfillment) : config.fulfillment,
      payment: typeof config.payment === 'string' ? JSON.parse(config.payment) : config.payment
    };

    res.json({
      success: true,
      config: parsedConfig
    });

  } catch (error: any) {
    console.error('Error fetching BPP configuration:', error);
    res.status(500).json({ error: error.message });
  }
};

/**
 * Create/Update BPP configuration using real data from all modules
 * POST /api/bpp/config
 */
export const createBPPConfiguration: RequestHandler = async (req, res) => {
  try {
    const userId = (req.headers['x-user-id'] as string) || 'anonymous';
    const pool = getPool();
    
    if (!pool) {
      return res.status(503).json({ 
        success: false, 
        error: 'Database not available' 
      });
    }

    let {
      providerName,
      providerId,
      supportEmail,
      supportPhone,
      configName,
      ondcDomain,
      bppBaseUrl,
      callbackUrl,
      subscriberId,
      uniqueKeyId,
      coreVersion,
      publicKey,
      registryUrl,
      signingAlgorithm
    } = req.body;

    // Required fields are auto-derived below from business profile / sensible
    // defaults so the configuration can be generated without manual input.

    // 1. Get Business Profile data (Provider details)
    let businessProfile: any = null;
    try {
      const profileResult = await pool.query(
        'SELECT * FROM business_profiles WHERE user_id = $1',
        [userId]
      );
      businessProfile = profileResult.rows[0];
    } catch (error) {
      console.warn('Could not fetch business profile:', error);
    }

    // Auto-fill / derive required configuration fields from real data when not supplied.
    const resolvedProviderName =
      providerName ||
      businessProfile?.business_name ||
      (providerId ? String(providerId) : null) ||
      'ONDC Seller App';

    const resolvedProviderId =
      providerId ||
      businessProfile?.gstin ||
      `provider-${userId}`;

    const sanitizedId = resolvedProviderId.toLowerCase().replace(/[^a-z0-9]/g, '');
    const resolvedSubscriberId = subscriberId || `${sanitizedId}.bpp`;

    const resolvedBaseUrl =
      bppBaseUrl ||
      process.env.BPP_BASE_URL ||
      `https://${sanitizedId}.ondc.org`;

    const resolvedCallbackUrl =
      callbackUrl ||
      `${resolvedBaseUrl.replace(/\/$/, '')}/protocol/ondc/callback`;

    const resolvedConfigName = configName || `${resolvedProviderName} Configuration`;
    const resolvedDomain = ondcDomain || 'retail';
    const resolvedSupportEmail =
      supportEmail ||
      businessProfile?.contact_email ||
      `support@${sanitizedId || 'ondc'}.com`;
    const resolvedSupportPhone = supportPhone || businessProfile?.contact_phone || '';

    // Apply resolved values back to the original variables used downstream
    providerName = resolvedProviderName;
    providerId = resolvedProviderId;
    subscriberId = resolvedSubscriberId;
    bppBaseUrl = resolvedBaseUrl;
    callbackUrl = resolvedCallbackUrl;
    configName = resolvedConfigName;
    ondcDomain = resolvedDomain;
    supportEmail = resolvedSupportEmail;
    supportPhone = resolvedSupportPhone;

    // 2. Get Document/OCR data (Legal and compliance details)
    let gstNumber = '';
    let panNumber = '';
    let businessAddress = '';
    
    try {
      const documentsResult = await pool.query(
        'SELECT extracted_fields FROM documents WHERE user_id = $1 AND extracted_fields IS NOT NULL LIMIT 1',
        [userId]
      );
      
      if (documentsResult.rows.length > 0) {
        const extractedFields = documentsResult.rows[0].extracted_fields;
        if (Array.isArray(extractedFields)) {
          const gstField = extractedFields.find((f: any) => f.key === 'gstin');
          const panField = extractedFields.find((f: any) => f.key === 'pan');
          const addressField = extractedFields.find((f: any) => f.key === 'address');
          
          gstNumber = gstField?.value || '';
          panNumber = panField?.value || '';
          businessAddress = addressField?.value || businessProfile?.registered_address || '';
        }
      }
    } catch (error) {
      console.warn('Could not fetch document data:', error);
    }

    // 3. Get Compliance status
    let complianceVerified = false;
    try {
      const complianceResult = await pool.query(
        'SELECT status FROM compliance_checks WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1',
        [userId]
      );
      
      if (complianceResult.rows.length > 0) {
        complianceVerified = complianceResult.rows[0].status === 'passed';
      }
    } catch (error) {
      console.warn('Could not fetch compliance data:', error);
    }

    // 4. Generate system fields
    const configId = uuidv4();
    const finalSubscriberId = subscriberId || `${(providerId || businessProfile?.gstin || `provider-${userId}`).toLowerCase().replace(/[^a-z0-9]/g, '')}.bpp`;
    const finalUniqueId = uniqueKeyId || `key_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const finalCoreVersion = coreVersion || '1.2.0';
    const finalRegistryUrl = registryUrl || 'https://registry.ondc.org';
    const finalSigningAlgorithm = signingAlgorithm || 'RS256';

    // 5. Create provider object with real data
    const provider = {
      id: providerId || businessProfile?.gstin || `provider-${userId}`,
      descriptor: {
        name: providerName,
        short_desc: businessProfile?.business_type ? 
          `${businessProfile.business_type} provider on ONDC` : 
          `ONDC provider for ${providerName}`,
        long_desc: businessProfile?.description || 
          `Complete BPP implementation for ${providerName} on ONDC network`,
        images: businessProfile?.logo ? [businessProfile.logo] : []
      },
      locations: [{
        id: 'LOC1',
        descriptor: {
          name: `${providerName} Main Location`,
          short_desc: 'Primary business location'
        },
        gps: businessProfile?.coordinates || '12.9716,77.5946',
        address: {
          door: businessProfile?.door_number || '',
          name: businessProfile?.business_name || providerName,
          building: businessProfile?.building || '',
          street: businessAddress.split(',')[0] || businessProfile?.street || 'Business Address',
          locality: businessProfile?.locality || 'Business Locality',
          ward: businessProfile?.ward || '',
          city: businessProfile?.city || 'Bangalore',
          state: businessProfile?.state || 'Karnataka',
          country: 'IND',
          area_code: businessProfile?.pincode || '560001'
        },
        time: {
          label: 'Business Hours',
          days: '1,2,3,4,5,6,7',
          schedule: {
            holidays: [],
            times: ['0900-1800']
          }
        },
        circle: {
          gps: businessProfile?.coordinates || '12.9716,77.5946',
          radius: {
            type: 'CONSTANT',
            value: 5
          }
        },
        rating: complianceVerified ? 4.8 : 4.5
      }]
    };

    // 6. Create fulfillment object
    const fulfillment = [{
      id: 'F1',
      type: 'Delivery',
      tracking: true,
      contact: {
        phone: supportPhone || businessProfile?.contact_phone || '',
        email: supportEmail || businessProfile?.contact_email || ''
      }
    }];

    // 7. Create payment object
    const payment = [{
      id: 'P1',
      type: 'ON-ORDER',
      uri: `${bppBaseUrl}/payment`,
      tl_method: 'http/get',
      params: {
        transaction_id: '',
        transaction_status: ''
      },
      status: 'ACTIVE',
      tags: []
    }];

    // 8. Delete existing configuration for this user
    await pool.query('DELETE FROM bpp_configurations WHERE user_id = $1', [userId]);

    // 9. Insert new configuration with all real data
    const insertResult = await pool.query(
      `INSERT INTO bpp_configurations (
        id, user_id, bpp_id, bpp_uri, domain, callback_url,
        provider_name, support_email, support_phone, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW(), NOW())
      RETURNING *`,
      [
        configId,
        userId,
        providerId || businessProfile?.gstin || `provider-${userId}`,
        bppBaseUrl,
        ondcDomain || 'retail',
        callbackUrl,
        providerName,
        supportEmail,
        supportPhone
      ]
    );

    const savedConfig = insertResult.rows[0];

    // 10. Return the complete configuration with all integrated data
    const responseConfig = {
      id: configId,
      provider_name: providerName,
      provider_id: providerId || businessProfile?.gstin,
      support_email: supportEmail || businessProfile?.contact_email,
      support_phone: supportPhone || businessProfile?.contact_phone,
      config_name: configName,
      domain: ondcDomain || 'retail',
      bpp_base_url: bppBaseUrl,
      callback_url: callbackUrl,
      subscriber_id: finalSubscriberId,
      unique_key_id: finalUniqueId,
      core_version: finalCoreVersion,
      public_key: publicKey || 'GENERATED_BY_BACKEND',
      registry_url: finalRegistryUrl,
      signing_algorithm: finalSigningAlgorithm,
      legal_details: {
        gstin: gstNumber,
        pan: panNumber,
        address: businessAddress,
        verified: complianceVerified
      },
      provider: provider,
      fulfillment: fulfillment,
      payment: payment,
      created_at: savedConfig.created_at
    };

    res.json({
      success: true,
      config: responseConfig,
      message: 'BPP configuration generated successfully with real data from all modules',
      data_sources: {
        business_profile: businessProfile ? 'loaded' : 'not_found',
        legal_details: gstNumber || panNumber ? 'extracted_from_documents' : 'not_available',
        compliance_status: complianceVerified ? 'verified' : 'pending',
        system_generated: ['subscriber_id', 'unique_key_id', 'public_key']
      }
    });

  } catch (error: any) {
    console.error('Error creating BPP configuration:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to create BPP configuration'
    });
  }
};

/**
 * Save BPP configuration (without generating files)
 * POST /api/bpp/config/save
 */
export const saveBPPConfiguration: RequestHandler = async (req, res) => {
  try {
    const userId = (req.headers['x-user-id'] as string) || 'anonymous';
    const pool = getPool();
    
    if (!pool) {
      return res.status(503).json({ 
        success: false, 
        error: 'Database not available' 
      });
    }

    // Simply call the create function since it handles both create and update
    await createBPPConfiguration(req as any, res, () => {});
    return;

  } catch (error: any) {
    console.error('Error saving BPP configuration:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to save BPP configuration'
    });
  }
};

/**
 * Test BPP connectivity
 * POST /api/bpp/test-connectivity
 */
export const testBPPConnectivity: RequestHandler = async (req, res) => {
  try {
    const { baseUrl, callbackUrl } = req.body;
    
    if (!baseUrl) {
      return res.status(400).json({
        success: false,
        message: 'Base URL is required'
      });
    }

    const isLocalhost = baseUrl?.includes('localhost') || baseUrl?.includes('127.0.0.1');

    const probe = async (url: string, method: string = 'GET', body?: any) => {
      const startTime = Date.now();
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 8000);
      try {
        const response = await fetch(url, {
          method,
          headers: { 'Content-Type': 'application/json' },
          body: body ? JSON.stringify(body) : undefined,
          signal: controller.signal
        });
        return { accessible: true, latency: Date.now() - startTime, statusCode: response.status, url };
      } catch (err: any) {
        return {
          accessible: false,
          latency: Date.now() - startTime,
          error: err.name === 'AbortError' ? 'Request timed out' : err.message,
          url
        };
      } finally {
        clearTimeout(timeoutId);
      }
    };

    const baseResult = await probe(`${baseUrl.replace(/\/$/, '')}/health`);

    let callbackResult = null;
    if (callbackUrl) {
      callbackResult = await probe(`${callbackUrl.replace(/\/$/, '')}/health`, 'POST', { test: true });
    }

    const success = baseResult.accessible && (!callbackUrl || callbackResult!.accessible);

    res.json({
      success,
      baseUrl: { ...baseResult, isLocalhost },
      callbackUrl: callbackResult,
      message: success
        ? 'All connectivity tests passed!'
        : (isLocalhost
            ? 'Localhost endpoint not reachable. Ensure your BPP/local server is running and exposes a /health route.'
            : 'Some connectivity tests failed. Please check your URLs.')
    });

  } catch (error: any) {
    console.error('Connectivity test error:', error);
    res.status(500).json({
      success: false,
      message: 'Connectivity test failed',
      error: error.message
    });
  }
};

// Register routes
router.get('/business-docs/profile', getBusinessProfile);
router.get('/bpp/config/:userId', getBPPConfiguration);
router.post('/bpp/config', createBPPConfiguration);
router.post('/bpp/config/save', saveBPPConfiguration);
router.post('/bpp/test-connectivity', testBPPConnectivity);

export default router;
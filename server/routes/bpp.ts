import { Router, RequestHandler } from 'express';
import { bppAutoGenerationService } from '../services/bppAutoGenerationService.js';
import { getPool } from '../db.js';

const router = Router();

/**
 * Generate BPP configuration and catalog
 * POST /api/bpp/generate
 */
export const generateBPP: RequestHandler = async (req, res) => {
    try {
        const userId = (req.headers['x-user-id'] as string) || 'anonymous';
        const pool = getPool();

        if (!pool) {
            return res.status(503).json({
                success: false,
                error: 'Database not available'
            });
        }

        console.log(`\n${'='.repeat(60)}`);
        console.log(`🚀 GENERATING BPP FOR USER: ${userId}`);
        console.log('='.repeat(60));

        // Get business profile
        const businessResult = await pool.query(
            'SELECT * FROM business_profiles WHERE user_id = $1',
            [userId]
        );

        if (businessResult.rows.length === 0) {
            console.error('❌ No business profile found');
            return res.status(404).json({
                success: false,
                error: 'Business profile not found. Please upload business documents first.'
            });
        }

        // Get products with taxonomy codes
        const productsResult = await pool.query(
            `SELECT p.*, tm.ondc_category_name, tm.taxonomy_code as mapped_taxonomy_code, tm.confidence 
             FROM products p 
             LEFT JOIN taxonomy_mappings tm ON p.id = tm.product_id 
             WHERE p.user_id = $1`,
            [userId]
        );

        if (productsResult.rows.length === 0) {
            console.error('❌ No products found');
            return res.status(400).json({
                success: false,
                error: 'No products found. Please generate product catalog first.'
            });
        }

        const businessProfile = businessResult.rows[0];
        const products = productsResult.rows;

        console.log(`✅ Found business profile: ${businessProfile.business_name}`);
        console.log(`✅ Found ${products.length} products`);

        // Generate BPP
        const result = await bppAutoGenerationService.generateCompleteBPP(
            businessProfile,
            products
        );

        // Save to database - delete existing first to avoid constraint issues
        const bppId = `bpp-${userId}`;
        await pool.query('DELETE FROM bpp_configurations WHERE user_id = $1', [userId]);

        await pool.query(
            `INSERT INTO bpp_configurations (
        id, user_id, bpp_id, bpp_uri, domain, 
        provider_name, provider_description,
        support_email, support_phone,
        config_json, catalog_json, 
        status, compliance_score,
        created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
            [
                bppId,
                userId,
                result.config.bpp_id,
                result.config.bpp_uri,
                result.config.domain,
                result.config.provider.descriptor.name,
                result.config.provider.descriptor.long_desc,
                result.config.provider.contact.email,
                result.config.provider.contact.phone,
                JSON.stringify(result.config),
                JSON.stringify(result.catalog),
                result.certificationReady ? 'ready' : 'draft',
                Math.min(result.configValidation.score, result.catalogValidation.score)
            ]
        );

        console.log(`✅ BPP configuration saved to database`);
        console.log(`Status: ${result.certificationReady ? 'READY FOR CERTIFICATION' : 'DRAFT'}`);
        console.log('='.repeat(60));

        res.json({
            success: true,
            bpp_id: result.config.bpp_id,
            bpp_uri: result.config.bpp_uri,
            domain: result.config.domain,
            // Include both formats for compatibility
            config: result.config,
            bppConfig: result.config,  // Frontend expects this
            catalog: result.catalog,
            ondcCatalog: result.catalog,  // Frontend expects this
            productCount: products.length,
            validation: {
                config: result.configValidation,
                catalog: result.catalogValidation
            },
            certificationReady: result.certificationReady,
            message: result.certificationReady
                ? 'BPP is ready for ONDC certification!'
                : 'BPP generated but needs improvements for certification'
        });

    } catch (error: any) {
        console.error('❌ BPP generation error:', error);
        res.status(500).json({
            success: false,
            error: error.message,
            stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
        });
    }
};

/**
 * Get BPP configuration
 * GET /api/bpp/config
 */
export const getBPPConfig: RequestHandler = async (req, res) => {
    try {
        const userId = (req.headers['x-user-id'] as string) || 'anonymous';
        const pool = getPool();

        if (!pool) {
            return res.status(503).json({ error: 'Database not available' });
        }

        const result = await pool.query(
            'SELECT * FROM bpp_configurations WHERE user_id = $1',
            [userId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                error: 'BPP configuration not found. Please generate BPP first.'
            });
        }

        const config = result.rows[0];

        res.json({
            success: true,
            id: config.id,
            bpp_id: config.bpp_id,
            bpp_uri: config.bpp_uri,
            domain: config.domain,
            provider_name: config.provider_name,
            provider_description: config.provider_description,
            support_email: config.support_email,
            support_phone: config.support_phone,
            status: config.status,
            compliance_score: config.compliance_score,
            config_json: typeof config.config_json === 'string'
                ? JSON.parse(config.config_json)
                : config.config_json,
            catalog_json: typeof config.catalog_json === 'string'
                ? JSON.parse(config.catalog_json)
                : config.catalog_json,
            created_at: config.created_at,
            updated_at: config.updated_at
        });

    } catch (error: any) {
        console.error('Error fetching BPP config:', error);
        res.status(500).json({ error: error.message });
    }
};

/**
 * Get BPP status
 * GET /api/bpp/status
 */
export const getBPPStatus: RequestHandler = async (req, res) => {
    try {
        const userId = (req.headers['x-user-id'] as string) || 'anonymous';
        const pool = getPool();

        if (!pool) {
            return res.status(503).json({ error: 'Database not available' });
        }

        // Check if business profile exists
        const businessResult = await pool.query(
            'SELECT id, business_name, verified FROM business_profiles WHERE user_id = $1',
            [userId]
        );

        // Check if products exist
        const productsResult = await pool.query(
            'SELECT COUNT(*) as count FROM products WHERE user_id = $1',
            [userId]
        );

        // Check if BPP config exists
        const bppResult = await pool.query(
            'SELECT id, status, compliance_score FROM bpp_configurations WHERE user_id = $1',
            [userId]
        );

        const hasBusinessProfile = businessResult.rows.length > 0;
        const hasProducts = parseInt(productsResult.rows[0].count) > 0;
        const hasBPPConfig = bppResult.rows.length > 0;

        const status = {
            ready: hasBusinessProfile && hasProducts && hasBPPConfig,
            steps: {
                businessProfile: {
                    completed: hasBusinessProfile,
                    data: hasBusinessProfile ? {
                        name: businessResult.rows[0].business_name,
                        verified: businessResult.rows[0].verified
                    } : null
                },
                productCatalog: {
                    completed: hasProducts,
                    count: parseInt(productsResult.rows[0].count)
                },
                bppConfiguration: {
                    completed: hasBPPConfig,
                    data: hasBPPConfig ? {
                        status: bppResult.rows[0].status,
                        compliance_score: bppResult.rows[0].compliance_score
                    } : null
                }
            },
            nextStep: !hasBusinessProfile
                ? 'Upload business documents'
                : !hasProducts
                    ? 'Generate product catalog'
                    : !hasBPPConfig
                        ? 'Generate BPP configuration'
                        : 'Ready for deployment'
        };

        res.json(status);

    } catch (error: any) {
        console.error('Error fetching BPP status:', error);
        res.status(500).json({ error: error.message });
    }
};

// Register routes
router.post('/generate', generateBPP);
router.get('/config', getBPPConfig);
router.get('/status', getBPPStatus);

export default router;

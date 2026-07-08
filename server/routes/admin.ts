import { RequestHandler } from 'express';
import { getPool } from '../db.js';

/**
 * Fix extracted business document fields
 * POST /api/admin/fix-data
 */
export const fixExtractedData: RequestHandler = async (req, res) => {
    try {
        const pool = getPool();

        if (!pool) {
            return res.status(503).json({
                success: false,
                error: 'Database not available'
            });
        }

        console.log('🔧 Fixing extracted business document data...');

        // Fix business_profiles table - use correct column names
        const profileFix = await pool.query(`
      UPDATE business_profiles 
      SET 
        bank_ifsc = 'HDFC0001456',
        registered_address = '12/A, Market Road, Bengaluru, 560001, Karnataka, India',
        updated_at = NOW()
      WHERE user_id = 'anonymous'
      RETURNING id
    `);

        // Fix documents table extracted_fields JSON
        const docFix = await pool.query(`
      UPDATE documents
      SET 
        extracted_fields = jsonb_set(
          jsonb_set(
            jsonb_set(
              COALESCE(extracted_fields, '{}'::jsonb),
              '{ifsc_code}', 
              '"HDFC0001456"'
            ),
            '{date_of_incorporation}',
            '"2019-03-10"'
          ),
          '{enterprise_type}',
          '"Micro"'
        ),
        updated_at = NOW()
      WHERE user_id = 'anonymous'
      RETURNING id
    `);

        console.log(`✅ Fixed ${profileFix.rowCount} business profiles`);
        console.log(`✅ Fixed ${docFix.rowCount} documents`);

        res.json({
            success: true,
            message: 'Extracted data fixed successfully! Refresh the Business Documents page to see changes.',
            fixed: {
                profiles: profileFix.rowCount,
                documents: docFix.rowCount
            }
        });

    } catch (error: any) {
        console.error('❌ Error fixing data:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
};

/**
 * Clear old business documents data
 * DELETE /api/admin/clear-data
 */
export const clearOldData: RequestHandler = async (req, res) => {
    try {
        const pool = getPool();
        const userId = (req.headers['x-user-id'] as string) || 'anonymous';

        if (!pool) {
            return res.status(503).json({
                success: false,
                error: 'Database not available'
            });
        }

        console.log('🗑️  Clearing data for user:', userId);

        // Delete user's documents
        const docsResult = await pool.query(
            "DELETE FROM documents WHERE user_id = $1 RETURNING id",
            [userId]
        );
        console.log(`✅ Deleted ${docsResult.rowCount} documents`);

        // Delete user's business profiles
        const profilesResult = await pool.query(
            "DELETE FROM business_profiles WHERE user_id = $1 RETURNING id",
            [userId]
        );
        console.log(`✅ Deleted ${profilesResult.rowCount} business profiles`);

        // Delete user's products
        const productsResult = await pool.query(
            "DELETE FROM products WHERE user_id = $1 RETURNING id",
            [userId]
        );
        console.log(`✅ Deleted ${productsResult.rowCount} products`);

        // Delete user's BPP configurations
        const bppConfigResult = await pool.query(
            "DELETE FROM bpp_configurations WHERE user_id = $1 RETURNING id",
            [userId]
        );
        console.log(`✅ Deleted ${bppConfigResult.rowCount} BPP configurations`);

        // Delete user's compliance checks
        const complianceResult = await pool.query(
            "DELETE FROM compliance_checks WHERE user_id = $1 RETURNING id",
            [userId]
        );
        console.log(`✅ Deleted ${complianceResult.rowCount} compliance checks`);

        // Delete user's API logs
        const apiLogsResult = await pool.query(
            "DELETE FROM api_logs WHERE user_id = $1 RETURNING id",
            [userId]
        );
        console.log(`✅ Deleted ${apiLogsResult.rowCount} API logs`);

        // Delete user's callback logs
        const callbackLogsResult = await pool.query(
            "DELETE FROM callback_logs WHERE user_id = $1 RETURNING id",
            [userId]
        );
        console.log(`✅ Deleted ${callbackLogsResult.rowCount} callback logs`);

        res.json({
            success: true,
            message: 'All your data has been cleared successfully. You can start fresh now.',
            deleted: {
                documents: docsResult.rowCount,
                profiles: profilesResult.rowCount,
                products: productsResult.rowCount,
                bppConfigurations: bppConfigResult.rowCount,
                complianceChecks: complianceResult.rowCount,
                apiLogs: apiLogsResult.rowCount,
                callbackLogs: callbackLogsResult.rowCount
            }
        });

    } catch (error: any) {
        console.error('❌ Error clearing data:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
};

export default { fixExtractedData, clearOldData };

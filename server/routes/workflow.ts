// Workflow Integration Routes - API endpoints for complete workflow
import express from 'express';
import { workflowIntegrationService } from '../services/workflowIntegrationService.js';
const service: any = workflowIntegrationService;

const router = express.Router();

// Get complete workflow data for user
router.get('/workflow/:userId', async (req, res) => {
    try {
        const { userId } = req.params;
        const workflowData = await service.getUserWorkflowData(userId);

        res.json({
            success: true,
            data: workflowData
        });
    } catch (error: any) {
        console.error('Get workflow data error:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Auto-populate BPP configuration from business profile
router.post('/workflow/bpp-config/auto-generate', async (req, res) => {
    try {
        const { userId } = req.body;

        if (!userId) {
            return res.status(400).json({
                success: false,
                error: 'userId is required'
            });
        }

        const bppConfig = await service.autoPopulateBPPConfig(userId);

        res.json({
            success: true,
            message: 'BPP configuration auto-generated successfully',
            data: bppConfig
        });
    } catch (error: any) {
        console.error('Auto-generate BPP config error:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Generate ONDC catalog
router.post('/workflow/catalog/generate', async (req, res) => {
    try {
        const { userId } = req.body;

        if (!userId) {
            return res.status(400).json({
                success: false,
                error: 'userId is required'
            });
        }

        const catalog = await service.generateONDCCatalog(userId);

        res.json({
            success: true,
            message: 'ONDC catalog generated successfully',
            data: catalog
        });
    } catch (error: any) {
        console.error('Generate catalog error:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Auto-map product to taxonomy
router.post('/workflow/taxonomy/auto-map', async (req, res) => {
    try {
        const { userId, productId } = req.body;

        if (!userId || !productId) {
            return res.status(400).json({
                success: false,
                error: 'userId and productId are required'
            });
        }

        const mapping = await service.autoMapTaxonomy(userId, productId);

        res.json({
            success: true,
            message: 'Taxonomy mapping created successfully',
            data: mapping
        });
    } catch (error: any) {
        console.error('Auto-map taxonomy error:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Auto-map all products for a user
router.post('/workflow/taxonomy/auto-map-all', async (req, res) => {
    try {
        const { userId } = req.body;

        if (!userId) {
            return res.status(400).json({
                success: false,
                error: 'userId is required'
            });
        }

        // Get all products for user
        const workflowData = await service.getUserWorkflowData(userId);
        const products = workflowData.products || [];

        const mappings = [];
        for (const product of products) {
            try {
                const mapping = await service.autoMapTaxonomy(userId, product.id);
                mappings.push(mapping);
            } catch (error) {
                console.error(`Failed to map product ${product.id}:`, error);
            }
        }

        res.json({
            success: true,
            message: `Taxonomy mappings created for ${mappings.length} products`,
            data: mappings
        });
    } catch (error: any) {
        console.error('Auto-map all taxonomy error:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Complete workflow - Run all steps
router.post('/workflow/complete', async (req, res) => {
    try {
        const { userId } = req.body;

        if (!userId) {
            return res.status(400).json({
                success: false,
                error: 'userId is required'
            });
        }

        const results: any = {
            steps: [],
            success: true
        };

        // Step 1: Auto-populate BPP config
        try {
            await service.updateWorkflowProgress(userId, 'bpp-config', 'in_progress');
            const bppConfig = await service.autoPopulateBPPConfig(userId);
            results.steps.push({ step: 'bpp-config', status: 'completed', data: bppConfig });
            await service.updateWorkflowProgress(userId, 'bpp-config', 'completed', bppConfig);
        } catch (error: any) {
            results.steps.push({ step: 'bpp-config', status: 'failed', error: error.message });
            results.success = false;
        }

        // Step 2: Auto-map all products to taxonomy
        try {
            await service.updateWorkflowProgress(userId, 'taxonomy-mapping', 'in_progress');
            const workflowData = await service.getUserWorkflowData(userId);
            const products = workflowData.products || [];

            const mappings = [];
            for (const product of products) {
                try {
                    const mapping = await service.autoMapTaxonomy(userId, product.id);
                    mappings.push(mapping);
                } catch (error) {
                    console.error(`Failed to map product ${product.id}:`, error);
                }
            }

            results.steps.push({ step: 'taxonomy-mapping', status: 'completed', data: { count: mappings.length } });
            await service.updateWorkflowProgress(userId, 'taxonomy-mapping', 'completed', { count: mappings.length });
        } catch (error: any) {
            results.steps.push({ step: 'taxonomy-mapping', status: 'failed', error: error.message });
            results.success = false;
        }

        // Step 3: Generate ONDC catalog
        try {
            await service.updateWorkflowProgress(userId, 'catalog-generation', 'in_progress');
            const catalog = await service.generateONDCCatalog(userId);
            results.steps.push({ step: 'catalog-generation', status: 'completed', data: { productCount: catalog.providers[0].items.length } });
            await service.updateWorkflowProgress(userId, 'catalog-generation', 'completed', catalog);
        } catch (error: any) {
            results.steps.push({ step: 'catalog-generation', status: 'failed', error: error.message });
            results.success = false;
        }

        res.json({
            success: results.success,
            message: results.success ? 'Workflow completed successfully' : 'Workflow completed with errors',
            data: results
        });
    } catch (error: any) {
        console.error('Complete workflow error:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

export default router;

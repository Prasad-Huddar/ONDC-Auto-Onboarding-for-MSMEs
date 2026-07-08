import { Request, Response } from 'express';
import { getPool } from '../db.js';

/**
 * Validate products for export
 * POST /api/products/validate-export
 */
export async function validateProductsForExport(req: Request, res: Response) {
    try {
        const { products } = req.body;

        if (!products || !Array.isArray(products)) {
            return res.status(400).json({
                success: false,
                isValid: false,
                errors: [{ message: 'Products array is required' }],
                warnings: []
            });
        }

        const errors: any[] = [];
        const warnings: any[] = [];
        let validCount = 0;

        // Validate each product
        for (let i = 0; i < products.length; i++) {
            const product = products[i];
            let hasErrors = false;

            // 1. Name validation
            if (!product.name || product.name.trim().length < 3) {
                errors.push({
                    productId: product.id,
                    productName: product.name || `Product ${i + 1}`,
                    field: 'name',
                    message: 'Product name is required (minimum 3 characters)',
                    severity: 'error'
                });
                hasErrors = true;
            }

            // 2. Description validation
            if (!product.description || product.description.trim().length < 20) {
                errors.push({
                    productId: product.id,
                    productName: product.name || `Product ${i + 1}`,
                    field: 'description',
                    message: 'Product description must be at least 20 characters',
                    severity: 'error'
                });
                hasErrors = true;
            }

            // 3. Images validation
            if (!product.images || product.images.length === 0) {
                errors.push({
                    productId: product.id,
                    productName: product.name || `Product ${i + 1}`,
                    field: 'images',
                    message: 'At least one product image is required',
                    severity: 'error'
                });
                hasErrors = true;
            } else if (product.images.length < 3) {
                warnings.push({
                    productId: product.id,
                    productName: product.name,
                    field: 'images',
                    message: 'Consider adding more images (recommended: 3-5 images)'
                });
            }

            // 4. Price validation
            if (!product.price || product.price <= 0) {
                errors.push({
                    productId: product.id,
                    productName: product.name || `Product ${i + 1}`,
                    field: 'price',
                    message: 'Valid product price is required (must be greater than 0)',
                    severity: 'error'
                });
                hasErrors = true;
            }

            // 5. Category validation
            if (!product.category || product.category === 'General' || product.category === 'Uncategorized') {
                warnings.push({
                    productId: product.id,
                    productName: product.name,
                    field: 'category',
                    message: 'Product should have a specific category for better discoverability'
                });
            }

            // 6. Taxonomy code validation
            if (!product.taxonomy_code && !product.taxonomyCode) {
                warnings.push({
                    productId: product.id,
                    productName: product.name,
                    field: 'taxonomy_code',
                    message: 'ONDC taxonomy code not set. Will use default category code.'
                });
            }

            if (!hasErrors) {
                validCount++;
            }
        }

        const isValid = errors.length === 0;

        res.json({
            success: true,
            isValid,
            errors,
            warnings,
            summary: {
                totalProducts: products.length,
                validProducts: validCount,
                productsWithErrors: products.length - validCount,
                productsWithWarnings: warnings.length
            }
        });

    } catch (error: any) {
        console.error('Validation error:', error);
        res.status(500).json({
            success: false,
            isValid: false,
            error: error.message,
            errors: [],
            warnings: []
        });
    }
}

export default { validateProductsForExport };

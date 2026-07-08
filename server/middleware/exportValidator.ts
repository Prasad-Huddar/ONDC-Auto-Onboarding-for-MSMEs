import { productAIService } from '../services/productAIService.js';

/**
 * Export Validator Middleware
 * Validates products before allowing export
 */

interface ValidationResult {
    isValid: boolean;
    errors: Array<{
        productId: string;
        productName: string;
        field: string;
        message: string;
        severity: 'error' | 'warning';
    }>;
    warnings: Array<{
        productId: string;
        productName: string;
        field: string;
        message: string;
    }>;
    summary: {
        totalProducts: number;
        validProducts: number;
        productsWithErrors: number;
        productsWithWarnings: number;
    };
}

/**
 * Validate products for ONDC export
 */
export async function validateProductsForExport(products: any[]): Promise<ValidationResult> {
    const errors: ValidationResult['errors'] = [];
    const warnings: ValidationResult['warnings'] = [];
    const validProductIds = new Set<string>();

    for (const product of products) {
        let hasErrors = false;

        // 1. Validate Product Name
        if (!product.name || product.name.trim().length < 3) {
            errors.push({
                productId: product.id,
                productName: product.name || 'Unnamed Product',
                field: 'name',
                message: 'Product name is required and must be at least 3 characters',
                severity: 'error'
            });
            hasErrors = true;
        }

        // 2. Validate Description
        if (!product.description || product.description.trim().length < 20) {
            errors.push({
                productId: product.id,
                productName: product.name || 'Unnamed Product',
                field: 'description',
                message: 'Product description must be at least 20 characters. Use AI to generate if needed.',
                severity: 'error'
            });
            hasErrors = true;
        }

        // 3. Validate Images
        if (!product.images || product.images.length === 0) {
            errors.push({
                productId: product.id,
                productName: product.name || 'Unnamed Product',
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
                message: 'Consider adding more images (recommended: 3-5 images per product)'
            });
        }

        // 4. Validate Price
        if (!product.price || product.price <= 0) {
            errors.push({
                productId: product.id,
                productName: product.name || 'Unnamed Product',
                field: 'price',
                message: 'Valid product price is required (must be greater than 0)',
                severity: 'error'
            });
            hasErrors = true;
        }

        // 5. Validate MRP
        if (product.mrp && product.mrp < product.price) {
            errors.push({
                productId: product.id,
                productName: product.name,
                field: 'mrp',
                message: 'MRP cannot be less than selling price',
                severity: 'error'
            });
            hasErrors = true;
        }

        // 6. Validate Category
        if (!product.category || product.category === 'General' || product.category === 'Uncategorized') {
            warnings.push({
                productId: product.id,
                productName: product.name,
                field: 'category',
                message: 'Product should have a specific category for better discoverability'
            });
        }

        // 7. Validate ONDC Taxonomy Code
        if (!product.taxonomy_code && !product.taxonomyCode) {
            warnings.push({
                productId: product.id,
                productName: product.name,
                field: 'taxonomy_code',
                message: 'ONDC taxonomy code not set. Will use default category code.'
            });
        }

        // 8. Validate Stock Quantity
        if (product.stock_quantity === undefined || product.stock_quantity === null) {
            warnings.push({
                productId: product.id,
                productName: product.name,
                field: 'stock_quantity',
                message: 'Stock quantity not set. Recommended to set inventory levels.'
            });
        } else if (product.stock_quantity === 0) {
            warnings.push({
                productId: product.id,
                productName: product.name,
                field: 'stock_quantity',
                message: 'Product is out of stock. Consider updating inventory.'
            });
        }

        // 9. Validate SKU
        if (!product.sku || product.sku.trim().length === 0) {
            warnings.push({
                productId: product.id,
                productName: product.name,
                field: 'sku',
                message: 'SKU not set. Auto-generated SKU will be used.'
            });
        }

        // 10. Use AI Service for additional validation
        if (productAIService) {
            const aiValidation = productAIService.validateProductForExport(product);

            aiValidation.errors.forEach(error => {
                errors.push({
                    productId: product.id,
                    productName: product.name,
                    field: 'ai_validation',
                    message: error,
                    severity: 'error'
                });
                hasErrors = true;
            });

            aiValidation.warnings.forEach(warning => {
                warnings.push({
                    productId: product.id,
                    productName: product.name,
                    field: 'ai_validation',
                    message: warning
                });
            });
        }

        // Track valid products
        if (!hasErrors) {
            validProductIds.add(product.id);
        }
    }

    return {
        isValid: errors.length === 0,
        errors,
        warnings,
        summary: {
            totalProducts: products.length,
            validProducts: validProductIds.size,
            productsWithErrors: products.length - validProductIds.size,
            productsWithWarnings: warnings.length
        }
    };
}

/**
 * Validate ONDC compliance for export
 */
export async function validateONDCCompliance(products: any[], businessProfile: any): Promise<{
    isCompliant: boolean;
    issues: string[];
    suggestions: string[];
}> {
    const issues: string[] = [];
    const suggestions: string[] = [];

    // 1. Validate Business Profile
    if (!businessProfile) {
        issues.push('Business profile is missing. Complete Business Documents step first.');
        return { isCompliant: false, issues, suggestions };
    }

    // Check GSTIN
    if (!businessProfile.gstin || !/^\d{2}[A-Z]{5}\d{4}[A-Z]{1}[A-Z\d]{1}[Z]{1}[A-Z\d]{1}$/.test(businessProfile.gstin)) {
        issues.push('Valid GSTIN is required for ONDC registration');
    }

    // Check Business Name
    if (!businessProfile.business_name || businessProfile.business_name.trim().length < 3) {
        issues.push('Business name is required');
    }

    // Check Address
    if (!businessProfile.address || businessProfile.address.trim().length < 10) {
        issues.push('Complete business address is required');
    }

    // 2. Validate Products
    if (products.length === 0) {
        issues.push('At least one product is required for ONDC catalog');
        return { isCompliant: false, issues, suggestions };
    }

    // Check if all products have ONDC taxonomy codes
    const productsWithoutTaxonomy = products.filter(p => !p.taxonomy_code && !p.taxonomyCode);
    if (productsWithoutTaxonomy.length > 0) {
        suggestions.push(`${productsWithoutTaxonomy.length} products need ONDC taxonomy mapping`);
    }

    // Check product completeness
    const incompleteProducts = products.filter(p =>
        !p.name || !p.description || !p.images || p.images.length === 0 || !p.price
    );
    if (incompleteProducts.length > 0) {
        issues.push(`${incompleteProducts.length} products have missing required fields`);
    }

    // 3. ONDC-Specific Validations

    // Check if products have proper categorization
    const uncategorizedProducts = products.filter(p =>
        !p.category || p.category === 'General' || p.category === 'Uncategorized'
    );
    if (uncategorizedProducts.length > 0) {
        suggestions.push(`${uncategorizedProducts.length} products should have specific categories`);
    }

    // Check image quality
    const productsWithFewImages = products.filter(p => p.images && p.images.length < 2);
    if (productsWithFewImages.length > 0) {
        suggestions.push(`${productsWithFewImages.length} products have only 1 image. Recommended: 3-5 images`);
    }

    return {
        isCompliant: issues.length === 0,
        issues,
        suggestions
    };
}

/**
 * Generate export report
 */
export function generateExportReport(validationResult: ValidationResult): string {
    const { summary, errors, warnings } = validationResult;

    let report = '=== ONDC EXPORT VALIDATION REPORT ===\n\n';

    report += `Total Products: ${summary.totalProducts}\n`;
    report += `Valid Products: ${summary.validProducts}\n`;
    report += `Products with Errors: ${summary.productsWithErrors}\n`;
    report += `Products with Warnings: ${summary.productsWithWarnings}\n\n`;

    if (errors.length > 0) {
        report += '❌ ERRORS (Must Fix):\n';
        errors.forEach((error, index) => {
            report += `${index + 1}. ${error.productName} - ${error.field}: ${error.message}\n`;
        });
        report += '\n';
    }

    if (warnings.length > 0) {
        report += '⚠️ WARNINGS (Recommended):\n';
        warnings.forEach((warning, index) => {
            report += `${index + 1}. ${warning.productName} - ${warning.field}: ${warning.message}\n`;
        });
        report += '\n';
    }

    if (validationResult.isValid) {
        report += '✅ All products are valid and ready for export!\n';
    } else {
        report += '❌ Please fix the errors above before exporting.\n';
    }

    return report;
}

export default {
    validateProductsForExport,
    validateONDCCompliance,
    generateExportReport
};

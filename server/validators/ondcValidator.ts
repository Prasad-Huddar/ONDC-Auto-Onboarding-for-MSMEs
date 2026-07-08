/**
 * ONDC v1.2.0 Schema Validator
 * Validates seller data against official ONDC specifications
 */

interface ONDCValidationResult {
    isValid: boolean;
    errors: Array<{
        field: string;
        message: string;
        severity: 'critical' | 'warning';
        ondcRule: string;
    }>;
    warnings: Array<{
        field: string;
        message: string;
        suggestion: string;
    }>;
    score: number;
    maxScore: number;
}

interface BusinessProfile {
    gstin?: string;
    pan?: string;
    business_name?: string;
    address?: string;
    city?: string;
    state?: string;
    pincode?: string;
    phone?: string;
    email?: string;
    fssai?: string;
    udyam?: string;
}

interface Product {
    id: string;
    name: string;
    description: string;
    category: string;
    taxonomy_code?: string;
    price: number;
    mrp?: number;
    images: string[];
    sku?: string;
    hsn?: string;
    stock_quantity?: number;
    weight?: number;
    dimensions?: {
        length: number;
        width: number;
        height: number;
    };
}

/**
 * ONDC v1.2.0 Mandatory Fields
 */
const ONDC_MANDATORY_FIELDS = {
    provider: {
        descriptor: {
            name: 'Business name is mandatory',
            short_desc: 'Short description (max 100 chars) is mandatory',
            long_desc: 'Long description is mandatory',
            images: 'At least one business logo/image is mandatory'
        },
        locations: {
            gps: 'GPS coordinates are mandatory',
            address: 'Complete address is mandatory',
            city: 'City is mandatory',
            state: 'State is mandatory',
            area_code: 'PIN code is mandatory'
        },
        categories: 'At least one category is mandatory',
        fulfillments: 'Fulfillment details are mandatory'
    },
    items: {
        descriptor: {
            name: 'Product name is mandatory',
            code: 'Product code/SKU is mandatory',
            short_desc: 'Short description is mandatory',
            images: 'At least one product image is mandatory'
        },
        price: {
            currency: 'Currency (INR) is mandatory',
            value: 'Price value is mandatory',
            maximum_value: 'MRP is mandatory'
        },
        category_id: 'ONDC taxonomy code is mandatory',
        quantity: 'Stock quantity is mandatory',
        location_id: 'Location ID is mandatory',
        fulfillment_id: 'Fulfillment ID is mandatory'
    }
};

/**
 * Validate Business Profile against ONDC v1.2.0
 */
export function validateBusinessProfile(profile: BusinessProfile): ONDCValidationResult {
    const errors: ONDCValidationResult['errors'] = [];
    const warnings: ONDCValidationResult['warnings'] = [];
    let score = 100;
    const maxScore = 100;

    // 1. GSTIN Validation (CRITICAL)
    if (!profile.gstin) {
        errors.push({
            field: 'gstin',
            message: 'GSTIN is mandatory for ONDC registration',
            severity: 'critical',
            ondcRule: 'ONDC-BIZ-001'
        });
        score -= 20;
    } else {
        const gstinRegex = /^\d{2}[A-Z]{5}\d{4}[A-Z]{1}[A-Z\d]{1}[Z]{1}[A-Z\d]{1}$/;
        if (!gstinRegex.test(profile.gstin)) {
            errors.push({
                field: 'gstin',
                message: 'Invalid GSTIN format. Must be 15 characters (e.g., 29ABCDE1234F1Z5)',
                severity: 'critical',
                ondcRule: 'ONDC-BIZ-001'
            });
            score -= 20;
        }
    }

    // 2. PAN Validation (CRITICAL)
    if (!profile.pan) {
        errors.push({
            field: 'pan',
            message: 'PAN is mandatory for ONDC registration',
            severity: 'critical',
            ondcRule: 'ONDC-BIZ-002'
        });
        score -= 15;
    } else {
        const panRegex = /^[A-Z]{5}\d{4}[A-Z]{1}$/;
        if (!panRegex.test(profile.pan)) {
            errors.push({
                field: 'pan',
                message: 'Invalid PAN format. Must be 10 characters (e.g., ABCDE1234F)',
                severity: 'critical',
                ondcRule: 'ONDC-BIZ-002'
            });
            score -= 15;
        }
    }

    // 3. Business Name (CRITICAL)
    if (!profile.business_name || profile.business_name.trim().length < 3) {
        errors.push({
            field: 'business_name',
            message: 'Business name is mandatory (minimum 3 characters)',
            severity: 'critical',
            ondcRule: 'ONDC-BIZ-003'
        });
        score -= 15;
    }

    // 4. Address (CRITICAL)
    if (!profile.address || profile.address.trim().length < 10) {
        errors.push({
            field: 'address',
            message: 'Complete business address is mandatory (minimum 10 characters)',
            severity: 'critical',
            ondcRule: 'ONDC-LOC-001'
        });
        score -= 10;
    }

    // 5. City (CRITICAL)
    if (!profile.city || profile.city.trim().length < 2) {
        errors.push({
            field: 'city',
            message: 'City is mandatory',
            severity: 'critical',
            ondcRule: 'ONDC-LOC-002'
        });
        score -= 5;
    }

    // 6. State (CRITICAL)
    if (!profile.state || profile.state.trim().length < 2) {
        errors.push({
            field: 'state',
            message: 'State is mandatory',
            severity: 'critical',
            ondcRule: 'ONDC-LOC-003'
        });
        score -= 5;
    }

    // 7. PIN Code (CRITICAL)
    if (!profile.pincode) {
        errors.push({
            field: 'pincode',
            message: 'PIN code is mandatory',
            severity: 'critical',
            ondcRule: 'ONDC-LOC-004'
        });
        score -= 5;
    } else {
        const pincodeRegex = /^\d{6}$/;
        if (!pincodeRegex.test(profile.pincode)) {
            errors.push({
                field: 'pincode',
                message: 'Invalid PIN code format. Must be 6 digits',
                severity: 'critical',
                ondcRule: 'ONDC-LOC-004'
            });
            score -= 5;
        }
    }

    // 8. Phone (CRITICAL)
    if (!profile.phone) {
        errors.push({
            field: 'phone',
            message: 'Contact phone number is mandatory',
            severity: 'critical',
            ondcRule: 'ONDC-CONTACT-001'
        });
        score -= 5;
    } else {
        const phoneRegex = /^\d{10}$/;
        if (!phoneRegex.test(profile.phone)) {
            errors.push({
                field: 'phone',
                message: 'Invalid phone number format. Must be 10 digits',
                severity: 'critical',
                ondcRule: 'ONDC-CONTACT-001'
            });
            score -= 5;
        }
    }

    // 9. Email (CRITICAL)
    if (!profile.email) {
        errors.push({
            field: 'email',
            message: 'Contact email is mandatory',
            severity: 'critical',
            ondcRule: 'ONDC-CONTACT-002'
        });
        score -= 5;
    } else {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(profile.email)) {
            errors.push({
                field: 'email',
                message: 'Invalid email format',
                severity: 'critical',
                ondcRule: 'ONDC-CONTACT-002'
            });
            score -= 5;
        }
    }

    // 10. FSSAI (WARNING - if food business)
    if (!profile.fssai) {
        warnings.push({
            field: 'fssai',
            message: 'FSSAI license recommended for food businesses',
            suggestion: 'Upload FSSAI license if selling food products'
        });
    }

    // 11. Udyam (WARNING)
    if (!profile.udyam) {
        warnings.push({
            field: 'udyam',
            message: 'Udyam registration recommended for MSMEs',
            suggestion: 'Register for Udyam to get MSME benefits'
        });
    }

    return {
        isValid: errors.length === 0,
        errors,
        warnings,
        score: Math.max(0, score),
        maxScore
    };
}

/**
 * Validate Product against ONDC v1.2.0
 */
export function validateProduct(product: Product): ONDCValidationResult {
    const errors: ONDCValidationResult['errors'] = [];
    const warnings: ONDCValidationResult['warnings'] = [];
    let score = 100;
    const maxScore = 100;

    // 1. Product Name (CRITICAL)
    if (!product.name || product.name.trim().length < 3) {
        errors.push({
            field: 'name',
            message: 'Product name is mandatory (minimum 3 characters)',
            severity: 'critical',
            ondcRule: 'ONDC-ITEM-001'
        });
        score -= 15;
    }

    // 2. Description (CRITICAL)
    if (!product.description || product.description.trim().length < 20) {
        errors.push({
            field: 'description',
            message: 'Product description is mandatory (minimum 20 characters)',
            severity: 'critical',
            ondcRule: 'ONDC-ITEM-002'
        });
        score -= 15;
    } else if (product.description.length > 500) {
        warnings.push({
            field: 'description',
            message: 'Description is very long',
            suggestion: 'Consider keeping description under 500 characters for better readability'
        });
    }

    // 3. Images (CRITICAL)
    if (!product.images || product.images.length === 0) {
        errors.push({
            field: 'images',
            message: 'At least one product image is mandatory',
            severity: 'critical',
            ondcRule: 'ONDC-ITEM-003'
        });
        score -= 20;
    } else if (product.images.length < 3) {
        warnings.push({
            field: 'images',
            message: 'Only one image provided',
            suggestion: 'Add 3-5 images for better product visibility'
        });
    }

    // 4. Price (CRITICAL)
    if (!product.price || product.price <= 0) {
        errors.push({
            field: 'price',
            message: 'Valid product price is mandatory (must be greater than 0)',
            severity: 'critical',
            ondcRule: 'ONDC-PRICE-001'
        });
        score -= 20;
    }

    // 5. MRP (CRITICAL)
    if (!product.mrp || product.mrp <= 0) {
        errors.push({
            field: 'mrp',
            message: 'MRP (Maximum Retail Price) is mandatory',
            severity: 'critical',
            ondcRule: 'ONDC-PRICE-002'
        });
        score -= 10;
    } else if (product.mrp < product.price) {
        errors.push({
            field: 'mrp',
            message: 'MRP cannot be less than selling price',
            severity: 'critical',
            ondcRule: 'ONDC-PRICE-002'
        });
        score -= 10;
    }

    // 6. Category (CRITICAL)
    if (!product.category || product.category === 'General' || product.category === 'Uncategorized') {
        errors.push({
            field: 'category',
            message: 'Specific product category is mandatory',
            severity: 'critical',
            ondcRule: 'ONDC-CAT-001'
        });
        score -= 10;
    }

    // 7. ONDC Taxonomy Code (CRITICAL)
    if (!product.taxonomy_code) {
        errors.push({
            field: 'taxonomy_code',
            message: 'ONDC taxonomy code is mandatory',
            severity: 'critical',
            ondcRule: 'ONDC-TAX-001'
        });
        score -= 10;
    } else if (!product.taxonomy_code.startsWith('nic2004:')) {
        errors.push({
            field: 'taxonomy_code',
            message: 'Invalid taxonomy code format. Must start with "nic2004:"',
            severity: 'critical',
            ondcRule: 'ONDC-TAX-001'
        });
        score -= 10;
    }

    // 8. SKU (WARNING)
    if (!product.sku || product.sku.trim().length === 0) {
        warnings.push({
            field: 'sku',
            message: 'SKU/Product code not set',
            suggestion: 'Add unique SKU for inventory management'
        });
    }

    // 9. HSN Code (WARNING)
    if (!product.hsn || product.hsn.trim().length === 0) {
        warnings.push({
            field: 'hsn',
            message: 'HSN code not set',
            suggestion: 'Add HSN code for tax compliance'
        });
    }

    // 10. Stock Quantity (WARNING)
    if (product.stock_quantity === undefined || product.stock_quantity === null) {
        warnings.push({
            field: 'stock_quantity',
            message: 'Stock quantity not set',
            suggestion: 'Set stock quantity for inventory management'
        });
    } else if (product.stock_quantity === 0) {
        warnings.push({
            field: 'stock_quantity',
            message: 'Product is out of stock',
            suggestion: 'Update inventory or mark as unavailable'
        });
    }

    // 11. Weight (WARNING)
    if (!product.weight || product.weight <= 0) {
        warnings.push({
            field: 'weight',
            message: 'Product weight not set',
            suggestion: 'Add weight for accurate shipping calculations'
        });
    }

    // 12. Dimensions (WARNING)
    if (!product.dimensions || !product.dimensions.length || !product.dimensions.width || !product.dimensions.height) {
        warnings.push({
            field: 'dimensions',
            message: 'Product dimensions not set',
            suggestion: 'Add dimensions (L x W x H) for accurate shipping'
        });
    }

    return {
        isValid: errors.length === 0,
        errors,
        warnings,
        score: Math.max(0, score),
        maxScore
    };
}

/**
 * Validate Complete Catalog against ONDC v1.2.0
 */
export function validateCatalog(
    businessProfile: BusinessProfile,
    products: Product[]
): ONDCValidationResult {
    const errors: ONDCValidationResult['errors'] = [];
    const warnings: ONDCValidationResult['warnings'] = [];
    let totalScore = 0;
    let maxScore = 0;

    // 1. Validate Business Profile
    const profileValidation = validateBusinessProfile(businessProfile);
    errors.push(...profileValidation.errors);
    warnings.push(...profileValidation.warnings);
    totalScore += profileValidation.score;
    maxScore += profileValidation.maxScore;

    // 2. Validate Products
    if (products.length === 0) {
        errors.push({
            field: 'products',
            message: 'At least one product is required for ONDC catalog',
            severity: 'critical',
            ondcRule: 'ONDC-CAT-002'
        });
    } else {
        products.forEach((product, index) => {
            const productValidation = validateProduct(product);

            // Add product index to error messages
            productValidation.errors.forEach(error => {
                errors.push({
                    ...error,
                    field: `products[${index}].${error.field}`,
                    message: `Product "${product.name || index + 1}": ${error.message}`
                });
            });

            productValidation.warnings.forEach(warning => {
                warnings.push({
                    ...warning,
                    field: `products[${index}].${warning.field}`,
                    message: `Product "${product.name || index + 1}": ${warning.message}`
                });
            });

            totalScore += productValidation.score;
            maxScore += productValidation.maxScore;
        });
    }

    // 3. Catalog-level validations
    const categories = [...new Set(products.map(p => p.category))];
    if (categories.length === 0) {
        errors.push({
            field: 'categories',
            message: 'No product categories found',
            severity: 'critical',
            ondcRule: 'ONDC-CAT-003'
        });
    }

    const productsWithoutTaxonomy = products.filter(p => !p.taxonomy_code);
    if (productsWithoutTaxonomy.length > 0) {
        errors.push({
            field: 'taxonomy',
            message: `${productsWithoutTaxonomy.length} products missing ONDC taxonomy codes`,
            severity: 'critical',
            ondcRule: 'ONDC-TAX-002'
        });
    }

    const averageScore = maxScore > 0 ? Math.round((totalScore / maxScore) * 100) : 0;

    return {
        isValid: errors.length === 0,
        errors,
        warnings,
        score: averageScore,
        maxScore: 100
    };
}

/**
 * Generate ONDC Compliance Report
 */
export function generateComplianceReport(validationResult: ONDCValidationResult): string {
    let report = '=== ONDC v1.2.0 COMPLIANCE REPORT ===\n\n';

    report += `Overall Score: ${validationResult.score}/${validationResult.maxScore}\n`;
    report += `Status: ${validationResult.isValid ? '✅ COMPLIANT' : '❌ NON-COMPLIANT'}\n\n`;

    if (validationResult.errors.length > 0) {
        report += '❌ CRITICAL ERRORS (Must Fix):\n';
        validationResult.errors.forEach((error, index) => {
            report += `${index + 1}. [${error.ondcRule}] ${error.field}: ${error.message}\n`;
        });
        report += '\n';
    }

    if (validationResult.warnings.length > 0) {
        report += '⚠️ WARNINGS (Recommended):\n';
        validationResult.warnings.forEach((warning, index) => {
            report += `${index + 1}. ${warning.field}: ${warning.message}\n`;
            report += `   💡 ${warning.suggestion}\n`;
        });
        report += '\n';
    }

    if (validationResult.isValid) {
        report += '✅ All ONDC v1.2.0 requirements met!\n';
        report += 'Your catalog is ready for ONDC network registration.\n';
    } else {
        report += '❌ Please fix the critical errors above before proceeding.\n';
    }

    return report;
}

export default {
    validateBusinessProfile,
    validateProduct,
    validateCatalog,
    generateComplianceReport
};

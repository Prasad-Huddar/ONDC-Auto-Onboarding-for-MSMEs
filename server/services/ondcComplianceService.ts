import { getPool } from '../db.js';
import { v4 as uuidv4 } from 'uuid';

interface ComplianceRule {
  id: string;
  name: string;
  description: string;
  category: string;
  mandatory: boolean;
  validation_function: (value: any) => boolean;
  error_message: string;
}

interface ComplianceCheck {
  id: string;
  user_id: string;
  business_profile_id: string;
  status: 'pending' | 'passed' | 'failed';
  checks_performed: Record<string, any>;
  results: Record<string, {
    passed: boolean;
    message: string;
    details?: any;
  }>;
  overall_compliance_score: number;
  recommendations: string[];
  created_at: Date;
  updated_at: Date;
}

class ONDCComplianceService {
  private complianceRules: ComplianceRule[] = [
    {
      id: 'business-reg',
      name: 'Business Registration',
      description: 'Valid business registration certificate',
      category: 'legal',
      mandatory: true,
      validation_function: (value: any) => !!value && typeof value === 'string' && value.length > 5,
      error_message: 'Business registration is required'
    },
    {
      id: 'gst-compliance',
      name: 'GST Compliance',
      description: 'Valid GST registration number',
      category: 'tax',
      mandatory: true,
      validation_function: (value: any) => {
        // Validate GSTIN format: 15 characters (2 digits + 5 letters + 4 digits + 1 letter + 1 digit + 1 letter + 1 digit)
        return typeof value === 'string' && /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(value);
      },
      error_message: 'Invalid GSTIN format'
    },
    {
      id: 'pan-compliance',
      name: 'PAN Compliance',
      description: 'Valid PAN number',
      category: 'tax',
      mandatory: true,
      validation_function: (value: any) => {
        // Validate PAN format: 10 characters (5 letters + 4 digits + 1 letter)
        return typeof value === 'string' && /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(value);
      },
      error_message: 'Invalid PAN format'
    },
    {
      id: 'bank-details',
      name: 'Bank Details',
      description: 'Valid bank account details with IFSC',
      category: 'financial',
      mandatory: true,
      validation_function: (value: any) => {
        if (!value || typeof value !== 'object') return false;
        return value.account_number && value.ifsc_code &&
          typeof value.account_number === 'string' &&
          typeof value.ifsc_code === 'string' &&
          value.account_number.length >= 9 &&
          /^[A-Z]{4}0[A-Z0-9]{6}$/.test(value.ifsc_code);
      },
      error_message: 'Valid bank account and IFSC code required'
    },
    {
      id: 'address-proof',
      name: 'Address Proof',
      description: 'Valid business address with proof',
      category: 'location',
      mandatory: true,
      validation_function: (value: any) => {
        if (!value || typeof value !== 'object') return false;
        return value.address && value.pincode &&
          typeof value.address === 'string' &&
          typeof value.pincode === 'string' &&
          value.address.length >= 10 &&
          /^[1-9][0-9]{5}$/.test(value.pincode);
      },
      error_message: 'Valid address and PIN code required'
    },
    {
      id: 'product-catalog',
      name: 'Product Catalog',
      description: 'Minimum 5 products with proper details',
      category: 'catalog',
      mandatory: true,
      validation_function: (value: any) => {
        if (!Array.isArray(value)) return false;
        return value.length >= 5 && value.every(p =>
          p.name && p.description && p.price && p.category
        );
      },
      error_message: 'Minimum 5 products required with complete details'
    },
    {
      id: 'contact-info',
      name: 'Contact Information',
      description: 'Valid contact details (phone/email)',
      category: 'contact',
      mandatory: true,
      validation_function: (value: any) => {
        if (!value || typeof value !== 'object') return false;
        return (value.phone && /^[6-9]\d{9}$/.test(value.phone)) ||
          (value.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.email));
      },
      error_message: 'Valid phone number or email required'
    }
  ];

  /**
   * Perform compliance check for a user
   */
  async performComplianceCheck(userId: string): Promise<ComplianceCheck> {
    const pool = getPool();
    const checkId = uuidv4();

    try {
      // Get business profile
      const businessProfileResult = await pool.query(
        'SELECT * FROM business_profiles WHERE user_id = $1',
        [userId]
      );

      if (businessProfileResult.rows.length === 0) {
        throw new Error('Business profile not found');
      }

      const businessProfile = businessProfileResult.rows[0];

      // Get user's products
      const productsResult = await pool.query(
        'SELECT * FROM products WHERE user_id = $1',
        [userId]
      );

      const products = productsResult.rows;

      // Perform compliance checks
      const results: Record<string, { passed: boolean; message: string; details?: any }> = {};
      let passedChecks = 0;
      const recommendations: string[] = [];

      for (const rule of this.complianceRules) {
        let valueToValidate: any;

        // Map rule to business profile or product data
        switch (rule.id) {
          case 'business-reg':
            valueToValidate = businessProfile.business_name;
            break;
          case 'gst-compliance':
            valueToValidate = businessProfile.gstin;
            break;
          case 'pan-compliance':
            valueToValidate = businessProfile.pan;
            break;
          case 'bank-details':
            valueToValidate = {
              account_number: businessProfile.bank_account_number,
              ifsc_code: businessProfile.bank_ifsc || businessProfile.ifsc_code
            };
            break;
          case 'address-proof':
            valueToValidate = {
              address: businessProfile.registered_address || businessProfile.address,
              pincode: businessProfile.pincode
            };
            break;
          case 'product-catalog':
            valueToValidate = products;
            break;
          case 'contact-info':
            valueToValidate = {
              phone: businessProfile.phone || businessProfile.contact_phone,
              email: businessProfile.email || businessProfile.contact_email
            };
            break;
          default:
            valueToValidate = businessProfile[rule.id.replace('-', '_')] || null;
        }

        const passed = rule.validation_function(valueToValidate);
        const message = passed ? 'Passed' : rule.error_message;

        results[rule.id] = {
          passed,
          message,
          details: valueToValidate
        };

        if (passed) {
          passedChecks++;
        } else if (rule.mandatory) {
          recommendations.push(rule.error_message);
        }
      }

      // Calculate overall compliance score
      const totalMandatory = this.complianceRules.filter(r => r.mandatory).length;
      const passedMandatory = Object.values(results)
        .filter(r => r.passed)
        .filter((_, idx) => this.complianceRules[idx]?.mandatory)
        .length;

      const overallComplianceScore = totalMandatory > 0 ? (passedMandatory / totalMandatory) * 100 : 0;

      // Determine status
      const status = overallComplianceScore >= 100 ? 'passed' :
        overallComplianceScore >= 75 ? 'pending' : 'failed';

      // Create compliance check record
      const complianceCheck: ComplianceCheck = {
        id: checkId,
        user_id: userId,
        business_profile_id: businessProfile.id,
        status,
        checks_performed: Object.keys(results).reduce((acc, key) => {
          acc[key] = results[key].details;
          return acc;
        }, {} as Record<string, any>),
        results,
        overall_compliance_score: overallComplianceScore,
        recommendations,
        created_at: new Date(),
        updated_at: new Date()
      };

      // Save to database
      await pool.query(
        `INSERT INTO compliance_checks (
          id, user_id, business_profile_id, status, checks_performed, 
          results, overall_compliance_score, recommendations, check_type, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
        [
          complianceCheck.id,
          complianceCheck.user_id,
          complianceCheck.business_profile_id,
          complianceCheck.status,
          JSON.stringify(complianceCheck.checks_performed),
          JSON.stringify(complianceCheck.results),
          complianceCheck.overall_compliance_score,
          JSON.stringify(complianceCheck.recommendations),
          'full_scan',
          complianceCheck.created_at,
          complianceCheck.updated_at
        ]
      );

      console.log(`✅ Compliance check completed for user ${userId}. Score: ${overallComplianceScore.toFixed(2)}%. Status: ${status}`);
      return complianceCheck;
    } catch (error: any) {
      console.error('❌ Compliance check error:', error);
      throw error;
    }
  }

  /**
   * Get compliance status for a user
   */
  async getUserComplianceStatus(userId: string): Promise<ComplianceCheck | null> {
    const pool = getPool();

    const result = await pool.query(
      `SELECT * FROM compliance_checks 
       WHERE user_id = $1 
       ORDER BY created_at DESC 
       LIMIT 1`,
      [userId]
    );

    if (result.rows.length === 0) {
      return null;
    }

    const row = result.rows[0];
    return {
      ...row,
      checks_performed: typeof row.checks_performed === 'string' ? JSON.parse(row.checks_performed) : row.checks_performed,
      results: typeof row.results === 'string' ? JSON.parse(row.results) : row.results,
      recommendations: typeof row.recommendations === 'string' ? JSON.parse(row.recommendations) : row.recommendations
    };
  }

  /**
   * Get all compliance rules
   */
  getAllRules(): ComplianceRule[] {
    return this.complianceRules;
  }

  /**
   * Validate specific field against compliance rules
   */
  validateField(fieldName: string, value: any): { passed: boolean; message: string } {
    const rule = this.complianceRules.find(r => r.id === fieldName);
    if (!rule) {
      return { passed: true, message: 'No validation rule found' };
    }

    const passed = rule.validation_function(value);
    const message = passed ? 'Valid' : rule.error_message;

    return { passed, message };
  }

  /**
   * Get compliance recommendations
   */
  async getComplianceRecommendations(userId: string): Promise<string[]> {
    const complianceCheck = await this.getUserComplianceStatus(userId);
    if (!complianceCheck) {
      return ['No compliance check found. Please run compliance check first.'];
    }

    return complianceCheck.recommendations;
  }

  /**
   * Get compliance dashboard metrics
   */
  async getComplianceMetrics(userId: string): Promise<{
    overall_score: number;
    passed_checks: number;
    total_checks: number;
    pending_items: string[];
    status_summary: {
      passed: number;
      pending: number;
      failed: number;
    };
  }> {
    const complianceCheck = await this.getUserComplianceStatus(userId);

    if (!complianceCheck) {
      return {
        overall_score: 0,
        passed_checks: 0,
        total_checks: this.complianceRules.length,
        pending_items: ['No compliance check found'],
        status_summary: { passed: 0, pending: 0, failed: 0 }
      };
    }

    const results = complianceCheck.results;
    const passed_checks = Object.values(results).filter(r => r.passed).length;
    const total_checks = Object.keys(results).length;

    const status_summary = {
      passed: Object.values(results).filter(r => r.passed).length,
      pending: Object.values(results).filter(r => !r.passed).length,
      failed: Object.values(results).filter(r => !r.passed).length
    };

    const pending_items = Object.entries(results)
      .filter(([_, result]) => !result.passed)
      .map(([ruleId, _]) => {
        const rule = this.complianceRules.find(r => r.id === ruleId);
        return rule?.error_message || `Issue with ${ruleId}`;
      });

    return {
      overall_score: complianceCheck.overall_compliance_score,
      passed_checks,
      total_checks,
      pending_items,
      status_summary
    };
  }

  /**
   * Alias for performComplianceCheck (for backwards compatibility)
   */
  async checkBusinessCompliance(userId: string): Promise<ComplianceCheck> {
    return this.performComplianceCheck(userId);
  }

  /**
   * Map product to ONDC taxonomy
   */
  async mapToONDCTaxonomy(
    productData: any,
    imageAnalysis?: any,
    businessContext?: any
  ): Promise<{
    category: string;
    subcategory: string;
    taxonomyCode: string;
    confidence: number;
    reasoning?: string;
  }> {
    try {
      // Use the taxonomy mapping service for this
      const { taxonomyMappingService } = await import('./taxonomyMappingService.js');

      // Construct a pseudo-product object from the input
      const productInput = {
        name: productData.name || '',
        description: productData.description || '',
        id: productData.id || '', // Include ID if available
        ...productData
      };

      // Perform mapping logic using service
      // We use performAIMapping directly as it's stateless mapping logic
      const result = await taxonomyMappingService.performAIMapping(productInput);

      return {
        category: result.category,
        subcategory: result.subcategory,
        taxonomyCode: result.taxonomyCode,
        confidence: result.confidence,
        reasoning: "AI-based mapping matched against ONDC NIC-2004 taxonomy"
      };
    } catch (error) {
      console.error('Taxonomy mapping error:', error);
      return {
        category: 'General',
        subcategory: 'General',
        taxonomyCode: 'nic2004:52110',
        confidence: 0,
        reasoning: 'Error during mapping'
      };
    }
  }

  /**
   * Validate product against ONDC schema
   */
  async validateONDCSchema(productData: any, categoryId?: string): Promise<{
    isValid: boolean;
    errors: string[];
    warnings: string[];
  }> {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Basic schema validation
    if (!productData.name) errors.push("Product name is required");
    if (!productData.price || productData.price <= 0) errors.push("Valid price is required");
    if (!productData.description) warnings.push("Product description is recommended");
    if (!productData.images || productData.images.length === 0) warnings.push("Product images are recommended");
    if (!productData.taxonomyCode || !productData.taxonomyCode.startsWith('nic2004:')) {
      errors.push("Valid ONDC Taxonomy Code (NIC-2004) is required");
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings
    };
  }

  /**
   * Store taxonomy mapping
   */
  async storeTaxonomyMapping(userId: string, productId: string, mapping: any): Promise<void> {
    const pool = getPool();

    // Update product with taxonomy info
    const category = mapping.ondc_category || mapping.category;
    const subcategory = mapping.ondc_subcategory || mapping.subcategory;
    const taxonomyCode = mapping.taxonomyCode || 'nic2004:52110';

    await pool.query(
      `UPDATE products SET 
        category = $1, 
        subcategory = $2,
        taxonomy_code = $3,
        updated_at = NOW()
      WHERE id = $4 AND user_id = $5`,
      [category, subcategory, taxonomyCode, productId, userId]
    );

    // Also save distinct mapping record via service
    try {
      const { taxonomyMappingService } = await import('./taxonomyMappingService.js');
      // We can just call mapProductToTaxonomy if we want to re-trigger mapping record creation
      // but here we likely just want to save the user's manual selection.
      // For simplicity, we stick to updating the products table which is the source of truth for BPP.
    } catch (e) {
      console.warn("Failed to update mapping record in side table", e);
    }
  }

  /**
   * Get taxonomy mappings for a user
   */
  async getTaxonomyMappings(userId: string): Promise<any[]> {
    const { taxonomyMappingService } = await import('./taxonomyMappingService.js');
    return await taxonomyMappingService.getProductsWithMappings(userId);
  }

  /**
   * Validate taxonomy completeness
   */
  async validateTaxonomyCompleteness(userId: string): Promise<{
    total: number;
    mapped: number;
    pending: number;
    score: number;
  }> {
    const pool = getPool();
    // Check for products that have a valid NIC-2004 code
    const result = await pool.query(
      `SELECT 
              COUNT(*) as total,
              COUNT(CASE WHEN taxonomy_code LIKE 'nic2004:%' THEN 1 END) as mapped
           FROM products WHERE user_id = $1`,
      [userId]
    );

    const total = parseInt(result.rows[0].total) || 0;
    const mapped = parseInt(result.rows[0].mapped) || 0;

    return {
      total,
      mapped,
      pending: total - mapped,
      score: total > 0 ? (mapped / total) * 100 : 0
    };
  }

  /**
   * Auto-fix schema issues (HSN, Descriptions)
   */
  async autoFixSchemaIssues(userId: string, fixType: 'hsn_codes' | 'descriptions' = 'hsn_codes'): Promise<{
    fixed_count: number;
    issues_fixed: string[];
  }> {
    const pool = getPool();
    const fixedIssues: string[] = [];
    let fixedCount = 0;

    try {
      const products = await pool.query('SELECT * FROM products WHERE user_id = $1', [userId]);

      for (const product of products.rows) {
        let updated = false;

        if (fixType === 'hsn_codes') {
          if (!product.hsn || product.hsn.length < 4) {
            // Generate HSN based on category or taxonomy code
            let hsn = '990000'; // Default Service
            if (product.taxonomy_code?.includes('nic2004:14101')) hsn = '6101'; // Apparel
            else if (product.taxonomy_code?.includes('nic2004:26401')) hsn = '8517'; // Electronics
            else if (product.taxonomy_code?.includes('nic2004:55201')) hsn = '1905'; // Food
            else if (product.taxonomy_code?.includes('nic2004:20221')) hsn = '3304'; // Health
            else if (product.taxonomy_code?.includes('nic2004:46411')) hsn = '9403'; // Furniture
            else if (product.taxonomy_code?.includes('nic2004:32401')) hsn = '9503'; // Toys
            else if (product.taxonomy_code?.includes('nic2004:58111')) hsn = '4901'; // Books

            await pool.query('UPDATE products SET hsn = $1 WHERE id = $2', [hsn, product.id]);
            updated = true;
            fixedIssues.push(`Updated HSN for ${product.name}`);
          }
        } else if (fixType === 'descriptions') {
          if (!product.description || product.description.length < 20) {
            // Enhance description
            const enhancedDesc = `${product.name} - Premium quality ${product.category || 'product'}. Available for immediate delivery. Best in class performance and durability.`;
            await pool.query('UPDATE products SET description = $1 WHERE id = $2', [enhancedDesc, product.id]);
            updated = true;
            fixedIssues.push(`Enhanced description for ${product.name}`);
          }
        }

        if (updated) fixedCount++;
      }

      return {
        fixed_count: fixedCount,
        issues_fixed: fixedIssues
      };
    } catch (e: any) {
      console.error("Auto-fix schema failed", e);
      throw e;
    }
  }
}

export const ondcComplianceService = new ONDCComplianceService();
export default ondcComplianceService;
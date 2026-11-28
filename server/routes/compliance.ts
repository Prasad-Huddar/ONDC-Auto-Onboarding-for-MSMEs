import { RequestHandler } from "express";
import { getPool } from "../db.js";
import { v4 as uuidv4 } from "uuid";
import { matchONDCTaxonomy, ONDC_TAXONOMY, getFlattenedTaxonomyOptions, isValidTaxonomyCode } from "../../shared/ondcTaxonomy.js";
import { taxonomyMappingService } from "../services/taxonomyMappingService.js";

// Extend Request to include userId
declare global {
  namespace Express {
    interface Request {
      userId?: string;
    }
  }
}

interface ComplianceIssue {
  id: string;
  category: 'CRITICAL' | 'WARNING' | 'INFO';
  code: string;
  title: string;
  description: string;
  solution: string;
  status: 'pending' | 'fixed' | 'ignored';
  autoFixable: boolean;
  references: string[];
}

interface ComplianceSection {
  id: string;
  title: string;
  description: string;
  status: 'pass' | 'warning' | 'fail';
  issues: ComplianceIssue[];
  score: number;
  maxScore: number;
}

/**
 * Get latest compliance check
 * GET /api/compliance/latest
 */
export const getLatestCompliance: RequestHandler = async (req, res) => {
  try {
    const userId = (req.headers['x-user-id'] as string) || "anonymous";
    const pool = getPool();
    if (!pool) {
      return res.status(503).json({ error: "Database not available" });
    }

    const result = await pool.query(
      `SELECT * FROM compliance_checks WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1`,
      [userId]
    );

    if (result.rows.length === 0) {
      return res.json(null);
    }

    // Map database snake_case to camelCase
    const row = result.rows[0];
    res.json({
      id: row.id,
      overallScore: row.overall_score,
      status: row.status,
      checksPerformed: row.checks_performed,
      results: typeof row.results === 'string' ? JSON.parse(row.results) : row.results,
      timestamp: row.created_at,
    });
  } catch (error: any) {
    console.error('Error fetching latest compliance:', error);
    res.status(500).json({ error: error.message });
  }
};

/**
 * Run full compliance check
 * GET /api/compliance/run
 */
export const runComplianceCheck: RequestHandler = async (req, res) => {
  try {
    const userId = (req.headers['x-user-id'] as string) || "anonymous";
    const pool = getPool();

    console.log('Compliance Check: Starting validation for user:', userId);

    // Query documents, products, and business profile directly from database
    let documents: any[] = [];
    let products: any[] = [];
    let businessProfileData: any = null;

    if (pool) {
      try {
        const [docsRes, prodRes, profileRes] = await Promise.all([
          pool.query(`SELECT * FROM documents WHERE user_id = $1 ORDER BY created_at DESC`, [userId]),
          pool.query(`SELECT * FROM products WHERE user_id = $1 ORDER BY created_at DESC`, [userId]),
          pool.query(`SELECT * FROM business_profiles WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 1`, [userId]),
        ]);

        documents = docsRes.rows || [];
        products = (prodRes.rows || []).map((row: any) => {
          const attrs = typeof row.attributes === 'string' ? JSON.parse(row.attributes) : (row.attributes || {});
          return {
            ...row,
            taxonomyCode: row.taxonomy_code || attrs.taxonomyCode || '',
            hsnCode: row.hsn_code || attrs.hsnCode || '',
            attributes: attrs,
          };
        });
        businessProfileData = profileRes.rows?.[0] || null;
      } catch (dbErr) {
        console.warn('Database query error during compliance check:', dbErr);
      }
    }

    console.log('Compliance Check: Loaded documents:', documents.length, 'products:', products.length);

    // Generate compliance sections
    const sections = await generateComplianceSections(userId, documents, products, businessProfileData);
    
    // Calculate overall compliance score with equal weighting (25% each section)
    const sectionScores = sections.map(section => 
      Math.round((section.score / section.maxScore) * 100)
    );
    const overallScore = sectionScores.length > 0 
      ? Math.round(sectionScores.reduce((sum, score) => sum + score, 0) / sectionScores.length)
      : 0;

    // Count issues for summary
    const totalIssues = sections.reduce((sum, section) => sum + section.issues.length, 0);
    const fixedIssues = sections.reduce((sum, section) => 
      sum + section.issues.filter(i => i.status === 'fixed').length, 0
    );
    const pendingIssues = totalIssues - fixedIssues;

    // Create compliance report in database
    let reportId: string | null = null;
    if (pool) {
      try {
        const generatedId = uuidv4();
        const reportResult = await pool.query(
          `INSERT INTO compliance_reports 
           (id, business_id, user_id, score, status, issues_count, fixed_issues_count, pending_issues_count, report_data)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
           RETURNING id`,
          [
            generatedId,
            `business-${userId}`,
            userId,
            overallScore,
            overallScore >= 80 ? 'passed' : overallScore >= 60 ? 'warning' : 'failed',
            totalIssues,
            fixedIssues,
            pendingIssues,
            JSON.stringify({
              sections: sections.map(s => ({
                id: s.id,
                title: s.title,
                score: s.score,
                maxScore: s.maxScore,
                issues: s.issues.length
              })),
              generatedAt: new Date().toISOString()
            })
          ]
        );
        
        reportId = reportResult.rows[0].id;

        // Insert section scores
        for (const section of sections) {
          await pool.query(
            `INSERT INTO compliance_section_scores 
             (report_id, section_id, section_name, score, max_score, issues_count, description)
             VALUES ($1, $2, $3, $4, $5, $6, $7)`,
            [
              reportId,
              section.id,
              section.title,
              section.score,
              section.maxScore,
              section.issues.length,
              section.description
            ]
          );

          // Insert issues
          for (const issue of section.issues) {
            await pool.query(
              `INSERT INTO compliance_issues 
               (report_id, section, item_name, issue_code, issue_title, issue_description, 
                severity, status, solution, auto_fixable, references_list)
               VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
              [
                reportId,
                section.id,
                issue.title,
                issue.code,
                issue.title,
                issue.description,
                issue.category,
                issue.status,
                issue.solution,
                issue.autoFixable,
                JSON.stringify(issue.references)
              ]
            );
          }
        }
        
        // Populate the legacy compliance_checks table used by BPP Config
        try {
          const { ondcComplianceService } = await import('../services/ondcComplianceService.js');
          await ondcComplianceService.performComplianceCheck(userId);
          console.log('Compliance Check: Legacy compliance_checks table updated.');
        } catch (legacyErr) {
          console.warn('Compliance Check: Could not update legacy compliance_checks table:', legacyErr);
        }
        
      } catch (dbError) {
        console.warn('Failed to save compliance report to database:', dbError);
      }
    }

    res.json({
      success: true,
      overallScore,
      sections,
      reportId,
      status: overallScore >= 80 ? 'READY_FOR_PRODUCTION' :
             overallScore >= 60 ? 'NEEDS_ATTENTION' : 'CRITICAL_ISSUES_FOUND',
      message: `Compliance check completed. Overall score: ${overallScore}%`,
      summary: {
        overallComplianceScore: overallScore,
        fixedIssuesCount: fixedIssues,
        pendingIssuesCount: pendingIssues,
        totalComplianceSections: sections.length
      }
    });

  } catch (error: any) {
    console.error('Compliance check error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
};

/**
 * Get compliance report
 * GET /api/compliance/report/:reportId
 */
export const getComplianceReport: RequestHandler = async (req, res) => {
  try {
    const { reportId } = req.params;
    const pool = getPool();

    if (!pool) {
      return res.status(503).json({
        success: false,
        error: "Database not available"
      });
    }

    // Get report
    const reportResult = await pool.query(
      `SELECT * FROM compliance_reports WHERE id = $1`,
      [reportId]
    );

    if (reportResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: "Report not found"
      });
    }

    const report = reportResult.rows[0];

    // Get section scores
    const sectionsResult = await pool.query(
      `SELECT * FROM compliance_section_scores WHERE report_id = $1 ORDER BY section_name`,
      [reportId]
    );

    // Get issues
    const issuesResult = await pool.query(
      `SELECT * FROM compliance_issues WHERE report_id = $1 ORDER BY severity, created_at`,
      [reportId]
    );

    res.json({
      success: true,
      report: {
        id: report.id,
        businessId: report.business_id,
        userId: report.user_id,
        score: report.score,
        status: report.status,
        issuesCount: report.issues_count,
        fixedIssuesCount: report.fixed_issues_count,
        pendingIssuesCount: report.pending_issues_count,
        generatedAt: report.generated_at,
        sections: sectionsResult.rows,
        issues: issuesResult.rows
      }
    });

  } catch (error: any) {
    console.error('Get compliance report error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
};

/**
 * Get section details
 * GET /api/compliance/section/:sectionId
 */
export const getSectionDetails: RequestHandler = async (req, res) => {
  try {
    const { sectionId } = req.params;
    const { reportId } = req.query;
    const pool = getPool();

    if (!pool) {
      return res.status(503).json({
        success: false,
        error: "Database not available"
      });
    }

    // Get issues for this section
    const issuesResult = await pool.query(
      `SELECT * FROM compliance_issues 
       WHERE report_id = $1 AND section = $2 
       ORDER BY severity, created_at`,
      [reportId, sectionId]
    );

    res.json({
      success: true,
      sectionId,
      issues: issuesResult.rows
    });

  } catch (error: any) {
    console.error('Get section details error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
};

/**
 * Generate compliance sections (same logic as frontend)
 */
async function generateComplianceSections(
  userId: string,
  documents: any[],
  products: any[],
  preloadedProfile?: any
): Promise<ComplianceSection[]> {
  const sections: ComplianceSection[] = [];

  // 1. Business Document Validation
  const documentIssues: ComplianceIssue[] = [];
  let documentScore = 100;

  // Use preloaded profile or query directly
  let businessProfileData: any = preloadedProfile || null;
  if (!businessProfileData) {
    const pool = getPool();
    if (pool) {
      try {
        const profileResult = await pool.query(
          `SELECT * FROM business_profiles WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 1`,
          [userId]
        );
        businessProfileData = profileResult.rows?.[0] || null;
      } catch (e) {
        console.warn('Failed to query business profile:', e);
      }
    }
  }

  if (documents.length === 0 && !businessProfileData) {
    documentIssues.push({
      id: 'doc001',
      category: 'CRITICAL',
      code: 'DOC001',
      title: 'No Business Documents Found',
      description: 'No business documents have been uploaded and processed',
      solution: 'Upload required business documents (GST, PAN, FSSAI, etc.)',
      status: 'pending',
      autoFixable: false,
      references: ['ONDC Document Requirements']
    });
    documentScore = 0;
  } else {
    // Collect all extracted fields from documents
    const allExtractedFields: Record<string, string> = {};

    for (const doc of documents) {
      let fields: any[] = [];
      try {
        if (typeof doc.extracted_fields === 'string') {
          fields = JSON.parse(doc.extracted_fields);
        } else if (Array.isArray(doc.extracted_fields)) {
          fields = doc.extracted_fields;
        }
      } catch (e) {
        console.warn('Failed to parse extracted_fields:', e);
      }

      for (const field of fields) {
        if (field.key && field.value) {
          allExtractedFields[field.key.toLowerCase()] = field.value;
        }
      }
    }

    // Check for GST present (from documents or business profile)
    const hasGSTIN = allExtractedFields['gstin'] ||
      allExtractedFields['gstnumber'] ||
      allExtractedFields['gst_number'] ||
      allExtractedFields['gst'] ||
      businessProfileData?.gstin;

    if (!hasGSTIN) {
      documentIssues.push({
        id: 'doc-gstin',
        category: 'CRITICAL',
        code: 'DOC002',
        title: 'Missing GST in Documents',
        description: 'No GST (Goods and Services Tax) was found in your uploaded documents',
        solution: 'Upload a document containing your GST or ensure the PDF text is readable',
        status: 'pending',
        autoFixable: false,
        references: ['ONDC Document Requirements']
      });
      documentScore -= 25;
    }

    // Check for Business name present (from documents OR business profile)
    const hasBusinessName = allExtractedFields['businessname'] ||
      allExtractedFields['business_name'] ||
      allExtractedFields['legalname'] ||
      allExtractedFields['legal_name'] ||
      allExtractedFields['enterprisename'] ||
      businessProfileData?.business_name ||
      businessProfileData?.legal_name;

    if (!hasBusinessName) {
      documentIssues.push({
        id: 'doc-businessname',
        category: 'CRITICAL',
        code: 'DOC003',
        title: 'Missing Business Name in Documents',
        description: 'No business name was found in your uploaded documents',
        solution: 'Upload a document containing your business/legal name',
        status: 'pending',
        autoFixable: false,
        references: ['ONDC Business Requirements']
      });
      documentScore -= 25;
    }

    // Check for Address present (from documents OR business profile)
    const hasAddress = allExtractedFields['address'] ||
      allExtractedFields['business_address'] ||
      allExtractedFields['registeredaddress'] ||
      businessProfileData?.registered_address ||
      businessProfileData?.address;

    if (!hasAddress) {
      documentIssues.push({
        id: 'doc-address',
        category: 'WARNING',
        code: 'DOC004',
        title: 'Missing Business Address in Documents',
        description: 'No business address was found in your uploaded documents',
        solution: 'Upload a document containing your complete business address',
        status: 'pending',
        autoFixable: false,
        references: ['ONDC Business Requirements']
      });
      documentScore -= 25;
    }

    // Check for Bank details present (from documents OR business profile)
    const hasBankDetails = allExtractedFields['bankaccount'] ||
      allExtractedFields['bank_account'] ||
      allExtractedFields['accountnumber'] ||
      allExtractedFields['account_number'] ||
      allExtractedFields['ifsc'] ||
      allExtractedFields['ifsc_code'] ||
      allExtractedFields['bank_ifsc'] ||
      allExtractedFields['bankname'] ||
      allExtractedFields['bank_name'] ||
      businessProfileData?.bank_account_number ||
      businessProfileData?.bank_name ||
      businessProfileData?.bank_ifsc ||
      businessProfileData?.ifsc_code;

    if (!hasBankDetails) {
      documentIssues.push({
        id: 'doc-bank',
        category: 'WARNING',
        code: 'DOC005',
        title: 'Missing Bank Details in Documents',
        description: 'No bank account details were found in your uploaded documents',
        solution: 'Upload a document containing your bank account information',
        status: 'pending',
        autoFixable: false,
        references: ['ONDC Financial Requirements']
      });
      documentScore -= 25;
    }
  }

  sections.push({
    id: 'business_documents',
    title: 'Business Document Validation',
    description: 'Check GST present, Business name present, Address present, Bank details present',
    status: documentIssues.length > 0 ? 'fail' : 'pass',
    score: Math.max(0, documentScore),
    maxScore: 100,
    issues: documentIssues
  });

  // 2. Product Catalog Validation
  const catalogIssues: ComplianceIssue[] = [];
  let catalogScore = 100;

  if (products.length === 0) {
    catalogIssues.push({
      id: 'cat001',
      category: 'CRITICAL',
      code: 'CAT001',
      title: 'No Products in Catalog',
      description: 'No products have been added to your catalog',
      solution: 'Generate or upload products to your catalog',
      status: 'pending',
      autoFixable: false,
      references: ['ONDC Product Catalog Requirements']
    });
    catalogScore = 0;
  } else {
    let productsMissingName = 0;
    let productsMissingPrice = 0;
    let productsMissingCategory = 0;
    let productsMissingDescription = 0;

    for (const product of products) {
      if (!product.name || product.name.trim().length === 0) {
        productsMissingName++;
      }
      if (!product.price || product.price <= 0) {
        productsMissingPrice++;
      }
      if (!product.category || product.category.trim().length === 0) {
        productsMissingCategory++;
      }
      if (!product.description || product.description.trim().length === 0) {
        productsMissingDescription++;
      }
    }

    if (productsMissingName > 0) {
      catalogIssues.push({
        id: 'cat002',
        category: 'CRITICAL',
        code: 'CAT002',
        title: 'Products Missing Names',
        description: `${productsMissingName} products are missing valid names`,
        solution: 'Ensure all products have valid names',
        status: 'pending',
        autoFixable: false,
        references: ['ONDC Product Requirements']
      });
      catalogScore -= 25;
    }

    if (productsMissingPrice > 0) {
      catalogIssues.push({
        id: 'cat003',
        category: 'CRITICAL',
        code: 'CAT003',
        title: 'Products with Invalid Prices',
        description: `${productsMissingPrice} products have missing or invalid prices (must be > 0)`,
        solution: 'Set valid prices for all products (greater than zero)',
        status: 'pending',
        autoFixable: false,
        references: ['ONDC Pricing Requirements']
      });
      catalogScore -= 25;
    }

    if (productsMissingCategory > 0) {
      catalogIssues.push({
        id: 'cat004',
        category: 'CRITICAL',
        code: 'CAT004',
        title: 'Products Missing Categories',
        description: `${productsMissingCategory} products are missing category assignments`,
        solution: 'Assign appropriate categories to all products',
        status: 'pending',
        autoFixable: false,
        references: ['ONDC Category Requirements']
      });
      catalogScore -= 25;
    }

    if (productsMissingDescription > 0) {
      catalogIssues.push({
        id: 'cat005',
        category: 'WARNING',
        code: 'CAT005',
        title: 'Products Missing Descriptions',
        description: `${productsMissingDescription} products are missing descriptions`,
        solution: 'Add descriptions to improve product discoverability',
        status: 'pending',
        autoFixable: true,
        references: ['Product Description Best Practices']
      });
      catalogScore -= 25;
    }
  }

  sections.push({
    id: 'product_catalog',
    title: 'Product Catalog Validation',
    description: 'Check each product: Product name exists, Price > 0, Category assigned, Description present',
    status: catalogIssues.length > 0 ? 'fail' : 'pass',
    score: Math.max(0, catalogScore),
    maxScore: 100,
    issues: catalogIssues
  });

  // 3. Taxonomy Mapping Validation
  const taxonomyIssues: ComplianceIssue[] = [];
  let taxonomyScore = 100;

  const productsWithValidTaxonomy = products.filter((product: any) =>
    product.taxonomyCode && product.taxonomyCode.startsWith('nic2004:')
  );
  const unmappedProducts = products.filter((product: any) =>
    !product.taxonomyCode || !product.taxonomyCode.startsWith('nic2004:')
  );

  if (products.length > 0) {
    if (unmappedProducts.length > 0) {
      taxonomyIssues.push({
        id: 'tax001',
        category: 'CRITICAL',
        code: 'TAX001',
        title: 'Unmapped Products Found',
        description: `${unmappedProducts.length} out of ${products.length} products are missing ONDC taxonomy codes`,
        solution: 'Map all products to appropriate ONDC taxonomy codes in the Taxonomy Mapping section',
        status: 'pending',
        autoFixable: true,
        references: ['ONDC Taxonomy Guidelines']
      });
      taxonomyScore = Math.round((productsWithValidTaxonomy.length / products.length) * 100);
    }
  } else {
    taxonomyScore = 0;
  }

  sections.push({
    id: 'taxonomy_mapping',
    title: 'Taxonomy Mapping Validation',
    description: 'Check ONDC category assigned, Taxonomy code present, No unmapped products',
    status: taxonomyIssues.length > 0 ? 'fail' : 'pass',
    score: taxonomyScore,
    maxScore: 100,
    issues: taxonomyIssues
  });

  // 4. ONDC Schema Validation
  const schemaIssues: ComplianceIssue[] = [];
  let schemaScore = 100;

  for (const product of products) {
    if (!product.taxonomyCode || !product.taxonomyCode.startsWith('nic2004:')) {
      schemaIssues.push({
        id: `sch001-${product.id}`,
        category: 'CRITICAL',
        code: 'SCH001',
        title: `Product Missing Taxonomy Code: ${(product.name || 'Unknown').substring(0, 30)}`,
        description: `Product ${product.name || 'Unknown'} is missing a valid ONDC taxonomy code`,
        solution: 'Assign an appropriate ONDC taxonomy code to the product',
        status: 'pending',
        autoFixable: true,
        references: ['ONDC Taxonomy Standards']
      });
      schemaScore -= 25;
    }

    if (product.currency && product.currency !== 'INR') {
      schemaIssues.push({
        id: `sch003-${product.id}`,
        category: 'WARNING',
        code: 'SCH003',
        title: `Non-INR Currency Detected: ${(product.name || 'Unknown').substring(0, 30)}`,
        description: `Product ${product.name || 'Unknown'} uses currency ${product.currency} instead of INR`,
        solution: 'Use INR (Indian Rupees) as the currency for ONDC compliance',
        status: 'pending',
        autoFixable: true,
        references: ['ONDC Currency Requirements']
      });
      schemaScore -= 10;
    }
  }

  sections.push({
    id: 'ondc_schema',
    title: 'ONDC Schema Validation',
    description: 'Check Required fields exist, JSON structure valid, Correct domain mapping, Valid currency and units',
    status: schemaIssues.length > 0 ? 'fail' : 'pass',
    score: Math.max(0, schemaScore),
    maxScore: 100,
    issues: schemaIssues
  });

  return sections;
}

function buildRealisticDescription(product: any): string {
  const name = (product.name || "Retail Product").trim();
  const category = (product.category || "Retail").trim();
  const attrs = typeof product.attributes === 'string'
    ? (() => { try { return JSON.parse(product.attributes); } catch { return {}; } })()
    : (product.attributes || {});
  const color = attrs.color || (Array.isArray(attrs.colorNames) ? attrs.colorNames[0] : "") || "";
  const brand = product.brand || attrs.brand || "";
  const unit = product.unit || attrs.unit || "piece";
  const match = matchONDCTaxonomy({
    name,
    category,
    description: product.description || "",
    tags: Array.isArray(product.tags) ? product.tags : undefined,
    detectedObjects: Array.isArray(attrs.detectedObjects) ? attrs.detectedObjects : undefined,
  });

  const parts: string[] = [];
  if (brand) parts.push(brand);
  if (color && !name.toLowerCase().includes(String(color).toLowerCase())) {
    parts.push(`${color}`);
  }
  parts.push(name);
  const lead = parts.join(" ");
  return `${lead} in ${match.category} (${match.subcategory}). Classified under ONDC ${match.ondcDomain} (${match.taxonomyCode}, HSN ${match.hsnCode}). Standard ${unit} retail pack ready for ONDC seller catalog fulfillment.`;
}

async function saveMappingRow(
  pool: any,
  userId: string,
  productId: string,
  merchantCategory: string,
  match: {
    taxonomyCode: string;
    ondcDomain: string;
    category: string;
    subcategory: string;
    confidence: number;
    reasoning?: string;
    suggestedAttributes?: string[];
    alternatives?: any[];
  }
) {
  await pool.query(
    `INSERT INTO taxonomy_mappings (
      id, user_id, product_id, original_category,
      ondc_category_id, ondc_category_name, taxonomy_code,
      confidence, mapping_reason, suggested_attributes, alternatives,
      created_at, updated_at
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,NOW(),NOW())
    ON CONFLICT (user_id, product_id) DO UPDATE SET
      original_category = EXCLUDED.original_category,
      ondc_category_id = EXCLUDED.ondc_category_id,
      ondc_category_name = EXCLUDED.ondc_category_name,
      taxonomy_code = EXCLUDED.taxonomy_code,
      confidence = EXCLUDED.confidence,
      mapping_reason = EXCLUDED.mapping_reason,
      suggested_attributes = EXCLUDED.suggested_attributes,
      alternatives = EXCLUDED.alternatives,
      updated_at = NOW()`,
    [
      uuidv4(),
      userId,
      String(productId),
      merchantCategory || match.category,
      match.ondcDomain,
      `${match.category} - ${match.subcategory}`,
      match.taxonomyCode,
      match.confidence,
      match.reasoning || '',
      JSON.stringify(match.suggestedAttributes || []),
      JSON.stringify(match.alternatives || []),
    ]
  );
}

async function mapAndPersistProductTaxonomy(
  pool: any,
  userId: string,
  product: any,
  businessContext?: any
) {
  const attrs = typeof product.attributes === 'string'
    ? (() => { try { return JSON.parse(product.attributes); } catch { return {}; } })()
    : (product.attributes || {});

  const result = matchONDCTaxonomy({
    name: product.name || "",
    category: product.category || attrs.category || businessContext?.category || "",
    subcategory: product.subcategory || attrs.subcategory || "",
    description: product.description || "",
    tags: Array.isArray(product.tags) ? product.tags : undefined,
    detectedObjects: attrs.detectedObjects,
  });

  if (pool && product.id) {
    const existingMeta = typeof product.metadata === 'string'
      ? (() => { try { return JSON.parse(product.metadata); } catch { return {}; } })()
      : (product.metadata || {});

    const updatedAttrs = {
      ...(existingMeta.attributes || {}),
      ...attrs,
      ondcDomain: result.ondcDomain,
      subcategory: result.subcategory,
      hsnCode: product.hsn_code || product.hsnCode || result.hsnCode,
      gstRate: result.gstRate,
      taxonomyConfidence: result.confidence,
      taxonomyReasoning: result.reasoning,
    };

    const updatedMeta = {
      ...existingMeta,
      attributes: updatedAttrs,
      ai_analysis: {
        ...(existingMeta.ai_analysis || {}),
        confidence: result.confidence,
      },
    };

    await pool.query(
      `UPDATE products
       SET taxonomy_code = $1,
           hsn = COALESCE(NULLIF(hsn, ''), $2),
           category = COALESCE(NULLIF($3, ''), category),
           subcategory = $4,
           metadata = $5,
           updated_at = CURRENT_TIMESTAMP
       WHERE id::text = $6 AND user_id = $7`,
      [
        result.taxonomyCode,
        result.hsnCode,
        result.category,
        result.subcategory || "",
        JSON.stringify(updatedMeta),
        String(product.id),
        userId,
      ]
    ).catch((e: any) => console.warn("Failed updating product taxonomy:", e.message));

    await saveMappingRow(pool, userId, String(product.id), product.category || result.category, result)
      .catch((e: any) => console.warn("Failed saving taxonomy mapping:", e.message));
  }

  return {
    ...result,
    ondcTaxonomyCode: result.taxonomyCode,
  };
}

/**
 * Auto-map single product OR bulk map all user products
 * POST /api/compliance/taxonomy/auto-map
 */
export const autoMapTaxonomyRoute: RequestHandler = async (req, res) => {
  try {
    const userId = (req.headers['x-user-id'] as string) || "anonymous";
    const { productData, businessContext } = req.body || {};

    // Single product auto-mapping (called by TaxonomyMapping.tsx)
    if (productData && (productData.name || productData.category || productData.description)) {
      const mapping = matchONDCTaxonomy({
        name: productData.name || "",
        category: productData.category || businessContext?.category || "",
        subcategory: productData.subcategory || "",
        description: productData.description || "",
        tags: Array.isArray(productData.tags) ? productData.tags : undefined,
        detectedObjects: productData.attributes?.detectedObjects,
      });

      const pool = getPool();
      if (pool && productData.id) {
        await mapAndPersistProductTaxonomy(pool, userId, { ...productData }, businessContext);
      }

      return res.json({
        success: true,
        mapping: {
          ...mapping,
          ondcTaxonomyCode: mapping.taxonomyCode,
        },
      });
    }

    // Bulk mapping fallback (called by ComplianceCheck.tsx with empty body)
    const pool = getPool();
    if (!pool) {
      return res.status(503).json({ success: false, error: "Database not available" });
    }

    const prodRes = await pool.query(
      `SELECT * FROM products WHERE user_id = $1 ORDER BY created_at DESC`,
      [userId]
    );

    const mappedResults: any[] = [];
    for (const row of prodRes.rows) {
      const mapping = await mapAndPersistProductTaxonomy(pool, userId, row, businessContext);
      mappedResults.push({
        productId: row.id,
        productName: row.name,
        ...mapping,
      });
    }

    res.json({
      success: true,
      mappedCount: mappedResults.length,
      mappings: mappedResults,
      message: `Auto-mapped ${mappedResults.length} products to ONDC NIC-2004 taxonomy`,
    });
  } catch (error: any) {
    console.error("autoMapTaxonomyRoute error:", error);
    res.status(500).json({ success: false, error: error.message });
  }
};

/**
 * Bulk auto-map all user products
 * POST /api/compliance/taxonomy/auto-map-all
 */
export const autoMapAllTaxonomyRoute: RequestHandler = async (req, res) => {
  try {
    const userId = (req.headers['x-user-id'] as string) || "anonymous";
    const pool = getPool();
    if (!pool) {
      return res.status(503).json({ success: false, error: "Database not available" });
    }

    const prodRes = await pool.query(
      `SELECT * FROM products WHERE user_id = $1 ORDER BY created_at DESC`,
      [userId]
    );

    const mappings: any[] = [];
    for (const row of prodRes.rows) {
      const mapping = await mapAndPersistProductTaxonomy(pool, userId, row, req.body?.businessContext);
      mappings.push({ productId: row.id, productName: row.name, ...mapping });
    }

    res.json({
      success: true,
      mappedCount: mappings.length,
      mappings,
      message: `Mapped ${mappings.length} products to ONDC taxonomy codes`,
    });
  } catch (error: any) {
    console.error("autoMapAllTaxonomyRoute error:", error);
    res.status(500).json({ success: false, error: error.message });
  }
};

/**
 * Save manual or AI taxonomy mapping for a product
 * POST /api/compliance/taxonomy/save
 */
export const saveTaxonomyMappingRoute: RequestHandler = async (req, res) => {
  try {
    const userId = (req.headers['x-user-id'] as string) || "anonymous";
    const { productId, mapping } = req.body || {};

    if (!productId || !mapping?.ondcTaxonomyCode) {
      return res.status(400).json({
        success: false,
        error: "productId and mapping.ondcTaxonomyCode are required",
      });
    }

    const pool = getPool();
    if (!pool) {
      return res.status(503).json({ success: false, error: "Database not available" });
    }

    const prodRes = await pool.query(
      `SELECT * FROM products WHERE id::text = $1 AND user_id = $2 LIMIT 1`,
      [String(productId), userId]
    );
    const prodRow = prodRes.rows?.[0];
    const existingMeta = prodRow?.metadata
      ? (typeof prodRow.metadata === 'string' ? JSON.parse(prodRow.metadata) : prodRow.metadata)
      : {};

    const updatedAttrs = {
      ...(existingMeta.attributes || {}),
      ondcDomain: mapping.ondcDomain || existingMeta.attributes?.ondcDomain || "ONDC:RET12",
      subcategory: mapping.subcategory || existingMeta.attributes?.subcategory || "",
      hsnCode: mapping.hsnCode || existingMeta.attributes?.hsnCode || "",
      taxonomyConfidence: mapping.confidence ?? 1.0,
    };

    const updatedMeta = {
      ...existingMeta,
      attributes: updatedAttrs,
      ai_analysis: {
        ...(existingMeta.ai_analysis || {}),
        confidence: mapping.confidence ?? 1.0,
      },
    };

    await pool.query(
      `UPDATE products
       SET taxonomy_code = $1,
           category = COALESCE(NULLIF($2, ''), category),
           subcategory = COALESCE(NULLIF($3, ''), subcategory),
           hsn = COALESCE(NULLIF($4, ''), hsn),
           metadata = $5,
           updated_at = CURRENT_TIMESTAMP
       WHERE id::text = $6 AND user_id = $7`,
      [
        mapping.ondcTaxonomyCode,
        mapping.category || "",
        mapping.subcategory || "",
        mapping.hsnCode || "",
        JSON.stringify(updatedMeta),
        String(productId),
        userId,
      ]
    );

    await saveMappingRow(pool, userId, String(productId), mapping.merchantCategory || mapping.category || "General", {
      taxonomyCode: mapping.ondcTaxonomyCode,
      ondcDomain: updatedAttrs.ondcDomain,
      category: mapping.category || "General",
      subcategory: mapping.subcategory || "",
      confidence: Number(mapping.confidence ?? 1.0),
      reasoning: `Saved via ${mapping.mappingSource || "manual"}`,
    });

    res.json({
      success: true,
      mapping: {
        productId,
        ondcTaxonomyCode: mapping.ondcTaxonomyCode,
        category: mapping.category,
        subcategory: mapping.subcategory,
        ondcDomain: updatedAttrs.ondcDomain,
        confidence: Number(mapping.confidence ?? 1.0),
      },
    });
  } catch (error: any) {
    console.error("saveTaxonomyMappingRoute error:", error);
    res.status(500).json({ success: false, error: error.message });
  }
};

/**
 * Validate taxonomy completeness for user products
 * GET /api/compliance/taxonomy/validate-completeness
 */
export const validateTaxonomyCompletenessRoute: RequestHandler = async (req, res) => {
  try {
    const userId = (req.headers['x-user-id'] as string) || "anonymous";
    const pool = getPool();
    if (!pool) {
      return res.status(503).json({ success: false, error: "Database not available" });
    }

    const prodRes = await pool.query(
      `SELECT id, name, category, taxonomy_code, hsn FROM products WHERE user_id = $1`,
      [userId]
    );
    const products = prodRes.rows || [];
    const total = products.length;
    const issues: any[] = [];
    let mapped = 0;

    for (const p of products) {
      const code = p.taxonomy_code || "";
      if (code.startsWith("nic2004:") && isValidTaxonomyCode(code)) {
        mapped++;
      } else {
        issues.push({
          productId: p.id,
          productName: p.name,
          reason: !code ? "Missing NIC-2004 taxonomy code" : `Unrecognized taxonomy code: ${code}`,
        });
      }
    }

    const pending = total - mapped;
    const score = total > 0 ? Math.round((mapped / total) * 100) : 0;

    res.json({
      success: true,
      validation: {
        total,
        mapped,
        pending,
        score,
        isComplete: total > 0 && pending === 0,
        issues,
      },
    });
  } catch (error: any) {
    console.error("validateTaxonomyCompletenessRoute error:", error);
    res.status(500).json({ success: false, error: error.message });
  }
};

/**
 * Get saved taxonomy mappings for a user
 * GET /api/taxonomy/mappings
 */
export const getTaxonomyMappingsRoute: RequestHandler = async (req, res) => {
  try {
    const userId = (req.headers['x-user-id'] as string) || "anonymous";
    const mappings = await taxonomyMappingService.getProductsWithMappings(userId);
    res.json(mappings);
  } catch (error: any) {
    console.error("getTaxonomyMappingsRoute error:", error);
    res.status(500).json({ success: false, error: error.message });
  }
};

/**
 * Get full ONDC NIC-2004 taxonomy tree + flat options
 * GET /api/taxonomy/tree
 */
export const getTaxonomyTreeRoute: RequestHandler = async (_req, res) => {
  res.json({
    success: true,
    tree: ONDC_TAXONOMY,
    options: getFlattenedTaxonomyOptions(),
  });
};

/**
 * Auto-fix schema & catalog compliance issues
 * POST /api/compliance/schema/auto-fix
 */
export const autoFixSchemaRoute: RequestHandler = async (req, res) => {
  try {
    const userId = (req.headers['x-user-id'] as string) || "anonymous";
    const fixType = req.body?.fixType || "all";
    const pool = getPool();
    if (!pool) {
      return res.status(503).json({ success: false, error: "Database not available" });
    }

    const prodRes = await pool.query(`SELECT * FROM products WHERE user_id = $1`, [userId]);
    let fixedCount = 0;

    for (const p of prodRes.rows) {
      let changed = false;
      let nextDesc = p.description || "";
      let nextHsn = p.hsn || "";
      let nextTax = p.taxonomy_code || "";
      let nextCurrency = p.currency || "INR";

      if ((fixType === "descriptions" || fixType === "all") && nextDesc.trim().length < 25) {
        nextDesc = buildRealisticDescription(p);
        changed = true;
      }

      if ((fixType === "hsn_codes" || fixType === "all") && (!nextHsn || !/^\d{4,8}$/.test(nextHsn))) {
        const match = matchONDCTaxonomy({ name: p.name, category: p.category, description: nextDesc });
        nextHsn = match.hsnCode;
        changed = true;
      }

      if ((fixType === "taxonomy" || fixType === "all") && (!nextTax || !nextTax.startsWith("nic2004:"))) {
        const match = matchONDCTaxonomy({ name: p.name, category: p.category, description: nextDesc });
        nextTax = match.taxonomyCode;
        changed = true;
      }

      if ((fixType === "currency" || fixType === "all") && nextCurrency !== "INR") {
        nextCurrency = "INR";
        changed = true;
      }

      if (changed) {
        await pool.query(
          `UPDATE products
           SET description = $1, hsn = $2, taxonomy_code = $3, currency = $4, updated_at = CURRENT_TIMESTAMP
           WHERE id = $5 AND user_id = $6`,
          [nextDesc, nextHsn, nextTax, nextCurrency, p.id, userId]
        );
        fixedCount++;
      }
    }

    res.json({
      success: true,
      fixType,
      fixed_count: fixedCount,
      issues_fixed: fixedCount,
      message: `Fixed ${fixedCount} product compliance issues (${fixType})`,
    });
  } catch (error: any) {
    console.error("autoFixSchemaRoute error:", error);
    res.status(500).json({ success: false, error: error.message });
  }
};

/**
 * Dedicated endpoint to enhance missing/short product descriptions
 * POST /api/compliance/fix-descriptions
 */
export const fixDescriptionsRoute: RequestHandler = async (req, res) => {
  req.body = { ...(req.body || {}), fixType: "descriptions" };
  return autoFixSchemaRoute(req, res, () => {});
};
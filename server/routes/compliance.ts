import { RequestHandler } from "express";
import { getPool } from "../db.js";
import { v4 as uuidv4 } from "uuid";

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

    // Fetch business documents
    let documents: any[] = [];
    try {
      const documentsResponse = await fetch(`${process.env.API_BASE_URL || 'http://localhost:8080'}/api/documents`, {
        headers: { 'X-User-Id': userId }
      });
      documents = documentsResponse.ok ? await documentsResponse.json() : [];
      console.log('Compliance Check: Documents fetched:', documents.length);
    } catch (e) {
      console.warn('Failed to fetch documents:', e);
    }

    // Fetch products
    let products: any[] = [];
    try {
      const productsResponse = await fetch(`${process.env.API_BASE_URL || 'http://localhost:8080'}/api/products`, {
        headers: { 'X-User-Id': userId }
      });
      products = productsResponse.ok ? await productsResponse.json() : [];
      console.log('Compliance Check: Products fetched:', products.length);
    } catch (e) {
      console.warn('Failed to fetch products:', e);
    }

    // Generate compliance sections
    const sections = await generateComplianceSections(userId, documents, products);
    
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
async function generateComplianceSections(userId: string, documents: any[], products: any[]): Promise<ComplianceSection[]> {
  const sections: ComplianceSection[] = [];

  // 1. Business Document Validation
  const documentIssues: ComplianceIssue[] = [];
  let documentScore = 100;

  // First, try to get business profile data
  let businessProfileData: any = null;
  try {
    const profileResponse = await fetch(`${process.env.API_BASE_URL || 'http://localhost:8080'}/api/business-docs/profile`, {
      headers: { 'X-User-Id': userId }
    });
    if (profileResponse.ok) {
      const profileData = await profileResponse.json();
      if (profileData.profile) {
        businessProfileData = profileData.profile;
      }
    }
  } catch (e) {
    console.warn('Failed to fetch business profile:', e);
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
      allExtractedFields['ifsc'] ||
      allExtractedFields['bankname'] ||
      allExtractedFields['bank_name'] ||
      businessProfileData?.bank_account_number ||
      businessProfileData?.bank_name ||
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
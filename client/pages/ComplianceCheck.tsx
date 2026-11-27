import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Shield,
  CheckCircle,
  AlertTriangle,
  AlertCircle,
  RefreshCw,
  Download,
  FileText,
  ArrowRight,
  Zap,
  Target,
  Settings,
  Code,
  Database,
  CheckCircle2,
  XCircle,
  X,
  XCircle as XIcon
} from 'lucide-react';
import { toast } from 'sonner';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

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

// Real workflow validation logic - Fetch and validate data from all sources
const generateComplianceSections = async (userId: string): Promise<ComplianceSection[]> => {
  const sections: ComplianceSection[] = [];

  const authHeaders = {
    'X-User-Id': userId || 'anonymous',
    'Content-Type': 'application/json',
  };

  try {
    console.log('Compliance Check: Starting validation for user:', userId);

    // Fetch business documents
    let documents: any[] = [];
    try {
      const documentsResponse = await fetch('/api/documents', { headers: authHeaders });
      documents = documentsResponse.ok ? await documentsResponse.json() : [];
      console.log('Compliance Check: Documents fetched:', documents.length);
    } catch (e) {
      console.warn('Failed to fetch documents:', e);
    }

    // Fetch products
    let products: any[] = [];
    try {
      const productsResponse = await fetch('/api/products', { headers: authHeaders });
      products = productsResponse.ok ? await productsResponse.json() : [];
      console.log('Compliance Check: Products fetched:', products.length);
    } catch (e) {
      console.warn('Failed to fetch products:', e);
    }

    // 1. Business Document Validation - Check EXTRACTED FIELDS not document types
    const documentIssues: ComplianceIssue[] = [];
    let documentScore = 100;

    if (documents.length === 0) {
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
      // Check for required EXTRACTED FIELDS across all documents
      // This validates based on what was actually extracted, not document type
      const allExtractedFields: Record<string, string> = {};

      for (const doc of documents) {
        // Parse extracted_fields from document (may be JSON string or array)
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

        // Collect all extracted field keys and values
        for (const field of fields) {
          if (field.key && field.value) {
            allExtractedFields[field.key.toLowerCase()] = field.value;
          }
        }
      }

      console.log('Compliance Check: All extracted fields:', Object.keys(allExtractedFields));

      // Check for GST present
      const hasGSTIN = allExtractedFields['gstin'] ||
        allExtractedFields['gstnumber'] ||
        allExtractedFields['gst_number'] ||
        allExtractedFields['gst'];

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

      // Check for Business name present
      const hasBusinessName = allExtractedFields['businessname'] ||
        allExtractedFields['business_name'] ||
        allExtractedFields['legalname'] ||
        allExtractedFields['legal_name'] ||
        allExtractedFields['enterprisename'];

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

      // Check for Address present
      const hasAddress = allExtractedFields['address'] ||
        allExtractedFields['business_address'] ||
        allExtractedFields['registeredaddress'];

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

      // Check for Bank details present
      const hasBankDetails = allExtractedFields['bankaccount'] ||
        allExtractedFields['bank_account'] ||
        allExtractedFields['accountnumber'] ||
        allExtractedFields['ifsc'];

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

      // If we have all required fields, that's a success!
      if (hasGSTIN && hasBusinessName) {
        console.log('Compliance Check: Found all required business document fields!');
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

    // 2. Product Catalog Validation - Check each product for required fields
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
      // Check for required product fields - Product name exists, Price > 0, Category assigned, Description present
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

    // 3. Taxonomy Mapping Validation - Check ONDC category assigned, Taxonomy code present, No unmapped products
    const taxonomyIssues: ComplianceIssue[] = [];
    let taxonomyScore = 100;

    // Check products for valid taxonomy codes (any code starting with 'nic2004:' is valid)
    const productsWithValidTaxonomy = products.filter((product: any) =>
      product.taxonomyCode && product.taxonomyCode.startsWith('nic2004:')
    );
    const unmappedProducts = products.filter((product: any) =>
      !product.taxonomyCode || !product.taxonomyCode.startsWith('nic2004:')
    );

    console.log('Compliance Check: Products with valid taxonomy:', productsWithValidTaxonomy.length);
    console.log('Compliance Check: Unmapped products:', unmappedProducts.length);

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
      
      // Check for products with taxonomy codes but missing categories
      const productsWithTaxonomyButNoCategory = products.filter((product: any) => 
        product.taxonomyCode && product.taxonomyCode.startsWith('nic2004:') && 
        (!product.category || product.category.trim().length === 0)
      );
      
      if (productsWithTaxonomyButNoCategory.length > 0) {
        taxonomyIssues.push({
          id: 'tax002',
          category: 'WARNING',
          code: 'TAX002',
          title: 'Products with Taxonomy but Missing Categories',
          description: `${productsWithTaxonomyButNoCategory.length} products have taxonomy codes but missing categories`,
          solution: 'Ensure products have both taxonomy codes and categories assigned',
          status: 'pending',
          autoFixable: true,
          references: ['ONDC Taxonomy Standards']
        });
        // Don't penalize score heavily for this - it's a secondary issue
      }
    } else {
      taxonomyScore = 0; // No products to validate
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

    // 4. ONDC Schema Validation - Check Required fields exist, JSON structure valid, Correct domain mapping, Valid currency and units
    const schemaIssues: ComplianceIssue[] = [];
    let schemaScore = 100;

    // Check if products conform to ONDC schema requirements
    for (const product of products) {
      // Check Required fields exist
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

      if (!product.sku || product.sku.length < 3) {
        schemaIssues.push({
          id: `sch002-${product.id}`,
          category: 'WARNING',
          code: 'SCH002',
          title: `Product Could Use Better SKU: ${(product.name || 'Unknown').substring(0, 30)}`,
          description: `Product ${product.name || 'Unknown'} has a short or auto-generated SKU`,
          solution: 'Consider adding a more descriptive SKU for inventory management',
          status: 'pending',
          autoFixable: false,
          references: ['ONDC Product Schema']
        });
        // Don't deduct score for SKU - it's just a suggestion
      }

      // Check Valid currency and units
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

      // Check for proper weight units (grams)
      if (product.weight && product.weight.unit && product.weight.unit !== 'gram') {
        schemaIssues.push({
          id: `sch004-${product.id}`,
          category: 'INFO',
          code: 'SCH004',
          title: `Non-standard Weight Unit: ${(product.name || 'Unknown').substring(0, 30)}`,
          description: `Product ${product.name || 'Unknown'} uses weight unit ${product.weight.unit} instead of grams`,
          solution: 'Consider using grams for weight measurements',
          status: 'pending',
          autoFixable: false,
          references: ['ONDC Measurement Units']
        });
        // Don't deduct score for this - it's informational
      }

      // Check for proper dimension units (centimeters)
      if (product.dimensions && product.dimensions.unit && product.dimensions.unit !== 'cm') {
        schemaIssues.push({
          id: `sch005-${product.id}`,
          category: 'INFO',
          code: 'SCH005',
          title: `Non-standard Dimension Unit: ${(product.name || 'Unknown').substring(0, 30)}`,
          description: `Product ${product.name || 'Unknown'} uses dimension unit ${product.dimensions.unit} instead of cm`,
          solution: 'Consider using centimeters for dimension measurements',
          status: 'pending',
          autoFixable: false,
          references: ['ONDC Measurement Units']
        });
        // Don't deduct score for this - it's informational
      }
    }

    // Check overall JSON structure validity
    if (products.length > 0) {
      try {
        // Test if products can be serialized to valid JSON
        JSON.stringify(products);
      } catch (e) {
        schemaIssues.push({
          id: 'sch006',
          category: 'CRITICAL',
          code: 'SCH006',
          title: 'Invalid JSON Structure',
          description: 'Product data contains invalid JSON structure that cannot be serialized',
          solution: 'Fix data structure issues in product catalog',
          status: 'pending',
          autoFixable: false,
          references: ['JSON Schema Validation']
        });
        schemaScore -= 50;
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
  } catch (error) {
    console.error('Compliance check error:', error);

    // Return a default section in case of error
    return [{
      id: 'error',
      title: 'Compliance Check Error',
      description: 'Unable to validate compliance due to an error',
      status: 'fail',
      score: 0,
      maxScore: 100,
      issues: [{
        id: 'err001',
        category: 'CRITICAL',
        code: 'ERR001',
        title: 'System Error',
        description: 'Compliance check failed due to a system error',
        solution: 'Try running the compliance check again',
        status: 'pending',
        autoFixable: false,
        references: []
      }]
    }];
  }
};

export default function ComplianceCheck() {
  const navigate = useNavigate();
  const { userId } = useAuth();
  const [sections, setSections] = useState<ComplianceSection[]>([]);
  const [isRunningCheck, setIsRunningCheck] = useState(false);
  const [checkProgress, setCheckProgress] = useState(0);
  const [overallComplianceScore, setOverallComplianceScore] = useState(0);
  const [autoFixProgress, setAutoFixProgress] = useState(0);
  const [isAutoFixing, setIsAutoFixing] = useState(false);
  const [selectedSection, setSelectedSection] = useState<ComplianceSection | null>(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);

  const runComplianceCheck = async () => {
    setIsRunningCheck(true);
    setCheckProgress(0);

    try {
      // Simulate progress steps
      const checkSteps = [
        'Validating business documents',
        'Checking product catalog compliance',
        'Verifying taxonomy mappings',
        'Analyzing data completeness',
        'Final compliance scoring'
      ];

      for (let i = 0; i < checkSteps.length; i++) {
        setCheckProgress((i / checkSteps.length) * 100);
        await new Promise(resolve => setTimeout(resolve, 800));
      }

      // Call the backend API endpoint
      const response = await fetch('/api/compliance/run', {
        method: 'GET',
        headers: {
          'X-User-Id': userId || 'anonymous',
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error('Failed to run compliance check');
      }

      const result = await response.json();
      
      if (result.success) {
        setSections(result.sections);
        setOverallComplianceScore(result.overallScore);

        if (result.overallScore >= 80) {
          toast.success(`🎉 Compliance check passed! Overall score: ${result.overallScore}%`);
        } else if (result.overallScore >= 60) {
          toast.warning(`⚠️ Compliance check completed with warnings. Score: ${result.overallScore}%`);
        } else {
          toast.error(`❌ Critical compliance issues found. Score: ${result.overallScore}%`);
        }
      } else {
        throw new Error(result.error || 'Compliance check failed');
      }

    } catch (error: any) {
      console.error('Compliance check error:', error);
      toast.error(`Compliance check failed: ${error.message}`);
    } finally {
      setIsRunningCheck(false);
      setCheckProgress(0);
    }
  };

  // Enhanced auto-fix functionality with actual API calls
  const runAutoFix = async () => {
    setIsAutoFixing(true);
    setAutoFixProgress(0);

    try {
      const fixableIssues = sections.flatMap(section =>
        section.issues.filter(issue => issue.autoFixable && issue.status === 'pending')
      );

      if (fixableIssues.length === 0) {
        toast.info('No auto-fixable issues found');
        return;
      }

      const authHeaders = {
        'X-User-Id': userId || 'anonymous',
        'Content-Type': 'application/json',
      };

      let fixedCount = 0;

      for (let i = 0; i < fixableIssues.length; i++) {
        const issue = fixableIssues[i];
        setAutoFixProgress(((i + 1) / fixableIssues.length) * 100);

        try {
          let fixSuccess = false;

          // Call the actual API to fix issues
          if (issue.code === 'CAT003' || issue.code === 'CAT005') {
            // Fix short/missing descriptions - enhance with AI
            const response = await fetch('/api/compliance/schema/auto-fix', {
              method: 'POST',
              headers: authHeaders,
              body: JSON.stringify({ fixType: 'descriptions' })
            });
            fixSuccess = response.ok;
            if (fixSuccess) toast.success(`✨ Enhanced product descriptions using AI`);
          } else if (issue.code === 'CAT004') {
            // Fix missing HSN codes & categories
            const response = await fetch('/api/compliance/schema/auto-fix', {
              method: 'POST',
              headers: authHeaders,
              body: JSON.stringify({ fixType: 'hsn_codes' })
            });
            fixSuccess = response.ok;
            if (fixSuccess) toast.success(`🔢 Generated HSN codes for products`);
          } else if (issue.code === 'TAX001' || issue.code === 'SCH001' || issue.code === 'CAT006') {
            // Auto-map taxonomy codes
            const response = await fetch('/api/compliance/taxonomy/auto-map', {
              method: 'POST',
              headers: authHeaders,
            });
            fixSuccess = response.ok;
            if (fixSuccess) toast.success(`🏷️ Auto-mapped taxonomy codes using AI`);
          } else if (issue.code === 'SCH003') {
            const response = await fetch('/api/compliance/schema/auto-fix', {
              method: 'POST',
              headers: authHeaders,
              body: JSON.stringify({ fixType: 'currency' })
            });
            fixSuccess = response.ok;
            if (fixSuccess) toast.success(`💱 Normalized product currency to INR`);
          } else {
            const response = await fetch('/api/compliance/schema/auto-fix', {
              method: 'POST',
              headers: authHeaders,
              body: JSON.stringify({ fixType: 'all' })
            });
            fixSuccess = response.ok;
          }

          if (fixSuccess) {
            fixedCount++;
            // Update the issue status in state
            setSections(prev => prev.map(section => ({
              ...section,
              issues: section.issues.map(iss =>
                iss.id === issue.id ? { ...iss, status: 'fixed' } : iss
              ),
              score: section.issues.some(iss => iss.id === issue.id)
                ? Math.min(section.score + 10, section.maxScore)
                : section.score
            })));
          }
        } catch (e) {
          console.warn(`Failed to fix issue ${issue.code}:`, e);
        }
      }

      // Recalculate overall score
      const updatedSections = sections.map(s => ({
        ...s,
        score: Math.min(s.score + (fixedCount * 5), s.maxScore)
      }));
      const newTotal = updatedSections.reduce((sum, s) => sum + s.score, 0);
      const newMax = updatedSections.reduce((sum, s) => sum + s.maxScore, 0);
      setOverallComplianceScore(Math.round((newTotal / newMax) * 100));

      toast.success(`✅ Auto-fixed ${fixedCount}/${fixableIssues.length} compliance issues!`);

    } catch (error) {
      toast.error('Auto-fix failed');
    } finally {
      setIsAutoFixing(false);
      setAutoFixProgress(0);
    }
  };

  // Generate BPP Configuration
  const generateBPPConfig = async () => {
    try {
      const authHeaders = {
        'X-User-Id': userId || 'anonymous',
        'Content-Type': 'application/json',
      };

      toast.info('Generating BPP configuration...');

      const response = await fetch('/api/bpp/generate', {
        method: 'POST',
        headers: authHeaders,
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to generate BPP configuration');
      }

      const result = await response.json();
      const bppConfig = result.bppConfig || result.config;

      const blob = new Blob([JSON.stringify(bppConfig, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `bpp-config-${bppConfig.bpp_id}-${Date.now()}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      toast.success('BPP configuration generated and downloaded!');

      if (result.certificationReady) {
        toast.success('BPP is ready for certification!');
      } else {
        toast.warning('BPP generated but needs improvements for certification.');
      }

    } catch (error: any) {
      console.error('BPP Generation failed:', error);
      toast.error(`Failed to generate BPP config: ${error.message}`);
    }
  };

  const fixIssue = async (sectionId: string, issueId: string) => {
    const issue = sections
      .find(s => s.id === sectionId)
      ?.issues.find(i => i.id === issueId);

    if (!issue?.autoFixable) {
      toast.error('This issue cannot be auto-fixed');
      return;
    }

    toast.info('Applying automatic fix...');

    try {
      // Simulate processing time
      await new Promise(resolve => setTimeout(resolve, 2000));

      let fixResult = false;
      const authHeaders = {
        'X-User-Id': userId || 'anonymous',
        'Content-Type': 'application/json',
      };

      // Handle specific issue types
      if (issue.code === 'CAT003' || issue.code === 'CAT005') {
        // Incomplete Product Descriptions - Enhance descriptions using AI
        fixResult = await fixIncompleteDescriptions();
      } else if (issue.code === 'CAT006' || issue.code === 'TAX001' || issue.code === 'SCH001') {
        // Missing Taxonomy Mapping - Auto-map taxonomy
        fixResult = await fixMissingTaxonomy();
      } else {
        const response = await fetch('/api/compliance/schema/auto-fix', {
          method: 'POST',
          headers: authHeaders,
          body: JSON.stringify({ fixType: issue.code === 'SCH003' ? 'currency' : 'all' })
        });
        fixResult = response.ok;
      }

      if (fixResult) {
        setSections(prev => prev.map(section => ({
          ...section,
          issues: section.issues.map(issue =>
            issue.id === issueId ? { ...issue, status: 'fixed' } : issue
          ),
          score: section.id === sectionId ? Math.min(section.score + 15, section.maxScore) : section.score
        })));
        if (selectedSection?.id === sectionId) {
          setSelectedSection(prev => prev ? {
            ...prev,
            issues: prev.issues.map(issue =>
              issue.id === issueId ? { ...issue, status: 'fixed' } : issue
            )
          } : null);
        }
        toast.success(`✅ ${issue.title} - Fixed successfully!`);
      } else {
        toast.error(`❌ Failed to fix ${issue.title}. Please try manually.`);
      }
    } catch (error) {
      console.error('Auto-fix failed:', error);
      toast.error('Auto-fix failed. Please try again or fix manually.');
    }
  };

  const fixMissingHSNCodes = async (): Promise<boolean> => {
    try {
      const authHeaders = {
        'X-User-Id': userId || 'anonymous',
        'Content-Type': 'application/json',
      };

      const response = await fetch('/api/compliance/schema/auto-fix', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ fixType: 'hsn_codes' })
      });

      if (response.ok) {
        const result = await response.json();
        toast.info(`🔢 Generated HSN codes for ${result.fixed_count} products`);
        return true;
      } else {
        throw new Error('API call failed');
      }
    } catch (error) {
      console.error('HSN code generation failed:', error);
      toast.error('Failed to generate HSN codes');
      return false;
    }
  };

  const fixIncompleteDescriptions = async (): Promise<boolean> => {
    try {
      const authHeaders = {
        'X-User-Id': userId || 'anonymous',
        'Content-Type': 'application/json',
      };

      const response = await fetch('/api/compliance/fix-descriptions', {
        method: 'POST',
        headers: authHeaders,
      });

      if (response.ok) {
        toast.info('✨ Enhanced product descriptions using AI for better SEO and compliance');
        return true;
      } else {
        throw new Error('API call failed');
      }
    } catch (error) {
      console.error('Description enhancement failed:', error);
      toast.error('Failed to enhance descriptions');
      return false;
    }
  };

  const fixMissingTaxonomy = async (): Promise<boolean> => {
    try {
      const authHeaders = {
        'X-User-Id': userId || 'anonymous',
        'Content-Type': 'application/json',
      };

      const response = await fetch('/api/compliance/taxonomy/auto-map-all', {
        method: 'POST',
        headers: authHeaders,
      });

      if (response.ok) {
        const result = await response.json();
        toast.info(`🔗 Auto-mapped taxonomy for ${result.mappedCount} products`);
        return true;
      } else {
        throw new Error('API call failed');
      }
    } catch (error) {
      console.error('Taxonomy mapping failed:', error);
      toast.error('Failed to auto-map taxonomy');
      return false;
    }
  };

  const ignoreIssue = (sectionId: string, issueId: string) => {
    setSections(prev => prev.map(section => ({
      ...section,
      issues: section.issues.map(issue =>
        issue.id === issueId ? { ...issue, status: 'ignored' } : issue
      )
    })));
    if (selectedSection?.id === sectionId) {
      setSelectedSection(prev => prev ? {
        ...prev,
        issues: prev.issues.map(issue =>
          issue.id === issueId ? { ...issue, status: 'ignored' } : issue
        )
      } : null);
    }
    toast.success('Issue marked as ignored');
  };

  const viewSectionDetails = (section: ComplianceSection) => {
    setSelectedSection(section);
    setShowDetailsModal(true);
  };

  const getSectionStatusIcon = (status: ComplianceSection['status']) => {
    switch (status) {
      case 'pass':
        return <CheckCircle className="h-5 w-5 text-green-500" />;
      case 'warning':
        return <AlertTriangle className="h-5 w-5 text-yellow-500" />;
      case 'fail':
        return <AlertCircle className="h-5 w-5 text-red-500" />;
      default:
        return <Shield className="h-5 w-5 text-gray-400" />;
    }
  };

  const getIssueIcon = (category: ComplianceIssue['category']) => {
    switch (category) {
      case 'CRITICAL':
        return <AlertCircle className="h-4 w-4 text-red-500" />;
      case 'WARNING':
        return <AlertTriangle className="h-4 w-4 text-yellow-500" />;
      case 'INFO':
        return <Shield className="h-4 w-4 text-blue-500" />;
      default:
        return <Shield className="h-4 w-4 text-gray-400" />;
    }
  };

  // ONDC 1.2.0 Schema Validation
  const validateONDC120Schema = async () => {
    try {
      // Simulate ONDC 1.2.0 schema validation
      const schemaIssues = [
        {
          id: 'schema_version_mismatch',
          category: 'WARNING' as const,
          code: 'SCH004',
          title: 'Schema Version Mismatch',
          description: 'Product data uses older ONDC schema version. Recommended: v1.2.0',
          solution: 'Update to ONDC schema v1.2.0 for latest features and compliance',
          status: 'pending' as const,
          autoFixable: false,
          references: ['ONDC Schema v1.2.0 Documentation']
        },
        {
          id: 'missing_fulfillment_terms',
          category: 'INFO' as const,
          code: 'SCH005',
          title: 'Missing Fulfillment Terms',
          description: 'Fulfillment terms not specified in product schema',
          solution: 'Add fulfillment terms to comply with ONDC v1.2.0 requirements',
          status: 'pending' as const,
          autoFixable: true,
          references: ['Fulfillment Guidelines v1.2.0']
        }
      ];

      return schemaIssues;
    } catch (error) {
      console.error('Schema validation failed:', error);
      return [];
    }
  };

  const generateComplianceReport = () => {
    // Calculate detailed statistics
    const totalIssues = sections.reduce((sum, section) => sum + section.issues.length, 0);
    const criticalIssues = sections.reduce((sum, section) =>
      sum + section.issues.filter(issue => issue.category === 'CRITICAL').length, 0);
    const warningIssues = sections.reduce((sum, section) =>
      sum + section.issues.filter(issue => issue.category === 'WARNING').length, 0);
    const infoIssues = sections.reduce((sum, section) =>
      sum + section.issues.filter(issue => issue.category === 'INFO').length, 0);
    const fixedIssues = sections.reduce((sum, section) =>
      sum + section.issues.filter(issue => issue.status === 'fixed').length, 0);
    const pendingIssues = sections.reduce((sum, section) =>
      sum + section.issues.filter(issue => issue.status === 'pending').length, 0);

    const report = {
      metadata: {
        generatedAt: new Date().toISOString(),
        userId: userId || 'anonymous',
        reportVersion: '1.0.0',
        ondcProtocolVersion: '1.2.0'
      },
      summary: {
        overallComplianceScore: overallComplianceScore,
        complianceStatus: overallComplianceScore >= 80 ? 'READY_FOR_PRODUCTION' :
          overallComplianceScore >= 60 ? 'NEEDS_ATTENTION' :
            'CRITICAL_ISSUES_FOUND',
        totalIssues,
        fixedIssuesCount: fixedIssues,
        pendingIssuesCount: pendingIssues,
        totalComplianceSections: sections.length
      },
      sections: sections.map(section => ({
        id: section.id,
        title: section.title,
        description: section.description,
        status: section.status,
        score: section.score,
        maxScore: section.maxScore,
        compliancePercentage: Math.round((section.score / section.maxScore) * 100),
        issuesCount: section.issues.length,
        issues: section.issues.map(issue => ({
          id: issue.id,
          category: issue.category,
          code: issue.code,
          title: issue.title,
          description: issue.description,
          solution: issue.solution,
          status: issue.status,
          autoFixable: issue.autoFixable,
          references: issue.references
        }))
      })),
      recommendations: {
        primaryAction: overallComplianceScore >= 80 ? 'PROCEED_TO_DEPLOYMENT' :
          overallComplianceScore >= 60 ? 'FIX_CRITICAL_ISSUES' :
            'COMPREHENSIVE_REVIEW_REQUIRED'
      }
    };

    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ondc-compliance-report-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    toast.success('Compliance report exported successfully');
  };


  return (
    <div className="container mx-auto py-8">
      {/* Workflow Progress */}
      <div className="mb-8 backdrop-blur-md bg-white/70 dark:bg-gray-800/70 rounded-xl p-6 border border-white/20">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">ONDC Onboarding Progress</h2>
          <span className="text-sm text-gray-600 dark:text-gray-400">Step 4 of 6</span>
        </div>
        <div className="flex items-center gap-4 mb-2">
          <div className="flex-1 bg-gray-200 dark:bg-gray-700 rounded-full h-2">
            <div
              className="bg-purple-600 h-2 rounded-full transition-all duration-500"
              style={{ width: '67%' }}
            ></div>
          </div>
          <span className="text-sm font-medium text-gray-900 dark:text-white">67%</span>
        </div>
        <div className="flex justify-between text-xs text-gray-500 dark:text-gray-400">
          <span className="text-green-600">✓ Business Docs</span>
          <span className="text-green-600">✓ Product Catalog</span>
          <span className="text-green-600">✓ Taxonomy Mapping</span>
          <span className="font-medium text-purple-600">Compliance Check</span>
          <span>BPP Config</span>
          <span>API Testing</span>
        </div>
      </div>

      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Compliance Check</h1>
        <p className="text-gray-600 dark:text-gray-400 mt-2">
          Check your data for ONDC compliance requirements.
        </p>
      </div>


      {/* Overall Compliance Score */}
      {overallComplianceScore > 0 && (
        <Card className="mb-8">
          <CardContent className="pt-6">
            <div className="text-center">
              <div className={`text-5xl font-bold mb-2 ${overallComplianceScore >= 80 ? 'text-green-600' : overallComplianceScore >= 60 ? 'text-yellow-600' : 'text-red-600'}`}>
                {overallComplianceScore}%
              </div>
              <p className="text-lg text-gray-600 dark:text-gray-400 mb-4">Overall ONDC Compliance Score</p>

              {/* Visual Progress Bar */}
              <div className="max-w-md mx-auto mb-6">
                <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-4 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-1000 ${overallComplianceScore >= 80
                      ? 'bg-[#10b981]'
                      : overallComplianceScore >= 60
                        ? 'bg-[#f59e0b]'
                        : 'bg-[#ef4444]'
                      }`}
                    style={{ width: `${overallComplianceScore}%` }}
                  />
                </div>
                <div className="flex justify-between text-xs text-gray-500 mt-1">
                  <span>0%</span>
                  <span>50%</span>
                  <span>100%</span>
                </div>
              </div>

              {sections.length > 0 && (
                <div className="flex justify-center items-center gap-6 mb-4">
                    <div className="text-center">
                      <div className="text-2xl font-bold text-green-600">
                        {sections.reduce((sum, s) => sum + s.issues.filter(i => i.status === 'fixed').length, 0)}
                      </div>
                      <p className="text-sm text-gray-600 dark:text-gray-400">Fixed Issues</p>
                    </div>
                    <div className="text-center">
                      <div className="text-2xl font-bold text-red-600">
                        {sections.reduce((sum, s) => sum + s.issues.filter(i => i.status === 'pending').length, 0)}
                      </div>
                      <p className="text-sm text-gray-600 dark:text-gray-400">Pending Issues</p>
                    </div>
                    <div className="text-center">
                      <div className="text-2xl font-bold text-blue-600">
                        {sections.length}
                      </div>
                      <p className="text-sm text-gray-600 dark:text-gray-400">Compliance Sections</p>
                    </div>
                </div>
              )}

              {overallComplianceScore >= 80 ? (
                <Badge className="bg-green-100 text-green-800 text-sm px-4 py-2">
                  <CheckCircle2 className="h-4 w-4 mr-2" />
                  Ready for Production
                </Badge>
              ) : overallComplianceScore >= 60 ? (
                <Badge className="bg-yellow-100 text-yellow-800 text-sm px-4 py-2">
                  <AlertTriangle className="h-4 w-4 mr-2" />
                  Requires Attention
                </Badge>
              ) : (
                <Badge className="bg-red-100 text-red-800 text-sm px-4 py-2">
                  <XCircle className="h-4 w-4 mr-2" />
                  Critical Issues Found
                </Badge>
              )}
            </div>
          </CardContent>
        </Card>
      )}


      {/* Actions */}
      <Card className="mb-8">
        <CardContent className="pt-6">
          <div className="flex flex-wrap gap-3">
            <Button
              onClick={runComplianceCheck}
              disabled={isRunningCheck}
              className="bg-rose-600 hover:bg-rose-700"
            >
              {isRunningCheck ? (
                <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Shield className="h-4 w-4 mr-2" />
              )}
              {isRunningCheck ? `Running Check... ${checkProgress}%` : 'Run Compliance Check'}
            </Button>

            <Button variant="outline" onClick={generateComplianceReport}>
              <Download className="h-4 w-4 mr-2" />
              Export JSON Report
            </Button>
          </div>

          {isRunningCheck && (
            <div className="mt-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium">Compliance Check Progress</span>
                <span className="text-sm text-gray-600">{Math.round(checkProgress)}%</span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div
                  className="bg-rose-600 h-2 rounded-full transition-all duration-300"
                  style={{ width: `${checkProgress}%` }}
                ></div>
              </div>
            </div>
          )}

          {isAutoFixing && (
            <div className="mt-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium">Auto-Fix Progress</span>
                <span className="text-sm text-gray-600">{Math.round(autoFixProgress)}%</span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div
                  className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                  style={{ width: `${autoFixProgress}%` }}
                ></div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Compliance Sections */}
      {sections.length > 0 ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {sections.map((section) => (
            <Card key={section.id}>
              <CardHeader>
                <div className="flex items-center gap-3">
                  {getSectionStatusIcon(section.status)}
                  <div>
                    <CardTitle className="text-lg">{section.title}</CardTitle>
                    <CardDescription>{section.description}</CardDescription>
                  </div>
                </div>
              </CardHeader>

              <CardContent>
                <div className="space-y-3">
                  <p className="text-sm text-gray-600 dark:text-gray-400">{section.issues.length} issues found</p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => viewSectionDetails(section)}
                  >
                    View Details
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : overallComplianceScore > 0 ? (
        <Card className="text-center py-12">
          <CardContent>
            <CheckCircle className="mx-auto h-16 w-16 text-green-500 mb-4" />
            <h3 className="text-2xl font-bold text-green-600 mb-2">All Compliance Checks Passed!</h3>
            <p className="text-gray-600 dark:text-gray-400">
              No compliance issues found. Your data meets all ONDC requirements.
            </p>
          </CardContent>
        </Card>
      ) : null}


      {/* Details Modal */}
      {showDetailsModal && selectedSection && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4" onClick={() => setShowDetailsModal(false)}>
          <div className="bg-card text-card-foreground border border-border rounded-lg max-w-4xl w-full max-h-[80vh] overflow-y-auto shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="p-6">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  {getSectionStatusIcon(selectedSection.status)}
                  <div>
                    <h2 className="text-xl font-bold">{selectedSection.title}</h2>
                    <p className="text-muted-foreground">{selectedSection.description}</p>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowDetailsModal(false)}
                >
                  <XCircle className="h-5 w-5" />
                </Button>
              </div>

              <div className="mb-4">
                <div className="flex items-center gap-4 mb-2">
                  <Badge className={selectedSection.status === 'pass' ? 'bg-green-100 text-green-800' :
                    selectedSection.status === 'warning' ? 'bg-yellow-100 text-yellow-800' :
                      'bg-red-100 text-red-800'}>
                    {selectedSection.status.toUpperCase()}
                  </Badge>
                  <span className="text-sm text-muted-foreground">
                    Score: {selectedSection.score}/{selectedSection.maxScore}
                  </span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div
                    className={`h-2 rounded-full ${selectedSection.status === 'pass' ? 'bg-green-500' :
                      selectedSection.status === 'warning' ? 'bg-yellow-500' : 'bg-red-500'
                      }`}
                    style={{ width: `${(selectedSection.score / selectedSection.maxScore) * 100}%` }}
                  ></div>
                </div>
              </div>

              {selectedSection.issues.length > 0 ? (
                <div className="space-y-6">
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold text-lg">Issues Found ({selectedSection.issues.length})</h3>
                    <div className="flex gap-2">
                      <Badge className="bg-red-100 text-red-800">
                        {selectedSection.issues.filter(i => i.category === 'CRITICAL').length} Critical
                      </Badge>
                      <Badge className="bg-yellow-100 text-yellow-800">
                        {selectedSection.issues.filter(i => i.category === 'WARNING').length} Warnings
                      </Badge>
                      <Badge className="bg-blue-100 text-blue-800">
                        {selectedSection.issues.filter(i => i.category === 'INFO').length} Info
                      </Badge>
                    </div>
                  </div>

                  {/* Group issues by severity */}
                  {(['CRITICAL', 'WARNING', 'INFO'] as const).map(severity => {
                    const severityIssues = selectedSection.issues.filter(issue => issue.category === severity);
                    if (severityIssues.length === 0) return null;

                    return (
                      <div key={severity} className="space-y-3">
                        <h4 className={`font-medium text-sm uppercase tracking-wide ${severity === 'CRITICAL' ? 'text-red-600' :
                          severity === 'WARNING' ? 'text-yellow-600' : 'text-blue-600'
                          }`}>
                          {severity} Issues ({severityIssues.length})
                        </h4>
                        <div className="space-y-3">
                          {severityIssues.map((issue) => (
                            <div key={issue.id} className={`border rounded-lg p-4 ${severity === 'CRITICAL' ? 'border-red-200 bg-red-50/30 dark:bg-red-900/10' :
                              severity === 'WARNING' ? 'border-yellow-200 bg-yellow-50/30 dark:bg-yellow-900/10' :
                                'border-blue-200 bg-blue-50/30 dark:bg-blue-900/10'
                              }`}>
                              <div className="flex items-start gap-3">
                                {getIssueIcon(issue.category)}
                                <div className="flex-1">
                                  <div className="flex items-center gap-2 mb-2">
                                    <h4 className="font-medium">{issue.title}</h4>
                                    <Badge variant="outline" className="text-xs">
                                      {issue.code}
                                    </Badge>
                                    <Badge variant={issue.status === 'fixed' ? 'default' :
                                      issue.status === 'pending' ? 'destructive' : 'secondary'}>
                                      {issue.status}
                                    </Badge>
                                    {issue.autoFixable && (
                                      <Badge className="bg-green-100 text-green-800 text-xs">
                                        Auto-fixable
                                      </Badge>
                                    )}
                                  </div>
                                  <p className="text-muted-foreground mb-3">{issue.description}</p>
                                  <div className={`p-3 rounded border-l-4 ${severity === 'CRITICAL' ? 'bg-red-50 dark:bg-red-900/20 border-red-400' :
                                    severity === 'WARNING' ? 'bg-yellow-50 dark:bg-yellow-900/20 border-yellow-400' :
                                      'bg-blue-50 dark:bg-blue-900/20 border-blue-400'
                                    }`}>
                                    <p className={`text-sm font-medium mb-1 ${severity === 'CRITICAL' ? 'text-red-900 dark:text-red-100' :
                                      severity === 'WARNING' ? 'text-yellow-900 dark:text-yellow-100' :
                                        'text-blue-900 dark:text-blue-100'
                                      }`}>
                                      Suggested Solution:
                                    </p>
                                    <p className={`text-sm ${severity === 'CRITICAL' ? 'text-red-800 dark:text-red-200' :
                                      severity === 'WARNING' ? 'text-yellow-800 dark:text-yellow-200' :
                                        'text-blue-800 dark:text-blue-200'
                                      }`}>{issue.solution}</p>
                                    
                                    {/* Example for taxonomy mapping issues */}
                                    {issue.code === 'TAX001' && (
                                      <div className="mt-3 p-2 bg-white/50 dark:bg-white/10 rounded">
                                        <p className="text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Example:</p>
                                        <div className="text-xs space-y-1">
                                          <div><span className="font-medium">Product:</span> Blue Shirt</div>
                                          <div><span className="font-medium">Issue:</span> Missing taxonomy code</div>
                                          <div><span className="font-medium">Status:</span> Pending</div>
                                          <div><span className="font-medium">Fix:</span> Assign ONDC taxonomy</div>
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                  {issue.references.length > 0 && (
                                    <div className="mt-3">
                                      <p className="text-xs text-muted-foreground mb-2">References:</p>
                                      <div className="flex flex-wrap gap-1">
                                        {issue.references.map((ref, index) => (
                                          <Badge key={index} variant="outline" className="text-xs">
                                            {ref}
                                          </Badge>
                                        ))}
                                      </div>
                                    </div>
                                  )}
                                  <div className="flex gap-2 mt-4">
                                    {issue.autoFixable && issue.status === 'pending' && (
                                      <Button
                                        size="sm"
                                        onClick={() => fixIssue(selectedSection.id, issue.id)}
                                        className="bg-green-600 hover:bg-green-700"
                                      >
                                        <Zap className="h-3 w-3 mr-1" />
                                        Auto Fix
                                      </Button>
                                    )}
                                     {issue.status === 'pending' && (
                                       <>
                                         <Button
                                           size="sm"
                                           variant="outline"
                                           onClick={() => ignoreIssue(selectedSection.id, issue.id)}
                                         >
                                           Ignore
                                         </Button>
                                         <Button
                                           size="sm"
                                           variant="ghost"
                                           onClick={() => setShowDetailsModal(false)}
                                         >
                                           <X className="h-3 w-3 mr-1" />
                                           Close
                                         </Button>
                                       </>
                                     )}
                                  </div>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-8">
                  <CheckCircle className="mx-auto h-12 w-12 text-green-500 mb-4" />
                  <h3 className="text-lg font-medium text-green-600 mb-2">All Checks Passed!</h3>
                  <p className="text-muted-foreground">This section has no compliance issues.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Next Step Button */}
      <div className="mt-8 flex justify-end">
        {sections.length > 0 && sections.some(s => s.issues.some(i => i.category === 'CRITICAL' && i.status === 'pending')) ? (
          <div className="flex items-center gap-4">
            <div className="text-red-600 flex items-center gap-2">
              <XCircle className="h-5 w-5" />
              <span className="text-sm font-medium">
                Fix {sections.reduce((count, s) => count + s.issues.filter(i => i.category === 'CRITICAL' && i.status === 'pending').length, 0)} critical issue(s) to continue
              </span>
            </div>
            <Button
              onClick={() => {
                const firstCriticalSection = sections.find(s => s.issues.some(i => i.category === 'CRITICAL' && i.status === 'pending'));
                if (firstCriticalSection) {
                  setSelectedSection(firstCriticalSection);
                  setShowDetailsModal(true);
                }
              }}
              variant="destructive"
              size="lg"
            >
              <AlertCircle className="mr-2 h-4 w-4" />
              View Critical Issues
            </Button>
          </div>
        ) : overallComplianceScore >= 80 ? (
          <Button
            onClick={() => {
              toast.success('Proceeding to BPP Configuration!');
              navigate('/bpp-config');
            }}
            size="lg"
            className="bg-green-600 hover:bg-green-700"
          >
            <CheckCircle2 className="mr-2 h-4 w-4" />
            Continue to BPP Configuration
            <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        ) : sections.length === 0 ? (
          <Button
            onClick={runComplianceCheck}
            size="lg"
            className="bg-purple-600 hover:bg-purple-700"
          >
            <Shield className="mr-2 h-4 w-4" />
            Run Compliance Check First
          </Button>
        ) : (
          <Button
            onClick={() => {
              toast.warning('Compliance score must be at least 80% to proceed. Fix issues and try again.');
            }}
            size="lg"
            variant="outline"
            disabled
          >
            <XCircle className="mr-2 h-4 w-4" />
            Improve Compliance Score (Currently {overallComplianceScore}%, need 80%)
          </Button>
        )}
      </div>
    </div>
  );
}

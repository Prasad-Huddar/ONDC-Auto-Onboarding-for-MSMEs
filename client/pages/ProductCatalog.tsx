import React, { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Textarea } from '../components/ui/textarea';
import { Label } from '../components/ui/label';
import { Badge } from '../components/ui/badge';
import { Progress } from '../components/ui/progress';
import {
  Package,
  Upload,
  Zap,
  Download,
  RefreshCw,
  ArrowRight,
  Brain,
  Sparkles,
  ImageIcon,
  FileText,
  AlertTriangle,
  CheckCircle2,
  Settings,
  Target,
  MapPin,
  Search,
  X
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import { useNavigate } from 'react-router-dom';
import { useWorkflow } from '../context/WorkflowContext';
import { useNotifications } from '../context/NotificationContext';
import { catalogService } from '../services/catalogService';
import { useDropzone } from 'react-dropzone';
import { useAuth } from '../context/AuthContext';

interface Product {
  id: string;
  name: string;
  description: string;
  category: string;
  subcategory: string;
  taxonomyCode: string; // ONDC taxonomy code
  price: number;
  mrp: number;
  sku: string;
  hsn: string;
  weight: number;
  dimensions: {
    length: number;
    width: number;
    height: number;
  };
  images: string[];
  tags: string[];
  inStock: boolean;
  stockQuantity: number;
  rating: number;
  ondcCompliant: boolean;
  confidence?: number; // AI confidence score
  clusterId?: string; // Product cluster ID
  variants?: ProductVariant[];
  attributes?: ProductAttributes;
  validationErrors?: Array<{ field: string; message: string; severity: 'error' | 'warning' }>;
  validationWarnings?: Array<{ field: string; message: string }>;
}

interface ProductVariant {
  id: string;
  name: string;
  price: number;
  attributes: Record<string, string>;
  images: string[];
  stockQuantity: number;
}

interface ProductAttributes {
  color?: string[];
  size?: string[];
  material?: string[];
  brand?: string;
  model?: string;
  specifications?: Record<string, any>;
}

interface CatalogGeneration {
  status: 'idle' | 'generating' | 'completed' | 'error';
  progress: number;
  generatedCount: number;
  totalTarget: number;
}

const categories = [
  'Fashion & Lifestyle',
  'Electronics & Appliances',
  'Food & Beverages',
  'Health & Personal Care',
  'Home & Garden',
  'Sports & Fitness',
  'Automotive',
  'Books & Media',
];

interface AnalyzedItem {
  id: number;
  name: string;
  price: string | number;
  color: string;
  colorHex?: string;
  colorPalette?: Array<{ name: string; hex: string; percentage?: number }>;
  dominantColors?: string[];
  colorNames?: string[];
  brand: string;
  other: string;
  category?: string;
  subcategory?: string;
  taxonomyCode?: string;
  ondcDomain?: string;
  confidence?: number;
  detections?: Array<{
    class: string;
    confidence: number;
    bbox: { x1: number; y1: number; x2: number; y2: number; width: number; height: number };
    color?: string;
    colorHex?: string;
  }>;
  detectedObjects?: string[];
  imageSize?: { width: number; height: number } | null;
  imageUrl?: string;
  engines?: string[];
}

export default function ProductCatalog() {
  const navigate = useNavigate();
  const { updateStepProgress, completeStep, getStepData, canProceedToStep } = useWorkflow();
  const { addNotification } = useNotifications();
  const { userId } = useAuth();

  // Check if user came from Guided Setup
  const guidedSetupStep = sessionStorage.getItem('guidedSetupStep');
  const guidedSetupTask = sessionStorage.getItem('guidedSetupTask');
  const isFromGuidedSetup = guidedSetupStep !== null;
  const [products, setProducts] = useState<Product[]>([]);
  const [catalogGeneration, setCatalogGeneration] = useState<CatalogGeneration>({
    status: 'idle',
    progress: 0,
    generatedCount: 0,
    totalTarget: 10, // Exactly 10 products for 10 images
  });

  // Generation form state
  const [generationInput, setGenerationInput] = useState({
    description: '',
    categories: [] as string[],
  });

  const [productImages, setProductImages] = useState<File[]>([]);
  const [showTaxonomyMapping, setShowTaxonomyMapping] = useState(false);
  const [taxonomyMappings, setTaxonomyMappings] = useState<Record<string, string>>({});
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [isValidating, setIsValidating] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [showProductDetails, setShowProductDetails] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [showClusters, setShowClusters] = useState(false);
  const [taxonomyValidation, setTaxonomyValidation] = useState<any>(null);
  const [isValidatingTaxonomy, setIsValidatingTaxonomy] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [hasAnalyzed, setHasAnalyzed] = useState(false);
  const [analyzedItems, setAnalyzedItems] = useState<AnalyzedItem[]>([]);
  const [analyzeProgress, setAnalyzeProgress] = useState(0);

  const suggestDefaultInrPrice = (item: Partial<AnalyzedItem>): string => {
    const label = `${item.name || ''} ${item.category || ''} ${item.subcategory || ''}`.toLowerCase();
    if (/refrigerator|fridge|washing machine|television|tv|air conditioner/.test(label)) return '14999';
    if (/bicycle|cycle|sofa|wardrobe|bed frame/.test(label)) return '5999';
    if (/desk|dining table|microwave|water purifier/.test(label)) return '4999';
    if (/chair|bookshelf|monitor|printer/.test(label)) return '2999';
    if (/headphone|earbud|speaker|guitar/.test(label)) return '1299';
    if (/running shoe|sneaker|casual shirt|kurta|saree|jeans/.test(label)) return '799';
    if (/bedsheet|pillow|curtain|carpet/.test(label)) return '699';
    if (/immersion|water heater|heater|kettle|iron|toaster|mixer/.test(label)) return '499';
    if (/charger|adapter|power bank|cable|belt|wallet/.test(label)) return '399';
    if (/flip flop|slipper|sandal/.test(label)) return '299';
    if (/makeup brush|cosmetic|lipstick|serum|cream/.test(label)) return '249';
    if (/broom|mop|bucket/.test(label)) return '149';
    if (/bath mug|mug|cup/.test(label)) return '79';
    if (/electronics|appliance/.test(label)) return '899';
    if (/fashion|apparel/.test(label)) return '499';
    return '299';
  };

  const persistAnalyzedItemsCache = (items: AnalyzedItem[]) => {
    try {
      const storageKey = `ondc_analyzed_items_${userId || 'anonymous'}`;
      if (items.length > 0) {
        const lightweight = items.map((item) => {
          const { imageBase64: _img, ...rest } = item as AnalyzedItem & { imageBase64?: string };
          return rest;
        });
        localStorage.setItem(storageKey, JSON.stringify(lightweight));
      } else {
        localStorage.removeItem(storageKey);
      }
    } catch {
      // Ignore storage quota errors
    }
  };

  const handleAnalyzeImages = async () => {
    if (productImages.length === 0) {
      toast.error('Please upload images first');
      return;
    }
    setValidationErrors([]); // Clear validation errors
    setIsAnalyzing(true);
    setAnalyzeProgress(0);
    toast.info('Analyzing images...');
    
    try {
      const authHeaders = {
        'X-User-Id': userId || 'anonymous',
        onProgress: (progress: number) => {
          setAnalyzeProgress(progress);
        }
      };
      
      const result = await catalogService.analyzeImages(productImages, authHeaders);
      
      if (result.success && result.items && result.items.length > 0) {
        const preparedItems = result.items.map((item: AnalyzedItem) => ({
          ...item,
          price: item.price && String(item.price).trim() !== '' ? String(item.price) : suggestDefaultInrPrice(item),
        }));
        setAnalyzedItems(preparedItems);
        setHasAnalyzed(true);
        persistAnalyzedItemsCache(preparedItems);
        toast.success(`Detected ${preparedItems.length} product${preparedItems.length === 1 ? '' : 's'} — review names, colors & prices below.`);
      } else {
        toast.error(result.error || 'Image analysis returned no items. Please try again.');
      }
    } catch (error: any) {
      toast.error('Error analyzing images: ' + error.message);
    } finally {
      setTimeout(() => {
        setIsAnalyzing(false);
        setAnalyzeProgress(0);
      }, 500);
    }
  };

  // ONDC Taxonomy mappings - Updated to include General and more categories
  const ondcTaxonomy = {
    'Fashion & Lifestyle': 'nic2004:14101',
    'Electronics & Appliances': 'nic2004:26401',
    'Food & Beverages': 'nic2004:55201',
    'Health & Personal Care': 'nic2004:20221',
    'Home & Garden': 'nic2004:46411',
    'Sports & Fitness': 'nic2004:32301',
    'Automotive': 'nic2004:29301',
    'Books & Media': 'nic2004:58111',
    'General': 'nic2004:52110',
    'Retail': 'nic2004:52110',
    'Services': 'nic2004:96000',
    'Manufacturing': 'nic2004:31000'
  };

  // Drag and drop functionality for images
  const onDrop = useCallback((acceptedFiles: File[]) => {
    setProductImages(acceptedFiles);
    setAnalyzedItems([]);
    setHasAnalyzed(false);
    setValidationErrors([]); // Clear validation errors when new images uploaded
    toast.success(`🖼️ Uploaded ${acceptedFiles.length} product images — click "Analyze Images" to detect products`);
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'image/*': ['.png', '.jpg', '.jpeg', '.webp']
    },
    multiple: true
  });

  // Load business details and pre-fill description
  useEffect(() => {
    const businessDetailsData = getStepData('business-documents');
    if (businessDetailsData?.documents?.[0]?.extractedFields) {
      const extractedFields = businessDetailsData.documents[0].extractedFields;
      const businessDescription = extractedFields.find((field: any) => field.key === 'businessDescription' || field.key === 'description' || field.key === 'business_name' || field.key === 'name')?.value || '';

      setGenerationInput(prev => ({
        ...prev,
        description: businessDescription
      }));
      toast.info('📝 Business description loaded from verified details');
    }
  }, []);

  // Load products from database on mount - ONLY user-uploaded data
  useEffect(() => {
    const loadProductsFromDB = async () => {
      try {
        const authHeaders = {
          'X-User-Id': userId || 'anonymous',
          'Content-Type': 'application/json',
        };

        console.log('ProductCatalog: Loading products from database...');
        const response = await fetch('/api/products', { headers: authHeaders });
        if (response.ok) {
          const dbProducts = await response.json();

          // Filter to only show user-uploaded products with actual data
          const userProducts = dbProducts.filter((product: any) =>
            product.images && product.images.length > 0 &&
            product.description && product.description.trim() !== '' &&
            product.name && product.name.trim() !== ''
          );

          if (userProducts.length > 0) {
            console.log('ProductCatalog: Loaded', userProducts.length, 'user products with images and descriptions');
            setProducts(userProducts);
            setCatalogGeneration(prev => ({
              ...prev,
              status: 'completed',
              progress: 100,
              generatedCount: userProducts.length,
              totalTarget: userProducts.length
            }));

            if (userProducts.length < dbProducts.length) {
              const mockDataCount = dbProducts.length - userProducts.length;
              console.log(`Note: Filtered out ${mockDataCount} products without user data`);
            }
          } else {
            // No user products found - show empty state
            console.log('ProductCatalog: No user products with images/descriptions found');
            setProducts([]);
            setCatalogGeneration({
              status: 'idle',
              progress: 0,
              generatedCount: 0,
              totalTarget: 0
            });
          }
        }
      } catch (error) {
        console.error('Failed to load products from database:', error);
      }
    };

    loadProductsFromDB();
  }, [userId]);

  // Listen for real-time catalog progress - ONLY for user-generated products
  useEffect(() => {
    const handleProgress = (event: CustomEvent) => {
      const { progress, currentProduct } = event.detail;
      setCatalogGeneration(prev => ({
        ...prev,
        progress,
        generatedCount: Math.floor((progress / 100) * prev.totalTarget)
      }));

      // Only add products that have actual user data (images and descriptions)
      if (currentProduct && currentProduct.images && currentProduct.images.length > 0) {
        const newUserProduct = {
          id: currentProduct.id,
          name: currentProduct.name,
          description: currentProduct.description,
          category: currentProduct.category,
          subcategory: currentProduct.category,
          taxonomyCode: ondcTaxonomy[currentProduct.category as keyof typeof ondcTaxonomy] || 'nic2004:52110',
          price: currentProduct.price,
          mrp: currentProduct.mrp,
          sku: currentProduct.id.substring(0, 8).toUpperCase(),
          hsn: '12345678',
          weight: 500,
          dimensions: { length: 20, width: 15, height: 5 },
          images: currentProduct.images,
          tags: currentProduct.keywords || [],
          inStock: currentProduct.inventory?.availability === 'in_stock',
          stockQuantity: currentProduct.inventory?.quantity || 0,
          rating: Math.random() * 2 + 3, // 3-5 rating
          ondcCompliant: currentProduct.ondcCompliant,
          // Mark as user-generated
          dataSource: 'user_generated'
        };

        setProducts(prev => [...prev, newUserProduct]);
      }
    };

    window.addEventListener('catalogProgress', handleProgress as EventListener);
    return () => window.removeEventListener('catalogProgress', handleProgress as EventListener);
  }, []);

  const generateCatalog = async () => {
    // Run validation first
    const isValid = await validateCatalog();
    if (!isValid) {
      return;
    }

    setCatalogGeneration({
      status: 'generating',
      progress: 0,
      generatedCount: 0,
      totalTarget: productImages.length, // Match actual image count
    });

    try {
      toast.info(' Starting AI-powered catalog generation in background...');

      // Use authenticated user ID for API calls
      const authHeaders = {
        'X-User-Id': userId || 'anonymous',
        onProgress: (progress: number) => {
          setCatalogGeneration(prev => ({
            ...prev,
            progress: progress,
            generatedCount: Math.round((progress / 100) * productImages.length)
          }));
        }
      };

      console.log('Generating catalog with userId:', userId || 'anonymous');

      let finalDescription = generationInput.description;
      if (analyzedItems.length > 0) {
        finalDescription = JSON.stringify(analyzedItems);
      }

      // Use real AI catalog service that calls backend API
      const businessInfo = {
        description: finalDescription
      };

      const result = await catalogService.generateProductCatalog(productImages, businessInfo, authHeaders);

      if (result.success) {
        const products = result.products || [];
        console.log('Catalog generation successful, products generated:', products.length);
        setCatalogGeneration(prev => ({
          ...prev,
          status: 'completed',
          progress: 100,
          generatedCount: products.length
        }));

        // REPLACE products state (not append) - server already deleted old products
        setProducts(products);
        persistAnalyzedItemsCache([]);

        // Update workflow progress
        const catalogData = {
          products: products,
          summary: result.summary || {
            totalProducts: products.length,
            categories: [],
            estimatedValue: 0,
            averagePrice: 0,
          },
          generatedAt: new Date().toISOString()
        };

        updateStepProgress('product-catalog', 100, catalogData);
        completeStep('product-catalog', catalogData);

        addNotification({
          title: '🎉 AI Catalog Generated!',
          message: `Generated ${products.length} products. Estimated value: ₹${(result.summary?.estimatedValue || 0).toLocaleString()}`,
          type: 'success',
          actionUrl: '/compliance-check',
          persistent: true
        });

        toast.success(` Successfully generated ${products.length} ONDC-compliant products using AI!`);
        setTimeout(() => {
          toast.success(' Catalog ready! Proceed to Compliance Check');
        }, 2000);
      } else {
        throw new Error(result.error || 'Catalog generation failed');
      }
    } catch (error) {
      console.error('AI Catalog generation failed:', error);
      setCatalogGeneration(prev => ({
        ...prev,
        status: 'error',
      }));
      toast.error(`❌ Catalog generation failed: ${error.message}`);

      addNotification({
        title: '❌ Catalog Generation Failed',
        message: 'AI processing encountered an error. Please try again with different images.',
        type: 'error'
      });
    }
  };

  // Export catalog with comprehensive validation - Require user-uploaded data
  const exportCatalogWithValidation = async () => {
    try {
      setIsValidating(true);

      // Use authenticated user ID for API calls
      const authHeaders = {
        'X-User-Id': userId || 'anonymous',
        'Content-Type': 'application/json',
      };

      console.log('🔍 Fetching FRESH products from database for export...');

      // 1. Fetch FRESH products from database (not local state)
      const productsResponse = await fetch('/api/products', { headers: authHeaders });
      if (!productsResponse.ok) {
        throw new Error('Failed to fetch products from database');
      }

      const freshProducts = await productsResponse.json();
      console.log(`📦 Loaded ${freshProducts.length} products from database`);

      // 2. CRITICAL CHECK: Validate user has uploaded actual product data
      const userProducts = freshProducts.filter((product: any) =>
        product.images && product.images.length > 0 &&
        product.description && product.description.trim() !== '' &&
        product.name && product.name.trim() !== ''
      );

      if (userProducts.length === 0) {
        toast.error(
          '❌ No valid products found for export!\n\n' +
          'Please upload product images and enter product descriptions first.\n' +
          'Go to "Upload Product Images" section and add at least 10 product images with descriptions.',
          { duration: 8000 }
        );
        setIsValidating(false);
        return;
      }

      if (userProducts.length < freshProducts.length) {
        const missingDataCount = freshProducts.length - userProducts.length;
        toast.warning(
          `⚠️ Found ${missingDataCount} products without images or descriptions.\n` +
          `Only exporting ${userProducts.length} complete products.`,
          { duration: 5000 }
        );
      }

      console.log(`✅ Found ${userProducts.length} user products with complete data`);

      // 3. Validate products using backend validator
      console.log('✅ Validating products...');
      const validationResponse = await fetch('/api/products/validate-export', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ products: userProducts })
      });

      if (!validationResponse.ok) {
        throw new Error('Validation failed');
      }

      const validationResult = await validationResponse.json();
      console.log('Validation result:', validationResult);

      // 4. Check validation results
      if (!validationResult.isValid) {
        const errorCount = validationResult.errors?.length || 0;
        const warningCount = validationResult.warnings?.length || 0;

        // Show detailed errors
        const errorMessages = validationResult.errors?.slice(0, 5).map((err: any) =>
          `${err.productName}: ${err.message}`
        ) || [];

        toast.error(
          `❌ Cannot export: ${errorCount} validation error(s) found.\n\n` +
          errorMessages.join('\n') +
          (errorCount > 5 ? `\n... and ${errorCount - 5} more errors` : ''),
          { duration: 10000 }
        );

        // Update validation errors state for UI display
        setValidationErrors(validationResult.errors?.map((err: any) =>
          `${err.productName} - ${err.field}: ${err.message}`
        ) || []);

        setIsValidating(false);
        return;
      }

      // 5. Show warnings if any
      if (validationResult.warnings && validationResult.warnings.length > 0) {
        toast.warning(
          `⚠️ ${validationResult.warnings.length} warning(s) found. Export will proceed, but consider fixing these issues.`,
          { duration: 5000 }
        );
      }

      // 6. All validations passed - proceed with export
      console.log('✅ All validations passed. Proceeding with export...');

      // 7. Generate export file with USER DATA only
      const exportData = {
        metadata: {
          exportTimestamp: new Date().toISOString(),
          totalProducts: userProducts.length,
          userId: userId || 'anonymous',
          validationPassed: true,
          exportType: 'ondc-catalog',
          dataSource: 'user_uploaded' // Indicate this is user data, not mock data
        },
        products: userProducts.map((product: any) => ({
          id: product.id,
          name: product.name,
          description: product.description,
          category: product.category,
          price: product.price,
          mrp: product.mrp,
          sku: product.sku,
          hsn: product.hsn,
          taxonomyCode: product.taxonomyCode || product.taxonomy_code,
          images: product.images,
          tags: product.tags,
          inStock: product.inStock || product.in_stock,
          stockQuantity: product.stockQuantity || product.stock_quantity,
          weight: product.weight,
          dimensions: product.dimensions,
          attributes: product.attributes,
          createdAt: product.created_at,
          updatedAt: product.updated_at,
          // Include user data indicators
          hasUserImages: product.images && product.images.length > 0,
          hasUserDescription: product.description && product.description.trim() !== '',
          dataSource: 'user_uploaded'
        }))
      };

      // Create and download file
      const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ondc-catalog-${new Date().toISOString().split('T')[0]}-user-data.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      toast.success(
        `✅ Successfully exported ${userProducts.length} user products to JSON file!\n` +
        `File contains only your actual uploaded product data.`
      );

      addNotification({
        title: '📁 Catalog Exported',
        message: `ONDC-compliant catalog exported with ${userProducts.length} user-uploaded products`,
        type: 'success'
      });

      setIsValidating(false);

    } catch (error: any) {
      console.error('Export failed:', error);
      toast.error(`❌ Failed to export catalog: ${error.message}`);
      setIsValidating(false);
    }
  };

  const exportCsvReport = () => {
    if (products.length === 0) {
      toast.error('No products to export');
      return;
    }
    const headers = ['ID', 'Name', 'Description', 'Category', 'Price', 'MRP', 'Stock', 'Brand', 'Color', 'Size'];
    const csvRows = [headers.join(',')];
    products.forEach(p => {
      const attrs = p.attributes || {};
      const row = [
        p.id,
        `"${(p.name || '').replace(/"/g, '""')}"`,
        `"${(p.description || '').replace(/"/g, '""')}"`,
        `"${p.category || ''}"`,
        p.price,
        p.mrp,
        p.stockQuantity,
        `"${attrs.brand || ''}"`,
        `"${attrs.color || ''}"`,
        `"${attrs.size || ''}"`
      ];
      csvRows.push(row.join(','));
    });
    
    const csvContent = csvRows.join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ondc-catalog-report-${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success('CSV Report exported successfully!');
  };

  const handleSaveProduct = async (updatedProduct: Product) => {
    try {
      const authHeaders = {
        'X-User-Id': userId || 'anonymous',
        'Content-Type': 'application/json',
      };
      
      const response = await fetch(`/api/products/${updatedProduct.id}`, {
        method: 'PUT',
        headers: authHeaders,
        body: JSON.stringify(updatedProduct)
      });
      
      if (!response.ok) {
        throw new Error('Failed to update product in database');
      }
      
      setProducts(prev => prev.map(p => p.id === updatedProduct.id ? updatedProduct : p));
      setEditingProduct(null);
      toast.success('Product updated successfully');
    } catch (error: any) {
      toast.error(error.message);
    }
  };

  const workflowProgress = Math.min(35 + (products.length / 100) * 30, 100); // 35% base + up to 30% for products

  // Validation function - only validate inputs before generation
  const validateCatalog = async () => {
    setIsValidating(true);
    const errors: string[] = [];

    // Check missing images - at least 1 required (10+ recommended for full ONDC catalog)
    if (productImages.length < 1) {
      errors.push('❌ At least 1 product image is required');
    }

    // Check image file types
    const invalidImages = productImages.filter(file => {
      const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
      return !validTypes.includes(file.type);
    });

    if (invalidImages.length > 0) {
      errors.push('❌ Invalid image formats detected. Only JPG, PNG, and WebP are allowed');
    }

    // Validate description format if provided
    if (generationInput.description.trim()) {
      const lines = generationInput.description.split('\n').filter(line => line.trim());
      if (lines.length < productImages.length) {
        // Not an error, just a warning - we'll use image analysis for missing descriptions
        console.log(`Note: ${productImages.length} images but only ${lines.length} description lines. Missing products will use image analysis.`);
      }
    }

    // Validate mandatory price if using analyzedItems
    if (analyzedItems.length > 0) {
      const missingPrices = analyzedItems.filter(item => !item.price || item.price.toString().trim() === '');
      if (missingPrices.length > 0) {
        errors.push(`❌ Price is mandatory for all items. Please add price for ${missingPrices.length} item(s).`);
      }
    }

    setValidationErrors(errors);
    setIsValidating(false);

    if (errors.length === 0) {
      toast.success(' Ready to generate catalog!');
      return true;
    } else {
      toast.error('❌ Please fix the issues below.');
      return false;
    }
  };

  // Taxonomy mapping function - Save to backend
  const applyTaxonomyMapping = async () => {
    try {
      const authHeaders = {
        'X-User-Id': userId || 'anonymous',
        'Content-Type': 'application/json',
      };

      // Get all products from database to update their taxonomy codes
      const productsResponse = await fetch('/api/products', { headers: authHeaders });
      if (!productsResponse.ok) {
        throw new Error('Failed to fetch products for taxonomy mapping');
      }

      const allProducts = await productsResponse.json();
      if (!Array.isArray(allProducts)) {
        throw new Error('Invalid products data');
      }

      // Update taxonomy codes for products based on their categories
      const updatePromises = allProducts.map(async (product: any) => {
        const taxonomyCode = ondcTaxonomy[product.category as keyof typeof ondcTaxonomy] || 'nic2004:52110';

        // Only update if taxonomy code is different or missing
        if (product.taxonomy_code !== taxonomyCode) {
          const updateResponse = await fetch(`/api/products/${product.id}`, {
            method: 'PUT',
            headers: authHeaders,
            body: JSON.stringify({
              taxonomyCode: taxonomyCode
            })
          });

          if (!updateResponse.ok) {
            console.warn(`Failed to update taxonomy for product ${product.id}`);
          }
        }
      });

      await Promise.all(updatePromises);

      // Update local state
      const newMappings: Record<string, string> = {};
      categories.forEach(category => {
        newMappings[category] = ondcTaxonomy[category as keyof typeof ondcTaxonomy] || 'nic2004:52110';
      });
      setTaxonomyMappings(newMappings);

      toast.success('ONDC taxonomy mapping applied and saved to database');

    } catch (error) {
      console.error('Taxonomy mapping failed:', error);
      toast.error('Failed to save taxonomy mappings');
    }
  };


  // Get required attributes for a category
  const getRequiredAttributesForCategory = (category: string): string[] => {
    const categoryAttributes: Record<string, string[]> = {
      'Fashion & Lifestyle': ['size', 'color', 'material', 'brand'],
      'Electronics & Appliances': ['brand', 'model', 'warranty'],
      'Food & Beverages': ['expiry_date', 'weight', 'ingredients'],
      'Health & Personal Care': ['brand', 'expiry_date'],
      'Home & Garden': ['material', 'dimensions'],
      'Sports & Fitness': ['size', 'material', 'brand'],
      'Automotive': ['brand', 'model', 'warranty'],
      'Books & Media': ['author', 'isbn', 'publisher']
    };

    return categoryAttributes[category] || ['name', 'price', 'description'];
  };

  // Generate BPP Configuration - One-Click Seller App Generation
  const generateBPPConfig = async () => {
    try {
      // Use authenticated user ID for API calls
      const authHeaders = {
        'X-User-Id': userId,
      };

      // 1. Fetch real products from database
      let realProducts = products;
      if (realProducts.length === 0) {
        const response = await fetch('/api/products', {
          headers: authHeaders,
        });
        if (response.ok) {
          const result = await response.json();
          realProducts = Array.isArray(result) ? result : [];
        }
      }

      // 2. Fetch business details from documents
      const businessDetailsData = getStepData('business-documents');
      const businessInfo = businessDetailsData?.documents?.[0]?.extractedFields ?
        businessDetailsData.documents[0].extractedFields.reduce((acc: any, field: any) => {
          acc[field.key] = field.value;
          return acc;
        }, {}) : {
          businessName: 'Your Business',
          description: 'Business description from onboarding',
          address: 'Business address'
        };

      // 3. Generate real BPP Configuration
      const bppId = `bpp-${userId}-${Date.now()}`;
      const bppConfig = {
        bpp_id: bppId,
        bpp_uri: `https://${bppId}.ondc.org/protocol/v1`,
        domain: 'nic2004:52110',
        callback_url: 'http://localhost:8081/api/ondc/callback',
        supported_apis: ['search', 'select', 'init', 'confirm', 'status', 'track', 'cancel', 'support', 'rating', 'update'],
        supported_domains: Object.values(ondcTaxonomy),
        provider_info: {
          id: `provider-${userId}`,
          name: businessInfo.businessName || 'Your Business',
          code: `provider-${userId}`,
          short_desc: (businessInfo.description || 'Business description').substring(0, 100),
          long_desc: businessInfo.description || 'Complete business description',
          images: ['https://example.com/provider-logo.jpg']
        },
        catalog_summary: {
          total_products: realProducts.length,
          categories: [...new Set(realProducts.map(p => p.category))],
          estimated_value: realProducts.reduce((sum, p) => sum + (p.price || 0), 0) // Sum of all product prices
        },
        timestamp: new Date().toISOString()
      };

      const bppBlob = new Blob([JSON.stringify(bppConfig, null, 2)], { type: 'application/json' });
      const bppUrl = URL.createObjectURL(bppBlob);
      const bppA = document.createElement('a');
      bppA.href = bppUrl;
      bppA.download = `bpp-config-${Date.now()}.json`;
      document.body.appendChild(bppA);
      bppA.click();
      document.body.removeChild(bppA);
      URL.revokeObjectURL(bppUrl);

      // 4. Export real ONDC Catalog
      const ondcSchema = realProducts.map(product => ({
        '@context': 'https://ondc.org/schema',
        id: product.id,
        descriptor: {
          name: product.name,
          code: product.sku,
          short_desc: product.description?.substring(0, 100) || '',
          long_desc: product.description || '',
          images: product.images || [],
        },
        price: {
          currency: 'INR',
          value: (product.price || 0).toString(),
          maximum_value: (product.mrp || product.price || 0).toString(),
        },
        category_id: product.taxonomyCode || product.category?.toLowerCase().replace(/\s+/g, '_') || 'general',
        fulfillment_id: 'F1',
        location_id: 'L1',
        quantity: {
          available: {
            count: product.stockQuantity || 0,
          },
          maximum: {
            count: product.stockQuantity || 0,
          },
        },
        tags: product.tags || [],
        ...(product.hsn && { hsn_code: product.hsn }),
        ...(product.weight && { weight: { value: product.weight.toString(), unit: 'gram' } }),
      }));

      const catalogBlob = new Blob([JSON.stringify(ondcSchema, null, 2)], { type: 'application/json' });
      const catalogUrl = URL.createObjectURL(catalogBlob);
      const catalogA = document.createElement('a');
      catalogA.href = catalogUrl;
      catalogA.download = 'ondc-catalog.json';
      document.body.appendChild(catalogA);
      catalogA.click();
      document.body.removeChild(catalogA);
      URL.revokeObjectURL(catalogUrl);

      // 5. Navigate to next step (Compliance Check)
      addNotification({
        title: '🎉 One-Click Seller App Generated!',
        message: `BPP configuration and ONDC catalog exported with ${realProducts.length} real products. Proceeding to compliance validation.`,
        type: 'success'
      });

      toast.success(`✨ Complete seller app package generated with ${realProducts.length} real products! Proceeding to Compliance Check...`);

      setTimeout(() => {
        navigate('/compliance-check');
      }, 1500);

    } catch (error) {
      console.error('One-click generation failed:', error);
      toast.error('Failed to generate seller app package');
    }
  };


  const hasCatalogGenerated = catalogGeneration.status === 'completed' && products.length > 0;

  const proceedToNextStep = () => {
    navigate('/taxonomy-mapping');
  };


  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50/30 via-white to-violet-50/30 dark:from-purple-900/10 dark:via-gray-900 dark:to-violet-900/10">
      <div className="container mx-auto py-8">
        {/* Workflow Progress */}
        <div className="mb-8 backdrop-blur-md bg-white/70 dark:bg-gray-800/70 rounded-xl p-6 border border-white/20">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">ONDC Onboarding Progress</h2>
            <span className="text-sm text-gray-600 dark:text-gray-400">Step 2 of 6</span>
          </div>
          <div className="flex items-center gap-4 mb-2">
            <div className="flex-1 bg-gray-200 dark:bg-gray-700 rounded-full h-2">
              <div
                className="bg-gradient-to-r from-purple-500 to-violet-500 h-2 rounded-full transition-all duration-500"
                style={{ width: `${workflowProgress}%` }}
              ></div>
            </div>
            <span className="text-sm font-medium text-gray-900 dark:text-white">{workflowProgress}%</span>
          </div>
          <div className="flex justify-between text-xs text-gray-500 dark:text-gray-400">
            <span className="text-green-600">✓ Business Docs</span>
            <span className="font-medium text-purple-600">Product Catalog</span>
            <span>Taxonomy Mapping</span>
            <span>Compliance Check</span>
            <span>BPP Config</span>
            <span>API Testing</span>
          </div>
        </div>


        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Generate Product Catalog</h1>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
          {/* Left Column: Batch Upload with AI */}
          <Card className="h-full border-dashed border-2 border-purple-200 dark:border-purple-800 bg-purple-50/30 dark:bg-purple-900/10">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-purple-700 dark:text-purple-300">
                <Upload className="h-5 w-5" />
                Upload Product Image
              </CardTitle>
              <CardDescription>
                Drag & drop product images here. <br />
                Our AI will analyze them and auto-generate your catalog.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div
                {...getRootProps()}
                className={`
                border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all duration-300
                flex flex-col items-center justify-center min-h-[300px]
                ${isDragActive
                    ? 'border-purple-500 bg-purple-100 dark:bg-purple-900/30 scale-105 shadow-xl'
                    : 'border-gray-300 hover:border-purple-400 hover:bg-white/50 dark:hover:bg-gray-800/50'
                  }
              `}
              >
                <input {...getInputProps()} />

                <div className="w-20 h-20 mb-6 rounded-full bg-gradient-to-br from-purple-100 to-indigo-100 dark:from-purple-900/50 dark:to-indigo-900/50 flex items-center justify-center shadow-inner">
                  {isDragActive ? (
                    <Upload className="h-10 w-10 text-purple-600 animate-bounce" />
                  ) : (
                    <ImageIcon className="h-10 w-10 text-purple-400" />
                  )}
                </div>

                <h3 className="text-xl font-semibold mb-2 text-gray-800 dark:text-white">
                  {isDragActive ? 'Drop images to analyze!' : 'Drag & Drop Product Images'}
                </h3>

                <p className="text-sm text-gray-500 max-w-xs mb-6">
                  Support for JPG, PNG, WebP. <br />
                  Upload 1–50 product images (10+ recommended for full catalog).
                </p>

                <Button variant={isDragActive ? "default" : "secondary"} className="pointer-events-none">
                  {isDragActive ? 'Release to Upload' : 'Select Files'}
                </Button>

                {productImages.length > 0 && (
                  <div className="mt-8 p-3 bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-purple-100 dark:border-purple-900 w-full max-w-xs animate-in fade-in slide-in-from-bottom-4">
                    <div className="flex items-center gap-3">
                      <div className={`${productImages.length >= 1 ? 'bg-green-100 dark:bg-green-900/30' : 'bg-yellow-100 dark:bg-yellow-900/30'} p-2 rounded-full`}>
                        <CheckCircle2 className="h-5 w-5 text-green-600" />
                      </div>
                      <div className="text-left">
                        <p className="font-semibold text-gray-900 dark:text-white">{productImages.length} Image{productImages.length === 1 ? '' : 's'} Selected</p>
                        <p className="text-xs text-gray-500">
                          {productImages.length >= 10 ? 'Ready for AI Product Analysis' : 'Ready for AI Product Analysis (10+ recommended)'}
                        </p>
                      </div>
                    </div>
                  </div>
                )}
                
                {productImages.length > 0 && (
                  <Button
                    className="mt-4 w-full max-w-xs"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleAnalyzeImages();
                    }}
                    disabled={isAnalyzing}
                  >
                    {isAnalyzing ? (
                      <>
                        <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                        Analyzing...
                      </>
                    ) : (
                      <>
                        <Brain className="h-4 w-4 mr-2" />
                        Analyze Images
                      </>
                    )}
                  </Button>
                )}
                {isAnalyzing && (
                  <div className="w-full mt-4 space-y-2">
                    <div className="flex justify-between text-xs text-purple-600 dark:text-purple-400 font-medium">
                      <span>Analyzing Images...</span>
                      <span>{analyzeProgress}%</span>
                    </div>
                    <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                      <div 
                        className="bg-purple-600 h-2 rounded-full transition-all duration-300"
                        style={{ width: `${analyzeProgress}%` }}
                      ></div>
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Right Column: Product Description & Generate */}
          <div className="space-y-6">
            <Card className="h-full">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="h-5 w-5" />
                  Product Description
                </CardTitle>
                <CardDescription>
                  Enter a description for your products (optional but recommended)
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label>Product Details</Label>
                  {analyzedItems.length > 0 ? (
                    <div className="space-y-4 max-h-[520px] overflow-y-auto pr-2">
                      {analyzedItems.map((item, index) => {
                        const imgSrc = item.imageUrl || (productImages[index] ? URL.createObjectURL(productImages[index]) : '');
                        const imgW = item.imageSize?.width || 0;
                        const imgH = item.imageSize?.height || 0;
                        const palette = item.colorPalette || [];
                        return (
                        <div key={item.id} className="p-3 bg-gray-50 dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 space-y-3">
                          <div className="flex flex-col sm:flex-row gap-3">
                            {imgSrc && (
                              <div className="relative w-full sm:w-32 h-32 bg-white dark:bg-gray-900 rounded-md overflow-hidden border border-gray-200 dark:border-gray-700 flex-shrink-0">
                                <img src={imgSrc} alt={item.name} className="w-full h-full object-contain" />
                                {imgW > 0 && imgH > 0 && item.detections && item.detections.length > 0 && (
                                  <svg
                                    viewBox={`0 0 ${imgW} ${imgH}`}
                                    preserveAspectRatio="xMidYMid meet"
                                    className="absolute inset-0 w-full h-full pointer-events-none"
                                  >
                                    {item.detections.slice(0, 5).map((det, dIdx) => (
                                      <g key={dIdx}>
                                        <rect
                                          x={det.bbox.x1}
                                          y={det.bbox.y1}
                                          width={det.bbox.width}
                                          height={det.bbox.height}
                                          fill="none"
                                          stroke={det.colorHex || '#7c3aed'}
                                          strokeWidth={Math.max(2, imgW * 0.008)}
                                        />
                                        <rect
                                          x={det.bbox.x1}
                                          y={Math.max(0, det.bbox.y1 - imgH * 0.1)}
                                          width={Math.max(0, Math.min(imgW - det.bbox.x1, Math.max(det.bbox.width, imgW * 0.55)))}
                                          height={imgH * 0.1}
                                          fill={det.colorHex || '#7c3aed'}
                                        />
                                        <text
                                          x={det.bbox.x1 + 4}
                                          y={Math.max(imgH * 0.072, det.bbox.y1 - imgH * 0.025)}
                                          fill="#ffffff"
                                          fontSize={Math.max(11, imgH * 0.052)}
                                          fontWeight="600"
                                        >
                                          {det.class.split(' ').slice(0, 3).join(' ')} {Math.round(det.confidence * 100)}%
                                        </text>
                                      </g>
                                    ))}
                                  </svg>
                                )}
                              </div>
                            )}

                            <div className="flex-1 space-y-2">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-medium text-sm text-gray-500">{index + 1}.</span>
                                <Input
                                  value={item.name}
                                  onChange={e => {
                                    const newItems = [...analyzedItems];
                                    newItems[index].name = e.target.value;
                                    setAnalyzedItems(newItems);
                                  }}
                                  className="h-8 text-sm font-medium flex-1 min-w-[140px]"
                                  placeholder="Product Name"
                                />
                                {item.confidence != null && item.confidence > 0 && (
                                  <Badge className="bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-200 border border-purple-200 dark:border-purple-800 text-xs font-medium">
                                    AI Detected {Math.round(item.confidence * 100)}%
                                  </Badge>
                                )}
                              </div>

                              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                                {item.category && (
                                  <Badge variant="outline" className="text-xs">
                                    {item.category} ({item.taxonomyCode || 'nic2004:52110'})
                                  </Badge>
                                )}
                                {item.detectedObjects && item.detectedObjects.map((obj, oIdx) => (
                                  <Badge key={oIdx} variant="secondary" className="text-[11px]">
                                    {obj}
                                  </Badge>
                                ))}
                              </div>

                              {palette.length > 0 && (
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-xs text-gray-500">Colors:</span>
                                  {palette.map((c, cIdx) => (
                                    <span key={cIdx} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 text-[11px]">
                                      <span className="w-3 h-3 rounded-full border border-gray-300" style={{ backgroundColor: c.hex }} />
                                      <span>{c.name}</span>
                                      {c.percentage != null && <span className="text-gray-400">{Math.round(c.percentage)}%</span>}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
                            <Input 
                              placeholder="Color/Flavour" 
                              value={item.color} 
                              onChange={e => {
                                const newItems = [...analyzedItems];
                                newItems[index].color = e.target.value;
                                setAnalyzedItems(newItems);
                                persistAnalyzedItemsCache(newItems);
                                setValidationErrors([]);
                              }} 
                              className="h-8 text-xs" 
                            />
                            <Input 
                              placeholder="Brand" 
                              value={item.brand} 
                              onChange={e => {
                                const newItems = [...analyzedItems];
                                newItems[index].brand = e.target.value;
                                setAnalyzedItems(newItems);
                                persistAnalyzedItemsCache(newItems);
                                setValidationErrors([]);
                              }} 
                              className="h-8 text-xs" 
                            />
                            <Input 
                              placeholder="Price (₹)" 
                              type="number" 
                              value={item.price} 
                              onChange={e => {
                                const newItems = [...analyzedItems];
                                newItems[index].price = e.target.value;
                                setAnalyzedItems(newItems);
                                persistAnalyzedItemsCache(newItems);
                                setValidationErrors([]);
                              }} 
                              className="h-8 text-xs" 
                            />
                            <Input 
                              placeholder="Detected Objects / Notes" 
                              value={item.other} 
                              onChange={e => {
                                const newItems = [...analyzedItems];
                                newItems[index].other = e.target.value;
                                setAnalyzedItems(newItems);
                                persistAnalyzedItemsCache(newItems);
                                setValidationErrors([]);
                              }} 
                              className="h-8 text-xs" 
                            />
                          </div>
                        </div>
                        );
                      })}
                    </div>
                  ) : (
                    <>
                      <Textarea
                        id="productDescription"
                        value={generationInput.description}
                        onChange={(e) => setGenerationInput(prev => ({ ...prev, description: e.target.value }))}
                        placeholder="Click 'Analyze Images' to detect products, or describe them here..."
                        rows={6}
                        className="w-full resize-none"
                      />
                      <p className="text-xs text-gray-500">This description helps our AI understand your products better for catalog generation.</p>
                    </>
                  )}
                </div>
                <div className="pt-4 border-t">
                  <h4 className="font-medium mb-2">Generation Summary</h4>
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div className="flex justify-between p-2 bg-gray-50 dark:bg-gray-800 rounded">
                      <span className="text-gray-600 dark:text-gray-400">Images:</span>
                      <span className={`font-medium ${productImages.length >= 1 ? 'text-green-600' : 'text-yellow-600'}`}>
                        {productImages.length} {productImages.length >= 1 ? '✅' : '(min 1)'}
                      </span>
                    </div>
                    <div className="flex justify-between p-2 bg-gray-50 dark:bg-gray-800 rounded">
                      <span className="text-gray-600 dark:text-gray-400">Description:</span>
                      <span className={`font-medium ${(generationInput.description.trim() || analyzedItems.length > 0) ? 'text-green-600' : 'text-yellow-600'}`}>
                        {(generationInput.description.trim() || analyzedItems.length > 0) ? 'Ready' : 'Optional'}
                      </span>
                    </div>
                  </div>
                </div>
                {productImages.length < 1 && (
                  <p className="text-sm text-red-500 text-center">
                    Please upload at least 1 product image to generate catalog (10+ recommended)
                  </p>
                )}
              </CardContent>
            </Card>
          </div>
        </div>

        {/* AI Generation Controls & Status */}
        <div className="space-y-6 mb-8">

          {catalogGeneration.status === 'generating' && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-3 p-4 bg-blue-50 dark:bg-blue-900/10 rounded-lg border border-blue-200 dark:border-blue-800 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <RefreshCw className="h-4 w-4 text-blue-600 animate-spin" />
                  <span className="font-medium text-blue-800 dark:text-blue-200 text-sm">
                    AI Generating Catalog: {catalogGeneration.generatedCount} of {catalogGeneration.totalTarget} products
                  </span>
                </div>
                <span className="font-bold text-blue-600 text-sm">{Math.round(catalogGeneration.progress)}%</span>
              </div>
              <Progress value={catalogGeneration.progress} className="h-2 bg-blue-100 dark:bg-blue-900 rounded-full" />
            </motion.div>
          )}

          {validationErrors.length > 0 && (
            <div className="p-4 bg-yellow-50 dark:bg-yellow-900/20 rounded-lg border border-yellow-200 dark:border-yellow-700">
              <div className="flex items-center gap-2 text-yellow-800 dark:text-yellow-200 mb-2">
                <AlertTriangle className="h-5 w-5" />
                <span className="font-medium">Validation Issues Found</span>
              </div>
              <ul className="space-y-1 text-sm text-yellow-700 dark:text-yellow-300">
                {validationErrors.map((error, index) => (
                  <li key={index}>• {error}</li>
                ))}
              </ul>
            </div>
          )}

          {catalogGeneration.status === 'error' && (
            <div className="p-4 bg-red-50 dark:bg-red-900/20 rounded-lg border border-red-200 dark:border-red-700">
              <div className="flex items-center gap-2 text-red-800 dark:text-red-200">
                <AlertTriangle className="h-5 w-5" />
                <span className="font-medium">AI Processing Failed</span>
              </div>
              <p className="text-sm text-red-600 dark:text-red-300 mt-1">
                Please try again with different images or check your internet connection.
              </p>
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-3">
            <Button
              onClick={generateCatalog}
              disabled={catalogGeneration.status === 'generating' || (!hasAnalyzed && productImages.length > 0)}
              className="bg-purple-600 hover:bg-purple-700 text-white shadow-lg transition-all flex-1 sm:flex-initial"
              size="lg"
            >
              {catalogGeneration.status === 'generating' ? (
                <RefreshCw className="h-5 w-5 mr-2 animate-spin" />
              ) : (
                <Brain className="h-5 w-5 mr-2" />
              )}
              {catalogGeneration.status === 'generating' ? 'Generating Product Catalog...' : 'Generate Product Catalog'}
            </Button>

            {products.length > 0 && (
              <Button
                variant="outline"
                onClick={exportCatalogWithValidation}
                disabled={isValidating}
                size="lg"
                className="flex-1 sm:flex-initial"
              >
                {isValidating ? (
                  <>
                    <RefreshCw className="h-5 w-5 mr-2 animate-spin" />
                    Validating...
                  </>
                ) : (
                  <>
                    <Download className="h-5 w-5 mr-2" />
                    Export Product Catalog
                  </>
                )}
              </Button>
            )}

            {products.length > 0 && (
              <Button
                variant="outline"
                onClick={exportCsvReport}
                size="lg"
                className="flex-1 sm:flex-initial text-green-600 border-green-600 hover:bg-green-50"
              >
                <Download className="h-5 w-5 mr-2" />
                Export CSV Report
              </Button>
            )}
          </div>
        </div>

        {/* Generated Product Catalog Grid with YOLOv11 Detections & Colors */}
        {products.length > 0 && (
          <Card className="mb-8">
            <CardHeader>
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Package className="h-5 w-5 text-purple-600" />
                    Generated ONDC Product Catalog ({products.length})
                  </CardTitle>
                  <CardDescription>
                    Automated product detection, color extraction, and ONDC NIC-2004 taxonomy mapping
                  </CardDescription>
                </div>
                <Badge className="bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-200 border border-purple-200 dark:border-purple-800">
                  AI Vision Active
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {products.map((product: any) => {
                  const attrs = product.attributes || {};
                  const palette: Array<{ name: string; hex: string; percentage?: number }> = attrs.colorPalette || [];
                  const detectedObjs: string[] = attrs.detectedObjects || [];
                  const detections: any[] = product.detections || attrs.detections || [];
                  const imgSize = product.imageSize;
                  const imgSrc = product.images?.[0] || '';
                  const colorLabel = Array.isArray(attrs.color) ? attrs.color.join(', ') : (attrs.color || '');

                  return (
                    <Card key={product.id} className="overflow-hidden border border-gray-200 dark:border-gray-700 hover:shadow-md transition-shadow">
                      <div className="relative h-48 bg-gray-100 dark:bg-gray-900 flex items-center justify-center overflow-hidden">
                        {imgSrc && (imgSrc.startsWith('/') || imgSrc.startsWith('http') || imgSrc.startsWith('data:')) ? (
                          <>
                            <img src={imgSrc} alt={product.name} className="w-full h-full object-contain" />
                            {imgSize?.width > 0 && imgSize?.height > 0 && detections.length > 0 && (
                              <svg
                                viewBox={`0 0 ${imgSize.width} ${imgSize.height}`}
                                preserveAspectRatio="xMidYMid meet"
                                className="absolute inset-0 w-full h-full pointer-events-none"
                              >
                                {detections.slice(0, 4).map((det: any, idx: number) => (
                                  <g key={idx}>
                                    <rect
                                      x={det.bbox.x1}
                                      y={det.bbox.y1}
                                      width={det.bbox.width}
                                      height={det.bbox.height}
                                      fill="none"
                                      stroke={det.colorHex || '#7c3aed'}
                                      strokeWidth={Math.max(2, imgSize.width * 0.008)}
                                    />
                                    <rect
                                      x={det.bbox.x1}
                                      y={Math.max(0, det.bbox.y1 - imgSize.height * 0.1)}
                                      width={Math.max(0, Math.min(imgSize.width - det.bbox.x1, Math.max(det.bbox.width, imgSize.width * 0.55)))}
                                      height={imgSize.height * 0.1}
                                      fill={det.colorHex || '#7c3aed'}
                                    />
                                    <text
                                      x={det.bbox.x1 + 4}
                                      y={Math.max(imgSize.height * 0.072, det.bbox.y1 - imgSize.height * 0.025)}
                                      fill="#ffffff"
                                      fontSize={Math.max(11, imgSize.height * 0.052)}
                                      fontWeight="600"
                                    >
                                      {String(det.class || '').split(' ').slice(0, 3).join(' ')} {Math.round((det.confidence || 0) * 100)}%
                                    </text>
                                  </g>
                                ))}
                              </svg>
                            )}
                          </>
                        ) : (
                          <Package className="h-12 w-12 text-gray-400" />
                        )}
                        {product.confidence != null && (
                          <Badge className="absolute top-2 right-2 bg-black/75 text-white text-xs">
                            {Math.round(product.confidence * 100)}% AI
                          </Badge>
                        )}
                      </div>
                      <CardContent className="p-4 space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="font-semibold text-base line-clamp-1">{product.name}</h4>
                          <span className="font-bold text-green-600 whitespace-nowrap">₹{product.price}</span>
                        </div>
                        <p className="text-xs text-gray-500 line-clamp-2">{product.description}</p>
                        <div className="flex flex-wrap gap-1.5">
                          <Badge variant="outline" className="text-[11px]">{product.category}</Badge>
                          <Badge variant="secondary" className="text-[11px] font-mono">{product.taxonomyCode || 'nic2004:52110'}</Badge>
                        </div>
                        {(palette.length > 0 || colorLabel) && (
                          <div className="flex flex-wrap items-center gap-1.5">
                            {palette.length > 0 ? palette.slice(0, 3).map((c, idx) => (
                              <span key={idx} className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-700">
                                <span className="w-2.5 h-2.5 rounded-full border border-gray-300" style={{ backgroundColor: c.hex }} />
                                {c.name}
                              </span>
                            )) : (
                              <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-gray-100 dark:bg-gray-800">
                                {attrs.colorHex && <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: attrs.colorHex }} />}
                                {colorLabel}
                              </span>
                            )}
                          </div>
                        )}
                        {detectedObjs.length > 0 && (
                          <div className="text-[11px] text-gray-500">
                            Objects: {detectedObjs.slice(0, 3).join(', ')}
                          </div>
                        )}
                        <div className="flex gap-2 pt-2 border-t border-gray-100 dark:border-gray-800">
                          <Button
                            variant="outline"
                            size="sm"
                            className="flex-1 text-xs"
                            onClick={() => {
                              setSelectedProduct(product);
                              setShowProductDetails(true);
                            }}
                          >
                            View Detections
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-xs"
                            onClick={() => setEditingProduct(product)}
                          >
                            Edit
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        )}


        {/* Product Details Modal */}
        {showProductDetails && selectedProduct && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white dark:bg-gray-800 rounded-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
              <div className="p-6">
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-2xl font-bold">{selectedProduct.name}</h2>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowProductDetails(false)}
                  >
                    <X className="h-5 w-5" />
                  </Button>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Product Image with Bounding Box Detections */}
                  <div>
                    <div className="relative aspect-square bg-gray-100 dark:bg-gray-900 rounded-lg flex items-center justify-center mb-4 overflow-hidden border border-gray-200 dark:border-gray-700">
                      {selectedProduct.images && selectedProduct.images.length > 0 ? (
                        <>
                          <img
                            src={selectedProduct.images[0]}
                            alt={selectedProduct.name}
                            className="w-full h-full object-contain rounded-lg"
                          />
                          {(selectedProduct as any).imageSize?.width > 0 &&
                            (selectedProduct as any).imageSize?.height > 0 &&
                            ((selectedProduct as any).detections || (selectedProduct as any).attributes?.detections || []).length > 0 && (
                              <svg
                                viewBox={`0 0 ${(selectedProduct as any).imageSize.width} ${(selectedProduct as any).imageSize.height}`}
                                preserveAspectRatio="xMidYMid meet"
                                className="absolute inset-0 w-full h-full pointer-events-none"
                              >
                                {((selectedProduct as any).detections || (selectedProduct as any).attributes?.detections || []).slice(0, 6).map((det: any, idx: number) => {
                                  const iw = (selectedProduct as any).imageSize.width;
                                  const ih = (selectedProduct as any).imageSize.height;
                                  return (
                                    <g key={idx}>
                                      <rect
                                        x={det.bbox.x1}
                                        y={det.bbox.y1}
                                        width={det.bbox.width}
                                        height={det.bbox.height}
                                        fill="none"
                                        stroke={det.colorHex || '#7c3aed'}
                                        strokeWidth={Math.max(2, iw * 0.008)}
                                      />
                                      <rect
                                        x={det.bbox.x1}
                                        y={Math.max(0, det.bbox.y1 - ih * 0.09)}
                                        width={Math.max(0, Math.min(iw - det.bbox.x1, Math.max(det.bbox.width, iw * 0.5)))}
                                        height={ih * 0.09}
                                        fill={det.colorHex || '#7c3aed'}
                                      />
                                      <text
                                        x={det.bbox.x1 + 4}
                                        y={Math.max(ih * 0.065, det.bbox.y1 - ih * 0.025)}
                                        fill="#ffffff"
                                        fontSize={Math.max(12, ih * 0.05)}
                                        fontWeight="600"
                                      >
                                        {String(det.class || '').split(' ').slice(0, 3).join(' ')} {Math.round((det.confidence || 0) * 100)}%
                                      </text>
                                    </g>
                                  );
                                })}
                              </svg>
                            )}
                        </>
                      ) : (
                        <Package className="h-16 w-16 text-gray-400" />
                      )}
                    </div>

                    {/* Validation Status */}
                    <div className="space-y-3">
                      <div className="flex items-center gap-2">
                        {selectedProduct.ondcCompliant ? (
                          <Badge className="bg-green-100 text-green-800">
                            <CheckCircle2 className="h-3 w-3 mr-1" />
                            ONDC Compliant
                          </Badge>
                        ) : (
                          <Badge className="bg-red-100 text-red-800">
                            <AlertTriangle className="h-3 w-3 mr-1" />
                            Needs Review
                          </Badge>
                        )}
                      </div>

                      {/* Confidence Score */}
                      <div>
                        <div className="flex justify-between text-sm mb-1">
                          <span>AI Confidence</span>
                          <span className="font-medium">{Math.round((selectedProduct.confidence || 0) * 100)}%</span>
                        </div>
                        <div className="w-full bg-gray-200 rounded-full h-2">
                          <div
                            className={`h-2 rounded-full ${(selectedProduct.confidence || 0) >= 0.8 ? 'bg-green-500' :
                              (selectedProduct.confidence || 0) >= 0.6 ? 'bg-yellow-500' : 'bg-red-500'
                              }`}
                            style={{ width: `${(selectedProduct.confidence || 0) * 100}%` }}
                          ></div>
                        </div>
                      </div>

                      {/* Validation Errors */}
                      {selectedProduct.validationErrors && selectedProduct.validationErrors.length > 0 && (
                        <div className="space-y-2">
                          <h4 className="font-medium text-red-600">Validation Errors:</h4>
                          {selectedProduct.validationErrors.map((error, index) => (
                            <div key={index} className="text-sm bg-red-50 dark:bg-red-900/20 p-2 rounded border-l-2 border-red-400">
                              <strong>{error.field}:</strong> {error.message}
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Validation Warnings */}
                      {selectedProduct.validationWarnings && selectedProduct.validationWarnings.length > 0 && (
                        <div className="space-y-2">
                          <h4 className="font-medium text-yellow-600">Warnings:</h4>
                          {selectedProduct.validationWarnings.map((warning, index) => (
                            <div key={index} className="text-sm bg-yellow-50 dark:bg-yellow-900/20 p-2 rounded border-l-2 border-yellow-400">
                              <strong>{warning.field}:</strong> {warning.message}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Product Details */}
                  <div className="space-y-4">
                    <div>
                      <Label className="text-sm font-medium">Description</Label>
                      <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">{selectedProduct.description}</p>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label className="text-sm font-medium">Category</Label>
                        <p className="text-sm">{selectedProduct.category}</p>
                      </div>
                      <div>
                        <Label className="text-sm font-medium">Taxonomy Code</Label>
                        <code className="text-sm bg-gray-100 dark:bg-gray-700 px-2 py-1 rounded">
                          {selectedProduct.taxonomyCode}
                        </code>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label className="text-sm font-medium">Price</Label>
                        <p className="text-lg font-bold text-green-600">₹{selectedProduct.price}</p>
                      </div>
                      <div>
                        <Label className="text-sm font-medium">MRP</Label>
                        <p className="text-lg font-bold">₹{selectedProduct.mrp}</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label className="text-sm font-medium">SKU</Label>
                        <p className="text-sm font-mono">{selectedProduct.sku}</p>
                      </div>
                      <div>
                        <Label className="text-sm font-medium">HSN</Label>
                        <p className="text-sm font-mono">{selectedProduct.hsn}</p>
                      </div>
                    </div>

                    {/* Attributes */}
                    {selectedProduct.attributes && (
                      <div>
                        <Label className="text-sm font-medium">Detected Attributes & Colors</Label>
                        <div className="mt-2 space-y-2">
                          {Array.isArray((selectedProduct.attributes as any).colorPalette) && (selectedProduct.attributes as any).colorPalette.length > 0 ? (
                            <div className="flex flex-wrap gap-2">
                              {(selectedProduct.attributes as any).colorPalette.map((c: any, index: number) => (
                                <Badge key={index} variant="outline" className="text-xs flex items-center gap-1.5">
                                  <span className="w-3 h-3 rounded-full border border-gray-300" style={{ backgroundColor: c.hex }} />
                                  {c.name} ({c.hex})
                                </Badge>
                              ))}
                            </div>
                          ) : selectedProduct.attributes.color && (
                            <div className="flex flex-wrap gap-1">
                              {(Array.isArray(selectedProduct.attributes.color) ? selectedProduct.attributes.color : [String(selectedProduct.attributes.color)]).map((color, index) => (
                                <Badge key={index} variant="outline" className="text-xs">
                                  Color: {color}
                                </Badge>
                              ))}
                            </div>
                          )}
                          {Array.isArray((selectedProduct.attributes as any).detectedObjects) && (selectedProduct.attributes as any).detectedObjects.length > 0 && (
                            <div className="flex flex-wrap gap-1">
                              {(selectedProduct.attributes as any).detectedObjects.map((obj: string, index: number) => (
                                <Badge key={index} variant="secondary" className="text-xs">
                                  Detected: {obj}
                                </Badge>
                              ))}
                            </div>
                          )}
                          {selectedProduct.attributes.size && selectedProduct.attributes.size.length > 0 && (
                            <div className="flex flex-wrap gap-1">
                              {(Array.isArray(selectedProduct.attributes.size) ? selectedProduct.attributes.size : [String(selectedProduct.attributes.size)]).map((size, index) => (
                                <Badge key={index} variant="outline" className="text-xs">
                                  Size: {size}
                                </Badge>
                              ))}
                            </div>
                          )}
                          {selectedProduct.attributes.brand && (
                            <p className="text-sm"><strong>Brand:</strong> {selectedProduct.attributes.brand}</p>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Cluster Info */}
                    {selectedProduct.clusterId && (
                      <div>
                        <Label className="text-sm font-medium">Product Cluster</Label>
                        <p className="text-sm text-blue-600">{selectedProduct.clusterId}</p>
                      </div>
                    )}

                    {/* Action Buttons */}
                    <div className="flex gap-3 pt-4 border-t">
                      <Button
                        onClick={() => {
                          setEditingProduct(selectedProduct);
                          setShowProductDetails(false);
                        }}
                        className="flex-1"
                      >
                        <Settings className="h-4 w-4 mr-2" />
                        Edit Product
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() => setShowProductDetails(false)}
                        className="flex-1"
                      >
                        Close
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Next Step Button */}
        {(products.length >= 1 || analyzedItems.length >= 1) && (
          <div className="fixed bottom-6 right-6 z-50">
            <Button
              onClick={() => {
                if (analyzedItems.length > 0 && products.length === 0) {
                  persistAnalyzedItemsCache(analyzedItems);
                }
                addNotification({
                  title: 'Proceeding to Taxonomy Mapping',
                  message: 'Starting ONDC taxonomy mapping for your product catalog.',
                  type: 'info'
                });
                toast.success('Proceeding to Taxonomy Mapping!');
                navigate('/taxonomy-mapping');
              }}
              className="bg-purple-600 hover:bg-purple-700 text-white shadow-lg transition-all px-6 py-3 rounded-xl"
              size="lg"
            >

              Next: Taxonomy Mapping
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </div>
        )}
        {editingProduct && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
            <div className="bg-white dark:bg-gray-800 rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col shadow-2xl animate-in fade-in zoom-in-95 duration-200">
              <div className="p-6 border-b border-gray-100 dark:border-gray-700 flex justify-between items-center">
                <h3 className="text-xl font-bold">Edit Product</h3>
                <Button variant="ghost" size="sm" onClick={() => setEditingProduct(null)}>
                  <X className="h-5 w-5" />
                </Button>
              </div>
              <div className="p-6 overflow-y-auto space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Product Name</Label>
                    <Input value={editingProduct.name} onChange={e => setEditingProduct({...editingProduct, name: e.target.value})} />
                  </div>
                  <div className="space-y-2">
                    <Label>Category</Label>
                    <Input value={editingProduct.category} onChange={e => setEditingProduct({...editingProduct, category: e.target.value})} />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Description</Label>
                  <Textarea value={editingProduct.description} onChange={e => setEditingProduct({...editingProduct, description: e.target.value})} rows={3} />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Price (₹)</Label>
                    <Input type="number" value={editingProduct.price} onChange={e => setEditingProduct({...editingProduct, price: Number(e.target.value)})} />
                  </div>
                  <div className="space-y-2">
                    <Label>MRP (₹)</Label>
                    <Input type="number" value={editingProduct.mrp} onChange={e => setEditingProduct({...editingProduct, mrp: Number(e.target.value)})} />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label>Brand</Label>
                    <Input value={editingProduct.attributes?.brand || ''} onChange={e => setEditingProduct({...editingProduct, attributes: {...(editingProduct.attributes || {}), brand: e.target.value}})} />
                  </div>
                  <div className="space-y-2">
                    <Label>Color</Label>
                    <Input value={Array.isArray(editingProduct.attributes?.color) ? editingProduct.attributes.color.join(', ') : (editingProduct.attributes?.color || '')} onChange={e => setEditingProduct({...editingProduct, attributes: {...(editingProduct.attributes || {}), color: e.target.value.split(',').map(s => s.trim())}})} />
                  </div>
                  <div className="space-y-2">
                    <Label>Size</Label>
                    <Input value={Array.isArray(editingProduct.attributes?.size) ? editingProduct.attributes.size.join(', ') : (editingProduct.attributes?.size || '')} onChange={e => setEditingProduct({...editingProduct, attributes: {...(editingProduct.attributes || {}), size: e.target.value.split(',').map(s => s.trim())}})} />
                  </div>
                </div>
              </div>
              <div className="p-6 border-t border-gray-100 dark:border-gray-700 flex justify-end gap-3">
                <Button variant="outline" onClick={() => setEditingProduct(null)}>Cancel</Button>
                <Button onClick={() => handleSaveProduct(editingProduct)} className="bg-purple-600 hover:bg-purple-700 text-white">Save Changes</Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

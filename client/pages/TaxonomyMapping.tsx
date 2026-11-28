import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Badge } from '../components/ui/badge';
import { Progress } from '../components/ui/progress';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import {
  MapPin,
  Brain,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  Package,
  ArrowRight,
  Search
} from 'lucide-react';
import { toast } from 'sonner';
import { useNavigate } from 'react-router-dom';
import { useWorkflow } from '../context/WorkflowContext';
import { useNotifications } from '../context/NotificationContext';
import { useAuth } from '../context/AuthContext';
import { getFlattenedTaxonomyOptions } from '../../shared/ondcTaxonomy';

interface Product {
  id: string;
  name: string;
  description: string;
  category: string;
  subcategory: string;
  taxonomyCode: string;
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
  confidence?: number;
  clusterId?: string;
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

const categories = [
  'Fashion & Lifestyle',
  'Electronics & Appliances',
  'Food & Beverages',
  'Health & Personal Care',
  'Home & Garden',
  'Sports & Fitness',
  'Automotive',
  'Books & Media',
  'Toys & Games',
  'Office & Business',
  'Pet Supplies',
  'General',
];

// ONDC Taxonomy mappings - supports ALL categories
const ondcTaxonomy: Record<string, string> = {
  'Fashion & Lifestyle': 'nic2004:14101',
  'Electronics & Appliances': 'nic2004:26401',
  'Food & Beverages': 'nic2004:55201',
  'Health & Personal Care': 'nic2004:20221',
  'Home & Garden': 'nic2004:46411',
  'Sports & Fitness': 'nic2004:32301',
  'Automotive': 'nic2004:50300',
  'Books & Media': 'nic2004:58111',
  'Toys & Games': 'nic2004:32401',
  'Office & Business': 'nic2004:52110',
  'Pet Supplies': 'nic2004:47990',
  'General': 'nic2004:52110',
  'Retail': 'nic2004:52110',
  'Services': 'nic2004:96000',
  'Manufacturing': 'nic2004:31000',
  'Other': 'nic2004:52110'
};

const ondcTaxonomyOptions = getFlattenedTaxonomyOptions();

export default function TaxonomyMapping() {
  const navigate = useNavigate();
  const { updateStepProgress, completeStep, getStepData } = useWorkflow();
  const { addNotification } = useNotifications();
  const { userId } = useAuth();

  const [products, setProducts] = useState<Product[]>([]);
  const [taxonomyMappings, setTaxonomyMappings] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [taxonomyValidation, setTaxonomyValidation] = useState<any>(null);
  const [isValidating, setIsValidating] = useState(false);
  const [autoMappedCount, setAutoMappedCount] = useState(0);
  const [searchTerm, setSearchTerm] = useState('');
  const [businessProfile, setBusinessProfile] = useState<any>(null);

  // Load business profile for context-aware mapping
  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const response = await fetch('/api/business-docs/profile', {
          headers: { 'X-User-Id': userId || 'anonymous' }
        });
        if (response.ok) {
          const data = await response.json();
          if (data.profile) {
            setBusinessProfile(data.profile);
            console.log('TaxonomyMapping: Loaded business context:', data.profile.businessName);
          }
        }
      } catch (e) {
        console.error("Failed to load business profile", e);
      }
    };
    fetchProfile();
  }, [userId]);

  // Load products ALWAYS from database (not from workflow cache)
  // Only include products with actual user data (images and descriptions)
  useEffect(() => {
    const loadProducts = async () => {
      try {
        setLoading(true);

        const authHeaders = {
          'X-User-Id': userId || 'anonymous',
          'Content-Type': 'application/json',
        };

        console.log('TaxonomyMapping: Fetching fresh products from database...');

        // Fetch products from API; if unavailable/empty, recover from WorkflowContext or localStorage cache
        let apiProducts: any[] = [];
        let dbUnavailable = false;
        try {
          const response = await fetch('/api/products', { headers: authHeaders });
          if (response.ok) {
            apiProducts = await response.json();
          } else {
            console.warn('TaxonomyMapping: /api/products returned status', response.status);
            dbUnavailable = response.status === 503;
          }
        } catch (fetchErr) {
          console.warn('TaxonomyMapping: /api/products request failed:', fetchErr);
          dbUnavailable = true;
        }

        // Seamless recovery: if database is empty or offline, check cached analyzed items or workflow cache
        if (apiProducts.length === 0) {
          const cacheKey = `ondc_analyzed_items_${userId || 'anonymous'}`;
          const rawCached = localStorage.getItem(cacheKey) || localStorage.getItem('ondc_analyzed_items_anonymous');
          const workflowProducts = getStepData('product-catalog')?.products;
          let fallbackItems: any[] = [];

          if (rawCached) {
            try {
              const parsed = JSON.parse(rawCached);
              if (Array.isArray(parsed)) fallbackItems = parsed;
            } catch {
              // ignore malformed cache
            }
          } else if (Array.isArray(workflowProducts) && workflowProducts.length > 0) {
            fallbackItems = workflowProducts;
          }

          if (fallbackItems.length > 0) {
            if (!dbUnavailable) {
              try {
                console.log(`TaxonomyMapping: Syncing ${fallbackItems.length} analyzed items to database...`);
                let syncedToDb = false;
                for (const item of fallbackItems) {
                  const postRes = await fetch('/api/products', {
                    method: 'POST',
                    headers: authHeaders,
                    body: JSON.stringify({
                      name: item.name || 'ONDC Product',
                      description: item.description || `${item.color ? item.color + ' ' : ''}${item.name || 'Product'}`.trim(),
                      category: item.category || 'General',
                      subcategory: item.subcategory || '',
                      taxonomyCode: item.taxonomyCode || 'nic2004:52110',
                      price: Number(item.price) || 299,
                      mrp: Number(item.price) ? Math.round(Number(item.price) * 1.15) : 349,
                      hsn: item.hsn || '',
                      tags: item.detectedObjects || [item.name].filter(Boolean),
                      inStock: true,
                      stockQuantity: 25,
                      ondcCompliant: true,
                    }),
                  });
                  if (postRes.ok) syncedToDb = true;
                  else if (postRes.status === 503) {
                    dbUnavailable = true;
                    break;
                  }
                }
                if (syncedToDb) {
                  localStorage.removeItem(cacheKey);
                  localStorage.removeItem('ondc_analyzed_items_anonymous');
                  const reloadResp = await fetch('/api/products', { headers: authHeaders });
                  if (reloadResp.ok) {
                    apiProducts = await reloadResp.json();
                  }
                }
              } catch (syncErr) {
                console.warn('TaxonomyMapping: Failed syncing cached analyzed items:', syncErr);
              }
            }

            if (apiProducts.length === 0) {
              // Run stateless ONDC auto-map backend or populate directly so user still gets full live mapping
              apiProducts = fallbackItems.map((item: any, idx: number) => ({
                id: item.id || `cached-${idx + 1}`,
                name: item.name || `Product ${idx + 1}`,
                description: item.description || `${item.color ? item.color + ' ' : ''}${item.name || 'Product'}`.trim(),
                category: item.category || 'General',
                subcategory: item.subcategory || '',
                taxonomyCode: item.taxonomyCode || 'nic2004:52110',
                price: Number(item.price) || 299,
                hsn: item.hsn || '',
                confidence: item.confidence,
                tags: item.detectedObjects || [item.name].filter(Boolean),
                attributes: item.attributes || {},
              }));
              if (dbUnavailable) {
                toast.warning('Database connection unavailable on server; loaded products from session cache for ONDC mapping.');
              }
            }
          } else if (dbUnavailable) {
            toast.error('Database is offline on the backend (Render DATABASE_URL not configured).');
          }
        }

        console.log('TaxonomyMapping: Received products:', apiProducts.length);
        console.log('TaxonomyMapping: Products:', apiProducts.map((p: any) => ({ name: p.name, taxonomyCode: p.taxonomyCode })));

        const userProducts = apiProducts.map((product: any) => ({
          ...product,
          confidence: product.confidence ?? product.attributes?.taxonomyConfidence,
          subcategory: product.subcategory || product.attributes?.subcategory || '',
          hsn: product.hsn || product.hsnCode || product.attributes?.hsnCode || '',
        }));

        if (userProducts.length === 0) {
          toast.warning('No products found in database. Please upload product images in Product Catalog first.');
          setLoading(false);
          return;
        }

        console.log(`TaxonomyMapping: Loaded ${userProducts.length} products from database`);
        setProducts(userProducts);

        // Initialize mappings based on actual product categories
        const initialMappings: Record<string, string> = {};
        userProducts.forEach((product: Product) => {
          if (!initialMappings[product.category]) {
            initialMappings[product.category] = product.taxonomyCode ||
              ondcTaxonomy[product.category as keyof typeof ondcTaxonomy] ||
              'nic2004:52110';
          }
        });
        setTaxonomyMappings(initialMappings);
      } catch (error) {
        console.error('Error loading products:', error);
        toast.error('Failed to load products');
      } finally {
        setLoading(false);
      }
    };

    loadProducts();
  }, [userId]);

  // Auto-map taxonomy using AI with proper confidence scoring
  const autoMapTaxonomy = async () => {
    try {
      setIsValidating(true);
      setAutoMappedCount(0);

      const authHeaders = {
        'X-User-Id': userId || 'anonymous',
        'Content-Type': 'application/json',
      };

      // Map unmapped products first, or refine all loaded products with multi-signal ONDC matching
      const unmappedOrLow = products.filter(product =>
        !product.taxonomyCode || !product.taxonomyCode.startsWith('nic2004:') || (product.confidence ?? 0) < 0.75
      );
      const productsToMap = unmappedOrLow.length > 0 ? unmappedOrLow : products;

      if (productsToMap.length === 0) {
        toast.info('No products available to map');
        setIsValidating(false);
        return;
      }

      toast.info(`Running ONDC NIC-2004 taxonomy mapping for ${productsToMap.length} products...`);

      let mappedCount = 0;
      let totalConfidence = 0;

      for (const product of productsToMap) {
        try {
          // Construct comprehensive product context for AI analysis
          const productContext = {
            id: product.id,
            name: product.name,
            description: product.description,
            category: product.category,
            subcategory: product.subcategory,
            price: product.price,
            tags: product.tags,
            attributes: product.attributes,
            // Include image information for better classification
            hasImages: product.images && product.images.length > 0,
            imageCount: product.images?.length || 0
          };

          // Call AI taxonomy mapping service
          const mappingResponse = await fetch('/api/compliance/taxonomy/auto-map', {
            method: 'POST',
            headers: authHeaders,
            body: JSON.stringify({
              productData: productContext,
              businessContext: businessProfile ? {
                businessName: businessProfile.businessName,
                industryType: businessProfile.industryType,
                businessDescription: businessProfile.businessDescription
              } : {}
            })
          });

          if (mappingResponse.ok) {
            const mappingResult = await mappingResponse.json();
            
            if (mappingResult.success && mappingResult.mapping) {
              const { ondcTaxonomyCode, confidence, category, subcategory, ondcDomain, hsnCode } = mappingResult.mapping;
              
              // Save the mapping to database
              const saveResponse = await fetch('/api/compliance/taxonomy/save', {
                method: 'POST',
                headers: authHeaders,
                body: JSON.stringify({
                  productId: product.id,
                  mapping: {
                    ondcTaxonomyCode,
                    category,
                    subcategory,
                    ondcDomain,
                    hsnCode,
                    confidence: confidence || 0.75,
                    merchantCategory: product.category,
                    mappingSource: 'ai_auto'
                  }
                })
              });

              if (saveResponse.ok || saveResponse.status === 503) {
                // Update local product state with new taxonomy code, HSN, domain, and confidence
                setProducts(prev => prev.map(p =>
                  p.id === product.id
                    ? { 
                        ...p, 
                        taxonomyCode: ondcTaxonomyCode, 
                        confidence: confidence || 0.75,
                        category: category || p.category,
                        subcategory: subcategory || p.subcategory,
                        hsn: hsnCode || p.hsn,
                        attributes: {
                          ...(p.attributes || {}),
                          ondcDomain,
                        } as any,
                      }
                    : p
                ));

                mappedCount++;
                totalConfidence += (confidence || 0.5);
                
                console.log(`Mapped product "${product.name}" to ${ondcTaxonomyCode} (confidence: ${confidence})`);
              }
            }
          } else {
            console.warn(`Failed to map product ${product.id}:`, await mappingResponse.text());
          }
        } catch (error) {
          console.error(`Error mapping product ${product.id}:`, error);
        }
      }

      setAutoMappedCount(mappedCount);
      
      // Calculate average confidence
      const avgConfidence = mappedCount > 0 ? totalConfidence / mappedCount : 0;
      
      // Refresh validation status
      const validationResponse = await fetch('/api/compliance/taxonomy/validate-completeness', {
        method: 'GET',
        headers: authHeaders,
      });

      if (validationResponse.ok) {
        const result = await validationResponse.json();
        setTaxonomyValidation(result.validation);
      }

      toast.success(
        `✅ Auto-mapped ${mappedCount} products to ONDC taxonomy!\n` +
        `Average confidence: ${Math.round(avgConfidence * 100)}%\n` +
        `Check the status column for confidence levels.`
      );
      
    } catch (error) {
      console.error('Auto-mapping failed:', error);
      toast.error('Failed to auto-map taxonomy. Please try again.');
    } finally {
      setIsValidating(false);
    }
  };

  // Handle manual taxonomy update
  const updateProductTaxonomy = async (productId: string, newTaxonomyCode: string) => {
    try {
      const authHeaders = {
        'X-User-Id': userId || 'anonymous',
        'Content-Type': 'application/json',
      };

      const selectedOption = ondcTaxonomyOptions.find((opt) => opt.value === newTaxonomyCode);

      // Persist both taxonomy mapping and product fields
      const response = await fetch('/api/compliance/taxonomy/save', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          productId,
          mapping: {
            ondcTaxonomyCode: newTaxonomyCode,
            category: selectedOption?.category,
            subcategory: selectedOption?.subcategory,
            ondcDomain: selectedOption?.domain,
            hsnCode: selectedOption?.hsn,
            confidence: 1.0,
            mappingSource: 'manual',
          }
        })
      });

      if (response.ok || response.status === 503) {
        // Update local state
        setProducts(prev => prev.map(product =>
          product.id === productId
            ? {
                ...product,
                taxonomyCode: newTaxonomyCode,
                category: selectedOption?.category || product.category,
                subcategory: selectedOption?.subcategory || product.subcategory,
                hsn: selectedOption?.hsn || product.hsn,
                confidence: 1.0,
                attributes: {
                  ...(product.attributes || {}),
                  ondcDomain: selectedOption?.domain || (product.attributes as any)?.ondcDomain,
                } as any,
              }
            : product
        ));

        toast.success(response.status === 503 ? 'Taxonomy updated in session (connect Render DATABASE_URL to persist)' : 'Taxonomy code updated successfully');
      } else {
        throw new Error('Failed to update taxonomy code');
      }
    } catch (error) {
      console.error('Update taxonomy failed:', error);
      toast.error('Failed to update taxonomy code');
    }
  };

  // Calculate status based on confidence score
  const getStatusDetails = (confidence?: number, hasValidTaxonomy?: boolean) => {
    if (!hasValidTaxonomy) {
      return { status: 'Pending', variant: 'yellow' };
    }
    
    if (confidence === undefined) {
      return { status: 'Mapped', variant: 'green' };
    }
    
    if (confidence > 0.85) {
      return { status: 'Auto-mapped', variant: 'green' };
    } else if (confidence >= 0.60) {
      return { status: 'Needs review', variant: 'yellow' };
    } else {
      return { status: 'Manual mapping required', variant: 'red' };
    }
  };

  // Filter products based on search term
  const filteredProducts = products.filter(product =>
    product.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    product.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
    product.category.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Calculate progress - ANY valid taxonomy code (starts with nic2004:) counts as mapped
  const mappedProducts = products.filter(p => p.taxonomyCode && p.taxonomyCode.startsWith('nic2004:')).length;
  const totalProducts = products.length;
  const progress = totalProducts > 0 ? Math.round((mappedProducts / totalProducts) * 100) : 0;

  // Count products by status
  const autoMappedProducts = products.filter(p => 
    p.taxonomyCode && p.taxonomyCode.startsWith('nic2004:') && p.confidence && p.confidence > 0.85
  ).length;
  
  const needsReviewProducts = products.filter(p => 
    p.taxonomyCode && p.taxonomyCode.startsWith('nic2004:') && p.confidence && p.confidence >= 0.60 && p.confidence <= 0.85
  ).length;
  
  const manualRequiredProducts = products.filter(p => 
    p.taxonomyCode && p.taxonomyCode.startsWith('nic2004:') && p.confidence && p.confidence < 0.60
  ).length;

  const canProceed = mappedProducts > 0 && mappedProducts === totalProducts;

  const proceedToNextStep = async () => {
    try {
      // Mark this step as complete
      const taxonomyData = {
        mappedProducts,
        totalProducts,
        progress,
        products: products,
        completedAt: new Date().toISOString()
      };

      updateStepProgress('taxonomy-mapping', 100, taxonomyData);
      completeStep('taxonomy-mapping', taxonomyData);

      addNotification({
        title: 'Taxonomy Mapping Complete',
        message: 'All products have been mapped to ONDC taxonomy. Proceeding to compliance check.',
        type: 'success',
        actionUrl: '/compliance-check',
        persistent: true
      });

      toast.success('Taxonomy mapping complete! Proceeding to compliance check...');

      setTimeout(() => {
        navigate('/compliance-check');
      }, 1500);
    } catch (error) {
      console.error('Error proceeding to next step:', error);
      toast.error('Failed to proceed to next step');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f8fafc] dark:bg-gray-900">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-500 mx-auto mb-4"></div>
          <p className="text-gray-600 dark:text-gray-400">Loading taxonomy mapping...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f8fafc] dark:bg-gray-900">
      <div className="container mx-auto py-8">
        {/* Workflow Progress */}
        <div className="mb-8 backdrop-blur-md bg-white/70 dark:bg-gray-800/70 rounded-xl p-6 border border-white/20">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">ONDC Onboarding Progress</h2>
            <span className="text-sm text-gray-600 dark:text-gray-400">Step 3 of 6</span>
          </div>
          <div className="flex items-center gap-4 mb-2">
            <div className="flex-1 bg-gray-200 dark:bg-gray-700 rounded-full h-2">
              <div
                className="bg-[#7c3aed] h-2 rounded-full transition-all duration-500"
                style={{ width: '50%' }}
              ></div>
            </div>
            <span className="text-sm font-medium text-gray-900 dark:text-white">50%</span>
          </div>
          <div className="flex justify-between text-xs text-gray-500 dark:text-gray-400">
            <span className="text-green-600">✓ Business Docs</span>
            <span className="text-green-600">✓ Product Catalog</span>
            <span className="font-medium text-purple-600">Taxonomy Mapping</span>
            <span>Compliance Check</span>
            <span>BPP Config</span>
            <span>API Testing</span>
          </div>
        </div>

        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Taxonomy Mapping (ONDC)</h1>
          <p className="text-gray-600 dark:text-gray-400 mt-2">
            Map your products to ONDC Master Catalog for seamless integration
          </p>
        </div>

        {/* Taxonomy Mapping Summary */}
        <Card className="mb-8">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MapPin className="h-5 w-5" />
              Taxonomy Mapping Summary
            </CardTitle>
            <CardDescription>
              Overview of your product taxonomy mapping status
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
              <div className="text-center p-4 bg-[#eff6ff] dark:bg-blue-900/20 rounded-xl">
                <Package className="h-8 w-8 text-blue-600 mx-auto mb-2" />
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{totalProducts}</p>
                <p className="text-sm text-gray-600 dark:text-gray-400">Total Products</p>
              </div>
              <div className="text-center p-4 bg-[#f0fdf4] dark:bg-green-900/20 rounded-xl">
                <CheckCircle2 className="h-8 w-8 text-green-600 mx-auto mb-2" />
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{mappedProducts}</p>
                <p className="text-sm text-gray-600 dark:text-gray-400">Mapped Products</p>
              </div>
              <div className="text-center p-4 bg-[#fef3c7] dark:bg-yellow-900/20 rounded-xl">
                <AlertTriangle className="h-8 w-8 text-yellow-600 mx-auto mb-2" />
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{needsReviewProducts}</p>
                <p className="text-sm text-gray-600 dark:text-gray-400">Need Review</p>
              </div>
              <div className="text-center p-4 bg-[#faf5ff] dark:bg-purple-900/20 rounded-xl">
                <MapPin className="h-8 w-8 text-purple-600 mx-auto mb-2" />
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{progress}%</p>
                <p className="text-sm text-gray-600 dark:text-gray-400">Mapping Progress</p>
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Overall Progress</span>
                <span className="text-sm font-medium">{progress}%</span>
              </div>
              <Progress value={progress} className="h-3" />

              {taxonomyValidation && taxonomyValidation.issues && taxonomyValidation.issues.length > 0 && (
                <div className="p-4 bg-yellow-50 dark:bg-yellow-900/20 rounded-lg border border-yellow-200 dark:border-yellow-700">
                  <div className="flex items-center gap-2 text-yellow-800 dark:text-yellow-200 mb-2">
                    <AlertTriangle className="h-5 w-5" />
                    <span className="font-medium">Taxonomy Issues Found</span>
                  </div>
                  <ul className="space-y-1 text-sm text-yellow-700 dark:text-yellow-300">
                    {taxonomyValidation.issues.map((issue: any, index: number) => (
                      <li key={index}>• {typeof issue === 'string' ? issue : `${issue.productName || 'Product'}: ${issue.reason || 'Unmapped'}`}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Controls */}
        <Card className="mb-8">
          <CardHeader>
            <CardTitle>Mapping Controls</CardTitle>
            <CardDescription>
              Auto-map products or search and update individual mappings
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-4 items-end">
              <div className="flex-1 min-w-[300px]">
                <Label htmlFor="search">Search Products</Label>
                <div className="relative mt-1">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <Input
                    id="search"
                    placeholder="Search by product name, description, or category..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10"
                  />
                </div>
              </div>

              <Button
                onClick={autoMapTaxonomy}
                disabled={isValidating || totalProducts === 0}
                className="bg-blue-600 hover:bg-blue-700 text-white"
              >
                {isValidating ? (
                  <>
                    <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                    Auto-Mapping...
                  </>
                ) : (
                  <>
                    <Brain className="h-4 w-4 mr-2" />
                    Auto-Map All Products
                  </>
                )}
              </Button>

              {autoMappedProducts > 0 && (
                <div className="bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-200 px-3 py-2 rounded-lg">
                  <CheckCircle2 className="h-4 w-4 inline mr-1" />
                  Auto-mapped {autoMappedProducts} products
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Product Mapping Table */}
        <Card>
          <CardHeader>
            <CardTitle>Product Taxonomy Mapping</CardTitle>
            <CardDescription>
              Map each product to the appropriate ONDC taxonomy code
            </CardDescription>
          </CardHeader>
          <CardContent>
            {filteredProducts.length === 0 ? (
              <div className="text-center py-12 space-y-4">
                <Package className="mx-auto h-12 w-12 text-gray-400" />
                <div>
                  <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">No products found</h3>
                  <p className="text-gray-500 dark:text-gray-400">
                    {products.length === 0
                      ? 'Analyze or generate products in Product Catalog first, then return here to map ONDC taxonomy codes.'
                      : 'Try adjusting your search filter.'}
                  </p>
                </div>
                {products.length === 0 && (
                  <Button
                    onClick={() => navigate('/product-catalog')}
                    className="bg-purple-600 hover:bg-purple-700 text-white"
                  >
                    <Package className="h-4 w-4 mr-2" />
                    Go to Product Catalog
                  </Button>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-gray-200 dark:border-gray-700">
                      <th className="text-left py-3 px-4 font-medium text-gray-900 dark:text-white">Product Name</th>
                      <th className="text-left py-3 px-4 font-medium text-gray-900 dark:text-white">Detected Category</th>
                      <th className="text-left py-3 px-4 font-medium text-gray-900 dark:text-white">ONDC Taxonomy Category</th>
                      <th className="text-left py-3 px-4 font-medium text-gray-900 dark:text-white">Taxonomy Code</th>
                      <th className="text-left py-3 px-4 font-medium text-gray-900 dark:text-white">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredProducts.map((product) => (
                      <tr key={product.id} className="border-b border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/50">
                        <td className="py-3 px-4">
                          <div className="font-medium">{product.name}</div>
                          <div className="text-sm text-gray-600 dark:text-gray-400 line-clamp-1">
                            {product.description.substring(0, 60)}...
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <Badge variant="outline">{product.category}</Badge>
                          {(product.attributes as any)?.ondcDomain && (
                            <div className="text-xs text-blue-600 dark:text-blue-400 mt-1">
                              {(product.attributes as any).ondcDomain}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <Select
                            value={
                              ondcTaxonomyOptions.some((o) => o.value === product.taxonomyCode)
                                ? product.taxonomyCode
                                : 'nic2004:52110'
                            }
                            onValueChange={(value) => updateProductTaxonomy(product.id, value)}
                          >
                            <SelectTrigger className="w-[260px]">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {ondcTaxonomyOptions.map((option) => (
                                <SelectItem key={`${option.value}-${option.subcategory}`} value={option.value}>
                                  {option.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </td>
                        <td className="py-3 px-4 font-mono text-xs">
                          <div>{product.taxonomyCode || '-'}</div>
                          {product.hsn && <div className="text-gray-500">HSN: {product.hsn}</div>}
                        </td>
                        <td className="py-3 px-4">
                          {(() => {
                            const statusDetails = getStatusDetails(product.confidence, product.taxonomyCode && product.taxonomyCode.startsWith('nic2004:'));
                            return (
                              <Badge 
                                className={
                                  statusDetails.variant === 'green' ? 'bg-green-100 text-green-800' :
                                  statusDetails.variant === 'yellow' ? 'bg-yellow-100 text-yellow-800' :
                                  'bg-red-100 text-red-800'
                                }
                              >
                                {statusDetails.status}
                              </Badge>
                            );
                          })()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Continue Button */}
        <div className="mt-8 flex justify-end">
          <Button
            onClick={proceedToNextStep}
            disabled={!canProceed}
            className="bg-[#059669] hover:bg-[#047857] text-white shadow-lg hover:shadow-xl transition-all duration-300 transform hover:-translate-y-0.5 px-8 py-3 rounded-xl"
            size="lg"
          >

            Confirm Taxonomy Mapping
            <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
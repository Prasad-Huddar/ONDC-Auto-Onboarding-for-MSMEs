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
  'Automotive': 'nic2004:29301',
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

const ondcTaxonomyOptions = [
  { value: 'nic2004:14101', label: 'Clothing & Accessories (nic2004:14101)' },
  { value: 'nic2004:26401', label: 'Electronics & Appliances (nic2004:26401)' },
  { value: 'nic2004:55201', label: 'Food & Beverages (nic2004:55201)' },
  { value: 'nic2004:20221', label: 'Health & Personal Care (nic2004:20221)' },
  { value: 'nic2004:46411', label: 'Home & Garden (nic2004:46411)' },
  { value: 'nic2004:32301', label: 'Sports & Fitness (nic2004:32301)' },
  { value: 'nic2004:29301', label: 'Automotive (nic2004:29301)' },
  { value: 'nic2004:58111', label: 'Books & Media (nic2004:58111)' },
  { value: 'nic2004:32401', label: 'Toys & Games (nic2004:32401)' },
  { value: 'nic2004:47990', label: 'Pet Supplies (nic2004:47990)' },
  { value: 'nic2004:52110', label: 'General Merchandise (nic2004:52110)' },
  { value: 'nic2004:96000', label: 'Services (nic2004:96000)' },
  { value: 'nic2004:31000', label: 'Manufacturing (nic2004:31000)' },
];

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

        // ALWAYS fetch products from API - ignore workflow cache
        const response = await fetch('/api/products', { headers: authHeaders });
        if (response.ok) {
          const apiProducts = await response.json();
          console.log('TaxonomyMapping: Received products:', apiProducts.length);
          console.log('TaxonomyMapping: Products:', apiProducts.map((p: any) => ({ name: p.name, taxonomyCode: p.taxonomyCode })));

          // Filter to only include products with actual user data (images and descriptions)
          const userProducts = apiProducts.filter((product: Product) => 
            product.images && product.images.length > 0 && 
            product.description && product.description.trim() !== ''
          );

          if (userProducts.length === 0) {
            toast.warning('No products with images and descriptions found. Please upload product images in Product Catalog first.');
            setLoading(false);
            return;
          }

          console.log(`TaxonomyMapping: Found ${userProducts.length} user products with images and descriptions`);
          setProducts(userProducts);

          // Initialize mappings based on actual product categories
          const initialMappings: Record<string, string> = {};
          userProducts.forEach((product: Product) => {
            if (!initialMappings[product.category]) {
              // Use existing taxonomy code if available, otherwise map from category
              initialMappings[product.category] = product.taxonomyCode || 
                ondcTaxonomy[product.category as keyof typeof ondcTaxonomy] || 
                'nic2004:52110';
            }
          });
          setTaxonomyMappings(initialMappings);
        } else {
          console.error('TaxonomyMapping: Failed to fetch products:', response.status);
          toast.error('Failed to load products from database');
        }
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
        'X-User-Id': userId,
        'Content-Type': 'application/json',
      };

      // Get products that need taxonomy mapping (those without valid taxonomy codes)
      const productsToMap = products.filter(product =>
        !product.taxonomyCode || !product.taxonomyCode.startsWith('nic2004:')
      );

      if (productsToMap.length === 0) {
        toast.info('All products already have valid taxonomy codes');
        setIsValidating(false);
        return;
      }

      toast.info(`Starting AI-powered taxonomy mapping for ${productsToMap.length} products...`);

      let mappedCount = 0;
      let totalConfidence = 0;

      for (const product of productsToMap) {
        try {
          // Construct comprehensive product context for AI analysis
          const productContext = {
            name: product.name,
            description: product.description,
            category: product.category,
            subcategory: product.subcategory,
            price: product.price,
            tags: product.tags,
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
              const { ondcTaxonomyCode, confidence, category, subcategory } = mappingResult.mapping;
              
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
                    confidence: confidence || 0.5, // Default confidence if not provided
                    merchantCategory: product.category,
                    mappingSource: 'ai_auto'
                  }
                })
              });

              if (saveResponse.ok) {
                // Update local product state with new taxonomy code and confidence
                setProducts(prev => prev.map(p =>
                  p.id === product.id
                    ? { 
                        ...p, 
                        taxonomyCode: ondcTaxonomyCode, 
                        confidence: confidence || 0.5,
                        category: category,
                        subcategory: subcategory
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
        'X-User-Id': userId,
        'Content-Type': 'application/json',
      };

      // Update in backend
      const response = await fetch(`/api/products/${productId}`, {
        method: 'PUT',
        headers: authHeaders,
        body: JSON.stringify({
          taxonomyCode: newTaxonomyCode
        })
      });

      if (response.ok) {
        // Update local state
        setProducts(prev => prev.map(product =>
          product.id === productId
            ? { ...product, taxonomyCode: newTaxonomyCode }
            : product
        ));

        toast.success('Taxonomy code updated successfully');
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
                    {taxonomyValidation.issues.map((issue: string, index: number) => (
                      <li key={index}>• {issue}</li>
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
                className="bg-blue-600 hover:bg-blue-700"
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
              <div className="text-center py-12">
                <Package className="mx-auto h-12 w-12 text-gray-400 mb-4" />
                <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">No products found</h3>
                <p className="text-gray-500">Try adjusting your search or generate products first.</p>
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
                      <th className="text-left py-3 px-4 font-medium text-gray-900 dark:text-white">Confidence</th>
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
                        </td>
                        <td className="py-3 px-4">
                          <Select
                            value={product.taxonomyCode || 'nic2004:52110'}
                            onValueChange={(value) => updateProductTaxonomy(product.id, value)}
                          >
                            <SelectTrigger className="w-[200px]">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {ondcTaxonomyOptions.map((option) => (
                                <SelectItem key={option.value} value={option.value}>
                                  {option.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </td>
                        <td className="py-3 px-4">
                          {product.taxonomyCode || '-'}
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
                        <td className="py-3 px-4">
                          {product.confidence ? (
                            <div className="flex items-center">
                              <div className="w-16 h-2 bg-gray-200 rounded-full overflow-hidden mr-2">
                                <div
                                  className={`h-full ${product.confidence >= 0.85 ? 'bg-green-500' :
                                    product.confidence >= 0.60 ? 'bg-yellow-500' : 'bg-red-500'
                                    }`}
                                  style={{ width: `${product.confidence * 100}%` }}
                                ></div>
                              </div>
                              <span className="text-sm">{Math.round(product.confidence * 100)}%</span>
                            </div>
                          ) : (
                            <span className="text-sm text-gray-500">-</span>
                          )}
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
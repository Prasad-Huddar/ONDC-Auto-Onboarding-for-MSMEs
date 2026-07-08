import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Textarea } from '../components/ui/textarea';
import { Label } from '../components/ui/label';
import { Badge } from '../components/ui/badge';
import { Progress } from '../components/ui/progress';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import {
  Settings,
  Code,
  Database,
  Download,
  Upload,
  Globe,
  Mail,
  Phone,
  MapPin,
  CheckCircle2,
  AlertTriangle,
  Shield,
  ArrowRight,
  Package,
  Target,
  Zap
} from 'lucide-react';
import { toast } from 'sonner';
import { useNavigate } from 'react-router-dom';
import { useWorkflow } from '../context/WorkflowContext';
import { useNotifications } from '../context/NotificationContext';
import { useAuth } from '../context/AuthContext';

interface BPPConfig {
  id: string;
  name: string;
  description: string;
  domain: string;
  baseUrl: string;
  callbackUrl: string;
  providerId: string;
  providerName: string;
  providerDescription: string;
  supportEmail: string;
  supportPhone: string;
  status: 'draft' | 'configured' | 'deployed';
  createdAt: string;
  updatedAt: string;
}

export default function BPPConfig() {
  const navigate = useNavigate();
  const { updateStepProgress, completeStep, getStepData } = useWorkflow();
  const { addNotification } = useNotifications();
  const { userId } = useAuth();

  const [config, setConfig] = useState<BPPConfig>({
    id: '',
    name: '',
    description: '',
    domain: 'nic2004:52110',
    baseUrl: '',
    callbackUrl: '',
    providerId: '',
    providerName: '',
    providerDescription: '',
    supportEmail: '',
    supportPhone: '',
    status: 'draft',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  });

  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [downloaded, setDownloaded] = useState(false);

  // Load business details and products to prefill configuration
  useEffect(() => {
    const loadBusinessData = async () => {
      try {
        setLoading(true);

        // Load business details from workflow data
        const businessDetailsData = getStepData('business-documents');
        const catalogData = getStepData('product-catalog');
        const complianceData = getStepData('compliance-check');

        let businessName = '';
        let businessEmail = '';
        let businessPhone = '';
        let businessDesc = '';
        let businessAddress = '';
        let gstin = '';

        if (businessDetailsData?.documents?.[0]?.extractedFields) {
          const businessFields = businessDetailsData.documents[0].extractedFields;
          businessName = businessFields.find((f: any) => f.key === 'businessName' || f.key === 'name')?.value || '';
          businessEmail = businessFields.find((f: any) => f.key === 'email')?.value || '';
          businessPhone = businessFields.find((f: any) => f.key === 'phone' || f.key === 'contact')?.value || '';
          businessDesc = businessFields.find((f: any) => f.key === 'description' || f.key === 'purpose')?.value || '';
          businessAddress = businessFields.find((f: any) => f.key === 'address' || f.key === 'registered_address')?.value || '';
          gstin = businessFields.find((f: any) => f.key === 'gstin')?.value || '';
        }

        const domainMap: Record<string, string> = {
          'Fashion & Lifestyle': 'nic2004:14101',
          'Electronics & Appliances': 'nic2004:26401',
          'Food & Beverages': 'nic2004:55201',
          'Health & Personal Care': 'nic2004:20221',
          'Home & Garden': 'nic2004:46411',
          'Sports & Fitness': 'nic2004:32301',
          'Automotive': 'nic2004:29301',
          'Books & Media': 'nic2004:58111',
          'General Merchandise': 'nic2004:52110'
        };

        const detectDomain = () => {
          if (catalogData?.products?.[0]?.category) {
            return domainMap[catalogData.products[0].category] || 'nic2004:52110';
          }
          return 'nic2004:52110';
        };

        const initialConfig: BPPConfig = {
          id: `bpp-${userId?.substring(0, 8) || 'user'}`,
          name: businessName ? `${businessName} ONDC Config` : 'New BPP Configuration',
          description: businessDesc || `BPP configuration for ${businessName || 'your business'}`,
          domain: detectDomain(),
          baseUrl: 'http://localhost:5050',
          callbackUrl: 'http://localhost:8080/api/ondc/callback',
          providerId: `P-${userId?.substring(0, 6) || 'PROV'}`,
          providerName: businessName || 'UrbanFix Home Solutions',
          providerDescription: businessDesc || 'Premium quality products and services on ONDC network.',
          supportEmail: businessEmail || 'support@urbanfix.com',
          supportPhone: businessPhone || '+91-9988776655',
          status: 'draft',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };

        setConfig(initialConfig);

        // Load existing config if available
        const existingConfig = getStepData('bpp-config');
        if (existingConfig && existingConfig.providerName) {
          setConfig(existingConfig);
        }
      } catch (error) {
        console.error('Error loading business data:', error);
        toast.error('Failed to load business data');
      } finally {
        setLoading(false);
      }
    };

    loadBusinessData();
  }, [userId, getStepData]);

  // Prevent leaving the page if in the middle of onboarding
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (config.status === 'draft' && !downloaded) {
        e.preventDefault();
        e.returnValue = 'You have not completed the BPP configuration. Are you sure you want to leave?';
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [config.status, downloaded]);

  const handleInputChange = (field: keyof BPPConfig, value: string) => {
    setConfig(prev => ({
      ...prev,
      [field]: value,
      updatedAt: new Date().toISOString()
    }));
  };

  const generateBPPConfig = async () => {
    try {
      setGenerating(true);

      // Validate required fields
      if (!config.providerName || !config.providerDescription || !config.baseUrl) {
        toast.error('Please fill in all required fields: Provider Name, Description, and Base URL');
        return;
      }

      // Call server API to generate config
      const authHeaders = {
        'X-User-Id': userId,
        'Content-Type': 'application/json',
      };

      const response = await fetch('/api/bpp/generate', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          bppId: config.id,
          bppUri: config.baseUrl,
          domain: config.domain,
          callbackUrl: config.callbackUrl,
          providerName: config.providerName,
          providerDescription: config.providerDescription,
          supportEmail: config.supportEmail,
          supportPhone: config.supportPhone
        })
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to generate configuration on server');
      }

      const result = await response.json();

      if (!result.success) {
        throw new Error(result.error || 'Server returned error');
      }

      // Save to workflow
      const configData = {
        ...config,
        id: result.bpp_id,
        status: 'configured',
        bppConfig: result.config,
        ondcCatalog: result.catalog
      };

      updateStepProgress('bpp-config', 100, configData);
      completeStep('bpp-config', configData);

      // Download bpp-config.json
      const bppBlob = new Blob([JSON.stringify(result.config, null, 2)], { type: 'application/json' });
      const bppUrl = URL.createObjectURL(bppBlob);
      const bppA = document.createElement('a');
      bppA.href = bppUrl;
      bppA.download = `bpp-config.json`;
      document.body.appendChild(bppA);
      bppA.click();
      document.body.removeChild(bppA);
      URL.revokeObjectURL(bppUrl);

      // Download ondc-catalog.json
      const catalogBlob = new Blob([JSON.stringify(result.catalog, null, 2)], { type: 'application/json' });
      const catalogUrl = URL.createObjectURL(catalogBlob);
      const catalogA = document.createElement('a');
      catalogA.href = catalogUrl;
      catalogA.download = `ondc-catalog.json`;
      document.body.appendChild(catalogA);
      catalogA.click();
      document.body.removeChild(catalogA);
      URL.revokeObjectURL(catalogUrl);

      setDownloaded(true);
      toast.success(`BPP configuration and ONDC catalog generated! ${result.productCount} products included.`);

      // Add notification
      addNotification({
        title: 'BPP Configuration Generated',
        message: `Your BPP configuration with ${result.productCount} products has been generated and is ready for deployment.`,
        type: 'success',
        actionUrl: '/api-testing',
        persistent: true
      });
    } catch (error: any) {
      console.error('Error generating BPP config:', error);
      toast.error(`Error: ${error.message}`);
    } finally {
      setGenerating(false);
    }
  };

  const testConnectivity = async () => {
    try {
      const authHeaders = {
        'X-User-Id': userId,
        'Content-Type': 'application/json',
      };

      const response = await fetch('/api/deployment/test-connectivity', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          baseUrl: config.baseUrl,
          callbackUrl: config.callbackUrl
        })
      });

      if (response.ok) {
        const result = await response.json();
        if (result.success) {
          toast.success('Connectivity test passed!');
        } else {
          toast.error(`Connectivity test failed: ${result.message}`);
        }
      } else {
        throw new Error('Connectivity test failed');
      }
    } catch (error) {
      console.error('Connectivity test error:', error);
      toast.error('Connectivity test failed');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-500 mx-auto mb-4"></div>
          <p className="text-gray-600 dark:text-gray-400">Loading BPP configuration...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <div className="container mx-auto py-8">
        {/* Workflow Progress */}
        <div className="mb-8 bg-white dark:bg-gray-800 rounded-xl p-6 border border-gray-200 dark:border-gray-700 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">ONDC Onboarding Progress</h2>
            <span className="text-sm text-gray-600 dark:text-gray-400">Step 5 of 6</span>
          </div>
          <div className="flex items-center gap-4 mb-2">
            <div className="flex-1 bg-gray-200 dark:bg-gray-700 rounded-full h-2">
              <div
                className="bg-purple-600 h-2 rounded-full transition-all duration-500"
                style={{ width: '83%' }}
              ></div>
            </div>
            <span className="text-sm font-medium text-gray-900 dark:text-white">83%</span>
          </div>
          <div className="flex justify-between text-xs text-gray-500 dark:text-gray-400">
            <span className="text-green-600">✓ Business Docs</span>
            <span className="text-green-600">✓ Product Catalog</span>
            <span className="text-green-600">✓ Taxonomy Mapping</span>
            <span className="text-green-600">✓ Compliance Check</span>
            <span className="font-medium text-purple-600">BPP Config</span>
            <span className="text-gray-400">API Testing</span>
          </div>
        </div>

        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">BPP Configuration Generation</h1>
          <p className="text-gray-600 dark:text-gray-400 mt-2">
            Configure your BPP (Buyer Platform Provider) settings for ONDC integration
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Configuration Form */}
          <div className="lg:col-span-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Settings className="h-5 w-5" />
                  BPP Configuration
                </CardTitle>
                <CardDescription>
                  Configure your BPP settings for ONDC integration
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <Label htmlFor="name">Configuration Name *</Label>
                    <Input
                      id="name"
                      value={config.name}
                      onChange={(e) => handleInputChange('name', e.target.value)}
                      placeholder="e.g., My Business BPP Config"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="domain">ONDC Domain *</Label>
                    <Select value={config.domain} onValueChange={(value) => handleInputChange('domain', value)}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="nic2004:52110">General Merchandise</SelectItem>
                        <SelectItem value="nic2004:55201">Food & Beverages</SelectItem>
                        <SelectItem value="nic2004:14101">Fashion & Lifestyle</SelectItem>
                        <SelectItem value="nic2004:26401">Electronics & Appliances</SelectItem>
                        <SelectItem value="nic2004:20221">Health & Personal Care</SelectItem>
                        <SelectItem value="nic2004:46411">Home & Garden</SelectItem>
                        <SelectItem value="nic2004:32301">Sports & Fitness</SelectItem>
                        <SelectItem value="nic2004:29301">Automotive</SelectItem>
                        <SelectItem value="nic2004:58111">Books & Media</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="description">Configuration Description</Label>
                  <Textarea
                    id="description"
                    value={config.description}
                    onChange={(e) => handleInputChange('description', e.target.value)}
                    placeholder="Describe your BPP configuration..."
                    rows={3}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="baseUrl">BPP Base URL *</Label>
                  <Input
                    id="baseUrl"
                    value={config.baseUrl}
                    onChange={(e) => handleInputChange('baseUrl', e.target.value)}
                    placeholder="https://your-business.ondc.org/protocol/v1"
                  />
                  <p className="text-sm text-gray-500">The base URL for your BPP API endpoints</p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="callbackUrl">Callback URL</Label>
                  <Input
                    id="callbackUrl"
                    value={config.callbackUrl}
                    onChange={(e) => handleInputChange('callbackUrl', e.target.value)}
                    placeholder="https://your-business.ondc.org/callback"
                  />
                  <p className="text-sm text-gray-500">URL where ONDC will send callbacks</p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="providerId">Provider ID</Label>
                  <Input
                    id="providerId"
                    value={config.providerId}
                    onChange={(e) => handleInputChange('providerId', e.target.value)}
                    placeholder="e.g., provider-12345"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="providerName">Provider Name *</Label>
                  <Input
                    id="providerName"
                    value={config.providerName}
                    onChange={(e) => handleInputChange('providerName', e.target.value)}
                    placeholder="Your Business Name"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="providerDescription">Provider Description *</Label>
                  <Textarea
                    id="providerDescription"
                    value={config.providerDescription}
                    onChange={(e) => handleInputChange('providerDescription', e.target.value)}
                    placeholder="Describe your business and services..."
                    rows={3}
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <Label htmlFor="supportEmail">Support Email</Label>
                    <Input
                      id="supportEmail"
                      type="email"
                      value={config.supportEmail}
                      onChange={(e) => handleInputChange('supportEmail', e.target.value)}
                      placeholder="support@yourbusiness.com"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="supportPhone">Support Phone</Label>
                    <Input
                      id="supportPhone"
                      value={config.supportPhone}
                      onChange={(e) => handleInputChange('supportPhone', e.target.value)}
                      placeholder="+91-XXXXXXXXXX"
                    />
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Configuration Actions */}
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Zap className="h-5 w-5" />
                  Configuration Actions
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <Button
                  onClick={generateBPPConfig}
                  disabled={generating || downloaded}
                  className="w-full bg-purple-600 hover:bg-purple-700 text-white shadow-sm"
                >
                  {generating ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                      Generating...
                    </>
                  ) : downloaded ? (
                    <>
                      <CheckCircle2 className="h-4 w-4 mr-2" />
                      Generated!
                    </>
                  ) : (
                    <>
                      <Download className="h-4 w-4 mr-2" />
                      Generate BPP Config
                    </>
                  )}
                </Button>

                <Button
                  variant="outline"
                  onClick={testConnectivity}
                  className="w-full"
                >
                  <Globe className="h-4 w-4 mr-2" />
                  Test Connectivity
                </Button>

                <div className="pt-4 border-t">
                  <h4 className="font-medium mb-2">Configuration Status</h4>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-gray-600">Basic Info</span>
                      <Badge variant={config.providerName && config.providerDescription ? "default" : "secondary"}>
                        {config.providerName && config.providerDescription ? "Complete" : "Incomplete"}
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-gray-600">API URLs</span>
                      <Badge variant={config.baseUrl ? "default" : "secondary"}>
                        {config.baseUrl ? "Complete" : "Incomplete"}
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-gray-600">Support Info</span>
                      <Badge variant={config.supportEmail && config.supportPhone ? "default" : "secondary"}>
                        {config.supportEmail && config.supportPhone ? "Complete" : "Incomplete"}
                      </Badge>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Shield className="h-5 w-5" />
                  Configuration Preview
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-sm space-y-2">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Domain:</span>
                    <span className="font-medium">{config.domain}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Provider:</span>
                    <span className="font-medium truncate max-w-[120px]">{config.providerName || 'Not set'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Status:</span>
                    <Badge variant={config.status === 'configured' ? "default" : "secondary"}>
                      {config.status.charAt(0).toUpperCase() + config.status.slice(1)}
                    </Badge>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Target className="h-5 w-5" />
                  Next Steps
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2 text-sm">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-green-500 mt-0.5" />
                    <span>Deploy BPP configuration to your server</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-green-500 mt-0.5" />
                    <span>Test API connectivity with ONDC sandbox</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-green-500 mt-0.5" />
                    <span>Submit for ONDC network approval</span>
                  </li>
                </ul>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Continue Button */}
        <div className="mt-8 flex justify-end">
          <Button
            onClick={() => {
              if (!downloaded) {
                toast.error('Please generate the BPP configuration first');
                return;
              }

              addNotification({
                title: 'Ready for API Testing',
                message: 'BPP configuration generated. Proceed to test API integration.',
                type: 'success',
                actionUrl: '/api-testing',
                persistent: true
              });

              toast.success('Proceeding to API Testing!');
              navigate('/api-testing');
            }}
            disabled={!downloaded}
            className="bg-green-600 hover:bg-green-700 text-white shadow-md transition-all px-8 py-3 rounded-xl"
            size="lg"
          >
            Continue to API Testing
            <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Textarea } from '../components/ui/textarea';
import { Label } from '../components/ui/label';
import { Badge } from '../components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '../components/ui/accordion';
import {
  Settings,
  Code,
  Database,
  Download,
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
  Zap,
  ChevronDown,
  Eye,
  Save,
  Wifi
} from 'lucide-react';
import { toast } from 'sonner';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

interface BusinessProfile {
  id: string;
  user_id: string;
  business_name: string;
  gstin: string;
  pan: string;
  contact_email: string;
  contact_phone: string;
  registered_address: string;
  business_type: string;
  industry: string;
}

interface BPPConfigurationFormData {
  // Section A: Business Info (Auto-filled)
  providerName: string;
  providerId: string;
  supportEmail: string;
  supportPhone: string;
  
  // Section B: ONDC Technical Setup
  configName: string;
  ondcDomain: string;
  bppBaseUrl: string;
  callbackUrl: string;
  
  // Auto-generated fields
  subscriberId: string;
  uniqueKeyId: string;
  coreVersion: string;
  
  // Section C: Advanced Settings (Collapsible)
  publicKey?: string;
  registryUrl?: string;
  signingAlgorithm?: string;
}

export default function BPPConfiguration() {
  const navigate = useNavigate();
  const { userId } = useAuth();
  
  const [formData, setFormData] = useState<BPPConfigurationFormData>({
    providerName: '',
    providerId: '',
    supportEmail: '',
    supportPhone: '',
    configName: '',
    ondcDomain: 'retail',
    bppBaseUrl: '',
    callbackUrl: '',
    subscriberId: '',
    uniqueKeyId: '',
    coreVersion: '1.2.0',
    publicKey: '',
    registryUrl: '',
    signingAlgorithm: ''
  });
  
  const [businessProfile, setBusinessProfile] = useState<BusinessProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [testing, setTesting] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  
  // Status indicators
  const [basicInfoComplete, setBasicInfoComplete] = useState(false);
  const [apiUrlsComplete, setApiUrlsComplete] = useState(false);
  const [supportInfoComplete, setSupportInfoComplete] = useState(false);
  const [complianceScore, setComplianceScore] = useState<number>(0);
  const [complianceLoaded, setComplianceLoaded] = useState(false);
  
  // Live JSON preview
  const [jsonPreview, setJsonPreview] = useState<Record<string, any>>({});
  
  // Load business profile and existing configuration
  useEffect(() => {
    const loadData = async () => {
      try {
        setLoading(true);
        
        // Load business profile from Business Profile module
        const businessResponse = await fetch(`/api/business-docs/profile`, {
          headers: { 'X-User-Id': userId || '' }
        });
        
        if (businessResponse.ok) {
          const businessData = await businessResponse.json();
          if (businessData.profile) {
            setBusinessProfile(businessData.profile);
            
            const isLocal = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
            const bizNameFormatted = businessData.profile.business_name ? businessData.profile.business_name.toLowerCase().replace(/[^a-z0-9]/g, '') : '';
            
            setFormData(prev => ({
              ...prev,
              providerName: businessData.profile.business_name || '',
              providerId: businessData.profile.gstin || `P-${userId?.substring(0, 6) || 'PROV'}`,
              supportEmail: businessData.profile.contact_email || '',
              supportPhone: businessData.profile.contact_phone || '',
              configName: businessData.profile.business_name ? `${businessData.profile.business_name} BPP Config` : prev.configName,
              bppBaseUrl: isLocal ? 'http://localhost:8080/api/bpp' : (bizNameFormatted ? `https://api.${bizNameFormatted}.com/bpp` : ''),
              callbackUrl: isLocal ? 'http://localhost:5051/bpp/receiver/callback' : (bizNameFormatted ? `https://api.${bizNameFormatted}.com/callback` : '')
            }));
          }
        }
        
        // Load documents/OCR data for legal details
        const documentsResponse = await fetch(`/api/documents`, {
          headers: { 'X-User-Id': userId || '' }
        });
        
        if (documentsResponse.ok) {
          const documentsData = await documentsResponse.json();
          // Look for GST/PAN in extracted fields
          if (Array.isArray(documentsData) && documentsData.length > 0) {
            const firstDocument = documentsData[0];
            if (firstDocument.extracted_fields) {
              const gstField = firstDocument.extracted_fields.find((f: any) => f.key === 'gstin');
              const panField = firstDocument.extracted_fields.find((f: any) => f.key === 'pan');
              
              // These will be used internally for compliance but not shown in form
              console.log('Legal details from OCR:', { gst: gstField?.value, pan: panField?.value });
            }
          }
        }
        
        // Load compliance status
        const complianceResponse = await fetch(`/api/compliance/check`, {
          method: 'POST',
          headers: { 
            'Content-Type': 'application/json',
            'X-User-Id': userId || ''
          },
          body: JSON.stringify({})
        });
        
        if (complianceResponse.ok) {
          const complianceData = await complianceResponse.json();
          const score = complianceData.overallScore || complianceData.score || 0;
          setComplianceScore(score);
          setComplianceLoaded(true);
          console.log('Compliance status:', score);
        } else {
          setComplianceLoaded(true);
        }
        
        // Load existing BPP configuration if exists
        const configResponse = await fetch(`/api/bpp/config/${userId}`, {
          headers: { 'X-User-Id': userId || '' }
        });
        
        if (configResponse.ok) {
          const configData = await configResponse.json();
          if (configData.config) {
            setFormData(prev => ({
              ...prev,
              ...configData.config,
              configName: configData.config.name || prev.configName
            }));
          }
        }
      } catch (error) {
        console.error('Error loading data:', error);
        toast.error('Failed to load business data');
      } finally {
        setLoading(false);
      }
    };
    
    if (userId) {
      loadData();
    }
  }, [userId]);
  
  // Update status indicators
  useEffect(() => {
    setBasicInfoComplete(
      formData.providerName.trim() !== '' && 
      formData.configName.trim() !== ''
    );
    
    setApiUrlsComplete(
      formData.bppBaseUrl.trim() !== '' && 
      formData.callbackUrl.trim() !== ''
    );
    
    setSupportInfoComplete(
      formData.supportEmail.trim() !== '' && 
      formData.supportPhone.trim() !== ''
    );
    
    // Update JSON preview
    const preview: Record<string, any> = {
      subscriber_id: formData.subscriberId,
      domain: formData.ondcDomain,
      provider_name: formData.providerName,
      callback_url: formData.callbackUrl,
      core_version: formData.coreVersion,
      bpp_base_url: formData.bppBaseUrl,
      support: {
        email: formData.supportEmail,
        phone: formData.supportPhone
      }
    };
    
    if (formData.publicKey) preview.public_key = formData.publicKey;
    if (formData.registryUrl) preview.registry_url = formData.registryUrl;
    if (formData.signingAlgorithm) preview.signing_algorithm = formData.signingAlgorithm;
    
    setJsonPreview(preview);
  }, [formData]);
  
  // Handle form input changes
  const handleInputChange = (field: keyof BPPConfigurationFormData, value: string) => {
    setFormData(prev => {
      const newData = { ...prev, [field]: value };
      
      // Auto-generate subscriber ID when provider ID changes
      if (field === 'providerId' && value) {
        newData.subscriberId = `${value.toLowerCase().replace(/[^a-z0-9]/g, '')}.bpp`;
      }
      
      // Auto-generate unique key ID
      if ((field === 'providerId' || field === 'subscriberId') && (newData.providerId || newData.subscriberId)) {
        const baseId = newData.providerId || newData.subscriberId.split('.')[0];
        newData.uniqueKeyId = `key_${baseId}_${Date.now()}`;
      }
      
      return newData;
    });
  };
  
  // One-Click Generate BPP Seller App (config + catalog + keys + templates + OpenAPI spec)
  const handleGenerateConfig = async () => {
    try {
      setGenerating(true);

      const response = await fetch('/api/bpp/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': userId || 'anonymous'
        },
        body: JSON.stringify({
          ...formData,
          userId
        })
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to generate BPP Seller App');
      }

      const result = await response.json();
      const cfg = result.config || {};
      setFormData(prev => ({
        ...prev,
        providerName: cfg.provider?.descriptor?.name || prev.providerName,
        providerId: cfg.provider?.id || prev.providerId,
        supportEmail: cfg.support?.email || prev.supportEmail,
        supportPhone: cfg.support?.phone || prev.supportPhone,
        ondcDomain: cfg.domain || prev.ondcDomain,
        bppBaseUrl: cfg.bpp_uri || prev.bppBaseUrl,
        callbackUrl: cfg.callback_url || prev.callbackUrl,
        subscriberId: cfg.subscriber_id || prev.subscriberId,
        uniqueKeyId: cfg.keys?.unique_key_id || prev.uniqueKeyId,
        publicKey: cfg.keys?.signing_public_key || prev.publicKey,
      }));

      toast.success(
        `One-Click BPP Seller App ready! ${result.productCount || 0} catalog items packaged (${result.validation?.overallScore ?? 100}% score).`
      );

      const bundle = {
        config: result.config,
        catalog: result.catalog,
        payloadTemplates: result.payloadTemplates,
        openApiSpec: result.openApiSpec,
        validation: result.validation,
      };
      const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ondc-bpp-seller-bundle-${Date.now()}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (error: any) {
      console.error('Error generating BPP Seller App:', error);
      toast.error(`Error: ${error.message}`);
    } finally {
      setGenerating(false);
    }
  };
  
  // Test Connectivity
  const handleTestConnectivity = async () => {
    try {
      setTesting(true);
      
      const response = await fetch('/api/bpp/test-connectivity', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': userId || ''
        },
        body: JSON.stringify({
          baseUrl: formData.bppBaseUrl,
          callbackUrl: formData.callbackUrl
        })
      });
      
      const result = await response.json();
      
      if (result.success) {
        toast.success('Connectivity test passed!');
      } else {
        toast.error(`Connectivity test failed: ${result.message}`);
      }
    } catch (error: any) {
      console.error('Connectivity test error:', error);
      toast.error('Connectivity test failed');
    } finally {
      setTesting(false);
    }
  };
  
  // Save Configuration
  const handleSaveConfig = async () => {
    try {
      setSaving(true);
      
      const response = await fetch('/api/bpp/config/save', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': userId || ''
        },
        body: JSON.stringify({
          ...formData,
          userId
        })
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to save configuration');
      }
      
      const result = await response.json();
      toast.success('Configuration saved successfully!');
      return true;
      
    } catch (error: any) {
      console.error('Error saving config:', error);
      toast.error(`Error: ${error.message}`);
      return false;
    } finally {
      setSaving(false);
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
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">BPP Configuration</h1>
          <p className="text-gray-600 dark:text-gray-400 mt-2">
            Configure your BPP (Beckn Provider Platform) settings for ONDC integration
          </p>
        </div>
        
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Configuration Form - Left Column */}
          <div className="lg:col-span-2 space-y-6">
            
            {/* Section A: Business Info */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Shield className="h-5 w-5" />
                  Section A: Business Information
                </CardTitle>
                <CardDescription>
                  Auto-filled from your business profile. Editable fields.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="providerName">Provider Name *</Label>
                    <Input
                      id="providerName"
                      value={formData.providerName}
                      onChange={(e) => handleInputChange('providerName', e.target.value)}
                      placeholder="Your Business Name"
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="providerId">Provider ID *</Label>
                    <Input
                      id="providerId"
                      value={formData.providerId}
                      onChange={(e) => handleInputChange('providerId', e.target.value)}
                      placeholder="GSTIN or Business ID"
                    />
                  </div>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="supportEmail">Support Email *</Label>
                    <Input
                      id="supportEmail"
                      type="email"
                      value={formData.supportEmail}
                      onChange={(e) => handleInputChange('supportEmail', e.target.value)}
                      placeholder="support@yourbusiness.com"
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="supportPhone">Support Phone *</Label>
                    <Input
                      id="supportPhone"
                      value={formData.supportPhone}
                      onChange={(e) => handleInputChange('supportPhone', e.target.value)}
                      placeholder="+91-XXXXXXXXXX"
                    />
                  </div>
                </div>
              </CardContent>
            </Card>
            
            {/* Section B: ONDC Technical Setup */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Settings className="h-5 w-5" />
                  Section B: ONDC Technical Setup
                </CardTitle>
                <CardDescription>
                  Configure your technical integration settings
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="configName">Configuration Name *</Label>
                    <Input
                      id="configName"
                      value={formData.configName}
                      onChange={(e) => handleInputChange('configName', e.target.value)}
                      placeholder="My Business BPP Config"
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="ondcDomain">ONDC Domain *</Label>
                    <Select value={formData.ondcDomain} onValueChange={(value) => handleInputChange('ondcDomain', value)}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="retail">Retail</SelectItem>
                        <SelectItem value="logistics">Logistics</SelectItem>
                        <SelectItem value="services">Services</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="bppBaseUrl">BPP Base URL *</Label>
                  <Input
                    id="bppBaseUrl"
                    value={formData.bppBaseUrl}
                    onChange={(e) => handleInputChange('bppBaseUrl', e.target.value)}
                    placeholder="https://your-business.ondc.org"
                  />
                  <p className="text-sm text-gray-500">Base URL for your BPP API endpoints</p>
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="callbackUrl">Callback URL *</Label>
                  <Input
                    id="callbackUrl"
                    value={formData.callbackUrl}
                    onChange={(e) => handleInputChange('callbackUrl', e.target.value)}
                    placeholder="https://your-business.ondc.org/callback"
                  />
                  <p className="text-sm text-gray-500">URL where ONDC will send callbacks</p>
                </div>
                
                {/* Auto-generated Fields */}
                <div className="border-t pt-4">
                  <h4 className="font-medium mb-3 text-gray-700 dark:text-gray-300">Auto-generated Fields</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="subscriberId">Subscriber ID</Label>
                      <Input
                        id="subscriberId"
                        value={formData.subscriberId}
                        readOnly
                        className="bg-gray-100 dark:bg-gray-800"
                      />
                      <p className="text-xs text-gray-500">Format: {'<'}provider-id{'>.'}bpp</p>
                    </div>
                    
                    <div className="space-y-2">
                      <Label htmlFor="uniqueKeyId">Unique Key ID</Label>
                      <Input
                        id="uniqueKeyId"
                        value={formData.uniqueKeyId}
                        readOnly
                        className="bg-gray-100 dark:bg-gray-800"
                      />
                      <p className="text-xs text-gray-500">Auto-generated unique identifier</p>
                    </div>
                  </div>
                  
                  <div className="mt-4">
                    <Label htmlFor="coreVersion">Core Version</Label>
                    <Input
                      id="coreVersion"
                      value={formData.coreVersion}
                      readOnly
                      className="bg-gray-100 dark:bg-gray-800 max-w-32"
                    />
                  </div>
                </div>
              </CardContent>
            </Card>
            
            {/* Section C: Advanced Settings */}
            <Accordion type="single" collapsible>
              <AccordionItem value="advanced">
                <AccordionTrigger className="hover:no-underline">
                  <div className="flex items-center gap-2">
                    <Code className="h-5 w-5" />
                    <span>Section C: Advanced Settings</span>
                    <span className="text-sm text-gray-500">(Optional)</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent>
                  <div className="p-4 space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="publicKey">Public Key</Label>
                      <Textarea
                        id="publicKey"
                        value={formData.publicKey}
                        onChange={(e) => handleInputChange('publicKey', e.target.value)}
                        placeholder="Paste your public key here..."
                        rows={4}
                      />
                    </div>
                    
                    <div className="space-y-2">
                      <Label htmlFor="registryUrl">Registry URL</Label>
                      <Input
                        id="registryUrl"
                        value={formData.registryUrl}
                        onChange={(e) => handleInputChange('registryUrl', e.target.value)}
                        placeholder="https://registry.ondc.org"
                      />
                    </div>
                    
                    <div className="space-y-2">
                      <Label htmlFor="signingAlgorithm">Signing Algorithm</Label>
                      <Select value={formData.signingAlgorithm} onValueChange={(value) => handleInputChange('signingAlgorithm', value)}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select algorithm" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="RS256">RS256</SelectItem>
                          <SelectItem value="RS384">RS384</SelectItem>
                          <SelectItem value="RS512">RS512</SelectItem>
                          <SelectItem value="ES256">ES256</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </div>
          
          {/* Right Column: Actions and Preview */}
          <div className="space-y-6">
            
            {/* Action Buttons */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Zap className="h-5 w-5" />
                  Configuration Actions
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <Button
                  onClick={handleGenerateConfig}
                  disabled={generating}
                  className="w-full bg-purple-600 hover:bg-purple-700 text-white"
                >
                  {generating ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                      Generating...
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
                  onClick={handleTestConnectivity}
                  disabled={testing || !formData.bppBaseUrl}
                  className="w-full"
                >
                  {testing ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-gray-500 mr-2"></div>
                      Testing...
                    </>
                  ) : (
                    <>
                      <Wifi className="h-4 w-4 mr-2" />
                      Test Connectivity
                    </>
                  )}
                </Button>
                
                <Button
                  variant="outline"
                  onClick={handleSaveConfig}
                  disabled={saving}
                  className="w-full"
                >
                  {saving ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-gray-500 mr-2"></div>
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save className="h-4 w-4 mr-2" />
                      Save Configuration
                    </>
                  )}
                </Button>

                <Button
                  variant="outline"
                  onClick={() => window.open('/api/bpp/openapi.json', '_blank')}
                  className="w-full"
                >
                  <Code className="h-4 w-4 mr-2" />
                  View OpenAPI 3.0 Spec
                </Button>
              </CardContent>
            </Card>
            
            {/* Status Indicators */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CheckCircle2 className="h-5 w-5" />
                  Configuration Status
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-600 dark:text-gray-400">Basic Info</span>
                  <Badge variant={basicInfoComplete ? "default" : "secondary"}>
                    {basicInfoComplete ? "Complete" : "Incomplete"}
                  </Badge>
                </div>
                
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-600 dark:text-gray-400">API URLs</span>
                  <Badge variant={apiUrlsComplete ? "default" : "secondary"}>
                    {apiUrlsComplete ? "Complete" : "Incomplete"}
                  </Badge>
                </div>
                
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-600 dark:text-gray-400">Support Info</span>
                  <Badge variant={supportInfoComplete ? "default" : "secondary"}>
                    {supportInfoComplete ? "Complete" : "Incomplete"}
                  </Badge>
                </div>
                
                <div className="pt-3 border-t">
                  <div className="flex items-center justify-between">
                    <span className="font-medium">Overall Status</span>
                    <Badge variant={
                      basicInfoComplete && apiUrlsComplete && supportInfoComplete 
                        ? "default" 
                        : "destructive"
                    }>
                      {basicInfoComplete && apiUrlsComplete && supportInfoComplete 
                        ? "Ready" 
                        : "Needs Attention"}
                    </Badge>
                  </div>
                </div>
              </CardContent>
            </Card>
            
            {/* JSON Preview */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Eye className="h-5 w-5" />
                  Configuration Preview
                </CardTitle>
                <CardDescription>
                  Live JSON preview of your configuration
                </CardDescription>
              </CardHeader>
              <CardContent>
                <pre className="text-xs bg-gray-100 dark:bg-gray-800 p-4 rounded-lg overflow-x-auto max-h-96">
                  {JSON.stringify(jsonPreview, null, 2)}
                </pre>
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full mt-3"
                  onClick={() => {
                    navigator.clipboard.writeText(JSON.stringify(jsonPreview, null, 2));
                    toast.success('Copied to clipboard!');
                  }}
                >
                  Copy JSON
                </Button>
              </CardContent>
            </Card>
            
            {/* Next Steps */}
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
                    <CheckCircle2 className="h-4 w-4 text-green-500 mt-0.5 flex-shrink-0" />
                    <span>Deploy BPP configuration to your server</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-green-500 mt-0.5 flex-shrink-0" />
                    <span>Test API connectivity with ONDC sandbox</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-green-500 mt-0.5 flex-shrink-0" />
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
            onClick={async () => {
              if (!(basicInfoComplete && apiUrlsComplete && supportInfoComplete)) {
                toast.error('Please complete all required configuration sections first');
                return;
              }
              
              // Auto-save the configuration before proceeding
              const saved = await handleSaveConfig();
              if (saved) {
                toast.success('Ready for next steps!');
                navigate('/api-testing');
              }
            }}
            disabled={!(basicInfoComplete && apiUrlsComplete && supportInfoComplete)}
            className="bg-green-600 hover:bg-green-700 text-white shadow-md px-8 py-3 rounded-xl"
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
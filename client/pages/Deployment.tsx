import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import {
  Rocket,
  Settings,
  Server,
  CheckCircle,
  AlertCircle,
  RefreshCw,
  Download,
  Eye,
  Play,
  Square,
  Zap,
  Globe,
  Shield,
  ArrowRight
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

interface DeploymentStatus {
  isDeployed: boolean;
  isLive: boolean;
  configGenerated: boolean;
  backendRunning: boolean;
  lastHealthCheck: Date | null;
  endpointUrl: string | null;
  bppId: string | null;
  errors: string[];
}

interface ONDCConfig {
  bpp_id: string;
  bpp_uri: string;
  signing_key: string;
  encryption_key: string;
  service_endpoint: string;
  domain: string;
  country: string;
  city: string;
  core_version: string;
  ttl: string;
  created_at: string;
  status: 'draft' | 'active' | 'inactive';
}

export default function Deployment() {
  const navigate = useNavigate();
  const { userId } = useAuth();
  const [deploymentStatus, setDeploymentStatus] = useState<DeploymentStatus | null>(null);
  const [isGeneratingConfig, setIsGeneratingConfig] = useState(false);
  const [isDeploying, setIsDeploying] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [config, setConfig] = useState<ONDCConfig | null>(null);
  const [testResults, setTestResults] = useState<any>(null);

  // Check if user came from Guided Setup
  const guidedSetupStep = sessionStorage.getItem('guidedSetupStep');
  const isFromGuidedSetup = guidedSetupStep !== null;

  useEffect(() => {
    checkDeploymentStatus();
  }, []);

  const checkDeploymentStatus = async () => {
    try {
      const response = await fetch('/api/deployment/status', {
        headers: {
          'X-User-Id': userId || 'anonymous',
        },
      });

      if (response.ok) {
        const result = await response.json();
        setDeploymentStatus(result.status);
      }
    } catch (error) {
      console.error('Error checking deployment status:', error);
    }
  };

  const generateConfig = async () => {
    setIsGeneratingConfig(true);
    try {
      // Get business info from localStorage or API
      const businessInfo = JSON.parse(localStorage.getItem('businessInfo') || '{}');

      const response = await fetch('/api/deployment/generate-config', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': userId || 'anonymous',
        },
        body: JSON.stringify({ businessInfo }),
      });

      const result = await response.json();

      if (result.success) {
        setConfig(result.config);
        toast.success('ONDC configuration generated successfully!');
        checkDeploymentStatus(); // Refresh status
      } else {
        toast.error(result.error || 'Failed to generate configuration');
      }
    } catch (error: any) {
      toast.error('Configuration generation failed: ' + error.message);
    } finally {
      setIsGeneratingConfig(false);
    }
  };

  const deployBackend = async () => {
    if (!config) {
      toast.error('Please generate configuration first');
      return;
    }

    setIsDeploying(true);
    try {
      const response = await fetch('/api/deployment/deploy-backend', {
        method: 'POST',
        headers: {
          'X-User-Id': userId || 'anonymous',
        },
      });

      const result = await response.json();

      if (result.success) {
        toast.success('ONDC backend deployed successfully!');
        checkDeploymentStatus(); // Refresh status
      } else {
        toast.error(result.error || 'Backend deployment failed');
      }
    } catch (error: any) {
      toast.error('Backend deployment failed: ' + error.message);
    } finally {
      setIsDeploying(false);
    }
  };

  const testConnectivity = async () => {
    if (!deploymentStatus?.isDeployed) {
      toast.error('Please deploy backend first');
      return;
    }

    setIsTesting(true);
    try {
      const response = await fetch('/api/deployment/test-connectivity', {
        method: 'POST',
        headers: {
          'X-User-Id': userId || 'anonymous',
        },
      });

      const result = await response.json();
      setTestResults(result);

      if (result.success) {
        toast.success('ONDC connectivity test successful! 🎉');
        checkDeploymentStatus(); // Refresh status
      } else {
        toast.error(result.message || 'Connectivity test failed');
      }
    } catch (error: any) {
      toast.error('Connectivity test failed: ' + error.message);
    } finally {
      setIsTesting(false);
    }
  };

  const downloadConfig = () => {
    if (!config) return;

    const blob = new Blob([JSON.stringify(config, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ondc-config.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success('Configuration downloaded');
  };

  const getStatusIcon = (status: boolean) => {
    return status ? (
      <CheckCircle className="h-5 w-5 text-green-500" />
    ) : (
      <AlertCircle className="h-5 w-5 text-gray-400" />
    );
  };

  const isFullyDeployed = deploymentStatus?.isDeployed && deploymentStatus?.isLive;

  return (
    <div className="container mx-auto py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Phase 4: One-Click Deployment</h1>
        <p className="text-gray-600 dark:text-gray-400 mt-2">
          Deploy your ONDC backend and go live on the network with a single click.
        </p>
        <div className="mt-4 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
          <h3 className="font-semibold text-blue-900 dark:text-blue-100">Phase 4 Workflow:</h3>
          <ol className="mt-2 text-sm text-blue-800 dark:text-blue-200 space-y-1">
            <li>1. <strong>Generate Config:</strong> Auto-create BPP ID, encryption keys, service endpoint</li>
            <li>2. <strong>Deploy Backend:</strong> Spin up Node.js/FastAPI server listening for ONDC requests</li>
            <li>3. <strong>Go Live:</strong> When backend responds with catalog, status becomes "Live on ONDC"</li>
          </ol>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Configuration Generation */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Settings className="h-5 w-5" />
              Configuration Generation
            </CardTitle>
            <CardDescription>
              Generate your unique ONDC configuration with BPP ID and encryption keys
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                {getStatusIcon(deploymentStatus?.configGenerated || false)}
                <span className="font-medium">ONDC Config</span>
              </div>
              <Badge variant={deploymentStatus?.configGenerated ? 'default' : 'secondary'}>
                {deploymentStatus?.configGenerated ? 'Generated' : 'Not Generated'}
              </Badge>
            </div>

            {config && (
              <div className="space-y-2 p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
                <div className="text-sm">
                  <strong>BPP ID:</strong> {config.bpp_id}
                </div>
                <div className="text-sm">
                  <strong>Endpoint:</strong> {config.service_endpoint}
                </div>
                <div className="text-sm">
                  <strong>Domain:</strong> {config.domain}
                </div>
              </div>
            )}

            <div className="flex gap-2">
              <Button
                onClick={generateConfig}
                disabled={isGeneratingConfig || deploymentStatus?.configGenerated}
                className="flex-1"
              >
                {isGeneratingConfig ? (
                  <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Settings className="h-4 w-4 mr-2" />
                )}
                {isGeneratingConfig ? 'Generating...' : 'Generate Config'}
              </Button>

              {config && (
                <Button variant="outline" onClick={downloadConfig}>
                  <Download className="h-4 w-4 mr-2" />
                  Download
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Backend Deployment */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Server className="h-5 w-5" />
              Backend Deployment
            </CardTitle>
            <CardDescription>
              Deploy your ONDC BPP backend service to start receiving network requests
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                {getStatusIcon(deploymentStatus?.isDeployed || false)}
                <span className="font-medium">Backend Deployed</span>
              </div>
              <Badge variant={deploymentStatus?.isDeployed ? 'default' : 'secondary'}>
                {deploymentStatus?.isDeployed ? 'Deployed' : 'Not Deployed'}
              </Badge>
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                {getStatusIcon(deploymentStatus?.isLive || false)}
                <span className="font-medium">Live on Network</span>
              </div>
              <Badge variant={deploymentStatus?.isLive ? 'default' : 'secondary'}>
                {deploymentStatus?.isLive ? 'Live' : 'Offline'}
              </Badge>
            </div>

            {deploymentStatus?.endpointUrl && (
              <div className="p-3 bg-green-50 dark:bg-green-900/20 rounded-lg">
                <div className="text-sm">
                  <strong>Endpoint:</strong> {deploymentStatus.endpointUrl}
                </div>
                <div className="text-sm">
                  <strong>BPP ID:</strong> {deploymentStatus.bppId}
                </div>
              </div>
            )}

            {deploymentStatus?.errors && deploymentStatus.errors.length > 0 && (
              <Alert className="border-red-200 bg-red-50">
                <AlertCircle className="h-4 w-4 text-red-600" />
                <AlertTitle className="text-red-800">Deployment Errors</AlertTitle>
                <AlertDescription className="text-red-700">
                  <ul className="list-disc list-inside">
                    {deploymentStatus.errors.map((error, index) => (
                      <li key={index}>{error}</li>
                    ))}
                  </ul>
                </AlertDescription>
              </Alert>
            )}

            <Button
              onClick={deployBackend}
              disabled={isDeploying || !deploymentStatus?.configGenerated || deploymentStatus?.isDeployed}
              className="w-full bg-rocket-600 hover:bg-rocket-700"
            >
              {isDeploying ? (
                <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Rocket className="h-4 w-4 mr-2" />
              )}
              {isDeploying ? 'Deploying...' : 'Deploy Backend'}
            </Button>
          </CardContent>
        </Card>

        {/* Network Testing */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Globe className="h-5 w-5" />
              ONDC Network Testing
            </CardTitle>
            <CardDescription>
              Test your deployment by sending requests to the ONDC network
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                {getStatusIcon(testResults?.success || false)}
                <span className="font-medium">Network Connectivity</span>
              </div>
              <Badge variant={testResults?.success ? 'default' : 'secondary'}>
                {testResults?.success ? 'Connected' : 'Not Tested'}
              </Badge>
            </div>

            {testResults && (
              <div className="space-y-3">
                <Alert className={testResults.success ? "border-green-200 bg-green-50" : "border-red-200 bg-red-50"}>
                  <AlertTitle className={testResults.success ? "text-green-800" : "text-red-800"}>
                    {testResults.message}
                  </AlertTitle>
                  {testResults.details && (
                    <AlertDescription className="mt-2">
                      <div className="text-sm space-y-1">
                        <div>Response Time: {testResults.details.responseTime}ms</div>
                        <div>Items Found: {testResults.details.itemsFound}</div>
                        <div>Catalog Returned: {testResults.details.catalogReturned ? 'Yes' : 'No'}</div>
                      </div>
                    </AlertDescription>
                  )}
                </Alert>
              </div>
            )}

            <div className="flex gap-3">
              <Button
                onClick={testConnectivity}
                disabled={isTesting || !deploymentStatus?.isDeployed}
                className="flex-1"
              >
                {isTesting ? (
                  <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Zap className="h-4 w-4 mr-2" />
                )}
                {isTesting ? 'Testing...' : 'Test ONDC Connectivity'}
              </Button>

              <Button
                variant="outline"
                onClick={checkDeploymentStatus}
                disabled={isTesting}
              >
                <RefreshCw className="h-4 w-4 mr-2" />
                Refresh Status
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Success State */}
      {isFullyDeployed && testResults?.success && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="mt-8"
        >
          <Card className="border-green-200 bg-green-50 dark:bg-green-900/20">
            <CardContent className="pt-6">
              <div className="text-center space-y-4">
                <div className="w-16 h-16 bg-green-100 dark:bg-green-900/50 rounded-full flex items-center justify-center mx-auto">
                  <CheckCircle className="h-8 w-8 text-green-600" />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-green-900 dark:text-green-100">
                    🎉 Successfully Live on ONDC Network!
                  </h3>
                  <p className="text-green-700 dark:text-green-300 mt-2">
                    Your catalog is now discoverable by buyers across the ONDC network.
                    Start receiving orders and growing your business!
                  </p>
                </div>
                <div className="flex justify-center gap-3">
                  <Button onClick={() => navigate('/admin')} className="bg-green-600 hover:bg-green-700">
                    <Eye className="h-4 w-4 mr-2" />
                    View Dashboard
                  </Button>
                  <Button variant="outline" onClick={() => navigate('/api-testing')}>
                    <Play className="h-4 w-4 mr-2" />
                    Test APIs
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* Next Step Button */}
      {isFullyDeployed && testResults?.success && (
        <div className="fixed bottom-6 right-6 z-50">
          {isFromGuidedSetup ? (
            <div className="flex gap-3">
              <Button
                variant="outline"
                onClick={() => {
                  // Clear guided setup session and return
                  sessionStorage.removeItem('guidedSetupStep');
                  sessionStorage.removeItem('guidedSetupTask');
                  navigate('/guided-setup');
                }}
                className="bg-white/90 backdrop-blur-sm border-purple-200 text-purple-700 hover:bg-purple-50"
              >
                ← Back to Guided Setup
              </Button>
              <Button
                onClick={() => {
                  // Mark final step as completed
                  toast.success('🎉 ONDC onboarding completed! You are now live on the network.');

                  // Clear session and redirect to dashboard
                  sessionStorage.removeItem('guidedSetupStep');
                  sessionStorage.removeItem('guidedSetupTask');
                  navigate('/admin');
                }}
                className="bg-[#059669] hover:bg-[#047857] text-white shadow-xl hover:shadow-2xl transition-all duration-300 transform hover:-translate-y-1 px-6 py-3 rounded-xl"
                size="lg"
              >
                <span className="mr-2">🎉</span>
                Complete Onboarding
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </div>
          ) : (
            <Button
              onClick={() => {
                toast.success('ONDC deployment completed! Redirecting to dashboard.');
                navigate('/admin');
              }}
              className="bg-[#2563eb] hover:bg-[#1d4ed8] text-white shadow-xl hover:shadow-2xl transition-all duration-300 transform hover:-translate-y-1 px-6 py-3 rounded-xl"
              size="lg"
            >
              <span className="mr-2">✅</span>
              Go to Dashboard
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
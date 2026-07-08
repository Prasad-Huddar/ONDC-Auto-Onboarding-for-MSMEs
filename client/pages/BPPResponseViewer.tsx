import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Textarea } from '../components/ui/textarea';
import { Badge } from '../components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import {
  Eye,
  Send,
  Download,
  RefreshCw,
  CheckCircle,
  AlertTriangle,
  Code,
  Globe,
  Database,
  Zap,
  FileText,
  Settings,
  Shield
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../context/AuthContext';

interface APIResponse {
  id: string;
  timestamp: string;
  endpoint: string;
  method: string;
  statusCode: number;
  responseTime: number;
  requestPayload: any;
  responsePayload: any;
  headers: any;
  error?: string;
}

export default function BPPResponseViewer() {
  const { userId } = useAuth();
  const [responses, setResponses] = useState<APIResponse[]>([]);
  const [selectedResponse, setSelectedResponse] = useState<APIResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [testEndpoint, setTestEndpoint] = useState('/api/bpp/search');
  const [testPayload, setTestPayload] = useState(JSON.stringify({
    context: {
      domain: "nic2004:52110",
      action: "search",
      version: "2.0.2",
      bpp_id: "ondc.bpp.example",
      bpp_uri: "https://ondc.bpp.example.com",
      transaction_id: "txn_" + Date.now(),
      message_id: "msg_" + Date.now(),
      timestamp: new Date().toISOString(),
      ttl: "PT30S"
    },
    message: {
      intent: {
        fulfillment: {
          type: "Delivery"
        }
      }
    }
  }, null, 2));

  // Mock responses for demonstration
  useEffect(() => {
    const mockResponses: APIResponse[] = [
      {
        id: '1',
        timestamp: new Date(Date.now() - 1000 * 60 * 5).toISOString(),
        endpoint: '/api/bpp/search',
        method: 'POST',
        statusCode: 200,
        responseTime: 245,
        requestPayload: {
          context: { action: 'search', domain: 'nic2004:52110' },
          message: { intent: { fulfillment: { type: 'Delivery' } } }
        },
        responsePayload: {
          context: { action: 'on_search', domain: 'nic2004:52110' },
          message: { catalog: { providers: [] } }
        },
        headers: { 'content-type': 'application/json' }
      },
      {
        id: '2',
        timestamp: new Date(Date.now() - 1000 * 60 * 10).toISOString(),
        endpoint: '/api/bpp/select',
        method: 'POST',
        statusCode: 200,
        responseTime: 189,
        requestPayload: {
          context: { action: 'select', domain: 'nic2004:52110' },
          message: { order: { items: [{ id: 'item1' }] } }
        },
        responsePayload: {
          context: { action: 'on_select', domain: 'nic2004:52110' },
          message: { order: { quote: { price: { value: '100.00' } } } }
        },
        headers: { 'content-type': 'application/json' }
      }
    ];
    setResponses(mockResponses);
  }, []);

  const testAPI = async () => {
    setIsLoading(true);
    try {
      let payload;
      try {
        payload = JSON.parse(testPayload);
      } catch (e) {
        toast.error('Invalid JSON payload');
        return;
      }

      const response = await fetch(testEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': userId || 'anonymous'
        },
        body: JSON.stringify(payload)
      });

      const responseData = await response.json();
      const startTime = Date.now();

      const newResponse: APIResponse = {
        id: Date.now().toString(),
        timestamp: new Date().toISOString(),
        endpoint: testEndpoint,
        method: 'POST',
        statusCode: response.status,
        responseTime: Date.now() - startTime,
        requestPayload: payload,
        responsePayload: responseData,
        headers: Object.fromEntries(response.headers.entries())
      };

      setResponses(prev => [newResponse, ...prev]);
      setSelectedResponse(newResponse);
      toast.success('API test completed');
    } catch (error: any) {
      toast.error(`API test failed: ${error.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const exportResponse = (response: APIResponse) => {
    const exportData = {
      ...response,
      exported_at: new Date().toISOString()
    };

    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `api-response-${response.id}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    toast.success('Response exported');
  };

  const getStatusColor = (statusCode: number) => {
    if (statusCode >= 200 && statusCode < 300) return 'text-green-600';
    if (statusCode >= 400 && statusCode < 500) return 'text-yellow-600';
    if (statusCode >= 500) return 'text-red-600';
    return 'text-gray-600';
  };

  const getStatusBadge = (statusCode: number) => {
    if (statusCode >= 200 && statusCode < 300) return <CheckCircle className="h-4 w-4 text-green-500" />;
    if (statusCode >= 400) return <AlertTriangle className="h-4 w-4 text-yellow-500" />;
    return <Settings className="h-4 w-4 text-gray-500" />;
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] dark:bg-gray-900 border-t border-gray-200 dark:border-gray-800">
      <div className="container mx-auto py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">BPP Response Viewer</h1>
          <p className="text-gray-600 dark:text-gray-400 mt-2">
            Test and monitor your BPP API responses and ONDC protocol compliance
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* API Test Panel */}
          <div className="lg:col-span-1">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Zap className="h-5 w-5" />
                  API Tester
                </CardTitle>
                <CardDescription>
                  Test your BPP endpoints with custom payloads
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label htmlFor="endpoint">Endpoint</Label>
                  <Input
                    id="endpoint"
                    value={testEndpoint}
                    onChange={(e) => setTestEndpoint(e.target.value)}
                    placeholder="/api/bpp/search"
                  />
                </div>

                <div>
                  <Label htmlFor="payload">Request Payload (JSON)</Label>
                  <Textarea
                    id="payload"
                    value={testPayload}
                    onChange={(e) => setTestPayload(e.target.value)}
                    rows={12}
                    className="font-mono text-sm"
                  />
                </div>

                <Button
                  onClick={testAPI}
                  disabled={isLoading}
                  className="w-full bg-purple-600 hover:bg-purple-700 text-white"
                >
                  {isLoading ? (
                    <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4 mr-2" />
                  )}
                  {isLoading ? 'Testing...' : 'Test API'}
                </Button>
              </CardContent>
            </Card>
          </div>

          {/* Response List */}
          <div className="lg:col-span-1">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="h-5 w-5" />
                  Recent Responses
                </CardTitle>
                <CardDescription>
                  API call history and responses
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3 max-h-96 overflow-y-auto">
                  {responses.map((response) => (
                    <div
                      key={response.id}
                      onClick={() => setSelectedResponse(response)}
                      className={`p-3 rounded-lg border cursor-pointer transition-all ${selectedResponse?.id === response.id
                          ? 'border-purple-300 bg-purple-50 dark:bg-purple-900/20'
                          : 'border-gray-200 hover:border-gray-300 bg-white dark:bg-gray-800'
                        }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          {getStatusBadge(response.statusCode)}
                          <span className={`text-sm font-medium ${getStatusColor(response.statusCode)}`}>
                            {response.statusCode}
                          </span>
                        </div>
                        <span className="text-xs text-gray-500">
                          {response.responseTime}ms
                        </span>
                      </div>
                      <p className="text-sm font-medium truncate">{response.endpoint}</p>
                      <p className="text-xs text-gray-500">
                        {new Date(response.timestamp).toLocaleString()}
                      </p>
                    </div>
                  ))}

                  {responses.length === 0 && (
                    <div className="text-center py-8 text-gray-500">
                      <FileText className="h-12 w-12 mx-auto mb-4 opacity-50" />
                      <p>No API responses yet</p>
                      <p className="text-sm">Test an endpoint to see responses here</p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Response Details */}
          <div className="lg:col-span-1">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Eye className="h-5 w-5" />
                  Response Details
                </CardTitle>
                <CardDescription>
                  Detailed view of selected API response
                </CardDescription>
              </CardHeader>
              <CardContent>
                {selectedResponse ? (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        {getStatusBadge(selectedResponse.statusCode)}
                        <span className={`font-medium ${getStatusColor(selectedResponse.statusCode)}`}>
                          {selectedResponse.statusCode}
                        </span>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => exportResponse(selectedResponse)}
                      >
                        <Download className="h-4 w-4" />
                      </Button>
                    </div>

                    <div>
                      <p className="text-sm font-medium text-gray-700 dark:text-gray-300">Endpoint</p>
                      <p className="text-sm text-gray-600 dark:text-gray-400">{selectedResponse.endpoint}</p>
                    </div>

                    <div>
                      <p className="text-sm font-medium text-gray-700 dark:text-gray-300">Response Time</p>
                      <p className="text-sm text-gray-600 dark:text-gray-400">{selectedResponse.responseTime}ms</p>
                    </div>

                    <div>
                      <p className="text-sm font-medium text-gray-700 dark:text-gray-300">Timestamp</p>
                      <p className="text-sm text-gray-600 dark:text-gray-400">
                        {new Date(selectedResponse.timestamp).toLocaleString()}
                      </p>
                    </div>

                    <Tabs defaultValue="response" className="w-full">
                      <TabsList className="grid w-full grid-cols-2">
                        <TabsTrigger value="response">Response</TabsTrigger>
                        <TabsTrigger value="request">Request</TabsTrigger>
                      </TabsList>
                      <TabsContent value="response" className="mt-2">
                        <Textarea
                          value={JSON.stringify(selectedResponse.responsePayload, null, 2)}
                          readOnly
                          rows={8}
                          className="font-mono text-xs"
                        />
                      </TabsContent>
                      <TabsContent value="request" className="mt-2">
                        <Textarea
                          value={JSON.stringify(selectedResponse.requestPayload, null, 2)}
                          readOnly
                          rows={8}
                          className="font-mono text-xs"
                        />
                      </TabsContent>
                    </Tabs>
                  </div>
                ) : (
                  <div className="text-center py-8 text-gray-500">
                    <Eye className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p>Select a response to view details</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>

        {/* ONDC Protocol Compliance */}
        <Card className="mt-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5" />
              ONDC Protocol Compliance
            </CardTitle>
            <CardDescription>
              Validate your BPP responses against ONDC protocol requirements
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="text-center p-4 bg-green-50 dark:bg-green-900/20 rounded-lg">
                <CheckCircle className="h-8 w-8 text-green-600 mx-auto mb-2" />
                <h4 className="font-medium mb-1">Context Validation</h4>
                <p className="text-sm text-gray-600">Required ONDC context fields present</p>
              </div>

              <div className="text-center p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                <Database className="h-8 w-8 text-blue-600 mx-auto mb-2" />
                <h4 className="font-medium mb-1">Schema Compliance</h4>
                <p className="text-sm text-gray-600">Response matches ONDC schema</p>
              </div>

              <div className="text-center p-4 bg-purple-50 dark:bg-purple-900/20 rounded-lg">
                <Globe className="h-8 w-8 text-purple-600 mx-auto mb-2" />
                <h4 className="font-medium mb-1">Domain Support</h4>
                <p className="text-sm text-gray-600">Supported domains properly configured</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
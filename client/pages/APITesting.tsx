import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Zap,
  Play,
  Square,
  Clock,
  CheckCircle,
  AlertCircle,
  Copy,
  Download,
  Upload,
  Settings,
  Code,
  Terminal,
  FileText,
  Server,
  ArrowRight,
  Database,
  Shield,
  CheckCircle2,
  Target,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  BarChart3
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

interface APIEndpoint {
  id: string;
  name: string;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  url: string;
  description: string;
  category: 'SEARCH' | 'SELECT' | 'INIT' | 'CONFIRM' | 'TRACK' | 'CANCEL' | 'UPDATE' | 'SUPPORT';
  requiredFields: string[];
  samplePayload?: any;
}

interface APITestResult {
  id: string;
  endpointId: string;
  timestamp: Date;
  status: 'success' | 'error' | 'timeout';
  responseTime: number;
  statusCode: number;
  request: {
    method: string;
    url: string;
    headers: Record<string, string>;
    body: any;
  };
  response: {
    headers: Record<string, string>;
    body: any;
  };
  error?: string;
}

const ondcEndpoints: APIEndpoint[] = [
  {
    id: 'search',
    name: 'Search',
    method: 'POST',
    url: '/search',
    description: 'Search for products and services',
    category: 'SEARCH',
    requiredFields: ['context', 'message'],
    samplePayload: {
      context: {
        domain: 'nic2004:52110',
        country: 'IND',
        city: 'std:080',
        action: 'search',
        core_version: '1.2.0',
        bap_id: 'buyer-app.ondc.org',
        bap_uri: 'https://buyer-app.ondc.org/protocol/v1',
        transaction_id: '3937daec-b1b5-47b2-8f4e-77de8ac3fa5a',
        message_id: 'a6ac8fe4-7e65-4ab4-842a-dd5b1f71e2ef',
        timestamp: '2023-06-03T08:30:30.000Z'
      },
      message: {
        intent: {
          item: {
            descriptor: {
              name: 'Coffee'
            }
          },
          fulfillment: {
            end: {
              location: {
                gps: '12.9351929,77.6239478'
              }
            }
          }
        }
      }
    }
  },
  {
    id: 'select',
    name: 'Select',
    method: 'POST',
    url: '/select',
    description: 'Select items and get quotation',
    category: 'SELECT',
    requiredFields: ['context', 'message'],
    samplePayload: {
      context: {
        domain: 'nic2004:52110',
        country: 'IND',
        city: 'std:080',
        action: 'select',
        core_version: '1.2.0',
        bap_id: 'buyer-app.ondc.org',
        bap_uri: 'https://buyer-app.ondc.org/protocol/v1',
        bpp_id: 'seller-app.ondc.org',
        bpp_uri: 'https://seller-app.ondc.org/protocol/v1',
        transaction_id: '3937daec-b1b5-47b2-8f4e-77de8ac3fa5a',
        message_id: 'a6ac8fe4-7e65-4ab4-842a-dd5b1f71e2ef',
        timestamp: '2023-06-03T08:30:30.000Z'
      },
      message: {
        order: {
          provider: {
            id: 'P1'
          },
          items: [
            {
              id: 'I1',
              quantity: {
                count: 2
              }
            }
          ]
        }
      }
    }
  },
  {
    id: 'init',
    name: 'Initialize',
    method: 'POST',
    url: '/init',
    description: 'Initialize order with customer details',
    category: 'INIT',
    requiredFields: ['context', 'message'],
    samplePayload: {
      context: {
        domain: 'nic2004:52110',
        country: 'IND',
        city: 'std:080',
        action: 'init',
        core_version: '1.2.0',
        bap_id: 'buyer-app.ondc.org',
        bap_uri: 'https://buyer-app.ondc.org/protocol/v1',
        bpp_id: 'seller-app.ondc.org',
        bpp_uri: 'https://seller-app.ondc.org/protocol/v1',
        transaction_id: '3937daec-b1b5-47b2-8f4e-77de8ac3fa5a',
        message_id: 'a6ac8fe4-7e65-4ab4-842a-dd5b1f71e2ef',
        timestamp: '2023-06-03T08:30:30.000Z'
      },
      message: {
        order: {
          provider: {
            id: 'P1'
          },
          items: [
            {
              id: 'I1',
              quantity: {
                count: 2
              }
            }
          ],
          billing: {
            name: 'John Doe',
            address: {
              name: 'John Doe',
              building: '123',
              locality: 'ABC Street',
              city: 'Bangalore',
              state: 'Karnataka',
              country: 'IND',
              area_code: '560001'
            },
            phone: '9876543210',
            email: 'john.doe@example.com'
          },
          fulfillment: {
            end: {
              location: {
                gps: '12.9351929,77.6239478',
                address: {
                  name: 'John Doe',
                  building: '123',
                  locality: 'ABC Street',
                  city: 'Bangalore',
                  state: 'Karnataka',
                  country: 'IND',
                  area_code: '560001'
                }
              },
              contact: {
                phone: '9876543210'
              }
            }
          }
        }
      }
    }
  },
  {
    id: 'confirm',
    name: 'Confirm',
    method: 'POST',
    url: '/confirm',
    description: 'Confirm the order placement',
    category: 'CONFIRM',
    requiredFields: ['context', 'message'],
  },
  {
    id: 'status',
    name: 'Status',
    method: 'POST',
    url: '/status',
    description: 'Check live order fulfillment & delivery status',
    category: 'TRACK',
    requiredFields: ['context', 'message'],
  },
  {
    id: 'track',
    name: 'Track',
    method: 'POST',
    url: '/track',
    description: 'Track order status and location',
    category: 'TRACK',
    requiredFields: ['context', 'message'],
  },
  {
    id: 'cancel',
    name: 'Cancel',
    method: 'POST',
    url: '/cancel',
    description: 'Cancel an existing order',
    category: 'CANCEL',
    requiredFields: ['context', 'message'],
  }
];

export default function APITesting() {
  const navigate = useNavigate();
  const { userId } = useAuth();
  const [selectedEndpoint, setSelectedEndpoint] = useState<APIEndpoint | null>(ondcEndpoints[0]);
  const [customPayload, setCustomPayload] = useState('');
  const [selectedEnvironment, setSelectedEnvironment] = useState('local');
  const [apiVersion, setApiVersion] = useState('1.2.0');

  const localBppOrigin = typeof window !== 'undefined' ? `${window.location.origin}/api/bpp` : '/api/bpp';
  const environments = {
    local: localBppOrigin,
    sandbox: 'https://sandbox.ondc.org',
    staging: 'https://staging.ondc.org',
    production: 'https://api.ondc.org'
  };
  const [baseUrl, setBaseUrl] = useState(localBppOrigin);
  const [testResults, setTestResults] = useState<APITestResult[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [autoFilling, setAutoFilling] = useState(false);
  const [generatingBpp, setGeneratingBpp] = useState(false);
  const [headers, setHeaders] = useState<Record<string, string>>({
    'Content-Type': 'application/json',
    'Authorization': 'Bearer ondc-auto-session'
  });
  const [validationResults, setValidationResults] = useState<any>(null);
  const [isValidating, setIsValidating] = useState(false);
  const [testSuiteResults, setTestSuiteResults] = useState<any>(null);
  const [showPayloadViewer, setShowPayloadViewer] = useState(false);
  const [generatedPayload, setGeneratedPayload] = useState<any>(null);
  const [expectedResponse, setExpectedResponse] = useState<any>(null);
  const [showCallbackLogs, setShowCallbackLogs] = useState(false);
  const [bppConfigLoaded, setBppConfigLoaded] = useState(false);
  const [bppConfigData, setBppConfigData] = useState<any>(null);
  const [blockedFromTesting, setBlockedFromTesting] = useState(false);
  const [callbackLogs, setCallbackLogs] = useState<any[]>([]);
  const [kpiSummary, setKpiSummary] = useState<any>(null);
  const [autoPayloads, setAutoPayloads] = useState<Record<string, any>>({});
  const [autoFields, setAutoFields] = useState({
    providerId: '',
    providerName: '',
    domain: 'ONDC:RET12',
    bppUri: localBppOrigin,
    selectedProductId: '',
    quantity: 1,
    buyerName: '',
    buyerEmail: '',
    buyerPhone: '',
    buyerAddress: '',
    city: 'Bengaluru',
    state: 'Karnataka',
    pincode: '560001',
    orderId: `ORD-${Date.now()}`,
    cancellationReasonId: '001',
  });

  // Check if user came from Guided Setup
  const guidedSetupStep = sessionStorage.getItem('guidedSetupStep');
  const guidedSetupTask = sessionStorage.getItem('guidedSetupTask');
  const isFromGuidedSetup = guidedSetupStep !== null;

  // Fetch callback logs from ONDC API endpoint
  const fetchCallbackLogs = async () => {
    try {
      const response = await fetch('/api/ondc/callbacks', {
        headers: {
          'X-User-Id': userId || 'anonymous',
        }
      });
      if (response.ok) {
        const data = await response.json();
        setCallbackLogs(data.callbacks || []);
      }
    } catch (error) {
      console.error('Failed to fetch callback logs:', error);
    }
  };

  // Fetch callback logs on component mount and after API tests
  React.useEffect(() => {
    fetchCallbackLogs();
    const interval = setInterval(fetchCallbackLogs, 5000);
    return () => clearInterval(interval);
  }, [userId]);

  // Update base URL when environment changes
  React.useEffect(() => {
    const base = environments[selectedEnvironment as keyof typeof environments];
    setBaseUrl(selectedEnvironment === 'local' ? base : `${base}/${apiVersion}`);
  }, [selectedEnvironment, apiVersion]);

  // State for real products
  const [realProducts, setRealProducts] = useState<any[]>([]);

  // AI Auto-Fill ALL required ONDC test context, payloads, KPIs, and BPP config on mount
  const fetchAutoFillContext = async (notify = false) => {
    try {
      setAutoFilling(true);
      const response = await fetch('/api/ondc/auto-fill', {
        headers: { 'X-User-Id': userId || 'anonymous' },
      });
      if (!response.ok) return;
      const data = await response.json();
      if (!data.success) return;

      const productsList = data.products || [];
      setRealProducts(productsList);
      setKpiSummary(data.kpis || null);
      setAutoPayloads(data.payloads || {});

      if (data.bppConfig) {
        setBppConfigData(data.bppConfig);
        setBppConfigLoaded(true);
        setBlockedFromTesting(false);
      } else {
        setBlockedFromTesting(false); // Never hard-block; let AI auto-fill & one-click generate work in place
      }

      const ctx = data.context || {};
      const nextFields = {
        providerId: ctx.providerId || `provider-${userId || 'anonymous'}`,
        providerName: ctx.providerName || 'ONDC MSME Seller',
        domain: ctx.domain || 'ONDC:RET12',
        bppUri: ctx.bppUri || localBppOrigin,
        selectedProductId: ctx.selectedProductId || (productsList[0]?.id || ''),
        quantity: 1,
        buyerName: ctx.buyerName || 'ONDC Verified Buyer',
        buyerEmail: ctx.email || 'buyer@ondc-demo.in',
        buyerPhone: ctx.phone || '9876543210',
        buyerAddress: ctx.buyerAddress || `${ctx.city || 'Bengaluru'}, ${ctx.state || 'Karnataka'}`,
        city: ctx.city || 'Bengaluru',
        state: ctx.state || 'Karnataka',
        pincode: ctx.pincode || '560001',
        orderId: ctx.orderId || `ORD-${Date.now()}`,
        cancellationReasonId: '001',
      };
      setAutoFields(nextFields);

      const activeEp = selectedEndpoint || ondcEndpoints[0];
      const prefilled = data.payloads?.[activeEp.id];
      if (prefilled) {
        setGeneratedPayload(prefilled);
        setCustomPayload(JSON.stringify(prefilled, null, 2));
        setExpectedResponse(data.expectedResponses?.[activeEp.id] || getExpectedResponseForAction(activeEp.category, nextFields, productsList));
      }

      if (notify) {
        toast.success(`AI auto-filled ONDC test suite from ${productsList.length} products & business profile!`);
      }
    } catch (err) {
      console.warn('Auto-fill context fetch error:', err);
    } finally {
      setAutoFilling(false);
    }
  };

  React.useEffect(() => {
    fetchAutoFillContext(false);
  }, [userId]);

  const handleQuickGenerateBPP = async () => {
    try {
      setGeneratingBpp(true);
      const res = await fetch('/api/bpp/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': userId || 'anonymous',
        },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to generate BPP Seller App');
      }
      toast.success(`One-click BPP Seller App generated (${data.productCount || 0} products)!`);
      await fetchAutoFillContext(false);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setGeneratingBpp(false);
    }
  };

  const handleEndpointSelect = (endpoint: APIEndpoint) => {
    setSelectedEndpoint(endpoint);
    generatePayloadForEndpoint(endpoint);
  };

  const generatePayloadForEndpoint = (endpoint: APIEndpoint, overrideFields = autoFields) => {
    const selectedProd = realProducts.find((p) => String(p.id) === String(overrideFields.selectedProductId)) || realProducts[0];
    const searchTerm = selectedProd?.name?.split(' ')[0] || '';
    const itemId = selectedProd ? String(selectedProd.id) : (overrideFields.selectedProductId || 'ITEM-1');
    const itemPrice = String(selectedProd?.price || 100);
    const providerId = overrideFields.providerId || bppConfigData?.bpp_id || `provider-${userId || 'anonymous'}`;
    const domain = overrideFields.domain || bppConfigData?.domain || 'ONDC:RET12';
    const bppUri = selectedEnvironment === 'local' ? localBppOrigin : overrideFields.bppUri;

    const payload = {
      context: {
        domain,
        country: 'IND',
        city: `std:${String(overrideFields.pincode || '560').slice(0, 3)}`,
        action: endpoint.id,
        core_version: '1.2.0',
        bap_id: 'buyer-app.ondc.org',
        bap_uri: `${typeof window !== 'undefined' ? window.location.origin : ''}/api/ondc/callback`,
        bpp_id: providerId,
        bpp_uri: bppUri,
        transaction_id: generateUUID(),
        message_id: generateUUID(),
        timestamp: new Date().toISOString()
      },
      message: getMessageForAction(
        endpoint.id.toUpperCase(),
        [{ id: itemId, quantity: overrideFields.quantity || 1, price: itemPrice }],
        searchTerm,
        overrideFields
      )
    };

    setGeneratedPayload(payload);
    setCustomPayload(JSON.stringify(payload, null, 2));
    setExpectedResponse(getExpectedResponseForAction(endpoint.category, overrideFields, realProducts));
  };

  const generatePayload = () => {
    if (!selectedEndpoint) return;
    generatePayloadForEndpoint(selectedEndpoint);
    toast.success('AI payload auto-filled with your seller profile & catalog!');
  };

  const getMessageForAction = (
    actionOrCat: string,
    products: any[] = [],
    searchTerm: string = '',
    fields = autoFields
  ) => {
    const productItems = products.length > 0
      ? products.map(p => ({ id: p.id, quantity: { count: Number(p.quantity) || 1 } }))
      : [{ id: 'ITEM-1', quantity: { count: 1 } }];
    const itemPrice = String(products[0]?.price || 100);
    const providerId = fields.providerId || `provider-${userId || 'anonymous'}`;

    switch (actionOrCat) {
      case 'SEARCH':
        return {
          intent: {
            item: {
              descriptor: {
                name: searchTerm || ''
              }
            },
            fulfillment: {
              end: {
                location: {
                  gps: '12.9716,77.5946',
                  address: { area_code: fields.pincode || '560001' }
                }
              }
            }
          }
        };
      case 'SELECT':
        return {
          order: {
            provider: { id: providerId, locations: [{ id: 'L1' }] },
            items: productItems
          }
        };
      case 'INIT':
        return {
          order: {
            provider: { id: providerId, locations: [{ id: 'L1' }] },
            items: productItems,
            billing: {
              name: fields.buyerName || 'ONDC Buyer',
              phone: fields.buyerPhone || '9876543210',
              email: fields.buyerEmail || 'buyer@ondc-demo.in',
              address: {
                name: fields.buyerName || 'ONDC Buyer',
                street: fields.buyerAddress || 'MG Road',
                city: fields.city || 'Bengaluru',
                state: fields.state || 'Karnataka',
                country: 'IND',
                area_code: fields.pincode || '560001'
              }
            },
            fulfillment: {
              end: {
                location: {
                  gps: '12.9716,77.5946',
                  address: { city: fields.city || 'Bengaluru', state: fields.state || 'Karnataka', country: 'IND', area_code: fields.pincode || '560001' }
                },
                contact: { phone: fields.buyerPhone || '9876543210', email: fields.buyerEmail || 'buyer@ondc-demo.in' }
              }
            }
          }
        };
      case 'CONFIRM':
        return {
          order: {
            id: fields.orderId || `ORD-${Date.now()}`,
            provider: { id: providerId },
            items: productItems,
            billing: {
              name: fields.buyerName || 'ONDC Buyer',
              phone: fields.buyerPhone || '9876543210',
              email: fields.buyerEmail || 'buyer@ondc-demo.in'
            },
            fulfillments: [{ id: 'F1', type: 'Delivery' }],
            payment: {
              type: 'ON-ORDER',
              status: 'PAID',
              params: { amount: itemPrice, currency: 'INR' }
            }
          }
        };
      case 'STATUS':
      case 'TRACK':
        return {
          order_id: fields.orderId || `ORD-${Date.now()}`
        };
      case 'CANCEL':
        return {
          order_id: fields.orderId || `ORD-${Date.now()}`,
          cancellation_reason_id: fields.cancellationReasonId || '001'
        };
      default:
        return {};
    }
  };

  const getExpectedResponseForAction = (
    category: string,
    fields = autoFields,
    productsList = realProducts
  ) => {
    const prod = productsList.find((p) => String(p.id) === String(fields.selectedProductId)) || productsList[0];
    const providerId = fields.providerId || 'P1';
    const providerName = fields.providerName || 'ONDC Seller';
    const domain = fields.domain || 'ONDC:RET12';

    switch (category) {
      case 'SEARCH':
        return {
          context: { action: 'on_search', domain, core_version: '1.2.0' },
          message: {
            catalog: {
              'bpp/providers': [
                {
                  id: providerId,
                  descriptor: { name: providerName },
                  items: productsList.slice(0, 3).map((p) => ({
                    id: p.id,
                    descriptor: { name: p.name, short_desc: (p.description || '').slice(0, 80) },
                    price: { currency: 'INR', value: String(p.price || 0) }
                  }))
                }
              ]
            }
          }
        };
      case 'SELECT':
        return {
          context: { action: 'on_select', domain, core_version: '1.2.0' },
          message: {
            order: {
              provider: { id: providerId },
              items: [{ id: prod?.id || 'ITEM-1', quantity: { count: fields.quantity || 1 } }],
              quote: {
                price: { currency: 'INR', value: String((Number(prod?.price || 0) * (fields.quantity || 1)) + 50) },
                breakup: [{ title: prod?.name || 'Selected Product', price: { currency: 'INR', value: String(prod?.price || 0) } }]
              }
            }
          }
        };
      case 'INIT':
        return {
          context: { action: 'on_init', domain, core_version: '1.2.0' },
          message: {
            order: {
              id: fields.orderId,
              state: 'Created',
              provider: { id: providerId },
              items: [{ id: prod?.id || 'ITEM-1', quantity: { count: fields.quantity || 1 } }],
              payment: { type: 'ON-ORDER', collected_by: 'BAP' }
            }
          }
        };
      case 'CONFIRM':
        return {
          context: { action: 'on_confirm', domain, core_version: '1.2.0' },
          message: { order: { id: fields.orderId, state: 'Accepted', provider: { id: providerId } } }
        };
      default:
        return {
          context: { action: 'on_' + category.toLowerCase(), domain, core_version: '1.2.0' },
          message: { ack: { status: 'ACK' } }
        };
    }
  };

  const generateUUID = () => {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
      const r = Math.random() * 16 | 0;
      const v = c == 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
  };

  const runAPITest = async () => {
    if (!selectedEndpoint) {
      toast.error('Please select an endpoint');
      return;
    }

    let payload;
    try {
      payload = JSON.parse(customPayload);
    } catch (error) {
      toast.error('Invalid JSON payload');
      return;
    }

    setIsLoading(true);
    const startTime = Date.now();

    try {
      // Use the new ONDC API testing endpoint
      const response = await fetch('/api/ondc/test-endpoint', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': userId || 'anonymous'
        },
        body: JSON.stringify({
          endpointId: selectedEndpoint.id,
          payload,
          environment: selectedEnvironment
        })
      });

      const result = await response.json();
      const responseTime = result.responseTime || (Date.now() - startTime);

      if (result.success) {
        const testResult: APITestResult = {
          id: generateUUID(),
          endpointId: selectedEndpoint.id,
          timestamp: new Date(),
          status: result.success ? 'success' : 'error',
          responseTime,
          statusCode: result.statusCode,
          request: {
            method: selectedEndpoint.method,
            url: `${baseUrl}${selectedEndpoint.url}`,
            headers: {
              'Content-Type': 'application/json',
              'X-User-Id': userId || 'anonymous'
            },
            body: payload
          },
          response: {
            headers: { 'Content-Type': 'application/json' },
            body: result.response
          },
          error: result.error
        };

        setTestResults(prev => [testResult, ...prev]);

        // Refresh callback logs after test
        await fetchCallbackLogs();

        if (result.success) {
          toast.success(`✅ ${selectedEndpoint.name} test passed (${responseTime}ms)`);
        } else {
          toast.error(`❌ ${selectedEndpoint.name} test failed: ${result.error || 'Request failed'} (${responseTime}ms)`);
        }
      } else {
        throw new Error(result.error || 'API test failed');
      }

    } catch (error: any) {
      console.error('API test error:', error);
      toast.error(`API test failed: ${error.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const generateMockResponse = (category: string) => {
    switch (category) {
      case 'SEARCH':
        return {
          catalog: {
            bpp: {
              providers: [
                {
                  id: 'P1',
                  descriptor: {
                    name: 'Coffee Shop'
                  },
                  items: [
                    {
                      id: 'I1',
                      descriptor: {
                        name: 'Espresso Coffee',
                        short_desc: 'Premium espresso coffee'
                      },
                      price: {
                        currency: 'INR',
                        value: '150'
                      }
                    }
                  ]
                }
              ]
            }
          }
        };
      case 'SELECT':
        return {
          order: {
            provider: { id: 'P1' },
            items: [
              {
                id: 'I1',
                quantity: { count: 2 }
              }
            ],
            quote: {
              price: {
                currency: 'INR',
                value: '300'
              },
              breakup: [
                {
                  title: 'Espresso Coffee',
                  price: {
                    currency: 'INR',
                    value: '300'
                  }
                }
              ]
            }
          }
        };
      default:
        return {
          message: {
            ack: {
              status: 'ACK'
            }
          }
        };
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success('Copied to clipboard');
  };

  // Enhanced payload validation using new ONDC validation endpoint
  const validatePayload = async () => {
    if (!selectedEndpoint || !customPayload.trim()) {
      toast.error('Please select an endpoint and provide a payload');
      return;
    }

    setIsValidating(true);
    try {
      const payload = JSON.parse(customPayload);

      // Use the new ONDC payload validation endpoint
      const response = await fetch('/api/ondc/validate-payload', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': userId || 'anonymous'
        },
        body: JSON.stringify({
          payload,
          endpointId: selectedEndpoint.id
        })
      });

      const validation = await response.json();

      setValidationResults(validation);

      if (validation.isValid) {
        toast.success(`✅ Payload validation passed! Score: ${validation.score}%`);
      } else {
        toast.error(`❌ Payload validation failed. ${validation.errors.length} errors found.`);
      }

    } catch (error) {
      setValidationResults({
        isValid: false,
        errors: ['Invalid JSON format'],
        warnings: [],
        score: 0
      });
      toast.error('Invalid JSON payload format');
    } finally {
      setIsValidating(false);
    }
  };

  // Run complete ONDC flow against LOCAL BPP (Search → Select → Init → Confirm)
  const runTestSuite = async () => {
    const suiteResults = {
      totalTests: 0,
      passedTests: 0,
      failedTests: 0,
      results: [] as any[]
    };

    setIsLoading(true);
    toast.info('Running complete ONDC flow against LOCAL BPP (Search → Select → Init → Confirm)...');

    try {
      // Use the new ONDC API testing endpoint
      const response = await fetch('/api/ondc/run-flow', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': userId || 'anonymous'
        },
        body: JSON.stringify({})
      });

      const result = await response.json();

      if (result.success) {
        suiteResults.totalTests = result.flowResults.totalSteps;
        suiteResults.passedTests = result.flowResults.passedSteps;
        suiteResults.failedTests = result.flowResults.failedSteps;
        suiteResults.results = result.flowResults.steps.map((step: any) => ({
          endpoint: step.step,
          status: step.status,
          responseTime: step.responseTime,
          statusCode: step.statusCode,
          response: step.response,
          errors: step.error ? [step.error] : []
        }));

        setTestSuiteResults(suiteResults);

        // Show individual step results
        result.flowResults.steps.forEach((step: any) => {
          if (step.status === 'SUCCESS') {
            toast.success(`✅ ${step.step}: PASSED (${step.responseTime}ms)`);
          } else {
            toast.error(`❌ ${step.step}: FAILED - ${step.error}`);
          }
        });

        // Refresh callback logs
        await fetchCallbackLogs();

        if (suiteResults.failedTests === 0) {
          toast.success(` ONDC flow completed! All ${suiteResults.totalTests} steps passed against LOCAL BPP.`);
        } else {
          toast.warning(` ONDC flow completed with ${suiteResults.failedTests} failures.`);
        }
      } else {
        throw new Error(result.error || 'ONDC flow failed');
      }

    } catch (error: any) {
      console.error('ONDC flow error:', error);
      toast.error(`ONDC flow failed: ${error.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  // Generate BPP Configuration
  const generateBPPConfig = () => {
    const bppConfig = {
      bpp_id: 'ondc.example.bpp',
      domain: 'nic2004:52110',
      callback_url: 'http://localhost:8080/api/ondc/callback',
      supported_apis: ondcEndpoints.map(e => e.id),
      supported_domains: ['nic2004:52110', 'nic2004:55201', 'nic2004:14101'],
      provider_info: {
        name: 'Demo ONDC Provider',
        code: 'demo-provider',
        short_desc: 'Multi-domain ONDC provider for testing',
        long_desc: 'Complete ONDC provider implementation supporting multiple domains for testing and development',
        images: ['https://example.com/provider-logo.jpg']
      },
      api_test_results: testSuiteResults ? {
        total_tests: testSuiteResults.totalTests,
        passed_tests: testSuiteResults.passedTests,
        failed_tests: testSuiteResults.failedTests,
        success_rate: Math.round((testSuiteResults.passedTests / testSuiteResults.totalTests) * 100)
      } : null,
      timestamp: new Date().toISOString()
    };

    const blob = new Blob([JSON.stringify(bppConfig, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bpp-config-${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    toast.success('BPP configuration generated and downloaded!');
  };

  const exportResults = () => {
    const blob = new Blob([JSON.stringify(testResults, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'api-test-results.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success('Test results exported');
  };

  // Block access if BPP Configuration is not set up
  if (blockedFromTesting && bppConfigLoaded === false) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900">
        <Card className="max-w-md w-full mx-4">
          <CardHeader className="text-center">
            <div className="mx-auto w-16 h-16 bg-orange-100 dark:bg-orange-900/30 rounded-full flex items-center justify-center mb-4">
              <Settings className="h-8 w-8 text-orange-600" />
            </div>
            <CardTitle className="text-xl text-orange-600">BPP Configuration Required</CardTitle>
            <CardDescription>
              You need to configure your BPP before testing APIs
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-gray-600 dark:text-gray-400 text-center">
              Please complete BPP Configuration first to set up your BPP (Beckn Provider Platform)
              with the required credentials and endpoints.
            </p>
            <Button
              onClick={() => navigate('/bpp-config')}
              className="w-full bg-purple-600 hover:bg-purple-700"
            >
              Go to BPP Configuration
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-8">
      {/* Workflow Progress */}
      <div className="mb-8 backdrop-blur-md bg-white/70 dark:bg-gray-800/70 rounded-xl p-6 border border-white/20">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">ONDC Onboarding Progress</h2>
          <span className="text-sm text-gray-600 dark:text-gray-400">Step 6 of 6</span>
        </div>
        <div className="flex items-center gap-4 mb-2">
          <div className="flex-1 bg-gray-200 dark:bg-gray-700 rounded-full h-2">
            <div
              className="bg-purple-600 h-2 rounded-full transition-all duration-500"
              style={{ width: '100%' }}
            ></div>
          </div>
          <span className="text-sm font-medium text-gray-900 dark:text-white">100%</span>
        </div>
        <div className="flex justify-between text-xs text-gray-500 dark:text-gray-400">
          <span className="text-green-600">✓ Business Docs</span>
          <span className="text-green-600">✓ Product Catalog</span>
          <span className="text-green-600">✓ Taxonomy Mapping</span>
          <span className="text-green-600">✓ Compliance Check</span>
          <span className="text-green-600">✓ BPP Config</span>
          <span className="font-medium text-purple-600">API Testing</span>
        </div>
      </div>

      <div className="mb-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">AI-Automated ONDC API Testing</h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            Auto-populated from your Supabase Seller Profile, YOLOv11 Product Catalog, and BPP Configuration.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          {!bppConfigLoaded && (
            <Button
              onClick={handleQuickGenerateBPP}
              disabled={generatingBpp}
              variant="outline"
              className="border-purple-400 text-purple-700 dark:text-purple-300"
            >
              <Settings className="h-4 w-4 mr-2" />
              {generatingBpp ? 'Generating BPP...' : 'One-Click Generate BPP Seller App'}
            </Button>
          )}
          <Button
            onClick={() => fetchAutoFillContext(true)}
            disabled={autoFilling}
            variant="outline"
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${autoFilling ? 'animate-spin' : ''}`} />
            AI Auto-Fill All Fields
          </Button>
          <Button
            onClick={runTestSuite}
            disabled={isLoading}
            className="bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white"
          >
            <Zap className="h-4 w-4 mr-2" />
            {isLoading ? 'Running Lifecycle...' : 'Run AI Full ONDC Lifecycle'}
          </Button>
        </div>
      </div>

      {/* Live ONDC KPI Readiness Scorecard */}
      {kpiSummary && (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-6">
          <div className="p-3 rounded-xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700">
            <div className="text-xs text-gray-500">Documents (OCR)</div>
            <div className="text-lg font-bold text-gray-900 dark:text-white">{kpiSummary.documentsProcessed}</div>
          </div>
          <div className="p-3 rounded-xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700">
            <div className="text-xs text-gray-500">Catalog Items</div>
            <div className="text-lg font-bold text-gray-900 dark:text-white">{kpiSummary.catalogProducts}</div>
          </div>
          <div className="p-3 rounded-xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700">
            <div className="text-xs text-gray-500">Taxonomy Mapped</div>
            <div className="text-lg font-bold text-emerald-600">{kpiSummary.taxonomyMapped}/{kpiSummary.catalogProducts}</div>
          </div>
          <div className="p-3 rounded-xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700">
            <div className="text-xs text-gray-500">Compliance KPI</div>
            <div className="text-lg font-bold text-purple-600">{kpiSummary.complianceScore}%</div>
          </div>
          <div className="p-3 rounded-xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700">
            <div className="text-xs text-gray-500">BPP Seller App</div>
            <div className="text-lg font-bold text-blue-600">{kpiSummary.bppConfigured ? 'Ready' : 'Auto-Draft'}</div>
          </div>
        </div>
      )}

      {/* AI Auto-Filled Parameters Panel */}
      <Card className="mb-6">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Zap className="h-4 w-4 text-purple-600" />
            AI Auto-Filled ONDC Test Parameters
          </CardTitle>
          <CardDescription>
            Automatically populated from your seller KYC & product catalog — edit any value to regenerate the payload live.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-3">
            <div>
              <Label className="text-xs">Provider ID (BPP ID)</Label>
              <Input
                value={autoFields.providerId}
                onChange={(e) => {
                  const next = { ...autoFields, providerId: e.target.value };
                  setAutoFields(next);
                  if (selectedEndpoint) generatePayloadForEndpoint(selectedEndpoint, next);
                }}
                className="h-8 text-xs font-mono"
              />
            </div>
            <div>
              <Label className="text-xs">Catalog Product</Label>
              <Select
                value={autoFields.selectedProductId || 'none'}
                onValueChange={(val) => {
                  const next = { ...autoFields, selectedProductId: val === 'none' ? '' : val };
                  setAutoFields(next);
                  if (selectedEndpoint) generatePayloadForEndpoint(selectedEndpoint, next);
                }}
              >
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue placeholder="Select product" />
                </SelectTrigger>
                <SelectContent>
                  {realProducts.length === 0 ? (
                    <SelectItem value="none">Default Test Item</SelectItem>
                  ) : (
                    realProducts.map((p) => (
                      <SelectItem key={p.id} value={String(p.id)}>
                        {p.name} (₹{p.price})
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Buyer Name</Label>
              <Input
                value={autoFields.buyerName}
                onChange={(e) => {
                  const next = { ...autoFields, buyerName: e.target.value };
                  setAutoFields(next);
                  if (selectedEndpoint) generatePayloadForEndpoint(selectedEndpoint, next);
                }}
                className="h-8 text-xs"
              />
            </div>
            <div>
              <Label className="text-xs">Delivery Pincode / City</Label>
              <Input
                value={`${autoFields.pincode} — ${autoFields.city}`}
                onChange={(e) => {
                  const [pin, ...rest] = e.target.value.split('—').map((s) => s.trim());
                  const next = { ...autoFields, pincode: pin || autoFields.pincode, city: rest.join(' ') || autoFields.city };
                  setAutoFields(next);
                  if (selectedEndpoint) generatePayloadForEndpoint(selectedEndpoint, next);
                }}
                className="h-8 text-xs"
              />
            </div>
            <div>
              <Label className="text-xs">Buyer Phone</Label>
              <Input
                value={autoFields.buyerPhone}
                onChange={(e) => {
                  const next = { ...autoFields, buyerPhone: e.target.value };
                  setAutoFields(next);
                  if (selectedEndpoint) generatePayloadForEndpoint(selectedEndpoint, next);
                }}
                className="h-8 text-xs"
              />
            </div>
            <div>
              <Label className="text-xs">Buyer Email</Label>
              <Input
                value={autoFields.buyerEmail}
                onChange={(e) => {
                  const next = { ...autoFields, buyerEmail: e.target.value };
                  setAutoFields(next);
                  if (selectedEndpoint) generatePayloadForEndpoint(selectedEndpoint, next);
                }}
                className="h-8 text-xs"
              />
            </div>
            <div>
              <Label className="text-xs">ONDC Order ID (status/track/cancel)</Label>
              <Input
                value={autoFields.orderId}
                onChange={(e) => {
                  const next = { ...autoFields, orderId: e.target.value };
                  setAutoFields(next);
                  if (selectedEndpoint) generatePayloadForEndpoint(selectedEndpoint, next);
                }}
                className="h-8 text-xs font-mono"
              />
            </div>
            <div>
              <Label className="text-xs">Domain / Quantity</Label>
              <Input
                value={`${autoFields.domain} (Qty: ${autoFields.quantity})`}
                onChange={(e) => {
                  const qtyMatch = e.target.value.match(/(\d+)\)?$/);
                  const next = { ...autoFields, quantity: qtyMatch ? Math.max(1, Number(qtyMatch[1])) : autoFields.quantity };
                  setAutoFields(next);
                  if (selectedEndpoint) generatePayloadForEndpoint(selectedEndpoint, next);
                }}
                className="h-8 text-xs"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Endpoint Selection */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Server className="h-5 w-5" />
              ONDC Endpoints
            </CardTitle>
            <CardDescription>
              Select an endpoint to test
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {ondcEndpoints.map((endpoint) => (
                <button
                  key={endpoint.id}
                  onClick={() => handleEndpointSelect(endpoint)}
                  className={`w-full text-left p-3 rounded-lg border transition-colors ${selectedEndpoint?.id === endpoint.id
                    ? 'border-rose-500 bg-rose-50 dark:bg-rose-900/20'
                    : 'border-gray-200 hover:border-gray-300'
                    }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-medium">{endpoint.name}</span>
                    <Badge variant={
                      endpoint.method === 'GET' ? 'default' :
                        endpoint.method === 'POST' ? 'secondary' :
                          endpoint.method === 'PUT' ? 'outline' : 'destructive'
                    }>
                      {endpoint.method}
                    </Badge>
                  </div>
                  <p className="text-xs text-gray-600 dark:text-gray-400">{endpoint.description}</p>
                  <p className="text-xs font-mono text-gray-500 mt-1">{endpoint.url}</p>
                </button>
              ))}
            </div>

          </CardContent>
        </Card>

        {/* Request Configuration */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Code className="h-5 w-5" />
              Request Configuration
            </CardTitle>
            <CardDescription>
              Configure your API request
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="environment">Environment</Label>
                <Select value={selectedEnvironment} onValueChange={setSelectedEnvironment}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select environment" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="local">Local BPP (Real)</SelectItem>
                    <SelectItem value="sandbox">Sandbox</SelectItem>
                    <SelectItem value="staging">Staging</SelectItem>
                    <SelectItem value="production">Production</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="apiVersion">API Version</Label>
                <Select value={apiVersion} onValueChange={setApiVersion}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select API version" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="v1">v1</SelectItem>
                    <SelectItem value="v1.1">v1.1</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div>
              <Label htmlFor="baseUrl">Base URL (Auto-generated)</Label>
              <Input
                id="baseUrl"
                value={baseUrl}
                className="font-mono text-sm bg-gray-50 dark:bg-gray-800"
                readOnly
              />
              <p className="text-xs text-gray-500 mt-1">
                {selectedEnvironment === 'sandbox' && 'Testing environment for ONDC protocol development'}
                {selectedEnvironment === 'staging' && 'Staging environment for integration testing'}
                {selectedEnvironment === 'production' && 'Production environment for live operations'}
              </p>
            </div>

            {selectedEndpoint && (
              <div>
                <div className="flex items-center justify-between mb-2">
                  <Label htmlFor="payload">Request Payload</Label>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={generatePayload}>
                      <Zap className="h-3 w-3 mr-1" />
                      Auto Generate
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => copyToClipboard(customPayload)}>
                      <Copy className="h-3 w-3 mr-1" />
                      Copy
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setShowPayloadViewer(!showPayloadViewer)}
                    >
                      {showPayloadViewer ? <EyeOff className="h-3 w-3 mr-1" /> : <Eye className="h-3 w-3 mr-1" />}
                      {showPayloadViewer ? 'Hide' : 'View'} Generated
                    </Button>
                  </div>
                </div>
                <Textarea
                  id="payload"
                  value={customPayload}
                  onChange={(e) => setCustomPayload(e.target.value)}
                  rows={12}
                  className="font-mono text-xs"
                  placeholder="Enter JSON payload..."
                />

                {/* Auto-Generated Payload Viewer */}
                {showPayloadViewer && generatedPayload && (
                  <div className="mt-4 space-y-4 border-t pt-4">
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-medium">Generated Request JSON</h4>
                      <Button size="sm" variant="ghost" onClick={() => setShowPayloadViewer(false)}>
                        <ChevronUp className="h-3 w-3" />
                      </Button>
                    </div>
                    <div className="bg-gray-50 dark:bg-gray-800 rounded p-3 max-h-48 overflow-auto">
                      <pre className="text-xs font-mono text-gray-800 dark:text-gray-200">
                        {JSON.stringify(generatedPayload, null, 2)}
                      </pre>
                    </div>

                    {expectedResponse && (
                      <>
                        <h4 className="text-sm font-medium">Expected Response JSON</h4>
                        <div className="bg-blue-50 dark:bg-blue-900/20 rounded p-3 max-h-48 overflow-auto">
                          <pre className="text-xs font-mono text-blue-800 dark:text-blue-200">
                            {JSON.stringify(expectedResponse, null, 2)}
                          </pre>
                        </div>

                        <div className="text-xs text-gray-600 dark:text-gray-400 bg-yellow-50 dark:bg-yellow-900/20 p-2 rounded">
                          <strong>Modify Before Sending:</strong> You can edit the payload above and test with your custom modifications.
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3">
              <Button
                onClick={runAPITest}
                disabled={!selectedEndpoint || isLoading}
                className="bg-rose-600 hover:bg-rose-700"
              >
                {isLoading ? (
                  <Square className="h-4 w-4 mr-2" />
                ) : (
                  <Play className="h-4 w-4 mr-2" />
                )}
                {isLoading ? 'Testing...' : 'Run Single API Test'}
              </Button>

              <Button
                onClick={validatePayload}
                disabled={!selectedEndpoint || isValidating}
                variant="outline"
                className="border-blue-300 text-blue-700 hover:bg-blue-50"
              >
                {isValidating ? (
                  <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Shield className="h-4 w-4 mr-2" />
                )}
                {isValidating ? 'Validating...' : 'Validate Payload'}
              </Button>

              {testResults.length > 0 && (
                <Button variant="outline" onClick={exportResults}>
                  <Download className="h-4 w-4 mr-2" />
                  Export Results
                </Button>
              )}
            </div>

            {/* Payload Validation Results */}
            {validationResults && (
              <div className="mt-4 p-4 rounded-lg border">
                <div className="flex items-center gap-2 mb-3">
                  {validationResults.isValid ? (
                    <CheckCircle2 className="h-5 w-5 text-green-600" />
                  ) : (
                    <AlertCircle className="h-5 w-5 text-red-600" />
                  )}
                  <span className="font-medium">
                    Payload Validation: {validationResults.isValid ? 'PASSED' : 'FAILED'}
                  </span>
                  <Badge variant={validationResults.score >= 80 ? 'default' : validationResults.score >= 60 ? 'secondary' : 'destructive'}>
                    Score: {validationResults.score}%
                  </Badge>
                </div>

                {validationResults.errors.length > 0 && (
                  <div className="mb-3">
                    <h4 className="text-sm font-medium text-red-700 mb-2">Errors:</h4>
                    <ul className="text-sm text-red-600 space-y-1">
                      {validationResults.errors.map((error: string, index: number) => (
                        <li key={index} className="flex items-center gap-2">
                          <span className="w-1.5 h-1.5 bg-red-500 rounded-full flex-shrink-0"></span>
                          {error}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {validationResults.warnings.length > 0 && (
                  <div>
                    <h4 className="text-sm font-medium text-yellow-700 mb-2">Warnings:</h4>
                    <ul className="text-sm text-yellow-600 space-y-1">
                      {validationResults.warnings.map((warning: string, index: number) => (
                        <li key={index} className="flex items-center gap-2">
                          <span className="w-1.5 h-1.5 bg-yellow-500 rounded-full flex-shrink-0"></span>
                          {warning}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {/* Test Suite Results */}
            {testSuiteResults && (
              <div className="mt-4 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-700">
                <div className="flex items-center gap-2 mb-3">
                  <Target className="h-5 w-5 text-blue-600" />
                  <span className="font-medium">ONDC Test Suite Results</span>
                </div>

                <div className="grid grid-cols-3 gap-4 mb-4">
                  <div className="text-center">
                    <div className="text-2xl font-bold text-blue-600">{testSuiteResults.totalTests}</div>
                    <p className="text-sm text-gray-600">Total Tests</p>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-green-600">{testSuiteResults.passedTests}</div>
                    <p className="text-sm text-gray-600">Passed</p>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-red-600">{testSuiteResults.failedTests}</div>
                    <p className="text-sm text-gray-600">Failed</p>
                  </div>
                </div>

                <div className="space-y-2">
                  <h4 className="text-sm font-medium">Test Results:</h4>
                  <div className="max-h-32 overflow-y-auto space-y-1">
                    {testSuiteResults.results.map((result: any, index: number) => (
                      <div key={index} className="flex items-center justify-between text-sm p-2 bg-white dark:bg-gray-800 rounded">
                        <span>{result.endpoint}</span>
                        <div className="flex items-center gap-2">
                          <span className="text-gray-500">{result.responseTime}ms</span>
                          <Badge variant={result.status === 'PASSED' || result.status === 'SUCCESS' ? 'default' : 'destructive'} className="text-xs">
                            {result.status}
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Quick Action Buttons */}
            <div className="mt-4 flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  if (testResults.length > 0) {
                    const lastResult = testResults[0];
                    setCustomPayload(JSON.stringify(lastResult.request.body, null, 2));
                    setSelectedEndpoint(ondcEndpoints.find(e => e.id === lastResult.endpointId) || null);
                    toast.success('Loaded last request payload');
                  } else {
                    toast.error('No previous requests found');
                  }
                }}
                disabled={testResults.length === 0}
              >
                <Eye className="h-3 w-3 mr-1" />
                View Last Request
              </Button>

              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  if (testResults.length > 0) {
                    const lastResult = testResults[0];
                    const responseViewer = document.createElement('div');
                    responseViewer.innerHTML = `
                      <div class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
                        <div class="bg-white dark:bg-gray-800 rounded-lg max-w-2xl w-full max-h-[80vh] overflow-auto p-6">
                          <div class="flex justify-between items-center mb-4">
                            <h3 class="text-lg font-semibold">Last Response (${lastResult.statusCode})</h3>
                            <button onclick="this.closest('.fixed').remove()" class="text-gray-500 hover:text-gray-700">✕</button>
                          </div>
                          <pre class="text-sm bg-gray-100 dark:bg-gray-900 p-4 rounded overflow-auto">${JSON.stringify(lastResult.response.body, null, 2)}</pre>
                        </div>
                      </div>
                    `;
                    document.body.appendChild(responseViewer);
                  } else {
                    toast.error('No previous responses found');
                  }
                }}
                disabled={testResults.length === 0}
              >
                <EyeOff className="h-3 w-3 mr-1" />
                View Last Response
              </Button>

              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  if (testResults.length > 0) {
                    const lastResult = testResults[0];
                    setCustomPayload(JSON.stringify(lastResult.request.body, null, 2));
                    setSelectedEndpoint(ondcEndpoints.find(e => e.id === lastResult.endpointId) || null);
                    toast.success('Loaded last request for replay');
                    // Auto-run the test after a short delay
                    setTimeout(() => runAPITest(), 500);
                  } else {
                    toast.error('No previous requests to replay');
                  }
                }}
                disabled={testResults.length === 0}
              >
                <RefreshCw className="h-3 w-3 mr-1" />
                Replay Last Request
              </Button>

              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  if (selectedEndpoint) {
                    generatePayload();
                    toast.success('Auto-generated sample payload');
                  } else {
                    toast.error('Please select an endpoint first');
                  }
                }}
                disabled={!selectedEndpoint}
              >
                <Zap className="h-3 w-3 mr-1" />
                Auto-Generate Sample
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Payload Editor */}
        {selectedEndpoint && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Code className="h-5 w-5" />
                Payload Editor
              </CardTitle>
              <CardDescription>
                Auto-generated JSON payload for the selected endpoint
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <Label>Generated Request JSON</Label>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => copyToClipboard(customPayload)}>
                      <Copy className="h-3 w-3 mr-1" />
                      Copy JSON
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => {
                      const blob = new Blob([customPayload], { type: 'application/json' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `${selectedEndpoint.id}-payload.json`;
                      document.body.appendChild(a);
                      a.click();
                      document.body.removeChild(a);
                      URL.revokeObjectURL(url);
                      toast.success('JSON payload downloaded');
                    }}>
                      <Download className="h-3 w-3 mr-1" />
                      Download JSON
                    </Button>
                  </div>
                </div>
                <Textarea
                  value={customPayload}
                  onChange={(e) => setCustomPayload(e.target.value)}
                  rows={15}
                  className="font-mono text-xs"
                  placeholder="JSON payload will appear here..."
                />
                <p className="text-xs text-gray-500">
                  You can edit this JSON payload before running the test. Changes will be preserved for this session.
                </p>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Response Logs */}
        {testResults.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Terminal className="h-5 w-5" />
                Response Logs ({testResults.length})
              </CardTitle>
              <CardDescription>
                Request and response logs from API tests
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4 max-h-96 overflow-y-auto">
                {testResults.slice(0, 10).map((result) => {
                  const endpoint = ondcEndpoints.find(e => e.id === result.endpointId);
                  return (
                    <div key={result.id} className="border rounded-lg p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          {result.status === 'success' ? (
                            <CheckCircle className="h-5 w-5 text-green-500" />
                          ) : (
                            <AlertCircle className="h-5 w-5 text-red-500" />
                          )}
                          <div>
                            <div className="font-medium">{endpoint?.name}</div>
                            <div className="text-xs text-gray-500">
                              {result.timestamp.toLocaleString()}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-4 text-sm">
                          <div className="flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {result.responseTime}ms
                          </div>
                          <Badge variant={result.status === 'success' ? 'default' : 'destructive'}>
                            {result.statusCode}
                          </Badge>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <div className="text-xs font-medium text-gray-700 dark:text-gray-300 mb-2">Request JSON</div>
                          <div className="bg-gray-50 dark:bg-gray-800 rounded p-2 max-h-32 overflow-auto">
                            <pre className="text-xs font-mono text-gray-800 dark:text-gray-200">
                              {JSON.stringify(result.request.body, null, 2)}
                            </pre>
                          </div>
                        </div>
                        <div>
                          <div className="text-xs font-medium text-gray-700 dark:text-gray-300 mb-2">Response JSON</div>
                          <div className="bg-gray-50 dark:bg-gray-800 rounded p-2 max-h-32 overflow-auto">
                            <pre className="text-xs font-mono text-gray-800 dark:text-gray-200">
                              {JSON.stringify(result.response.body, null, 2)}
                            </pre>
                          </div>
                        </div>
                      </div>

                      {result.error && (
                        <div className="text-xs text-red-600 bg-red-50 dark:bg-red-900/20 p-2 rounded">
                          <strong>Error:</strong> {result.error}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Callback Logs Panel */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Database className="h-5 w-5" />
            Callback Logs ({callbackLogs.length})
          </CardTitle>
          <CardDescription>
            View ONDC callback responses from BPP server in JSON format
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {callbackLogs.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                <Database className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p className="text-sm">Callback logs will appear here when BPP server processes requests</p>
                <p className="text-xs mt-2">Start the BPP server and run API tests to see callback responses</p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-sm font-medium">Recent Callbacks:</span>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      const logsText = callbackLogs.map(log =>
                        `${log.timestamp} - ${log.action}\n${JSON.stringify(log.payload, null, 2)}\n---`
                      ).join('\n');
                      navigator.clipboard.writeText(logsText);
                      toast.success('Callback logs copied to clipboard');
                    }}
                  >
                    <Copy className="h-3 w-3 mr-1" />
                    Copy All Logs
                  </Button>
                </div>
                <div className="max-h-64 overflow-y-auto space-y-2">
                  {callbackLogs.slice(0, 10).map((log: any, index: number) => (
                    <div key={index} className="border rounded-lg p-3 bg-gray-50 dark:bg-gray-800/50">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className="text-xs">
                            {log.action}
                          </Badge>
                          <span className="text-xs text-gray-500">
                            {new Date(log.timestamp).toLocaleString()}
                          </span>
                        </div>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            navigator.clipboard.writeText(JSON.stringify(log.payload, null, 2));
                            toast.success('Callback payload copied');
                          }}
                        >
                          <Copy className="h-3 w-3" />
                        </Button>
                      </div>
                      <div className="bg-gray-100 dark:bg-slate-950 rounded p-3 max-h-32 overflow-auto border border-gray-200 dark:border-slate-800">
                        <pre className="text-xs font-mono text-gray-800 dark:text-gray-300 whitespace-pre-wrap">
                          {JSON.stringify(log.payload, null, 2)}
                        </pre>
                      </div>
                      {log.response && (
                        <div className="mt-2">
                          <div className="text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Response:</div>
                          <div className="bg-green-50 dark:bg-green-900/20 rounded p-2">
                            <pre className="text-xs font-mono text-green-800 dark:text-green-200">
                              {JSON.stringify(log.response, null, 2)}
                            </pre>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
                {callbackLogs.length > 10 && (
                  <div className="text-center text-sm text-gray-500">
                    Showing last 10 callbacks. Total: {callbackLogs.length}
                  </div>
                )}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Completion Button */}
      {testResults.length > 0 && (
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
                  // Mark current task as completed and move to final step
                  const currentStep = parseInt(guidedSetupStep!);
                  const currentTask = guidedSetupTask!;

                  // Simulate task completion (in real app, this would be handled by the guided setup)
                  toast.success(' API Testing completed! All onboarding steps finished.');

                  // Clear session and return to guided setup
                  sessionStorage.removeItem('guidedSetupStep');
                  sessionStorage.removeItem('guidedSetupTask');
                  navigate('/guided-setup');
                }}
                className="bg-gradient-to-r from-purple-600 to-violet-600 hover:from-purple-700 hover:to-violet-700 text-white shadow-xl hover:shadow-2xl transition-all duration-300 transform hover:-translate-y-1 px-6 py-3 rounded-xl"
                size="lg"
              >

                Complete All Steps
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </div>
          ) : (
            <Button
              onClick={() => {
                toast.success(' Onboarding Complete! Your BPP is ready for ONDC network.');
                setTimeout(() => navigate('/orders'), 1000);
              }}
              className="bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white shadow-xl hover:shadow-2xl transition-all duration-300 transform hover:-translate-y-1 px-6 py-3 rounded-xl"
              size="lg"
            >

              Complete Onboarding
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          )}
        </div>
      )}

      {/* Callback Logs Drawer */}
      {showCallbackLogs && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-end justify-center">
          <div className="bg-white dark:bg-gray-800 w-full max-w-4xl max-h-[80vh] rounded-t-lg shadow-xl overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b">
              <h3 className="text-lg font-semibold">Callback Logs</h3>
              <Button variant="ghost" size="sm" onClick={() => setShowCallbackLogs(false)}>
                ✕
              </Button>
            </div>
            <div className="p-4 overflow-y-auto max-h-[60vh]">
              {callbackLogs.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  <Database className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p className="text-sm">No callback logs available</p>
                  <p className="text-xs mt-2">Callbacks will appear here when your BPP server receives requests</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {callbackLogs.map((log: any, index: number) => (
                    <div key={index} className="border rounded-lg p-3 bg-gray-50 dark:bg-gray-800/50">
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-medium text-sm">{log.action}</span>
                        <span className="text-xs text-gray-500">{log.timestamp}</span>
                      </div>
                      <div className="bg-gray-100 dark:bg-slate-950 rounded p-3 max-h-32 overflow-auto border border-gray-200 dark:border-slate-800">
                        <pre className="text-xs font-mono text-gray-800 dark:text-gray-300">
                          {JSON.stringify(log.payload, null, 2)}
                        </pre>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

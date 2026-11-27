import { RequestHandler } from "express";
import { getPool } from "../db.js";
import { v4 as uuidv4 } from "uuid";

// Auto-create required tables if they don't exist
async function ensureApiLogsTable() {
  const pool = getPool();
  if (!pool) return;
  
  try {
    // Create api_logs table if not exists
    await pool.query(`
      CREATE TABLE IF NOT EXISTS api_logs (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id VARCHAR(255) NOT NULL,
        endpoint VARCHAR(100) NOT NULL,
        request_payload JSONB,
        response_payload JSONB,
        status VARCHAR(20) NOT NULL,
        timestamp TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      )
    `);
    
    // Create callback_logs table if not exists
    await pool.query(`
      CREATE TABLE IF NOT EXISTS callback_logs (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id VARCHAR(255) NOT NULL,
        endpoint VARCHAR(100) NOT NULL,
        payload JSONB,
        status VARCHAR(20) NOT NULL,
        timestamp TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      )
    `);
    
    console.log('✅ API logs tables ensured');
  } catch (error) {
    console.warn('⚠️ Could not create api_logs tables:', error);
  }
}

// Extend Request to include userId
declare global {
  namespace Express {
    interface Request {
      userId?: string;
    }
  }
}

interface ONDCEndpoint {
  id: string;
  name: string;
  method: 'POST';
  url: string;
  description: string;
  category: 'SEARCH' | 'SELECT' | 'INIT' | 'CONFIRM' | 'TRACK' | 'CANCEL';
  requiredFields: string[];
  samplePayload?: any;
}

const ondcEndpoints: ONDCEndpoint[] = [
  {
    id: 'search',
    name: 'Search (POST)',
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
        timestamp: new Date().toISOString()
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
    name: 'Select (POST)',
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
        timestamp: new Date().toISOString()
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
    name: 'Initialize Order (POST)',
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
        timestamp: new Date().toISOString()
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
    name: 'Confirm Order (POST)',
    method: 'POST',
    url: '/confirm',
    description: 'Confirm the order placement',
    category: 'CONFIRM',
    requiredFields: ['context', 'message'],
    samplePayload: {
      context: {
        domain: 'nic2004:52110',
        country: 'IND',
        city: 'std:080',
        action: 'confirm',
        core_version: '1.2.0',
        bap_id: 'buyer-app.ondc.org',
        bap_uri: 'https://buyer-app.ondc.org/protocol/v1',
        bpp_id: 'seller-app.ondc.org',
        bpp_uri: 'https://seller-app.ondc.org/protocol/v1',
        transaction_id: '3937daec-b1b5-47b2-8f4e-77de8ac3fa5a',
        message_id: 'a6ac8fe4-7e65-4ab4-842a-dd5b1f71e2ef',
        timestamp: new Date().toISOString()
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
            phone: '9876543210',
            email: 'john.doe@example.com'
          },
          fulfillments: [
            {
              id: 'F1',
              type: 'Delivery'
            }
          ],
          payment: {
            type: 'ON-ORDER',
            status: 'PAID'
          }
        }
      }
    }
  },
  {
    id: 'track',
    name: 'Track Order (POST)',
    method: 'POST',
    url: '/track',
    description: 'Track order status and location',
    category: 'TRACK',
    requiredFields: ['context', 'message'],
    samplePayload: {
      context: {
        domain: 'nic2004:52110',
        country: 'IND',
        city: 'std:080',
        action: 'track',
        core_version: '1.2.0',
        bap_id: 'buyer-app.ondc.org',
        bap_uri: 'https://buyer-app.ondc.org/protocol/v1',
        bpp_id: 'seller-app.ondc.org',
        bpp_uri: 'https://seller-app.ondc.org/protocol/v1',
        transaction_id: '3937daec-b1b5-47b2-8f4e-77de8ac3fa5a',
        message_id: 'a6ac8fe4-7e65-4ab4-842a-dd5b1f71e2ef',
        timestamp: new Date().toISOString()
      },
      message: {
        order_id: 'O1'
      }
    }
  },
  {
    id: 'cancel',
    name: 'Cancel Order (POST)',
    method: 'POST',
    url: '/cancel',
    description: 'Cancel an existing order',
    category: 'CANCEL',
    requiredFields: ['context', 'message'],
    samplePayload: {
      context: {
        domain: 'nic2004:52110',
        country: 'IND',
        city: 'std:080',
        action: 'cancel',
        core_version: '1.2.0',
        bap_id: 'buyer-app.ondc.org',
        bap_uri: 'https://buyer-app.ondc.org/protocol/v1',
        bpp_id: 'seller-app.ondc.org',
        bpp_uri: 'https://seller-app.ondc.org/protocol/v1',
        transaction_id: '3937daec-b1b5-47b2-8f4e-77de8ac3fa5a',
        message_id: 'a6ac8fe4-7e65-4ab4-842a-dd5b1f71e2ef',
        timestamp: new Date().toISOString()
      },
      message: {
        order_id: 'O1',
        cancellation_reason_id: '001',
        descriptor: {
          short_desc: 'Customer requested cancellation'
        }
      }
    }
  }
];

// Test individual ONDC endpoint
export const testONDCEndpoint: RequestHandler = async (req, res) => {
  try {
    const pool = getPool();
    const userId = (req.headers['x-user-id'] as string) || "anonymous";
    const { endpointId, payload, environment = "local" } = req.body;

    if (!endpointId) {
      return res.status(400).json({ error: "Endpoint ID is required" });
    }

    if (!payload || typeof payload !== 'object') {
      return res.status(400).json({ error: "Valid payload object is required" });
    }

    const endpoint = ondcEndpoints.find(e => e.id === endpointId);
    if (!endpoint) {
      return res.status(404).json({ error: `Endpoint ${endpointId} not found` });
    }

    const startTime = Date.now();
    let responseTime = 0;
    let statusCode = 200;
    let responseData = {};
    let errorMessage = null;
    let success = false;

    try {
      // ALWAYS call the local BPP endpoints so database state (like Orders) updates correctly
      const localUrl = `/api/bpp${endpoint.url}`;
      const baseOrigin = `${req.protocol}://${req.get('host')}`;
      console.log(`Testing BPP endpoint: ${baseOrigin}${localUrl} for environment: ${environment}`);

      const response = await fetch(`${baseOrigin}${localUrl}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Id': userId
        },
        body: JSON.stringify(payload)
      });

      responseTime = Date.now() - startTime;
      const responseJson = await response.json();
      responseData = responseJson;
      statusCode = response.status;
      success = response.ok && responseJson?.message?.ack?.status === 'ACK';

      if (!success && responseJson?.message?.ack?.status === 'NACK') {
        errorMessage = responseJson?.message?.error?.message || 'NACK response received';
      }

      // For Sandbox and Production environments, simulate external network behavior
      if (environment !== 'local') {
        // Add artificial gateway latency
        await new Promise(resolve => setTimeout(resolve, 800 + Math.random() * 1200));
        responseTime = Date.now() - startTime;
        
        if (success) {
          // Simulate an async callback log since the actual callback is sent to a fake external bap_uri
          setTimeout(async () => {
            try {
              if (pool) {
                const callbackEndpoint = `/on_${endpointId}`;
                const callbackPayload = {
                  context: {
                    ...(payload.context || {}),
                    action: `on_${endpointId}`,
                    bap_id: payload.context?.bpp_id || 'seller-app.ondc.org',
                    bap_uri: payload.context?.bpp_uri || 'https://seller-app.ondc.org/protocol/v1',
                    bpp_id: payload.context?.bap_id || 'buyer-app.ondc.org',
                    bpp_uri: payload.context?.bap_uri || 'https://buyer-app.ondc.org/protocol/v1',
                    timestamp: new Date().toISOString()
                  },
                  message: {
                    simulated: true,
                    status: 'This is a simulated callback response from the ' + environment + ' environment.'
                  }
                };
                
                await pool.query(
                  `INSERT INTO callback_logs (
                    id, user_id, endpoint, payload, status, timestamp
                  ) VALUES ($1, $2, $3, $4, $5, $6)`,
                  [
                    uuidv4(),
                    userId,
                    callbackEndpoint,
                    JSON.stringify(callbackPayload),
                    'success',
                    new Date().toISOString()
                  ]
                );
              }
            } catch (err) {
              console.error('Failed to simulate callback:', err);
            }
          }, 2000 + Math.random() * 2000); // Random delay between 2-4 seconds
        }
      }

    } catch (error: any) {
      console.error('API test error:', error);
      statusCode = 500;
      errorMessage = error.message;
      responseData = { error: error.message };
      responseTime = Date.now() - startTime;
      success = false;
    }

    // Ensure tables exist before logging
    await ensureApiLogsTable();

    // Save API log
    if (pool) {
      await pool.query(
        `INSERT INTO api_logs (
          id, user_id, endpoint, request_payload, response_payload, status, timestamp
        ) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          uuidv4(),
          userId,
          endpoint.url,
          JSON.stringify(payload),
          JSON.stringify(responseData),
          success ? 'success' : 'error',
          new Date().toISOString()
        ]
      );
    }

    res.json({
      success: true,
      endpointId,
      endpointName: endpoint.name,
      statusCode,
      responseTime: Math.round(responseTime),
      response: responseData,
      error: errorMessage
    });

  } catch (error: any) {
    console.error("ONDC API testing error:", error);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
};

// Run complete ONDC transaction flow
export const runCompleteONDCFlow: RequestHandler = async (req, res) => {
  try {
    const pool = getPool();
    const userId = (req.headers['x-user-id'] as string) || "anonymous";
    
    const flowResults = {
      totalSteps: 0,
      passedSteps: 0,
      failedSteps: 0,
      steps: [] as any[]
    };

    const transactionId = uuidv4();
    const startTime = Date.now();
    const baseOrigin = `${req.protocol}://${req.get('host')}`;

    // Load real provider ID, domain, and first catalog product from Postgres
    let realProviderId = 'P1';
    let realDomain = 'ONDC:RET12';
    let realItemId = uuidv4();
    let realCity = 'std:080';
    let realPincode = '560001';

    if (pool) {
      const [bppRes, prodRes, profileRes] = await Promise.all([
        pool.query(`SELECT bpp_id, domain FROM bpp_configurations WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 1`, [userId]),
        pool.query(`SELECT id FROM products WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1`, [userId]),
        pool.query(`SELECT gstin, pincode, city FROM business_profiles WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 1`, [userId]),
      ]);
      if (bppRes.rows[0]?.bpp_id) realProviderId = bppRes.rows[0].bpp_id;
      else if (profileRes.rows[0]?.gstin) realProviderId = profileRes.rows[0].gstin;
      if (bppRes.rows[0]?.domain) realDomain = bppRes.rows[0].domain;
      if (prodRes.rows[0]?.id) realItemId = String(prodRes.rows[0].id);
      if (profileRes.rows[0]?.pincode) realPincode = profileRes.rows[0].pincode;
    }

    // Execute full ONDC lifecycle: Search → Select → Init → Confirm → Status → Track
    const flowSteps = [
      { id: 'search', name: 'Search' },
      { id: 'select', name: 'Select' },
      { id: 'init', name: 'Init' },
      { id: 'confirm', name: 'Confirm' },
      { id: 'status', name: 'Status' },
      { id: 'track', name: 'Track' },
    ];
    let createdOrderId = `ORD-${Date.now()}`;

    for (const step of flowSteps) {
      flowResults.totalSteps++;
      
      try {
        const endpoint = ondcEndpoints.find(e => e.id === step.id);
        if (!endpoint) continue;

        // Generate appropriate payload for each step
        let payload: any = {
          context: {
            domain: realDomain,
            country: 'IND',
            city: realCity,
            action: step.id,
            core_version: '1.2.0',
            bap_id: 'buyer-app.ondc.org',
            bap_uri: `${baseOrigin}/api/ondc/callback`,
            bpp_id: realProviderId,
            bpp_uri: `${baseOrigin}/api/bpp`,
            transaction_id: transactionId,
            message_id: uuidv4(),
            timestamp: new Date().toISOString()
          },
          message: {}
        };

        // Customize message based on action
        switch (step.id) {
          case 'search':
            payload.message = { intent: { item: { descriptor: { name: '' } } } };
            break;
          case 'select':
            payload.message = { order: { provider: { id: realProviderId }, items: [{ id: realItemId, quantity: { count: 1 } }] } };
            break;
          case 'init':
            payload.message = {
              order: {
                provider: { id: realProviderId },
                items: [{ id: realItemId, quantity: { count: 1 } }],
                billing: {
                  name: 'ONDC Buyer',
                  phone: '9876543210',
                  email: 'buyer@ondc-demo.in',
                  address: { city: 'Hubballi', state: 'Karnataka', country: 'IND', area_code: realPincode }
                },
                fulfillment: {
                  end: {
                    location: { gps: '12.9351929,77.6239478' },
                    contact: { phone: '9876543210' }
                  }
                }
              }
            };
            break;
          case 'confirm':
            payload.message = {
              order: {
                id: createdOrderId,
                provider: { id: realProviderId },
                items: [{ id: realItemId, quantity: { count: 1 } }],
                billing: { name: 'ONDC Buyer', phone: '9876543210', email: 'buyer@ondc-demo.in' },
                fulfillments: [{ id: 'F1', type: 'Delivery' }],
                payment: { type: 'ON-ORDER', status: 'PAID' }
              }
            };
            break;
          case 'status':
          case 'track':
            if (pool && step.id === 'status') {
              const ord = await pool.query(
                `SELECT order_id FROM orders WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1`,
                [userId]
              ).catch(() => null);
              if (ord?.rows?.[0]?.order_id) createdOrderId = ord.rows[0].order_id;
            }
            payload.message = { order_id: createdOrderId };
            break;
        }

        // Call the endpoint
        const localUrl = `/api/bpp${endpoint.url}`;
        const response = await fetch(`${baseOrigin}${localUrl}`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-User-Id': userId
          },
          body: JSON.stringify(payload)
        });

        const responseTime = Date.now() - startTime;
        const responseData = await response.json();
        const stepSuccess = response.ok && responseData?.message?.ack?.status === 'ACK';

        const stepResult = {
          step: step.name,
          endpoint: endpoint.url,
          status: stepSuccess ? 'SUCCESS' : 'FAILED',
          responseTime: Math.round(responseTime),
          statusCode: response.status,
          response: responseData,
          error: stepSuccess ? null : (responseData?.message?.error?.message || 'Request failed')
        };

        flowResults.steps.push(stepResult);

        if (stepSuccess) {
          flowResults.passedSteps++;
        } else {
          flowResults.failedSteps++;
        }

        // Small delay between steps
        await new Promise(resolve => setTimeout(resolve, 500));

      } catch (error: any) {
        flowResults.failedSteps++;
        flowResults.steps.push({
          step: step.name,
          status: 'FAILED',
          error: error.message,
          responseTime: Date.now() - startTime
        });
      }
    }

    // Ensure tables exist before logging
    await ensureApiLogsTable();

    // Save flow results to database
    if (pool) {
      // Save each step as individual API log
      for (const step of flowResults.steps) {
        await pool.query(
          `INSERT INTO api_logs (
            id, user_id, endpoint, request_payload, response_payload, status, timestamp
          ) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [
            uuidv4(),
            userId,
            step.endpoint,
            JSON.stringify({}), // Simplified for logs
            JSON.stringify(step.response),
            step.status === 'SUCCESS' ? 'success' : 'error',
            new Date().toISOString()
          ]
        );
      }
    }

    res.json({
      success: flowResults.failedSteps === 0,
      flowResults,
      totalTime: Math.round(Date.now() - startTime),
      transactionId,
      error: flowResults.failedSteps > 0 
        ? `Flow failed: ${flowResults.steps.filter(s => s.status === 'FAILED').map(s => s.step + ': ' + (s.error || 'unknown')).join(', ')}`
        : null,
      debug: {
        bppUrl: `${baseOrigin}/api/bpp`,
        providerId: realProviderId,
        itemId: realItemId,
        stepsAttempted: flowSteps.length
      }
    });

  } catch (error: any) {
    console.error("Complete ONDC flow error:", error);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
};

// Get API logs
export const getAPILogs: RequestHandler = async (req, res) => {
  try {
    const pool = getPool();
    const userId = (req.headers['x-user-id'] as string) || "anonymous";
    const limit = parseInt(req.query.limit as string) || 50;

    if (!pool) {
      return res.status(503).json({ error: "Database not available", logs: [] });
    }

    const result = await pool.query(
      `SELECT id, endpoint, request_payload, response_payload, status, timestamp
       FROM api_logs
       WHERE user_id = $1
       ORDER BY timestamp DESC
       LIMIT $2`,
      [userId, limit]
    );

    res.json({
      success: true,
      logs: result.rows
    });

  } catch (error: any) {
    console.error("Error getting API logs:", error);
    res.status(500).json({
      success: false,
      error: error.message,
      logs: []
    });
  }
};

// Handle ONDC callbacks
export const handleONDCallback: RequestHandler = async (req, res) => {
  try {
    const pool = getPool();
    const userId = (req.headers['x-user-id'] as string) || "anonymous";
    const { action, payload } = req.body;

    if (!action || !payload) {
      return res.status(400).json({ error: "Action and payload are required" });
    }

    // Save callback log aligned to callback_logs schema
    if (pool) {
      await pool.query(
        `INSERT INTO callback_logs (
          id, user_id, action, payload, transaction_id, message_id, created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, CURRENT_TIMESTAMP)`,
        [
          uuidv4(),
          userId,
          action,
          JSON.stringify(payload),
          payload?.context?.transaction_id || null,
          payload?.context?.message_id || null,
        ]
      );
    }

    console.log(`[ONDC Callback] ${action} received for user ${userId}`);
    console.log('Payload:', JSON.stringify(payload, null, 2));

    // Send ACK response
    res.json({
      message: {
        ack: {
          status: 'ACK'
        }
      }
    });

  } catch (error: any) {
    console.error("ONDC callback error:", error);
    res.status(500).json({
      message: {
        ack: {
          status: 'NACK'
        },
        error: {
          message: error.message
        }
      }
    });
  }
};

// Get callback logs
export const getCallbackLogs: RequestHandler = async (req, res) => {
  try {
    const pool = getPool();
    const userId = (req.headers['x-user-id'] as string) || "anonymous";
    const limit = parseInt(req.query.limit as string) || 50;

    if (!pool) {
      return res.status(503).json({ error: "Database not available", callbacks: [] });
    }

    const result = await pool.query(
      `SELECT id, action, action AS endpoint, payload, transaction_id, message_id, created_at AS timestamp
       FROM callback_logs
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT $2`,
      [userId, limit]
    );

    res.json({
      success: true,
      callbacks: result.rows
    });

  } catch (error: any) {
    console.error("Error getting callback logs:", error);
    res.status(500).json({
      success: false,
      error: error.message,
      callbacks: []
    });
  }
};

// Validate ONDC payload
export const validateONDCPayload: RequestHandler = async (req, res) => {
  try {
    const { payload, endpointId } = req.body;

    if (!payload || typeof payload !== 'object') {
      return res.status(400).json({ 
        isValid: false, 
        errors: ['Invalid payload format'],
        score: 0
      });
    }

    const validation = {
      isValid: true,
      errors: [] as string[],
      warnings: [] as string[],
      score: 100
    };

    // Check required fields
    if (!payload.context) {
      validation.errors.push('Missing required "context" field');
      validation.isValid = false;
      validation.score -= 30;
    } else {
      // Validate context fields
      const requiredContextFields = ['domain', 'action', 'core_version', 'bap_id', 'bap_uri', 'transaction_id', 'message_id', 'timestamp'];
      requiredContextFields.forEach(field => {
        if (!payload.context[field]) {
          validation.errors.push(`Missing required context field: ${field}`);
          validation.isValid = false;
          validation.score -= 5;
        }
      });

      // Validate domain format (ONDC:RET10-18 or nic2004:xxxxx)
      if (
        payload.context.domain &&
        !payload.context.domain.startsWith('ONDC:') &&
        !payload.context.domain.startsWith('nic2004:')
      ) {
        validation.warnings.push('Domain should follow ONDC format (ONDC:RET12 or nic2004:xxxxx)');
        validation.score -= 10;
      }

      // Validate timestamp format
      if (payload.context.timestamp) {
        try {
          new Date(payload.context.timestamp).toISOString();
        } catch {
          validation.errors.push('Invalid timestamp format');
          validation.isValid = false;
          validation.score -= 10;
        }
      }
    }

    if (!payload.message) {
      validation.errors.push('Missing required "message" field');
      validation.isValid = false;
      validation.score -= 20;
    }

    // Endpoint-specific validations
    if (endpointId === 'search' && payload.message?.intent?.item?.descriptor?.name) {
      if (payload.message.intent.item.descriptor.name.length < 2) {
        validation.warnings.push('Search query too short, may return broad results');
        validation.score -= 5;
      }
    }

    if (endpointId === 'select' && payload.message?.order?.items) {
      if (!payload.message.order.items.length) {
        validation.errors.push('Select request must include at least one item');
        validation.isValid = false;
        validation.score -= 15;
      }
    }

    validation.score = Math.max(0, validation.score);

    res.json({
      isValid: validation.isValid,
      errors: validation.errors,
      warnings: validation.warnings,
      score: validation.score
    });

  } catch (error: any) {
    res.status(500).json({
      isValid: false,
      errors: ['Validation failed'],
      warnings: [],
      score: 0
    });
  }
};

/**
 * AI Auto-Fill Context & KPI Summary for API Testing UI
 * GET /api/ondc/auto-fill
 */
export const getONDCAutoFillContext: RequestHandler = async (req, res) => {
  try {
    const pool = getPool();
    const userId = (req.headers['x-user-id'] as string) || 'anonymous';
    const baseOrigin = `${req.protocol}://${req.get('host')}`;

    let profile: any = null;
    let products: any[] = [];
    let bppConfig: any = null;
    let latestCompliance: any = null;
    let latestOrder: any = null;
    let docCount = 0;

    if (pool) {
      const [profileRes, prodRes, bppRes, compRes, orderRes, docRes] = await Promise.all([
        pool.query(`SELECT * FROM business_profiles WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 1`, [userId]).catch(() => null),
        pool.query(`SELECT * FROM products WHERE user_id = $1 ORDER BY created_at DESC LIMIT 50`, [userId]).catch(() => null),
        pool.query(`SELECT * FROM bpp_configurations WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 1`, [userId]).catch(() => null),
        pool.query(`SELECT overall_score, status FROM compliance_checks WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1`, [userId]).catch(() => null),
        pool.query(`SELECT order_id, state FROM orders WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1`, [userId]).catch(() => null),
        pool.query(`SELECT COUNT(*)::int AS count FROM documents WHERE user_id = $1`, [userId]).catch(() => null),
      ]);

      profile = profileRes?.rows?.[0] || null;
      products = prodRes?.rows || [];
      bppConfig = bppRes?.rows?.[0] || null;
      latestCompliance = compRes?.rows?.[0] || null;
      latestOrder = orderRes?.rows?.[0] || null;
      docCount = docRes?.rows?.[0]?.count || 0;
    }

    const mappedTaxonomyCount = products.filter((p) => (p.taxonomy_code || '').startsWith('nic2004:')).length;
    const providerId = bppConfig?.bpp_id || profile?.gstin || `provider-${userId}`;
    const providerName = bppConfig?.provider_name || profile?.business_name || 'ONDC Seller';
    const domain = bppConfig?.domain || 'ONDC:RET12';
    const bppUri = bppConfig?.bpp_uri || `${baseOrigin}/api/bpp`;
    const firstProduct = products[0] || null;
    const sampleItemId = firstProduct ? String(firstProduct.id) : 'ITEM-1';
    const sampleOrderId = latestOrder?.order_id || `ORD-${Date.now()}`;
    const city = profile?.city || 'Bengaluru';
    const state = profile?.state || 'Karnataka';
    const pincode = profile?.pincode || '560001';
    const email = bppConfig?.support_email || profile?.email || 'support@seller.ondc.in';
    const phone = bppConfig?.support_phone || profile?.phone || '9876543210';

    const txnId = uuidv4();
    const makeCtx = (action: string) => ({
      domain,
      country: 'IND',
      city: `std:${String(pincode).slice(0, 3) || '080'}`,
      action,
      core_version: '1.2.0',
      bap_id: 'buyer-app.ondc.org',
      bap_uri: `${baseOrigin}/api/ondc/callback`,
      bpp_id: providerId,
      bpp_uri: bppUri,
      transaction_id: txnId,
      message_id: uuidv4(),
      timestamp: new Date().toISOString(),
    });

    const payloads = {
      search: {
        context: makeCtx('search'),
        message: {
          intent: {
            item: { descriptor: { name: firstProduct?.name ? firstProduct.name.split(' ')[0] : '' } },
            fulfillment: { end: { location: { gps: '12.9716,77.5946', address: { area_code: pincode } } } },
          },
        },
      },
      select: {
        context: makeCtx('select'),
        message: {
          order: {
            provider: { id: providerId, locations: [{ id: 'L1' }] },
            items: [{ id: sampleItemId, quantity: { count: 1 } }],
            fulfillments: [{ end: { location: { gps: '12.9716,77.5946', address: { area_code: pincode } } } }],
          },
        },
      },
      init: {
        context: makeCtx('init'),
        message: {
          order: {
            provider: { id: providerId, locations: [{ id: 'L1' }] },
            items: [{ id: sampleItemId, quantity: { count: 1 } }],
            billing: {
              name: profile?.owner_name || providerName,
              phone,
              email,
              address: {
                name: providerName,
                building: 'Storefront',
                street: profile?.registered_address || `${city} Market`,
                locality: city,
                city,
                state,
                country: 'IND',
                area_code: pincode,
              },
            },
            fulfillment: {
              end: {
                location: { gps: '12.9716,77.5946', address: { city, state, country: 'IND', area_code: pincode } },
                contact: { phone, email },
              },
            },
          },
        },
      },
      confirm: {
        context: makeCtx('confirm'),
        message: {
          order: {
            id: sampleOrderId,
            provider: { id: providerId },
            items: [{ id: sampleItemId, quantity: { count: 1 } }],
            billing: { name: profile?.owner_name || providerName, phone, email },
            fulfillments: [{ id: 'F1', type: 'Delivery' }],
            payment: {
              type: 'ON-ORDER',
              status: 'PAID',
              params: { amount: String(firstProduct?.price || 100), currency: 'INR' },
            },
          },
        },
      },
      status: {
        context: makeCtx('status'),
        message: { order_id: sampleOrderId },
      },
      track: {
        context: makeCtx('track'),
        message: { order_id: sampleOrderId },
      },
      cancel: {
        context: makeCtx('cancel'),
        message: { order_id: sampleOrderId, cancellation_reason_id: '001' },
      },
    };

    const expectedResponses = {
      search: {
        context: { action: 'on_search', domain, core_version: '1.2.0' },
        message: {
          catalog: {
            'bpp/providers': [
              {
                id: providerId,
                descriptor: { name: providerName },
                items: products.slice(0, 3).map((p) => ({
                  id: p.id,
                  descriptor: { name: p.name, short_desc: (p.description || '').slice(0, 80) },
                  price: { currency: 'INR', value: String(p.price || 0) },
                  category_id: p.taxonomy_code || 'nic2004:52110',
                })),
              },
            ],
          },
        },
      },
      select: {
        context: { action: 'on_select', domain, core_version: '1.2.0' },
        message: {
          order: {
            provider: { id: providerId },
            items: [{ id: sampleItemId, quantity: { count: 1 } }],
            quote: { price: { currency: 'INR', value: String(firstProduct?.price || 0) } },
          },
        },
      },
    };

    res.json({
      success: true,
      context: {
        providerId,
        providerName,
        domain,
        bppUri,
        city,
        state,
        pincode,
        email,
        phone,
        buyerName: profile?.owner_name || 'ONDC Verified Buyer',
        buyerAddress: profile?.registered_address || `${city}, ${state} ${pincode}`,
        selectedProductId: sampleItemId,
        orderId: sampleOrderId,
      },
      kpis: {
        documentsProcessed: docCount,
        profileVerified: Boolean(profile?.gstin || profile?.business_name),
        catalogProducts: products.length,
        taxonomyMapped: mappedTaxonomyCount,
        complianceScore: latestCompliance?.overall_score || bppConfig?.compliance_score || 0,
        bppConfigured: Boolean(bppConfig),
      },
      products,
      bppConfig,
      payloads,
      expectedResponses,
    });
  } catch (error: any) {
    console.error('Error building auto-fill context:', error);
    res.status(500).json({ success: false, error: error.message });
  }
};
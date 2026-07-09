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
      console.log(`Testing BPP endpoint: ${localUrl} for environment: ${environment}`);

      const response = await fetch(`http://localhost:8080${localUrl}`, {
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

    // Execute ONDC flow: Search → Select → Init → Confirm
    const flowSteps = [
      { id: 'search', name: 'Search' },
      { id: 'select', name: 'Select' },
      { id: 'init', name: 'Init' },
      { id: 'confirm', name: 'Confirm' }
    ];

    for (const step of flowSteps) {
      flowResults.totalSteps++;
      
      try {
        const endpoint = ondcEndpoints.find(e => e.id === step.id);
        if (!endpoint) continue;

        // Generate appropriate payload for each step
        let payload: any = {
          context: {
            domain: 'nic2004:52110',
            country: 'IND',
            city: 'std:080',
            action: step.id,
            core_version: '1.2.0',
            bap_id: 'buyer-app.ondc.org',
            bap_uri: 'https://buyer-app.ondc.org/protocol/v1',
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
            // Use valid UUID format for item ID
            payload.message = { order: { provider: { id: 'P1' }, items: [{ id: uuidv4(), quantity: { count: 1 } }] } };
            break;
          case 'init':
            payload.message = {
              order: {
                provider: { id: 'P1' },
                items: [{ id: uuidv4(), quantity: { count: 1 } }],
                billing: {
                  name: 'Test Customer',
                  phone: '9876543210',
                  email: 'test@example.com',
                  address: { city: 'Bangalore', state: 'Karnataka', country: 'IND', area_code: '560001' }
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
                provider: { id: 'P1' },
                items: [{ id: uuidv4(), quantity: { count: 1 } }],
                billing: { name: 'Test Customer', phone: '9876543210', email: 'test@example.com' },
                fulfillments: [{ id: 'F1', type: 'Delivery' }],
                payment: { type: 'ON-ORDER', status: 'PAID' }
              }
            };
            break;
        }

        // Call the endpoint
        const localUrl = `/api/bpp${endpoint.url}`;
        const response = await fetch(`http://localhost:8080${localUrl}`, {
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
        bppUrl: 'http://localhost:8080/api/bpp',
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

    // Save callback log
    if (pool) {
      await pool.query(
        `INSERT INTO callback_logs (
          id, user_id, endpoint, payload, status, timestamp
        ) VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          uuidv4(),
          userId,
          action,
          JSON.stringify(payload),
          'received',
          new Date().toISOString()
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
      `SELECT id, endpoint, payload, status, timestamp
       FROM callback_logs
       WHERE user_id = $1
       ORDER BY timestamp DESC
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

      // Validate domain format
      if (payload.context.domain && !payload.context.domain.startsWith('nic2004:')) {
        validation.warnings.push('Domain should follow ONDC format (nic2004:xxxxx)');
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
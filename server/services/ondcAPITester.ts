import { getPool } from '../db.js';
import { v4 as uuidv4 } from 'uuid';

interface APIEndpoint {
  id: string;
  name: string;
  url: string;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  required_headers: string[];
  sample_payload: any;
  description: string;
}

interface APITestResult {
  id: string;
  user_id: string;
  endpoint: string;
  method: string;
  status_code: number;
  response_time: number;
  success: boolean;
  response_body: any;
  error_message: string | null;
  test_data: any;
  created_at: Date;
}

class ONDCAPITester {
  private apiEndpoints: APIEndpoint[] = [
    {
      id: 'search',
      name: 'Search',
      url: '/search',
      method: 'POST',
      required_headers: ['X-ONDC-Request-ID', 'Authorization'],
      sample_payload: {
        context: {
          domain: 'nic2004:RETAIL',
          action: 'search',
          timestamp: new Date().toISOString(),
          version: '1.1.0',
          bpp_id: 'your-bpp-id',
          transaction_id: uuidv4(),
          message_id: uuidv4()
        },
        message: {
          intent: {
            fulfillment: {
              type: 'Delivery'
            },
            item: {
              descriptor: {
                name: 'Product Name'
              }
            }
          }
        }
      },
      description: 'Search for products/services'
    },
    {
      id: 'select',
      name: 'Select',
      url: '/select',
      method: 'POST',
      required_headers: ['X-ONDC-Request-ID', 'Authorization'],
      sample_payload: {
        context: {
          domain: 'nic2004:RETAIL',
          action: 'select',
          timestamp: new Date().toISOString(),
          version: '1.1.0',
          bpp_id: 'your-bpp-id',
          transaction_id: uuidv4(),
          message_id: uuidv4()
        },
        message: {
          order: {
            provider: {
              id: 'provider-id'
            },
            items: [
              {
                id: 'item-id',
                quantity: {
                  count: 1
                }
              }
            ]
          }
        }
      },
      description: 'Select items for ordering'
    },
    {
      id: 'init',
      name: 'Initialize Order',
      url: '/init',
      method: 'POST',
      required_headers: ['X-ONDC-Request-ID', 'Authorization'],
      sample_payload: {
        context: {
          domain: 'nic2004:RETAIL',
          action: 'init',
          timestamp: new Date().toISOString(),
          version: '1.1.0',
          bpp_id: 'your-bpp-id',
          transaction_id: uuidv4(),
          message_id: uuidv4()
        },
        message: {
          order: {
            provider: {
              id: 'provider-id'
            },
            items: [
              {
                id: 'item-id',
                quantity: {
                  count: 1
                }
              }
            ],
            billing: {
              name: 'Customer Name',
              organization: {
                name: 'Organization Name'
              },
              address: {
                door: 'Door No.',
                name: 'Building Name',
                building: 'Building Details',
                street: 'Street Name',
                locality: 'Locality',
                ward: 'Ward',
                city: 'City',
                state: 'State',
                country: 'Country',
                area_code: 'Area Code'
              },
              email: 'customer@example.com',
              phone: '+91-9999999999'
            },
            fulfillments: [
              {
                type: 'Delivery',
                end: {
                  location: {
                    gps: 'lat,lng',
                    address: {
                      door: 'Door No.',
                      name: 'Building Name',
                      building: 'Building Details',
                      street: 'Street Name',
                      locality: 'Locality',
                      ward: 'Ward',
                      city: 'City',
                      state: 'State',
                      country: 'Country',
                      area_code: 'Area Code'
                    }
                  }
                }
              }
            ]
          }
        }
      },
      description: 'Initialize an order'
    },
    {
      id: 'confirm',
      name: 'Confirm Order',
      url: '/confirm',
      method: 'POST',
      required_headers: ['X-ONDC-Request-ID', 'Authorization'],
      sample_payload: {
        context: {
          domain: 'nic2004:RETAIL',
          action: 'confirm',
          timestamp: new Date().toISOString(),
          version: '1.1.0',
          bpp_id: 'your-bpp-id',
          transaction_id: uuidv4(),
          message_id: uuidv4()
        },
        message: {
          order: {
            id: 'order-id',
            provider: {
              id: 'provider-id'
            },
            items: [
              {
                id: 'item-id',
                quantity: {
                  count: 1
                }
              }
            ]
          }
        }
      },
      description: 'Confirm an order'
    },
    {
      id: 'status',
      name: 'Order Status',
      url: '/status',
      method: 'POST',
      required_headers: ['X-ONDC-Request-ID', 'Authorization'],
      sample_payload: {
        context: {
          domain: 'nic2004:RETAIL',
          action: 'status',
          timestamp: new Date().toISOString(),
          version: '1.1.0',
          bpp_id: 'your-bpp-id',
          transaction_id: uuidv4(),
          message_id: uuidv4()
        },
        message: {
          order_id: 'order-id'
        }
      },
      description: 'Get order status'
    },
    {
      id: 'track',
      name: 'Track Order',
      url: '/track',
      method: 'POST',
      required_headers: ['X-ONDC-Request-ID', 'Authorization'],
      sample_payload: {
        context: {
          domain: 'nic2004:RETAIL',
          action: 'track',
          timestamp: new Date().toISOString(),
          version: '1.1.0',
          bpp_id: 'your-bpp-id',
          transaction_id: uuidv4(),
          message_id: uuidv4()
        },
        message: {
          order_id: 'order-id'
        }
      },
      description: 'Track an order'
    },
    {
      id: 'cancel',
      name: 'Cancel Order',
      url: '/cancel',
      method: 'POST',
      required_headers: ['X-ONDC-Request-ID', 'Authorization'],
      sample_payload: {
        context: {
          domain: 'nic2004:RETAIL',
          action: 'cancel',
          timestamp: new Date().toISOString(),
          version: '1.1.0',
          bpp_id: 'your-bpp-id',
          transaction_id: uuidv4(),
          message_id: uuidv4()
        },
        message: {
          order_id: 'order-id',
          cancellation_reason_id: 'reason-id',
          descriptor: {
            short_desc: 'Cancellation reason'
          }
        }
      },
      description: 'Cancel an order'
    },
    {
      id: 'update',
      name: 'Update Order',
      url: '/update',
      method: 'POST',
      required_headers: ['X-ONDC-Request-ID', 'Authorization'],
      sample_payload: {
        context: {
          domain: 'nic2004:RETAIL',
          action: 'update',
          timestamp: new Date().toISOString(),
          version: '1.1.0',
          bpp_id: 'your-bpp-id',
          transaction_id: uuidv4(),
          message_id: uuidv4()
        },
        message: {
          update_target: 'order/billing',
          order: {
            id: 'order-id',
            billing: {
              name: 'Updated Name'
            }
          }
        }
      },
      description: 'Update an order'
    },
    {
      id: 'rating',
      name: 'Rating',
      url: '/rating',
      method: 'POST',
      required_headers: ['X-ONDC-Request-ID', 'Authorization'],
      sample_payload: {
        context: {
          domain: 'nic2004:RETAIL',
          action: 'rating',
          timestamp: new Date().toISOString(),
          version: '1.1.0',
          bpp_id: 'your-bpp-id',
          transaction_id: uuidv4(),
          message_id: uuidv4()
        },
        message: {
          rating: {
            rating_category: 'order',
            rated: 'order-id',
            value: '5'
          }
        }
      },
      description: 'Submit a rating'
    },
    {
      id: 'support',
      name: 'Support',
      url: '/support',
      method: 'POST',
      required_headers: ['X-ONDC-Request-ID', 'Authorization'],
      sample_payload: {
        context: {
          domain: 'nic2004:RETAIL',
          action: 'support',
          timestamp: new Date().toISOString(),
          version: '1.1.0',
          bpp_id: 'your-bpp-id',
          transaction_id: uuidv4(),
          message_id: uuidv4()
        },
        message: {
          ref_id: 'order-id',
          phone: '+91-9999999999',
          email: 'support@example.com',
          additional_info: 'Support query details'
        }
      },
      description: 'Request support'
    }
  ];

  /**
   * Test an ONDC API endpoint
   */
  async testAPIEndpoint(
    userId: string,
    endpointId: string,
    testData?: any
  ): Promise<APITestResult> {
    const pool = getPool();
    const testId = uuidv4();
    const startTime = Date.now();
    
    try {
      const endpoint = this.apiEndpoints.find(e => e.id === endpointId);
      if (!endpoint) {
        throw new Error(`Endpoint ${endpointId} not found`);
      }
      
      // Prepare test data - use provided data or default sample payload
      const payload = testData || endpoint.sample_payload;
      
      // In a real implementation, this would make an actual HTTP request to the API
      // For now, we'll simulate the API call with a mock response
      const response = await this.mockAPICall(endpoint, payload);
      
      const responseTime = Date.now() - startTime;
      const statusCode = response.statusCode || 200;
      const success = statusCode >= 200 && statusCode < 300;
      
      const result: APITestResult = {
        id: testId,
        user_id: userId,
        endpoint: endpointId,
        method: endpoint.method,
        status_code: statusCode,
        response_time: responseTime,
        success,
        response_body: response.body,
        error_message: response.errorMessage || null,
        test_data: payload,
        created_at: new Date()
      };
      
      // Save test result to database
      await pool.query(
        `INSERT INTO api_tests (
          id, user_id, endpoint, method, status_code, response_time, 
          success, response_body, error_message, test_data, created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
        [
          result.id,
          result.user_id,
          result.endpoint,
          result.method,
          result.status_code,
          result.response_time,
          result.success,
          JSON.stringify(result.response_body),
          result.error_message,
          JSON.stringify(result.test_data),
          result.created_at
        ]
      );
      
      console.log(`✅ API test completed: ${endpointId} - Status: ${statusCode} - Time: ${responseTime}ms`);
      return result;
    } catch (error: any) {
      const responseTime = Date.now() - startTime;
      
      const result: APITestResult = {
        id: testId,
        user_id: userId,
        endpoint: endpointId,
        method: 'POST', // Default method
        status_code: 500,
        response_time: responseTime,
        success: false,
        response_body: null,
        error_message: error.message || 'Unknown error',
        test_data: testData || {},
        created_at: new Date()
      };
      
      // Save test result to database even for failures
      await pool.query(
        `INSERT INTO api_tests (
          id, user_id, endpoint, method, status_code, response_time, 
          success, response_body, error_message, test_data, created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
        [
          result.id,
          result.user_id,
          result.endpoint,
          result.method,
          result.status_code,
          result.response_time,
          result.success,
          JSON.stringify(result.response_body),
          result.error_message,
          JSON.stringify(result.test_data),
          result.created_at
        ]
      );
      
      console.error(`❌ API test failed: ${endpointId} - Error: ${error.message}`);
      return result;
    }
  }

  /**
   * Mock API call - in real implementation this would make actual HTTP requests
   */
  private async mockAPICall(endpoint: APIEndpoint, payload: any): Promise<any> {
    // Simulate network delay
    await new Promise(resolve => setTimeout(resolve, 200 + Math.random() * 800));
    
    // Simulate various responses based on the endpoint
    switch (endpoint.id) {
      case 'search':
        return {
          statusCode: 200,
          body: {
            message: {
              catalog: {
                bpp_descriptor: {
                  name: 'Test BPP',
                  short_desc: 'Test BPP Description'
                },
                bpp_provider: {
                  id: 'provider-id',
                  descriptor: {
                    name: 'Test Provider',
                    short_desc: 'Test Provider Description'
                  },
                  locations: [],
                  items: [
                    {
                      id: 'item-1',
                      descriptor: {
                        name: 'Test Item',
                        short_desc: 'Test Item Description'
                      },
                      price: {
                        currency: 'INR',
                        value: '100'
                      }
                    }
                  ]
                }
              }
            }
          }
        };
        
      case 'select':
        return {
          statusCode: 200,
          body: {
            message: {
              order: {
                provider: {
                  id: 'provider-id',
                  descriptor: {
                    name: 'Test Provider'
                  }
                },
                items: [
                  {
                    id: 'item-1',
                    quantity: {
                      count: 1
                    },
                    price: {
                      currency: 'INR',
                      value: '100'
                    }
                  }
                ],
                quote: {
                  price: {
                    currency: 'INR',
                    value: '100'
                  },
                  breakup: [
                    {
                      title: 'Item Total',
                      price: {
                        currency: 'INR',
                        value: '100'
                      }
                    }
                  ]
                }
              }
            }
          }
        };
        
      case 'init':
        return {
          statusCode: 200,
          body: {
            message: {
              order: {
                id: 'order-123',
                provider: {
                  id: 'provider-id'
                },
                items: [
                  {
                    id: 'item-1',
                    quantity: {
                      count: 1
                    }
                  }
                ],
                billing: {
                  name: 'Customer Name',
                  phone: '+91-9999999999',
                  email: 'customer@example.com'
                },
                fulfillments: [
                  {
                    id: 'fulfillment-1',
                    type: 'Delivery',
                    end: {
                      location: {
                        gps: '28.7041,77.1025'
                      }
                    }
                  }
                ]
              }
            }
          }
        };
        
      case 'confirm':
        return {
          statusCode: 200,
          body: {
            message: {
              order: {
                id: 'order-123',
                state: 'Confirmed',
                provider: {
                  id: 'provider-id'
                },
                items: [
                  {
                    id: 'item-1',
                    quantity: {
                      count: 1
                    }
                  }
                ]
              }
            }
          }
        };
        
      default:
        return {
          statusCode: 200,
          body: {
            message: 'API call successful',
            endpoint: endpoint.id,
            timestamp: new Date().toISOString()
          }
        };
    }
  }

  /**
   * Get all available API endpoints
   */
  getAllEndpoints(): APIEndpoint[] {
    return this.apiEndpoints;
  }

  /**
   * Get test results for a user
   */
  async getUserTestResults(userId: string, limit: number = 50, offset: number = 0): Promise<APITestResult[]> {
    const pool = getPool();
    
    const result = await pool.query(
      `SELECT * FROM api_tests 
       WHERE user_id = $1 
       ORDER BY created_at DESC 
       LIMIT $2 OFFSET $3`,
      [userId, limit, offset]
    );
    
    return result.rows.map(row => ({
      ...row,
      response_body: typeof row.response_body === 'string' ? JSON.parse(row.response_body) : row.response_body,
      test_data: typeof row.test_data === 'string' ? JSON.parse(row.test_data) : row.test_data
    }));
  }

  /**
   * Get test result by ID
   */
  async getTestResultById(testId: string): Promise<APITestResult | null> {
    const pool = getPool();
    
    const result = await pool.query(
      'SELECT * FROM api_tests WHERE id = $1',
      [testId]
    );
    
    if (result.rows.length === 0) {
      return null;
    }
    
    const row = result.rows[0];
    return {
      ...row,
      response_body: typeof row.response_body === 'string' ? JSON.parse(row.response_body) : row.response_body,
      test_data: typeof row.test_data === 'string' ? JSON.parse(row.test_data) : row.test_data
    };
  }

  /**
   * Run comprehensive API test suite
   */
  async runComprehensiveTestSuite(userId: string): Promise<Record<string, APITestResult>> {
    const results: Record<string, APITestResult> = {};
    
    for (const endpoint of this.apiEndpoints) {
      console.log(`Running test for ${endpoint.name}...`);
      const result = await this.testAPIEndpoint(userId, endpoint.id);
      results[endpoint.id] = result;
    }
    
    return results;
  }

  /**
   * Get API test statistics for a user
   */
  async getTestStatistics(userId: string): Promise<{
    total_tests: number;
    successful_tests: number;
    failed_tests: number;
    average_response_time: number;
    success_rate: number;
  }> {
    const pool = getPool();
    
    const stats = await pool.query(`
      SELECT 
        COUNT(*) as total_tests,
        COUNT(CASE WHEN success = true THEN 1 END) as successful_tests,
        COUNT(CASE WHEN success = false THEN 1 END) as failed_tests,
        AVG(response_time) as average_response_time
      FROM api_tests 
      WHERE user_id = $1
    `, [userId]);
    
    const statRow = stats.rows[0];
    const totalTests = parseInt(statRow.total_tests) || 0;
    const successfulTests = parseInt(statRow.successful_tests) || 0;
    
    return {
      total_tests: totalTests,
      successful_tests: successfulTests,
      failed_tests: parseInt(statRow.failed_tests) || 0,
      average_response_time: parseFloat(statRow.average_response_time) || 0,
      success_rate: totalTests > 0 ? (successfulTests / totalTests) * 100 : 0
    };
  }
}

export const ondcAPITester = new ONDCAPITester();
export default ondcAPITester;
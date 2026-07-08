const axios = require('axios');

const BPP_URL = 'http://localhost:5050';

/**
 * Test ONDC BPP search functionality
 */
async function testSearch() {
  try {
    console.log('🧪 Testing BPP search endpoint...');

    const searchRequest = {
      context: {
        domain: 'nic2004:52110',
        action: 'search',
        version: '1.2.0',
        bap_id: 'ondc.example.bap',
        bap_uri: 'http://localhost:8081',
        transaction_id: 'txn-123456',
        message_id: 'msg-123456',
        timestamp: new Date().toISOString(),
        ttl: 'PT30S'
      },
      message: {
        intent: {
          item: {
            descriptor: {
              name: 'headphones'
            }
          }
        }
      }
    };

    const response = await axios.post(`${BPP_URL}/search`, searchRequest, {
      headers: {
        'Content-Type': 'application/json'
      }
    });

    console.log('✅ Search response:', JSON.stringify(response.data, null, 2));
    return response.data;

  } catch (error) {
    console.error('❌ Search test failed:', error.response?.data || error.message);
    throw error;
  }
}

/**
 * Test ONDC BPP select functionality
 */
async function testSelect() {
  try {
    console.log('🧪 Testing BPP select endpoint...');

    const selectRequest = {
      context: {
        domain: 'nic2004:52110',
        action: 'select',
        version: '1.2.0',
        bap_id: 'ondc.example.bap',
        bap_uri: 'http://localhost:8081',
        bpp_id: 'ondc.example.bpp',
        bpp_uri: 'http://localhost:5050',
        transaction_id: 'txn-123456',
        message_id: 'msg-select-123456',
        timestamp: new Date().toISOString(),
        ttl: 'PT30S'
      },
      message: {
        order: {
          items: [
            {
              id: 'item-001',
              quantity: {
                count: 1
              }
            }
          ]
        }
      }
    };

    const response = await axios.post(`${BPP_URL}/select`, selectRequest, {
      headers: {
        'Content-Type': 'application/json'
      }
    });

    console.log('✅ Select response:', JSON.stringify(response.data, null, 2));
    return response.data;

  } catch (error) {
    console.error('❌ Select test failed:', error.response?.data || error.message);
    throw error;
  }
}

/**
 * Test ONDC BPP init functionality
 */
async function testInit() {
  try {
    console.log('🧪 Testing BPP init endpoint...');

    const initRequest = {
      context: {
        domain: 'nic2004:52110',
        action: 'init',
        version: '1.2.0',
        bap_id: 'ondc.example.bap',
        bap_uri: 'http://localhost:8081',
        bpp_id: 'ondc.example.bpp',
        bpp_uri: 'http://localhost:5050',
        transaction_id: 'txn-123456',
        message_id: 'msg-init-123456',
        timestamp: new Date().toISOString(),
        ttl: 'PT30S'
      },
      message: {
        order: {
          provider: {
            id: 'demo-provider-1'
          },
          items: [
            {
              id: 'item-001',
              quantity: {
                count: 1
              }
            }
          ],
          billing: {
            name: 'John Doe',
            address: {
              door: '123',
              building: 'Test Building',
              street: 'Test Street',
              locality: 'Test Locality',
              ward: 'Test Ward',
              city: 'Bangalore',
              state: 'Karnataka',
              country: 'India',
              area_code: '560001'
            },
            email: 'john@example.com',
            phone: '+91-9999999999'
          },
          fulfillment: {
            type: 'Delivery',
            end: {
              location: {
                gps: '12.9716,77.5946',
                address: {
                  door: '456',
                  building: 'Delivery Building',
                  street: 'Delivery Street',
                  locality: 'Delivery Locality',
                  ward: 'Delivery Ward',
                  city: 'Bangalore',
                  state: 'Karnataka',
                  country: 'India',
                  area_code: '560001'
                }
              },
              contact: {
                phone: '+91-8888888888',
                email: 'delivery@example.com'
              }
            }
          }
        }
      }
    };

    const response = await axios.post(`${BPP_URL}/init`, initRequest, {
      headers: {
        'Content-Type': 'application/json'
      }
    });

    console.log('✅ Init response:', JSON.stringify(response.data, null, 2));
    return response.data;

  } catch (error) {
    console.error('❌ Init test failed:', error.response?.data || error.message);
    throw error;
  }
}

/**
 * Test ONDC BPP confirm functionality
 */
async function testConfirm() {
  try {
    console.log('🧪 Testing BPP confirm endpoint...');

    const confirmRequest = {
      context: {
        domain: 'nic2004:52110',
        action: 'confirm',
        version: '1.2.0',
        bap_id: 'ondc.example.bap',
        bap_uri: 'http://localhost:8081',
        bpp_id: 'ondc.example.bpp',
        bpp_uri: 'http://localhost:5050',
        transaction_id: 'txn-123456',
        message_id: 'msg-confirm-123456',
        timestamp: new Date().toISOString(),
        ttl: 'PT30S'
      },
      message: {
        order: {
          id: 'txn-123456',
          state: 'Created',
          provider: {
            id: 'demo-provider-1'
          },
          items: [
            {
              id: 'item-001',
              quantity: {
                count: 1
              }
            }
          ],
          quote: {
            price: {
              currency: 'INR',
              value: '2999'
            },
            breakup: [
              {
                title: 'Wireless Headphones',
                price: {
                  currency: 'INR',
                  value: '2999'
                }
              }
            ]
          },
          payment: {
            type: 'ON-ORDER',
            collected_by: 'BPP'
          }
        }
      }
    };

    const response = await axios.post(`${BPP_URL}/confirm`, confirmRequest, {
      headers: {
        'Content-Type': 'application/json'
      }
    });

    console.log('✅ Confirm response:', JSON.stringify(response.data, null, 2));
    return response.data;

  } catch (error) {
    console.error('❌ Confirm test failed:', error.response?.data || error.message);
    throw error;
  }
}

/**
 * Test ONDC BPP status functionality
 */
async function testStatus() {
  try {
    console.log('🧪 Testing BPP status endpoint...');

    const statusRequest = {
      context: {
        domain: 'nic2004:52110',
        action: 'status',
        version: '1.2.0',
        bap_id: 'ondc.example.bap',
        bap_uri: 'http://localhost:8081',
        bpp_id: 'ondc.example.bpp',
        bpp_uri: 'http://localhost:5050',
        transaction_id: 'txn-123456',
        message_id: 'msg-status-123456',
        timestamp: new Date().toISOString(),
        ttl: 'PT30S'
      },
      message: {
        order_id: 'txn-123456'
      }
    };

    const response = await axios.post(`${BPP_URL}/status`, statusRequest, {
      headers: {
        'Content-Type': 'application/json'
      }
    });

    console.log('✅ Status response:', JSON.stringify(response.data, null, 2));
    return response.data;

  } catch (error) {
    console.error('❌ Status test failed:', error.response?.data || error.message);
    throw error;
  }
}

/**
 * Test ONDC BPP track functionality
 */
async function testTrack() {
  try {
    console.log('🧪 Testing BPP track endpoint...');

    const trackRequest = {
      context: {
        domain: 'nic2004:52110',
        action: 'track',
        version: '1.2.0',
        bap_id: 'ondc.example.bap',
        bap_uri: 'http://localhost:8081',
        bpp_id: 'ondc.example.bpp',
        bpp_uri: 'http://localhost:5050',
        transaction_id: 'txn-123456',
        message_id: 'msg-track-123456',
        timestamp: new Date().toISOString(),
        ttl: 'PT30S'
      },
      message: {
        order_id: 'txn-123456'
      }
    };

    const response = await axios.post(`${BPP_URL}/track`, trackRequest, {
      headers: {
        'Content-Type': 'application/json'
      }
    });

    console.log('✅ Track response:', JSON.stringify(response.data, null, 2));
    return response.data;

  } catch (error) {
    console.error('❌ Track test failed:', error.response?.data || error.message);
    throw error;
  }
}

/**
 * Run all tests
 */
async function runAllTests() {
  try {
    console.log('🚀 Starting ONDC BPP tests...\n');

    await testSearch();
    console.log('');

    await testSelect();
    console.log('');

    await testInit();
    console.log('');

    await testConfirm();
    console.log('');

    await testStatus();
    console.log('');

    await testTrack();
    console.log('');

    console.log('🎉 All BPP tests completed successfully!');

  } catch (error) {
    console.error('💥 Test suite failed:', error.message);
    process.exit(1);
  }
}

// Run tests if called directly
if (require.main === module) {
  runAllTests();
}

module.exports = {
  testSearch,
  testSelect,
  testInit,
  testConfirm,
  testStatus,
  testTrack,
  runAllTests
};
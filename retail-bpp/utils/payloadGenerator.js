const { generateMessageId, generateTransactionId, generateTimestamp } = require('./callback');

/**
 * Generate ONDC-compliant response payloads
 */
function generateOnSearchResponse(searchRequest, domain = 'nic2004:52110') {
  const messageId = generateMessageId();
  const transactionId = generateTransactionId();

  return {
    context: {
      domain,
      action: 'on_search',
      version: '1.2.0',
      bpp_id: process.env.BPP_ID || 'ondc.example.bpp',
      bpp_uri: process.env.BPP_URI || 'http://localhost:5050',
      transaction_id: transactionId,
      message_id: messageId,
      timestamp: generateTimestamp(),
      ttl: 'PT30S'
    },
    message: {
      catalog: {
        'bpp/descriptor': {
          name: 'Demo Retail Store',
          code: 'demo-retail-store',
          short_desc: 'Demo ONDC Retail Provider',
          long_desc: 'A demo retail provider for ONDC testing',
          images: ['https://example.com/store-image.jpg']
        },
        'bpp/providers': [
          {
            id: 'demo-provider-1',
            descriptor: {
              name: 'Demo Electronics Store',
              code: 'demo-electronics',
              short_desc: 'Electronics and gadgets',
              long_desc: 'Complete electronics store with latest gadgets',
              images: ['https://example.com/provider-image.jpg']
            },
            categories: [
              {
                id: 'electronics',
                descriptor: {
                  name: 'Electronics',
                  code: 'electronics',
                  short_desc: 'Electronic items and gadgets'
                }
              }
            ],
            items: [
              {
                id: 'item-001',
                descriptor: {
                  name: 'Wireless Headphones',
                  code: 'wireless-headphones',
                  short_desc: 'High-quality wireless headphones',
                  long_desc: 'Premium wireless headphones with noise cancellation',
                  images: ['https://example.com/headphones.jpg']
                },
                price: {
                  currency: 'INR',
                  value: '2999'
                },
                category_id: 'electronics',
                quantity: {
                  available: {
                    count: 50
                  },
                  maximum: {
                    count: 100
                  }
                }
              },
              {
                id: 'item-002',
                descriptor: {
                  name: 'Smartphone X Pro',
                  code: 'smartphone-x-pro',
                  short_desc: 'Latest smartphone with advanced features',
                  long_desc: 'Flagship smartphone with cutting-edge technology',
                  images: ['https://example.com/smartphone.jpg']
                },
                price: {
                  currency: 'INR',
                  value: '45999'
                },
                category_id: 'electronics',
                quantity: {
                  available: {
                    count: 25
                  },
                  maximum: {
                    count: 50
                  }
                }
              }
            ]
          }
        ]
      }
    }
  };
}

function generateOnSelectResponse(selectRequest) {
  const messageId = generateMessageId();

  return {
    context: {
      ...selectRequest.context,
      action: 'on_select',
      message_id: messageId,
      timestamp: generateTimestamp()
    },
    message: {
      order: {
        provider: {
          id: 'demo-provider-1',
          locations: [{
            id: 'location-1',
            gps: '12.9716,77.5946',
            address: {
              door: '123',
              building: 'Demo Building',
              street: 'Demo Street',
              locality: 'Demo Locality',
              ward: 'Demo Ward',
              city: 'Bangalore',
              state: 'Karnataka',
              country: 'India',
              area_code: '560001'
            }
          }]
        },
        items: selectRequest.message.order.items.map(item => ({
          id: item.id,
          quantity: item.quantity,
          price: {
            currency: 'INR',
            value: item.id === 'item-001' ? '2999' : '45999'
          }
        })),
        quote: {
          price: {
            currency: 'INR',
            value: selectRequest.message.order.items.reduce((total, item) => {
              const price = item.id === 'item-001' ? 2999 : 45999;
              return total + (price * item.quantity.count);
            }, 0).toString()
          },
          breakup: selectRequest.message.order.items.map(item => ({
            title: item.id === 'item-001' ? 'Wireless Headphones' : 'Smartphone X Pro',
            price: {
              currency: 'INR',
              value: (item.id === 'item-001' ? 2999 : 45999).toString()
            }
          }))
        }
      }
    }
  };
}

function generateOnInitResponse(initRequest) {
  const messageId = generateMessageId();

  return {
    context: {
      ...initRequest.context,
      action: 'on_init',
      message_id: messageId,
      timestamp: generateTimestamp()
    },
    message: {
      order: {
        id: initRequest.context.transaction_id,
        state: 'Created',
        provider: {
          id: 'demo-provider-1',
          locations: [{
            id: 'location-1'
          }]
        },
        items: initRequest.message.order.items,
        quote: {
          price: {
            currency: 'INR',
            value: initRequest.message.order.items.reduce((total, item) => {
              const price = item.id === 'item-001' ? 2999 : 45999;
              return total + (price * item.quantity.count);
            }, 0).toString()
          }
        },
        payment: {
          type: 'ON-ORDER',
          collected_by: 'BPP'
        },
        created_at: generateTimestamp(),
        updated_at: generateTimestamp()
      }
    }
  };
}

function generateOnConfirmResponse(confirmRequest) {
  const messageId = generateMessageId();

  return {
    context: {
      ...confirmRequest.context,
      action: 'on_confirm',
      message_id: messageId,
      timestamp: generateTimestamp()
    },
    message: {
      order: {
        id: confirmRequest.context.transaction_id,
        state: 'Accepted',
        provider: {
          id: 'demo-provider-1'
        },
        items: confirmRequest.message.order.items,
        quote: confirmRequest.message.order.quote,
        payment: confirmRequest.message.order.payment,
        created_at: generateTimestamp(),
        updated_at: generateTimestamp()
      }
    }
  };
}

function generateOnStatusResponse(statusRequest) {
  const messageId = generateMessageId();

  return {
    context: {
      ...statusRequest.context,
      action: 'on_status',
      message_id: messageId,
      timestamp: generateTimestamp()
    },
    message: {
      order: {
        id: statusRequest.context.transaction_id,
        state: 'In-progress',
        provider: {
          id: 'demo-provider-1'
        },
        items: statusRequest.message.order.items,
        quote: statusRequest.message.order.quote,
        payment: statusRequest.message.order.payment,
        created_at: generateTimestamp(),
        updated_at: generateTimestamp()
      }
    }
  };
}

function generateOnTrackResponse(trackRequest) {
  const messageId = generateMessageId();

  return {
    context: {
      ...trackRequest.context,
      action: 'on_track',
      message_id: messageId,
      timestamp: generateTimestamp()
    },
    message: {
      tracking: {
        id: `tracking-${trackRequest.context.transaction_id}`,
        url: 'https://example.com/track',
        status: 'active'
      }
    }
  };
}

module.exports = {
  generateOnSearchResponse,
  generateOnSelectResponse,
  generateOnInitResponse,
  generateOnConfirmResponse,
  generateOnStatusResponse,
  generateOnTrackResponse
};
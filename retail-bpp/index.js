const express = require('express');
const cors = require('cors');
require('dotenv').config();

const { generateSignature } = require('./utils/signature');
const { sendCallback, generateMessageId, generateTransactionId, generateTimestamp } = require('./utils/callback');
const {
  generateOnSearchResponse,
  generateOnSelectResponse,
  generateOnInitResponse,
  generateOnConfirmResponse,
  generateOnStatusResponse,
  generateOnTrackResponse
} = require('./utils/payloadGenerator');
const { getCatalogForDomain, getSupportedDomains } = require('./catalog/index');
const { bppConfig, validateBPPConfig } = require('./config/index');

const app = express();
const PORT = process.env.PORT || 5050;

// Middleware
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Validate configuration on startup
try {
  validateBPPConfig();
  console.log('✅ BPP Configuration validated');
} catch (error) {
  console.error('❌ BPP Configuration error:', error.message);
  process.exit(1);
}

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    service: 'ONDC BPP',
    version: '1.0.0',
    timestamp: generateTimestamp(),
    config: {
      bpp_id: bppConfig.bpp_id,
      domain: bppConfig.domain,
      supported_domains: getSupportedDomains()
    }
  });
});

// Get BPP configuration
app.get('/api/config', (req, res) => {
  res.json({
    success: true,
    config: bppConfig,
    supported_domains: getSupportedDomains()
  });
});

// Update BPP configuration
app.post('/api/config', (req, res) => {
  try {
    const newConfig = req.body;
    Object.assign(bppConfig, newConfig);
    console.log('🔄 BPP configuration updated');
    res.json({ success: true, config: bppConfig });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Get catalog for domain
app.get('/api/catalog', (req, res) => {
  const domain = req.query.domain || bppConfig.domain;
  const catalog = getCatalogForDomain(domain);
  res.json({
    success: true,
    domain,
    catalog
  });
});

// ONDC Protocol Endpoints

// Search endpoint
app.post('/search', async (req, res) => {
  try {
    console.log('🔍 Received search request:', JSON.stringify(req.body, null, 2));

    const searchRequest = req.body;
    const domain = searchRequest.context?.domain || bppConfig.domain;

    // Generate on_search response
    const response = generateOnSearchResponse(searchRequest, domain);

    // Send callback to main app
    await sendCallback('on_search', response.message, bppConfig.callback_url);

    res.json({
      message: {
        ack: {
          status: 'ACK'
        }
      }
    });

  } catch (error) {
    console.error('Search error:', error);
    res.status(500).json({
      message: {
        ack: {
          status: 'NACK'
        },
        error: {
          code: '500',
          message: error.message
        }
      }
    });
  }
});

// Select endpoint
app.post('/select', async (req, res) => {
  try {
    console.log('🎯 Received select request:', JSON.stringify(req.body, null, 2));

    const selectRequest = req.body;
    const response = generateOnSelectResponse(selectRequest);

    // Send callback to main app
    await sendCallback('on_select', response.message, bppConfig.callback_url);

    res.json({
      message: {
        ack: {
          status: 'ACK'
        }
      }
    });

  } catch (error) {
    console.error('Select error:', error);
    res.status(500).json({
      message: {
        ack: {
          status: 'NACK'
        },
        error: {
          code: '500',
          message: error.message
        }
      }
    });
  }
});

// Init endpoint
app.post('/init', async (req, res) => {
  try {
    console.log('🚀 Received init request:', JSON.stringify(req.body, null, 2));

    const initRequest = req.body;
    const response = generateOnInitResponse(initRequest);

    // Send callback to main app
    await sendCallback('on_init', response.message, bppConfig.callback_url);

    res.json({
      message: {
        ack: {
          status: 'ACK'
        }
      }
    });

  } catch (error) {
    console.error('Init error:', error);
    res.status(500).json({
      message: {
        ack: {
          status: 'NACK'
        },
        error: {
          code: '500',
          message: error.message
        }
      }
    });
  }
});

// Confirm endpoint
app.post('/confirm', async (req, res) => {
  try {
    console.log('✅ Received confirm request:', JSON.stringify(req.body, null, 2));

    const confirmRequest = req.body;
    const response = generateOnConfirmResponse(confirmRequest);

    // Send callback to main app
    await sendCallback('on_confirm', response.message, bppConfig.callback_url);

    res.json({
      message: {
        ack: {
          status: 'ACK'
        }
      }
    });

  } catch (error) {
    console.error('Confirm error:', error);
    res.status(500).json({
      message: {
        ack: {
          status: 'NACK'
        },
        error: {
          code: '500',
          message: error.message
        }
      }
    });
  }
});

// Status endpoint
app.post('/status', async (req, res) => {
  try {
    console.log('📊 Received status request:', JSON.stringify(req.body, null, 2));

    const statusRequest = req.body;
    const response = generateOnStatusResponse(statusRequest);

    // Send callback to main app
    await sendCallback('on_status', response.message, bppConfig.callback_url);

    res.json({
      message: {
        ack: {
          status: 'ACK'
        }
      }
    });

  } catch (error) {
    console.error('Status error:', error);
    res.status(500).json({
      message: {
        ack: {
          status: 'NACK'
        },
        error: {
          code: '500',
          message: error.message
        }
      }
    });
  }
});

// Track endpoint
app.post('/track', async (req, res) => {
  try {
    console.log('📍 Received track request:', JSON.stringify(req.body, null, 2));

    const trackRequest = req.body;
    const response = generateOnTrackResponse(trackRequest);

    // Send callback to main app
    await sendCallback('on_track', response.message, bppConfig.callback_url);

    res.json({
      message: {
        ack: {
          status: 'ACK'
        }
      }
    });

  } catch (error) {
    console.error('Track error:', error);
    res.status(500).json({
      message: {
        ack: {
          status: 'NACK'
        },
        error: {
          code: '500',
          message: error.message
        }
      }
    });
  }
});

// Cancel endpoint
app.post('/cancel', async (req, res) => {
  try {
    console.log('❌ Received cancel request:', JSON.stringify(req.body, null, 2));

    // Generate cancel response
    const cancelRequest = req.body;
    const messageId = generateMessageId();

    const response = {
      context: {
        ...cancelRequest.context,
        action: 'on_cancel',
        message_id: messageId,
        timestamp: generateTimestamp()
      },
      message: {
        order: {
          id: cancelRequest.context.transaction_id,
          state: 'Cancelled',
          cancellation_reason_id: '001'
        }
      }
    };

    // Send callback to main app
    await sendCallback('on_cancel', response.message, bppConfig.callback_url);

    res.json({
      message: {
        ack: {
          status: 'ACK'
        }
      }
    });

  } catch (error) {
    console.error('Cancel error:', error);
    res.status(500).json({
      message: {
        ack: {
          status: 'NACK'
        },
        error: {
          code: '500',
          message: error.message
        }
      }
    });
  }
});

// Support endpoint
app.post('/support', async (req, res) => {
  try {
    console.log('🆘 Received support request:', JSON.stringify(req.body, null, 2));

    const supportRequest = req.body;
    const messageId = generateMessageId();

    const response = {
      context: {
        ...supportRequest.context,
        action: 'on_support',
        message_id: messageId,
        timestamp: generateTimestamp()
      },
      message: {
        phone: '+91-9999999999',
        email: 'support@example.com',
        uri: 'https://example.com/support'
      }
    };

    // Send callback to main app
    await sendCallback('on_support', response.message, bppConfig.callback_url);

    res.json({
      message: {
        ack: {
          status: 'ACK'
        }
      }
    });

  } catch (error) {
    console.error('Support error:', error);
    res.status(500).json({
      message: {
        ack: {
          status: 'NACK'
        },
        error: {
          code: '500',
          message: error.message
        }
      }
    });
  }
});

// Rating endpoint
app.post('/rating', async (req, res) => {
  try {
    console.log('⭐ Received rating request:', JSON.stringify(req.body, null, 2));

    const ratingRequest = req.body;
    const messageId = generateMessageId();

    const response = {
      context: {
        ...ratingRequest.context,
        action: 'on_rating',
        message_id: messageId,
        timestamp: generateTimestamp()
      },
      message: {
        feedback: {
          id: ratingRequest.context.transaction_id,
          rating: ratingRequest.message.rating,
          feedback_form: []
        }
      }
    };

    // Send callback to main app
    await sendCallback('on_rating', response.message, bppConfig.callback_url);

    res.json({
      message: {
        ack: {
          status: 'ACK'
        }
      }
    });

  } catch (error) {
    console.error('Rating error:', error);
    res.status(500).json({
      message: {
        ack: {
          status: 'NACK'
        },
        error: {
          code: '500',
          message: error.message
        }
      }
    });
  }
});

// Update endpoint
app.post('/update', async (req, res) => {
  try {
    console.log('🔄 Received update request:', JSON.stringify(req.body, null, 2));

    const updateRequest = req.body;
    const messageId = generateMessageId();

    const response = {
      context: {
        ...updateRequest.context,
        action: 'on_update',
        message_id: messageId,
        timestamp: generateTimestamp()
      },
      message: {
        order: {
          id: updateRequest.context.transaction_id,
          state: 'Updated',
          updated_at: generateTimestamp()
        }
      }
    };

    // Send callback to main app
    await sendCallback('on_update', response.message, bppConfig.callback_url);

    res.json({
      message: {
        ack: {
          status: 'ACK'
        }
      }
    });

  } catch (error) {
    console.error('Update error:', error);
    res.status(500).json({
      message: {
        ack: {
          status: 'NACK'
        },
        error: {
          code: '500',
          message: error.message
        }
      }
    });
  }
});

// Start server
app.listen(PORT, () => {
  console.log('🚀 ONDC BPP Service running on port', PORT);
  console.log('📋 BPP ID:', bppConfig.bpp_id);
  console.log('🌐 BPP URI:', bppConfig.bpp_uri);
  console.log('🏙️ City:', bppConfig.city);
  console.log('🌍 Domain:', bppConfig.domain);
  console.log('📦 Supported Domains:', getSupportedDomains().length);
  console.log('🔗 Callback URL:', bppConfig.callback_url);
});
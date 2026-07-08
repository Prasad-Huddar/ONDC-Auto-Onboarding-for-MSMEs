const axios = require('axios');

/**
 * Send callback response to main application
 */
async function sendCallback(action, payload, callbackUrl = 'http://localhost:8080/api/ondc/callback') {
  try {
    console.log(`📤 Sending ${action} callback to: ${callbackUrl}`);

    const callbackPayload = {
      action,
      timestamp: new Date().toISOString(),
      bpp_id: process.env.BPP_ID || 'ondc.example.bpp',
      payload
    };

    const response = await axios.post(callbackUrl, callbackPayload, {
      headers: {
        'Content-Type': 'application/json',
        'X-BPP-ID': process.env.BPP_ID || 'ondc.example.bpp'
      },
      timeout: 10000
    });

    console.log(`✅ Callback ${action} sent successfully:`, response.status);
    return { success: true, status: response.status };

  } catch (error) {
    console.error(`❌ Callback ${action} failed:`, error.message);
    return { success: false, error: error.message };
  }
}

/**
 * Generate timestamp for ONDC protocol
 */
function generateTimestamp() {
  return new Date().toISOString();
}

/**
 * Generate message ID for ONDC protocol
 */
function generateMessageId() {
  return `msg-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Generate transaction ID
 */
function generateTransactionId() {
  return `txn-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

module.exports = {
  sendCallback,
  generateTimestamp,
  generateMessageId,
  generateTransactionId
};
/**
 * BPP Configuration for ONDC
 */

const fs = require('fs');
const path = require('path');

let bppConfig = {
  // BPP Identity
  bpp_id: process.env.BPP_ID || 'ondc.example.bpp',
  bpp_uri: process.env.BPP_URI || 'http://localhost:5050',

  // Domain and Location
  domain: process.env.DOMAIN || 'nic2004:52110',
  city: process.env.CITY || 'std:080',
  country: process.env.COUNTRY || 'IND',

  // Protocol Version
  core_version: process.env.CORE_VERSION || '1.2.0',

  // Callback Configuration
  callback_url: process.env.CALLBACK_URL || 'http://localhost:8080/api/ondc/callback',

  // Security Keys
  signing_public_key: process.env.SIGNING_PUBLIC_KEY || 'demo-public-key',
  signing_private_key: process.env.SIGNING_PRIVATE_KEY || 'demo-private-key',
  encryption_public_key: process.env.ENCRYPTION_PUBLIC_KEY || 'demo-encryption-public-key',
  encryption_private_key: process.env.ENCRYPTION_PRIVATE_KEY || 'demo-encryption-private-key',

  // Supported Domains
  supported_domains: [
    'nic2004:52110', 'nic2004:55201', 'nic2004:20221', 'nic2004:26401',
    'nic2004:60212', 'nic2004:60221', 'nic2004:01111', 'nic2004:14101'
  ],

  // Supported Actions
  supported_actions: ['search', 'select', 'init', 'confirm', 'status', 'track', 'cancel', 'support', 'rating', 'update'],

  // Provider Information
  provider_descriptor: {
    name: 'Demo ONDC Provider',
    code: 'demo-provider',
    short_desc: 'Multi-domain ONDC provider for testing',
    long_desc: 'Complete ONDC provider implementation supporting multiple domains for testing and development',
    images: []
  },

  // Default TTL values
  ttl: {
    search: 'PT30S', select: 'PT30S', init: 'PT30S', confirm: 'PT30S',
    status: 'PT30S', track: 'PT30S', cancel: 'PT30S', support: 'PT30S',
    rating: 'PT30S', update: 'PT30S'
  }
};

// Try to load generated config
try {
  const generatedConfigPath = path.join(__dirname, 'bpp-config.json');
  if (fs.existsSync(generatedConfigPath)) {
    const generatedData = JSON.parse(fs.readFileSync(generatedConfigPath, 'utf8'));
    console.log('📖 Loading generated BPP configuration from bpp-config.json');

    bppConfig = {
      ...bppConfig,
      bpp_id: generatedData.bpp_id || bppConfig.bpp_id,
      bpp_uri: generatedData.bpp_uri || bppConfig.bpp_uri,
      domain: generatedData.domain || bppConfig.domain,
      city: generatedData.city || bppConfig.city,
      callback_url: generatedData.callback_url || bppConfig.callback_url,
      provider_descriptor: generatedData.provider?.descriptor || bppConfig.provider_descriptor
    };
  }
} catch (error) {
  console.warn('⚠️ Could not load generated BPP config:', error.message);
}

/**
 * Generate BPP config JSON for frontend
 */
function generateBPPConfigJSON() {
  return {
    bpp_id: bppConfig.bpp_id,
    domain: bppConfig.domain,
    callback_url: bppConfig.callback_url,
    supported_apis: bppConfig.supported_actions,
    supported_domains: bppConfig.supported_domains,
    provider_info: bppConfig.provider_descriptor,
    timestamp: new Date().toISOString()
  };
}

/**
 * Update BPP configuration
 */
function updateBPPConfig(newConfig) {
  Object.assign(bppConfig, newConfig);
  console.log('BPP configuration updated:', bppConfig);
  return bppConfig;
}

/**
 * Get current BPP configuration
 */
function getBPPConfig() {
  return { ...bppConfig };
}

/**
 * Validate BPP configuration
 */
function validateBPPConfig() {
  const required = ['bpp_id', 'bpp_uri', 'domain', 'callback_url'];
  const missing = required.filter(key => !bppConfig[key]);

  if (missing.length > 0) {
    throw new Error(`Missing required BPP configuration: ${missing.join(', ')}`);
  }

  return true;
}

module.exports = {
  bppConfig,
  generateBPPConfigJSON,
  updateBPPConfig,
  getBPPConfig,
  validateBPPConfig
};
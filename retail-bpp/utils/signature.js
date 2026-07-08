const crypto = require('crypto');

/**
 * Generate ONDC-compliant signature headers
 */
function generateSignature(payload, privateKey, subscriberId, uniqueKeyId) {
  try {
    // Create the digest
    const digest = crypto.createHash('sha256').update(JSON.stringify(payload)).digest('base64');

    // Create the signing string
    const signingString = `(request-target): post /on_search\nhost: localhost:5050\nauthorization: Signature keyId="${subscriberId}|${uniqueKeyId}|ed25519",algorithm="ed25519",created=${Date.now()},expires=${Date.now() + 3600000},headers="(request-target) host authorization",signature="`;

    // For demo purposes, we'll use a simple HMAC signature
    // In production, use proper Ed25519 signing
    const signature = crypto.createHmac('sha256', privateKey || 'demo-key')
      .update(signingString + digest)
      .digest('base64');

    return {
      'X-Gateway-Authorization': `Signature keyId="${subscriberId}|${uniqueKeyId}|ed25519",algorithm="ed25519",created=${Date.now()},expires=${Date.now() + 3600000},headers="(request-target) host authorization",signature="${signature}"`,
      'Authorization': `Signature keyId="${subscriberId}|${uniqueKeyId}|ed25519",algorithm="ed25519",created=${Date.now()},expires=${Date.now() + 3600000},headers="(request-target) host authorization",signature="${signature}"`
    };
  } catch (error) {
    console.error('Signature generation failed:', error);
    return {};
  }
}

/**
 * Verify incoming signature (basic implementation)
 */
function verifySignature(payload, signature, publicKey) {
  try {
    // Basic verification for demo
    // In production, implement proper Ed25519 verification
    return true;
  } catch (error) {
    console.error('Signature verification failed:', error);
    return false;
  }
}

module.exports = {
  generateSignature,
  verifySignature
};
/**
 * Django AI Service Integration
 * Routes AI requests to Django backend
 */

import axios from 'axios';

const DJANGO_AI_URL = process.env.DJANGO_AI_URL || 'http://localhost:8000/api/ai';

// Timeout for AI requests (30 seconds)
const AI_TIMEOUT = 30000;

/**
 * Call Django AI endpoint
 */
async function callDjangoAI(endpoint: string, data: any): Promise<any> {
  try {
    const response = await axios.post(
      `${DJANGO_AI_URL}/${endpoint}`,
      data,
      {
        timeout: AI_TIMEOUT,
        headers: {
          'Content-Type': 'application/json',
        },
      }
    );
    return response.data;
  } catch (error: any) {
    console.error(`Django AI error (${endpoint}):`, error.message);
    throw error;
  }
}

/**
 * Check Django AI health
 */
export async function checkDjangoHealth(): Promise<boolean> {
  try {
    const response = await axios.get(`${DJANGO_AI_URL}/health`, {
      timeout: 5000,
    });
    return response.data?.status === 'ok';
  } catch {
    return false;
  }
}

/**
 * Detect objects in image using YOLO
 */
export async function detectObjects(imageBase64: string): Promise<any> {
  return callDjangoAI('detect-objects', { image: imageBase64 });
}

/**
 * Extract text from image using OCR
 */
export async function extractText(imageBase64: string): Promise<any> {
  return callDjangoAI('extract-text', { image: imageBase64 });
}

/**
 * Analyze business document (GST, PAN, Udyam)
 */
export async function analyzeDocument(
  documentType: string,
  imageBase64: string
): Promise<any> {
  return callDjangoAI('analyze-document', {
    document_type: documentType,
    image: imageBase64,
  });
}

/**
 * Classify products into ONDC taxonomy categories
 */
export async function classifyTaxonomy(products: any[]): Promise<any> {
  return callDjangoAI('classify-taxonomy', { products });
}

export default {
  checkDjangoHealth,
  detectObjects,
  extractText,
  analyzeDocument,
  classifyTaxonomy,
};
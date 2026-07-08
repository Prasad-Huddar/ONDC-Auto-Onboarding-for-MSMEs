import { RequestHandler } from "express";
import { getPool } from "../db.js";
import { v4 as uuidv4 } from "uuid";
import axios from "axios";
import { ondcIntegrationService } from "../services/ondcIntegrationService.js";

// Extend Request to include userId
declare global {
  namespace Express {
    interface Request {
      userId?: string;
    }
  }
}

export const testAPI: RequestHandler = async (req, res) => {
  try {
    const pool = getPool();
    const userId = (req.headers['x-user-id'] as string) || "anonymous";
    const { endpoint, method = "POST", payload = {}, environment = "sandbox", bppConfig } = req.body;

    if (!endpoint) {
      return res.status(400).json({ error: "Endpoint is required" });
    }

    if (!payload || typeof payload !== 'object') {
      return res.status(400).json({ error: "Valid payload object is required" });
    }

    const startTime = Date.now();
    let responseTime = 0;
    let statusCode = 200;
    let responseData = {};
    let errorMessage = null;

    try {
      // Extract action from endpoint URL
      const action = endpoint.split('/').pop() || 'unknown';

      // Use the ONDC integration service to make real API calls
      const apiResult = await ondcIntegrationService.sendONDCAPIRequest(
        endpoint,
        payload,
        environment as 'sandbox' | 'staging' | 'production'
      );

      responseTime = apiResult.responseTime;
      statusCode = apiResult.success ? 200 : (apiResult.error?.code || 500);
      responseData = apiResult.response || apiResult.error || {};
      errorMessage = apiResult.error ? apiResult.error.message : null;

    } catch (error: any) {
      console.error('API test error:', error);
      statusCode = 500;
      errorMessage = error.message;
      responseData = { error: error.message };
      responseTime = Date.now() - startTime;
    }

    // Save test result to database if available
    let testId = uuidv4();
    if (pool) {
      await pool.query(
        `INSERT INTO api_tests (
          id, user_id, endpoint, method, status, response_time, status_code,
          request_payload, response_payload, error_message
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [
          testId,
          userId,
          endpoint,
          method,
          statusCode >= 200 && statusCode < 300 ? "success" : "failed",
          Math.round(responseTime),
          statusCode,
          JSON.stringify(payload),
          JSON.stringify(responseData),
          errorMessage,
        ]
      );
    }

    res.json({
      success: true,
      testId,
      endpoint,
      method,
      statusCode,
      responseTime: Math.round(responseTime),
      response: responseData,
      error: errorMessage,
    });
  } catch (error: any) {
    console.error("API testing error:", error);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
};

export const getAPITests: RequestHandler = async (req, res) => {
  try {
    const pool = getPool();
    if (!pool) {
      return res.status(503).json({ error: "Database not available. Running in offline mode.", mockData: [] });
    }
    const userId = (req.headers['x-user-id'] as string) || "anonymous";

    const result = await pool.query(
      `SELECT id, endpoint, method, status, response_time, status_code, created_at
       FROM api_tests
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT 50`,
      [userId]
    );

    res.json(result.rows);
  } catch (error: any) {
    console.error("Error getting API tests:", error);
    res.status(500).json({ error: error.message });
  }
};

export const getAPITestStats: RequestHandler = async (req, res) => {
  try {
    const pool = getPool();
    if (!pool) {
      return res.status(503).json({
        error: "Database not available. Running in offline mode.",
        mockData: {
          totalTests: 0,
          successRate: 0,
          avgResponseTime: 0,
          firstTestDate: null,
          lastTestDate: null
        }
      });
    }
    const userId = (req.headers['x-user-id'] as string) || "anonymous";

    const result = await pool.query(
      `SELECT
        COUNT(*) as total_tests,
        COUNT(CASE WHEN status = 'success' THEN 1 END) as successful_tests,
        AVG(response_time) as avg_response_time,
        MIN(created_at) as first_test_date,
        MAX(created_at) as last_test_date
       FROM api_tests
       WHERE user_id = $1`,
      [userId]
    );

    const stats = result.rows[0];
    const successRate = stats.total_tests > 0
      ? Math.round((stats.successful_tests / stats.total_tests) * 100)
      : 0;

    res.json({
      totalTests: parseInt(stats.total_tests) || 0,
      successRate,
      avgResponseTime: Math.round(parseFloat(stats.avg_response_time) || 0),
      firstTestDate: stats.first_test_date,
      lastTestDate: stats.last_test_date,
    });
  } catch (error: any) {
    console.error("Error getting API test stats:", error);
    res.status(500).json({ error: error.message });
  }
};
import { RequestHandler } from "express";
import { deploymentService } from "../services/deploymentService.js";

// Extend Request to include userId
declare global {
  namespace Express {
    interface Request {
      userId?: string;
    }
  }
}

export const generateConfig: RequestHandler = async (req, res) => {
  try {
    const userId = (req.headers['x-user-id'] as string) || "anonymous";
    const { businessInfo } = req.body;

    if (!businessInfo) {
      return res.status(400).json({
        success: false,
        error: "Business information is required"
      });
    }

    const config = await deploymentService.generateONDCConfig(userId, businessInfo);

    res.json({
      success: true,
      config,
      message: "ONDC configuration generated successfully"
    });
  } catch (error: any) {
    console.error("Config generation error:", error);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
};

export const deployBackend: RequestHandler = async (req, res) => {
  try {
    const userId = (req.headers['x-user-id'] as string) || "anonymous";

    const result = await deploymentService.deployBackend(userId);

    res.json({
      success: result.success,
      endpointUrl: result.endpointUrl,
      deploymentId: result.deploymentId,
      error: result.error,
      message: result.success
        ? "ONDC backend deployed successfully"
        : "Backend deployment failed"
    });
  } catch (error: any) {
    console.error("Backend deployment error:", error);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
};

export const checkDeploymentStatus: RequestHandler = async (req, res) => {
  try {
    const userId = (req.headers['x-user-id'] as string) || "anonymous";

    const status = await deploymentService.checkDeploymentStatus(userId);

    res.json({
      success: true,
      status
    });
  } catch (error: any) {
    console.error("Deployment status check error:", error);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
};

export const testConnectivity: RequestHandler = async (req, res) => {
  try {
    const userId = (req.headers['x-user-id'] as string) || "anonymous";
    const { baseUrl, callbackUrl } = req.body;

    if (!baseUrl) {
      return res.status(400).json({
        success: false,
        message: "No base URL provided",
        details: { baseUrl, callbackUrl, testedAt: new Date().toISOString() }
      });
    }

    // Actually probe the endpoint with a real HTTP request (with timeout)
    const probe = async (url: string, method: string = "GET", body?: any) => {
      const startTime = Date.now();
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      try {
        const response = await fetch(url, {
          method,
          headers: { "Content-Type": "application/json" },
          body: body ? JSON.stringify(body) : undefined,
          signal: controller.signal
        });
        return {
          accessible: true,
          latency: Date.now() - startTime,
          statusCode: response.status,
          url
        };
      } catch (err: any) {
        return {
          accessible: false,
          latency: Date.now() - startTime,
          error: err.name === "AbortError" ? "Request timed out" : err.message,
          url
        };
      } finally {
        clearTimeout(timeout);
      }
    };

    const baseResult = await probe(`${baseUrl.replace(/\/$/, "")}/health`);
    let callbackResult = null;
    if (callbackUrl) {
      callbackResult = await probe(`${callbackUrl.replace(/\/$/, "")}/health`, "POST", { test: true });
    }

    const connectivitySuccess = baseResult.accessible && (!callbackUrl || callbackResult!.accessible);

    res.json({
      success: connectivitySuccess,
      message: connectivitySuccess
        ? "Connectivity test passed"
        : "Connectivity test failed - endpoint not reachable",
      details: {
        baseUrl: baseResult,
        callbackUrl: callbackResult,
        testedAt: new Date().toISOString()
      }
    });
  } catch (error: any) {
    console.error("Connectivity test error:", error);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
};
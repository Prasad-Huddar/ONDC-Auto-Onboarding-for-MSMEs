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
    
    // Use the deploymentService which will fetch the configured URL from the database
    // and perform the real connectivity check.
    const result = await deploymentService.testONDCConnectivity(userId);

    res.json(result);
  } catch (error: any) {
    console.error("Connectivity test error:", error);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
};
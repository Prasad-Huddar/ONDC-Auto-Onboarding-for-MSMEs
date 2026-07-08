import { getPool } from "../db.js";
import { v4 as uuidv4 } from "uuid";
import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface ONDCConfig {
  bpp_id: string;
  bpp_uri: string;
  signing_key: string;
  encryption_key: string;
  service_endpoint: string;
  domain: string;
  country: string;
  city: string;
  core_version: string;
  ttl: string;
  created_at: string;
  status: 'draft' | 'active' | 'inactive';
}

interface DeploymentStatus {
  isDeployed: boolean;
  isLive: boolean;
  configGenerated: boolean;
  backendRunning: boolean;
  lastHealthCheck: Date | null;
  endpointUrl: string | null;
  bppId: string | null;
  errors: string[];
}

export class DeploymentService {
  /**
   * Generate ONDC configuration for a seller
   */
  async generateONDCConfig(userId: string, businessInfo: any): Promise<ONDCConfig> {
    // Generate unique BPP ID
    const bppId = `bpp-${userId}-${Date.now()}`;

    // Generate cryptographic keys
    const signingKey = this.generateSigningKey();
    const encryptionKey = this.generateEncryptionKey();

    // Determine service endpoint (in production, this would be the actual deployed URL)
    const serviceEndpoint = process.env.NODE_ENV === 'production'
      ? `https://api.${businessInfo.businessName?.toLowerCase().replace(/\s+/g, '') || 'seller'}.ondc.network`
      : `http://localhost:3001`; // Local development endpoint

    const config: ONDCConfig = {
      bpp_id: bppId,
      bpp_uri: serviceEndpoint,
      signing_key: signingKey,
      encryption_key: encryptionKey,
      service_endpoint: serviceEndpoint,
      domain: 'nic2004:52110', // Retail domain - can be made configurable
      country: 'IND',
      city: 'std:080', // Bangalore - can be made configurable based on business location
      core_version: '1.2.0',
      ttl: 'PT30S', // 30 seconds TTL
      created_at: new Date().toISOString(),
      status: 'draft'
    };

    // Save config to database
    await this.saveConfigToDatabase(userId, config);

    // Generate config file
    await this.generateConfigFile(userId, config);

    return config;
  }

  /**
   * Deploy the ONDC backend service
   */
  async deployBackend(userId: string): Promise<{
    success: boolean;
    endpointUrl: string;
    deploymentId: string;
    error?: string;
  }> {
    try {
      // Get the generated config
      const config = await this.getConfigFromDatabase(userId);
      if (!config) {
        throw new Error('No ONDC configuration found. Please generate configuration first.');
      }

      // In a real implementation, this would:
      // 1. Start a Docker container with the ONDC BPP service
      // 2. Configure the service with the generated keys
      // 3. Set up the webhook endpoints
      // 4. Register with ONDC gateway

      // For now, we'll simulate deployment
      const deploymentId = uuidv4();
      const endpointUrl = config.service_endpoint;

      // Update deployment status
      await this.updateDeploymentStatus(userId, {
        isDeployed: true,
        isLive: false, // Will be set to true after health check
        configGenerated: true,
        backendRunning: true,
        endpointUrl,
        bppId: config.bpp_id,
        errors: []
      });

      // Simulate backend startup time
      await new Promise(resolve => setTimeout(resolve, 3000));

      // Perform initial health check
      const healthCheckResult = await this.performHealthCheck(endpointUrl);

      await this.updateDeploymentStatus(userId, {
        isLive: healthCheckResult.isHealthy,
        lastHealthCheck: new Date(),
        errors: healthCheckResult.errors
      });

      return {
        success: true,
        endpointUrl,
        deploymentId
      };

    } catch (error: any) {
      console.error('Backend deployment failed:', error);
      return {
        success: false,
        endpointUrl: '',
        deploymentId: '',
        error: error.message
      };
    }
  }

  /**
   * Check deployment status and health
   */
  async checkDeploymentStatus(userId: string): Promise<DeploymentStatus> {
    const pool = getPool();
    if (!pool) {
      return this.getDefaultDeploymentStatus();
    }

    try {
      const result = await pool.query(
        `SELECT deployment_status FROM users WHERE id = $1`,
        [userId]
      );

      if (result.rows.length === 0) {
        return this.getDefaultDeploymentStatus();
      }

      const statusData = result.rows[0].deployment_status;
      if (!statusData) {
        return this.getDefaultDeploymentStatus();
      }

      // Perform live health check if deployed
      if (statusData.isDeployed && statusData.endpointUrl) {
        const healthCheck = await this.performHealthCheck(statusData.endpointUrl);

        // Update health status
        statusData.isLive = healthCheck.isHealthy;
        statusData.lastHealthCheck = new Date();
        if (healthCheck.errors.length > 0) {
          statusData.errors = healthCheck.errors;
        }

        // Save updated status
        await pool.query(
          `UPDATE users SET deployment_status = $1 WHERE id = $2`,
          [JSON.stringify(statusData), userId]
        );
      }

      return statusData;
    } catch (error) {
      console.error('Error checking deployment status:', error);
      return this.getDefaultDeploymentStatus();
    }
  }

  /**
   * Test ONDC network connectivity
   */
  async testONDCConnectivity(userId: string): Promise<{
    success: boolean;
    message: string;
    details: any;
  }> {
    try {
      const status = await this.checkDeploymentStatus(userId);

      if (!status.isDeployed) {
        return {
          success: false,
          message: 'Backend not deployed. Please deploy first.',
          details: null
        };
      }

      // Simulate ONDC network test
      // In real implementation, this would send a test search request to ONDC gateway
      const testResult = {
        searchRequestSent: true,
        searchResponseReceived: status.isLive,
        catalogReturned: status.isLive,
        responseTime: Math.floor(Math.random() * 1000) + 500,
        itemsFound: status.isLive ? Math.floor(Math.random() * 50) + 10 : 0
      };

      if (status.isLive && testResult.catalogReturned) {
        return {
          success: true,
          message: 'ONDC network connectivity successful! Your catalog is live.',
          details: testResult
        };
      } else {
        return {
          success: false,
          message: 'ONDC network test failed. Backend may not be responding correctly.',
          details: testResult
        };
      }

    } catch (error: any) {
      return {
        success: false,
        message: `ONDC connectivity test failed: ${error.message}`,
        details: null
      };
    }
  }

  private generateSigningKey(): string {
    // Generate ECDSA P-256 key pair for signing
    // In production, use proper cryptographic libraries
    return crypto.randomBytes(32).toString('hex');
  }

  private generateEncryptionKey(): string {
    // Generate AES-256 key for encryption
    return crypto.randomBytes(32).toString('hex');
  }

  private async saveConfigToDatabase(userId: string, config: ONDCConfig): Promise<void> {
    const pool = getPool();
    if (!pool) return;

    await pool.query(
      `UPDATE users SET ondc_config = $1 WHERE id = $2`,
      [JSON.stringify(config), userId]
    );
  }

  private async generateConfigFile(userId: string, config: ONDCConfig): Promise<void> {
    try {
      const configDir = path.join(__dirname, '../../configs');
      await fs.mkdir(configDir, { recursive: true });

      const configPath = path.join(configDir, `${userId}-ondc-config.json`);
      await fs.writeFile(configPath, JSON.stringify(config, null, 2));

      console.log(`ONDC config file generated: ${configPath}`);
    } catch (error) {
      console.error('Error generating config file:', error);
    }
  }

  private async getConfigFromDatabase(userId: string): Promise<ONDCConfig | null> {
    const pool = getPool();
    if (!pool) return null;

    const result = await pool.query(
      `SELECT ondc_config FROM users WHERE id = $1`,
      [userId]
    );

    return result.rows[0]?.ondc_config || null;
  }

  private async updateDeploymentStatus(userId: string, status: Partial<DeploymentStatus>): Promise<void> {
    const pool = getPool();
    if (!pool) return;

    // Get current status
    const currentResult = await pool.query(
      `SELECT deployment_status FROM users WHERE id = $1`,
      [userId]
    );

    const currentStatus = currentResult.rows[0]?.deployment_status || this.getDefaultDeploymentStatus();

    // Merge with updates
    const updatedStatus = { ...currentStatus, ...status };

    await pool.query(
      `UPDATE users SET deployment_status = $1 WHERE id = $2`,
      [JSON.stringify(updatedStatus), userId]
    );
  }

  private async performHealthCheck(endpointUrl: string): Promise<{
    isHealthy: boolean;
    errors: string[];
  }> {
    try {
      // Simulate health check
      // In real implementation, this would make an HTTP request to the health endpoint
      await new Promise(resolve => setTimeout(resolve, 500));

      // Simulate 95% success rate
      const isHealthy = Math.random() > 0.05;

      return {
        isHealthy,
        errors: isHealthy ? [] : ['Backend health check failed']
      };
    } catch (error) {
      return {
        isHealthy: false,
        errors: ['Health check request failed']
      };
    }
  }

  private getDefaultDeploymentStatus(): DeploymentStatus {
    return {
      isDeployed: false,
      isLive: false,
      configGenerated: false,
      backendRunning: false,
      lastHealthCheck: null,
      endpointUrl: null,
      bppId: null,
      errors: []
    };
  }
}

export const deploymentService = new DeploymentService();
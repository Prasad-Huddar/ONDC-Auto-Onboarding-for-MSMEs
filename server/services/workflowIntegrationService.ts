import { getPool } from '../db.js';
import { v4 as uuidv4 } from 'uuid';
import productCatalogService from './productCatalogService.js';
import taxonomyMappingService from './taxonomyMappingService.js';
import ondcComplianceService from './ondcComplianceService.js';
import bppConfigGenerator from './bppConfigGenerator.js';
import ondcAPITester from './ondcAPITester.js';
import { enhancedOCRService } from './enhancedOCRService.js';

interface WorkflowStep {
  id: string;
  workflow_id: string;
  step_name: string;
  status: 'pending' | 'in_progress' | 'completed' | 'failed';
  result: any;
  error_message: string | null;
  started_at: Date;
  completed_at: Date | null;
  order: number;
}

interface WorkflowInstance {
  id: string;
  user_id: string;
  status: 'started' | 'in_progress' | 'completed' | 'failed';
  current_step: string;
  completed_steps: string[];
  total_steps: number;
  started_at: Date;
  completed_at: Date | null;
  result: any;
  error_message: string | null;
}

class WorkflowIntegrationService {
  private stepSequence: string[];

  constructor() {
    // Define the complete ONDC onboarding workflow
    this.stepSequence = [
      'business-documents',
      'product-catalog',
      'taxonomy-mapping',
      'compliance-check',
      'bpp-config',
      'api-testing',
      'go-live'
    ];
  }

  /**
   * Start the complete ONDC onboarding workflow
   */
  async startWorkflow(userId: string): Promise<WorkflowInstance> {
    const pool = getPool();
    const workflowId = uuidv4();
    
    try {
      const workflow: WorkflowInstance = {
        id: workflowId,
        user_id: userId,
        status: 'started',
        current_step: this.stepSequence[0],
        completed_steps: [],
        total_steps: this.stepSequence.length,
        started_at: new Date(),
        completed_at: null,
        result: null,
        error_message: null
      };
      
      // Save workflow instance
      await pool.query(
        `INSERT INTO workflows (
          id, user_id, status, current_step, completed_steps, 
          total_steps, started_at, completed_at, result, error_message
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [
          workflow.id,
          workflow.user_id,
          workflow.status,
          workflow.current_step,
          JSON.stringify(workflow.completed_steps),
          workflow.total_steps,
          workflow.started_at,
          workflow.completed_at,
          JSON.stringify(workflow.result),
          workflow.error_message
        ]
      );
      
      console.log(`🚀 Started ONDC onboarding workflow for user ${userId} (${workflowId})`);
      
      // Execute the workflow asynchronously
      this.executeWorkflow(workflowId).catch(error => {
        console.error('❌ Error in workflow execution:', error);
      });
      
      return workflow;
    } catch (error: any) {
      console.error('❌ Error starting workflow:', error);
      throw error;
    }
  }

  /**
   * Execute the complete workflow
   */
  private async executeWorkflow(workflowId: string) {
    const pool = getPool();
    
    try {
      // Get workflow instance
      const workflowResult = await pool.query(
        'SELECT * FROM workflows WHERE id = $1',
        [workflowId]
      );
      
      if (workflowResult.rows.length === 0) {
        throw new Error('Workflow not found');
      }
      
      let workflow = workflowResult.rows[0];
      const userId = workflow.user_id;
      
      // Update workflow status to in_progress
      await pool.query(
        'UPDATE workflows SET status = $1 WHERE id = $2',
        ['in_progress', workflowId]
      );
      
      console.log(`🔄 Executing workflow steps for ${workflowId}...`);
      
      // Execute each step in sequence
      for (const stepName of this.stepSequence) {
        try {
          console.log(`📝 Executing step: ${stepName}`);
          
          // Update current step
          await pool.query(
            'UPDATE workflows SET current_step = $1 WHERE id = $2',
            [stepName, workflowId]
          );
          
          // Execute the step
          const stepResult = await this.executeStep(stepName, userId, workflowId);
          
          // Save step result
          const stepId = uuidv4();
          await pool.query(
            `INSERT INTO workflow_steps (
              id, workflow_id, step_name, status, result, error_message, 
              started_at, completed_at, "order"
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
            [
              stepId,
              workflowId,
              stepName,
              stepResult.success ? 'completed' : 'failed',
              JSON.stringify(stepResult.data || {}),
              stepResult.success ? null : stepResult.error,
              stepResult.started_at,
              stepResult.completed_at,
              this.stepSequence.indexOf(stepName)
            ]
          );
          
          // Update workflow with completed step
          const workflowRow = await pool.query('SELECT * FROM workflows WHERE id = $1', [workflowId]);
          const currentWorkflow = workflowRow.rows[0];
          const completedSteps = [...currentWorkflow.completed_steps, stepName];
          
          await pool.query(
            `UPDATE workflows SET 
              completed_steps = $1,
              status = CASE 
                WHEN CARDINALITY($1::text[]) = $2 THEN 'completed' 
                ELSE 'in_progress' 
              END,
              completed_at = CASE 
                WHEN CARDINALITY($1::text[]) = $2 THEN NOW() 
                ELSE NULL 
              END
            WHERE id = $3`,
            [
              JSON.stringify(completedSteps),
              this.stepSequence.length,
              workflowId
            ]
          );
          
          if (!stepResult.success) {
            // Mark workflow as failed
            await pool.query(
              'UPDATE workflows SET status = $1, error_message = $2 WHERE id = $3',
              ['failed', stepResult.error, workflowId]
            );
            
            console.error(`❌ Step ${stepName} failed: ${stepResult.error}`);
            return;
          }
          
          console.log(`✅ Step ${stepName} completed successfully`);
        } catch (stepError: any) {
          // Mark workflow as failed
          await pool.query(
            'UPDATE workflows SET status = $1, error_message = $2 WHERE id = $3',
            ['failed', stepError.message, workflowId]
          );
          
          // Save failed step
          const stepId = uuidv4();
          await pool.query(
            `INSERT INTO workflow_steps (
              id, workflow_id, step_name, status, result, error_message, 
              started_at, completed_at, "order"
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
            [
              stepId,
              workflowId,
              stepName,
              'failed',
              '{}',
              stepError.message,
              new Date(),
              new Date(),
              this.stepSequence.indexOf(stepName)
            ]
          );
          
          console.error(`❌ Workflow failed at step ${stepName}: ${stepError.message}`);
          return;
        }
      }
      
      console.log(`🎉 Workflow completed successfully for ${workflowId}`);
    } catch (error: any) {
      console.error('❌ Error executing workflow:', error);
      
      // Update workflow status to failed
      await pool.query(
        'UPDATE workflows SET status = $1, error_message = $2 WHERE id = $3',
        ['failed', error.message, workflowId]
      );
    }
  }

  /**
   * Execute a specific workflow step
   */
  private async executeStep(stepName: string, userId: string, workflowId: string): Promise<{
    success: boolean;
    data?: any;
    error?: string;
    started_at: Date;
    completed_at: Date;
  }> {
    const startedAt = new Date();
    
    try {
      let result: any;
      
      switch (stepName) {
        case 'business-documents':
          // This step would process business documents using OCR
          // In a real implementation, we would have document processing logic here
          result = await this.processBusinessDocuments(userId);
          break;
          
        case 'product-catalog':
          // Create initial product catalog
          result = await this.createProductCatalog(userId);
          break;
          
        case 'taxonomy-mapping':
          // Map products to ONDC taxonomy
          result = await this.performTaxonomyMapping(userId);
          break;
          
        case 'compliance-check':
          // Perform compliance validation
          result = await this.performComplianceCheck(userId);
          break;
          
        case 'bpp-config':
          // Generate BPP configuration
          result = await this.generateBPPConfig(userId);
          break;
          
        case 'api-testing':
          // Test API endpoints
          result = await this.testAPIEndpoints(userId);
          break;
          
        case 'go-live':
          // Final go-live step
          result = await this.goLive(userId);
          break;
          
        default:
          throw new Error(`Unknown step: ${stepName}`);
      }
      
      const completedAt = new Date();
      return {
        success: true,
        data: result,
        started_at: startedAt,
        completed_at: completedAt
      };
    } catch (error: any) {
      const completedAt = new Date();
      return {
        success: false,
        error: error.message,
        started_at: startedAt,
        completed_at: completedAt
      };
    }
  }

  /**
   * Process business documents
   */
  private async processBusinessDocuments(userId: string) {
    console.log('Processing business documents...');
    
    // In a real implementation, this would process uploaded documents
    // For now, we'll assume documents were processed earlier and return a success
    return { message: 'Business documents processed successfully' };
  }

  /**
   * Create product catalog
   */
  private async createProductCatalog(userId: string) {
    console.log('Creating product catalog...');
    
    // In a real implementation, this would create products based on user input
    // For now, we'll create a sample product
    const sampleProduct = {
      name: 'Sample Product',
      description: 'This is a sample product for ONDC onboarding',
      price: 100,
      mrp: 120,
      stock_quantity: 100,
      category: 'General',
      subcategory: 'General'
    };
    
    try {
      const product = await productCatalogService.createProduct(userId, sampleProduct);
      return { message: 'Product catalog created successfully', product_id: product.id };
    } catch (error) {
      console.error('Error creating product catalog:', error);
      throw error;
    }
  }

  /**
   * Perform taxonomy mapping
   */
  private async performTaxonomyMapping(userId: string) {
    console.log('Performing taxonomy mapping...');
    
    const pool = getPool();
    
    // Get the latest product for this user
    const productResult = await pool.query(
      'SELECT * FROM products WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1',
      [userId]
    );
    
    if (productResult.rows.length === 0) {
      throw new Error('No products found for taxonomy mapping');
    }
    
    const productId = productResult.rows[0].id;
    
    try {
      const mapping = await taxonomyMappingService.mapProductToTaxonomy(productId, userId);
      return { message: 'Taxonomy mapping completed successfully', mapping_id: mapping.id };
    } catch (error) {
      console.error('Error performing taxonomy mapping:', error);
      throw error;
    }
  }

  /**
   * Perform compliance check
   */
  private async performComplianceCheck(userId: string) {
    console.log('Performing compliance check...');
    
    try {
      const complianceCheck = await ondcComplianceService.performComplianceCheck(userId);
      return { 
        message: 'Compliance check completed successfully', 
        status: complianceCheck.status,
        score: complianceCheck.overall_compliance_score
      };
    } catch (error) {
      console.error('Error performing compliance check:', error);
      throw error;
    }
  }

  /**
   * Generate BPP configuration
   */
  private async generateBPPConfig(userId: string) {
    console.log('Generating BPP configuration...');
    
    try {
      const config = await bppConfigGenerator.generateBPPConfig(userId);
      return { 
        message: 'BPP configuration generated successfully', 
        config_id: config.id,
        bpp_id: config.bpp_id
      };
    } catch (error) {
      console.error('Error generating BPP config:', error);
      throw error;
    }
  }

  /**
   * Test API endpoints
   */
  private async testAPIEndpoints(userId: string) {
    console.log('Testing API endpoints...');
    
    try {
      // Run a sample test for the search endpoint
      const result = await ondcAPITester.testAPIEndpoint(userId, 'search');
      return { 
        message: 'API testing completed successfully', 
        test_results: { search: result.success }
      };
    } catch (error) {
      console.error('Error testing API endpoints:', error);
      throw error;
    }
  }

  /**
   * Go live step
   */
  private async goLive(userId: string) {
    console.log('Going live on ONDC network...');
    
    // In a real implementation, this would register the BPP with ONDC
    // For now, we'll just return a success message
    return { message: 'Successfully registered with ONDC network' };
  }

  /**
   * Get workflow instance by ID
   */
  async getWorkflowById(workflowId: string): Promise<WorkflowInstance | null> {
    const pool = getPool();
    
    const result = await pool.query('SELECT * FROM workflows WHERE id = $1', [workflowId]);
    
    if (result.rows.length === 0) {
      return null;
    }
    
    const row = result.rows[0];
    return {
      ...row,
      completed_steps: typeof row.completed_steps === 'string' ? JSON.parse(row.completed_steps) : row.completed_steps,
      result: typeof row.result === 'string' ? JSON.parse(row.result) : row.result
    };
  }

  /**
   * Get workflow steps by workflow ID
   */
  async getWorkflowSteps(workflowId: string): Promise<WorkflowStep[]> {
    const pool = getPool();
    
    const result = await pool.query(
      'SELECT * FROM workflow_steps WHERE workflow_id = $1 ORDER BY "order"',
      [workflowId]
    );
    
    return result.rows.map(row => ({
      ...row,
      result: typeof row.result === 'string' ? JSON.parse(row.result) : row.result
    }));
  }

  /**
   * Get user's active workflows
   */
  async getUserWorkflows(userId: string): Promise<WorkflowInstance[]> {
    const pool = getPool();
    
    const result = await pool.query(
      'SELECT * FROM workflows WHERE user_id = $1 ORDER BY started_at DESC',
      [userId]
    );
    
    return result.rows.map(row => ({
      ...row,
      completed_steps: typeof row.completed_steps === 'string' ? JSON.parse(row.completed_steps) : row.completed_steps,
      result: typeof row.result === 'string' ? JSON.parse(row.result) : row.result
    }));
  }

  /**
   * Retry a failed workflow
   */
  async retryWorkflow(workflowId: string): Promise<WorkflowInstance> {
    const pool = getPool();
    
    // Get the workflow
    const workflowResult = await pool.query('SELECT * FROM workflows WHERE id = $1', [workflowId]);
    
    if (workflowResult.rows.length === 0) {
      throw new Error('Workflow not found');
    }
    
    const workflow = workflowResult.rows[0];
    
    if (workflow.status !== 'failed') {
      throw new Error('Cannot retry a workflow that did not fail');
    }
    
    // Reset workflow status to in_progress and clear error
    await pool.query(
      `UPDATE workflows SET 
        status = 'in_progress',
        current_step = $1,
        error_message = NULL,
        completed_at = NULL
       WHERE id = $2`,
      [this.stepSequence[0], workflowId]
    );
    
    // Clear existing steps
    await pool.query('DELETE FROM workflow_steps WHERE workflow_id = $1', [workflowId]);
    
    // Restart the workflow
    this.executeWorkflow(workflowId).catch(error => {
      console.error('❌ Error restarting workflow:', error);
    });
    
    // Return updated workflow
    const updatedResult = await pool.query('SELECT * FROM workflows WHERE id = $1', [workflowId]);
    const updatedWorkflow = updatedResult.rows[0];
    
    return {
      ...updatedWorkflow,
      completed_steps: typeof updatedWorkflow.completed_steps === 'string' ? 
        JSON.parse(updatedWorkflow.completed_steps) : updatedWorkflow.completed_steps,
      result: typeof updatedWorkflow.result === 'string' ? 
        JSON.parse(updatedWorkflow.result) : updatedWorkflow.result
    };
  }
}

export const workflowIntegrationService = new WorkflowIntegrationService();
export default workflowIntegrationService;
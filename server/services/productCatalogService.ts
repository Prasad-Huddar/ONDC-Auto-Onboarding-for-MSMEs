import { getPool } from '../db.js';
import { v4 as uuidv4 } from 'uuid';
import { unifiedAIService } from './unifiedAIService.js';
import multer from 'multer';

// Auto-create products table if it doesn't exist
async function ensureProductsTable() {
  const pool = getPool();
  if (!pool) return;
  
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS products (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id VARCHAR(255) NOT NULL,
        name VARCHAR(500) NOT NULL,
        description TEXT,
        category VARCHAR(255),
        subcategory VARCHAR(255),
        taxonomy_code VARCHAR(100),
        price DECIMAL(10, 2) NOT NULL DEFAULT 0,
        mrp DECIMAL(10, 2),
        currency VARCHAR(10) DEFAULT 'INR',
        sku VARCHAR(100),
        hsn VARCHAR(20),
        weight DECIMAL(10, 3),
        dimensions JSONB,
        images JSONB,
        tags JSONB,
        in_stock BOOLEAN DEFAULT true,
        stock_quantity INTEGER DEFAULT 0,
        rating DECIMAL(3, 2),
        ondc_compliant BOOLEAN DEFAULT false,
        fulfillment_type VARCHAR(50) DEFAULT 'Delivery',
        country_of_origin VARCHAR(50) DEFAULT 'INDIA',
        metadata JSONB,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      )
    `);
    
    // Create indexes if not exist
    await pool.query(`CREATE INDEX IF NOT EXISTS idx_products_user_id ON products(user_id)`);
    await pool.query(`CREATE INDEX IF NOT EXISTS idx_products_category ON products(category)`);
    
    console.log('✅ Products table ensured');
  } catch (error) {
    console.warn('⚠️ Could not create products table:', error);
  }
}

// Initialize table on module load
ensureProductsTable();

interface Product {
  id: string;
  user_id: string;
  name: string;
  description: string;
  category: string;
  subcategory: string;
  price: number;
  mrp: number;
  stock_quantity: number;
  images: string[];
  tags: string[];
  colors: string[];
  specifications: Record<string, any>;
  attributes: string[];
  features: string[];
  keywords: string[];
  cv_analysis: any;
  nlp_analysis: any;
  ai_confidence: number;
  processing_status: string;
  error_message: string | null;
  created_at: Date;
  updated_at: Date;
}

interface ProductImage {
  id: string;
  product_id: string;
  image_url: string;
  image_path: string;
  uploaded_at: Date;
}

class ProductCatalogService {
  private unifiedAIService = unifiedAIService;

  /**
   * Create a new product with AI-powered analysis
   */
  async createProduct(
    userId: string,
    productData: Partial<Product>,
    imageFiles?: any[]
  ): Promise<Product> {
    const pool = getPool();
    const productId = uuidv4();
    
    try {
      // Process images if provided
      const imageUrls: string[] = [];
      if (imageFiles && imageFiles.length > 0) {
        for (const file of imageFiles) {
          // In a real implementation, you'd upload to cloud storage
          // For now, we'll simulate storing image URLs
          imageUrls.push(`/uploads/products/${productId}/${file.filename}`);
        }
      }

      // Perform AI analysis on product data
      const aiAnalysis = await this.performAIAnalysis(productData, imageUrls);

      // Prepare product record
      const product: Product = {
        id: productId,
        user_id: userId,
        name: productData.name || '',
        description: productData.description || '',
        category: aiAnalysis.category || productData.category || 'General',
        subcategory: aiAnalysis.subcategory || productData.subcategory || 'General',
        price: productData.price || 0,
        mrp: productData.mrp || productData.price || 0,
        stock_quantity: productData.stock_quantity || 0,
        images: imageUrls,
        tags: aiAnalysis.tags || productData.tags || [],
        colors: aiAnalysis.colors || productData.colors || [],
        specifications: aiAnalysis.specifications || productData.specifications || {},
        attributes: aiAnalysis.attributes || productData.attributes || [],
        features: aiAnalysis.features || productData.features || [],
        keywords: aiAnalysis.keywords || productData.keywords || [],
        cv_analysis: aiAnalysis.cv_analysis,
        nlp_analysis: aiAnalysis.nlp_analysis,
        ai_confidence: aiAnalysis.ai_confidence || 0.8,
        processing_status: 'completed',
        error_message: null,
        created_at: new Date(),
        updated_at: new Date()
      };

      // Insert product into database
      await pool.query(
        `INSERT INTO products (
          id, user_id, name, description, category, subcategory, price, mrp,
          stock_quantity, images, tags, colors, specifications, attributes, features, keywords,
          cv_analysis, nlp_analysis, ai_confidence, processing_status, error_message, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23)
        `,
        [
          product.id,
          product.user_id,
          product.name,
          product.description,
          product.category,
          product.subcategory,
          product.price,
          product.mrp,
          product.stock_quantity,
          JSON.stringify(product.images),
          JSON.stringify(product.tags),
          JSON.stringify(product.colors),
          JSON.stringify(product.specifications),
          JSON.stringify(product.attributes),
          JSON.stringify(product.features),
          JSON.stringify(product.keywords),
          JSON.stringify(product.cv_analysis),
          JSON.stringify(product.nlp_analysis),
          product.ai_confidence,
          product.processing_status,
          product.error_message,
          product.created_at,
          product.updated_at
        ]
      );

      console.log(`✅ Product created: ${product.name} (${product.id})`);
      return product;
    } catch (error: any) {
      console.error('❌ Error creating product:', error);
      
      // Insert product with error status
      const product: Product = {
        id: productId,
        user_id: userId,
        name: productData.name || '',
        description: productData.description || '',
        category: productData.category || 'General',
        subcategory: productData.subcategory || 'General',
        price: productData.price || 0,
        mrp: productData.mrp || productData.price || 0,
        stock_quantity: productData.stock_quantity || 0,
        images: [],
        tags: productData.tags || [],
        colors: productData.colors || [],
        specifications: productData.specifications || {},
        attributes: productData.attributes || [],
        features: productData.features || [],
        keywords: productData.keywords || [],
        cv_analysis: null,
        nlp_analysis: null,
        ai_confidence: 0,
        processing_status: 'error',
        error_message: error.message || 'Unknown error',
        created_at: new Date(),
        updated_at: new Date()
      };

      await pool.query(
        `INSERT INTO products (
          id, user_id, name, description, category, subcategory, price, mrp,
          stock_quantity, images, tags, colors, specifications, attributes, features, keywords,
          cv_analysis, nlp_analysis, ai_confidence, processing_status, error_message, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23)
        `,
        [
          product.id,
          product.user_id,
          product.name,
          product.description,
          product.category,
          product.subcategory,
          product.price,
          product.mrp,
          product.stock_quantity,
          JSON.stringify(product.images),
          JSON.stringify(product.tags),
          JSON.stringify(product.colors),
          JSON.stringify(product.specifications),
          JSON.stringify(product.attributes),
          JSON.stringify(product.features),
          JSON.stringify(product.keywords),
          JSON.stringify(product.cv_analysis),
          JSON.stringify(product.nlp_analysis),
          product.ai_confidence,
          product.processing_status,
          product.error_message,
          product.created_at,
          product.updated_at
        ]
      );

      throw error;
    }
  }

  /**
   * Perform AI analysis on product data
   */
  private async performAIAnalysis(productData: Partial<Product>, imageUrls: string[]) {
    try {
      // Analyze product with unified AI service
      let aiAnalysis: any = null;
      if (imageUrls.length > 0) {
        const imageBuffer = Buffer.from(imageUrls[0]); // This is a placeholder - in real implementation you'd fetch the actual image
        aiAnalysis = await this.unifiedAIService.processProductCatalog(
          imageBuffer,
          productData.name || 'Product',
          productData.description || ''
        );
      }

      // If no image analysis or failed, use text-only analysis
      if (!aiAnalysis || !aiAnalysis.success) {
        // Use NLP service directly for text analysis
        const nlpResult = await this.unifiedAIService['huggingfaceNLPService']?.generateProductDescription(
          productData.name || 'Product',
          [],
          [],
          [],
          'General'
        );
        
        aiAnalysis = {
          success: !!nlpResult?.success,
          data: {
            title: productData.name || 'Product',
            description: productData.description || '',
            category: 'General',
            subcategory: 'General',
            attributes: [],
            colors: [],
            features: [],
            specifications: {},
            keywords: [],
            detectedObjects: [],
            confidence: 0.5
          }
        };
      }

      const analysisData = aiAnalysis.data as any;

      return {
        category: analysisData?.category || productData.category || 'General',
        subcategory: analysisData?.subcategory || productData.subcategory || 'General',
        tags: analysisData?.keywords || productData.tags || [],
        colors: analysisData?.colors || productData.colors || [],
        specifications: analysisData?.specifications || productData.specifications || {},
        attributes: analysisData?.attributes || productData.attributes || [],
        features: analysisData?.features || productData.features || [],
        keywords: analysisData?.keywords || productData.keywords || [],
        cv_analysis: analysisData?.detectedObjects || null,
        nlp_analysis: analysisData?.description ? { description: analysisData.description } : null,
        ai_confidence: analysisData?.confidence || 0.5
      };
    } catch (error) {
      console.error('⚠️ AI analysis failed:', error);
      return {
        category: productData.category || 'General',
        subcategory: productData.subcategory || 'General',
        tags: productData.tags || [],
        colors: productData.colors || [],
        specifications: productData.specifications || {},
        attributes: productData.attributes || [],
        features: productData.features || [],
        keywords: productData.keywords || [],
        cv_analysis: null,
        nlp_analysis: null,
        ai_confidence: 0.5
      };
    }
  }

  /**
   * Get products for a user
   */
  async getUserProducts(userId: string, limit: number = 50, offset: number = 0): Promise<Product[]> {
    const pool = getPool();
    
    const result = await pool.query(
      `SELECT * FROM products WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2 OFFSET $3`,
      [userId, limit, offset]
    );
    
    return result.rows.map(row => ({
      ...row,
      images: typeof row.images === 'string' ? JSON.parse(row.images) : row.images,
      tags: typeof row.tags === 'string' ? JSON.parse(row.tags) : row.tags,
      colors: typeof row.colors === 'string' ? JSON.parse(row.colors) : row.colors,
      specifications: typeof row.specifications === 'string' ? JSON.parse(row.specifications) : row.specifications,
      attributes: typeof row.attributes === 'string' ? JSON.parse(row.attributes) : row.attributes,
      features: typeof row.features === 'string' ? JSON.parse(row.features) : row.features,
      keywords: typeof row.keywords === 'string' ? JSON.parse(row.keywords) : row.keywords,
      cv_analysis: typeof row.cv_analysis === 'string' ? JSON.parse(row.cv_analysis) : row.cv_analysis,
      nlp_analysis: typeof row.nlp_analysis === 'string' ? JSON.parse(row.nlp_analysis) : row.nlp_analysis
    }));
  }

  /**
   * Get a specific product by ID
   */
  async getProductById(productId: string): Promise<Product | null> {
    const pool = getPool();
    
    const result = await pool.query('SELECT * FROM products WHERE id = $1', [productId]);
    
    if (result.rows.length === 0) {
      return null;
    }
    
    const row = result.rows[0];
    return {
      ...row,
      images: typeof row.images === 'string' ? JSON.parse(row.images) : row.images,
      tags: typeof row.tags === 'string' ? JSON.parse(row.tags) : row.tags,
      colors: typeof row.colors === 'string' ? JSON.parse(row.colors) : row.colors,
      specifications: typeof row.specifications === 'string' ? JSON.parse(row.specifications) : row.specifications,
      attributes: typeof row.attributes === 'string' ? JSON.parse(row.attributes) : row.attributes,
      features: typeof row.features === 'string' ? JSON.parse(row.features) : row.features,
      keywords: typeof row.keywords === 'string' ? JSON.parse(row.keywords) : row.keywords,
      cv_analysis: typeof row.cv_analysis === 'string' ? JSON.parse(row.cv_analysis) : row.cv_analysis,
      nlp_analysis: typeof row.nlp_analysis === 'string' ? JSON.parse(row.nlp_analysis) : row.nlp_analysis
    };
  }

  /**
   * Update a product
   */
  async updateProduct(productId: string, productData: Partial<Product>): Promise<boolean> {
    const pool = getPool();
    
    // Build dynamic update query
    const updateFields: string[] = [];
    const values: any[] = [];
    let paramIndex = 2; // Start from $2 since $1 is productId
    
    for (const [key, value] of Object.entries(productData)) {
      if (['id', 'user_id', 'created_at', 'updated_at'].includes(key)) continue;
      
      if (['images', 'tags', 'colors', 'specifications', 'attributes', 'features', 'keywords', 'cv_analysis', 'nlp_analysis'].includes(key)) {
        // These fields need JSON conversion
        updateFields.push(`${key} = $${paramIndex}`);
        values.push(JSON.stringify(value));
      } else {
        updateFields.push(`${key} = $${paramIndex}`);
        values.push(value);
      }
      paramIndex++;
    }
    
    if (updateFields.length === 0) {
      return false;
    }
    
    updateFields.push('updated_at = NOW()');
    
    const query = `UPDATE products SET ${updateFields.join(', ')} WHERE id = $1`;
    values.unshift(productId); // Add productId as first parameter
    
    const result = await pool.query(query, values);
    return result.rowCount !== null && result.rowCount > 0;
  }

  /**
   * Delete a product
   */
  async deleteProduct(productId: string): Promise<boolean> {
    const pool = getPool();
    
    const result = await pool.query('DELETE FROM products WHERE id = $1', [productId]);
    return result.rowCount !== null && result.rowCount > 0;
  }

  /**
   * Bulk create products
   */
  async bulkCreateProducts(userId: string, productsData: Partial<Product>[]): Promise<Product[]> {
    const createdProducts: Product[] = [];
    
    for (const productData of productsData) {
      try {
        const product = await this.createProduct(userId, productData);
        createdProducts.push(product);
      } catch (error) {
        console.error('❌ Error creating product:', error);
        // Continue with other products
      }
    }
    
    return createdProducts;
  }
}

export const productCatalogService = new ProductCatalogService();
export default productCatalogService;
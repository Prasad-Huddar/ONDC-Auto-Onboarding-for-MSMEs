import { RequestHandler } from "express";
import multer from "multer";
import productCatalogService from "../services/productCatalogService.js";
import { getPool } from "../db.js";

// Extend Request to include userId
declare global {
  namespace Express {
    interface Request {
      userId?: string;
    }
  }
}

// Set up multer for file uploads
const storage = multer.memoryStorage();
const upload = multer({
  storage: storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
  fileFilter: (req, file, cb) => {
    // Accept images and PDFs
    if (file.mimetype.startsWith('image/') || file.mimetype === 'application/pdf') {
      cb(null, true);
    } else {
      cb(new Error('Only image and PDF files are allowed'));
    }
  }
});

/**
 * Create a new product with AI-powered analysis
 */
export const createProduct: RequestHandler = async (req, res) => {
  try {
    const userId = (req.headers['x-user-id'] as string) || "anonymous";
    const { name, description, price, mrp, stock_quantity, category, subcategory } = req.body;

    // Handle file uploads if present
    let imageFiles: any[] = [];
    if (req.files) {
      imageFiles = Array.isArray(req.files) ? req.files : [req.files];
    } else if (req.file) {
      imageFiles = [req.file];
    }

    // Validate required fields
    if (!name || !price) {
      return res.status(400).json({
        success: false,
        error: "Product name and price are required"
      });
    }

    // Prepare product data
    const productData = {
      name,
      description: description || '',
      price: parseFloat(price),
      mrp: mrp ? parseFloat(mrp) : parseFloat(price),
      stock_quantity: stock_quantity ? parseInt(stock_quantity) : 0,
      category: category || 'General',
      subcategory: subcategory || 'General'
    };

    // Create product with AI analysis
    const product = await productCatalogService.createProduct(
      userId,
      productData,
      imageFiles
    );

    res.json({
      success: true,
      product,
      message: "Product created successfully with AI analysis"
    });

  } catch (error: any) {
    console.error("Error creating product:", error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
};

/**
 * Get user's products
 */
export const getUserProducts: RequestHandler = async (req, res) => {
  try {
    const userId = (req.headers['x-user-id'] as string) || "anonymous";
    const limit = parseInt(req.query.limit as string) || 50;
    const offset = parseInt(req.query.offset as string) || 0;

    const products = await productCatalogService.getUserProducts(userId, limit, offset);

    res.json({
      success: true,
      products,
      count: products.length
    });

  } catch (error: any) {
    console.error("Error getting user products:", error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
};

/**
 * Get a specific product by ID
 */
export const getProductById: RequestHandler = async (req, res) => {
  try {
    const productId = req.params.id;

    const product = await productCatalogService.getProductById(productId);

    if (!product) {
      return res.status(404).json({
        success: false,
        error: "Product not found"
      });
    }

    res.json({
      success: true,
      product
    });

  } catch (error: any) {
    console.error("Error getting product by ID:", error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
};

/**
 * Update a product
 */
export const updateProduct: RequestHandler = async (req, res) => {
  try {
    const productId = req.params.id;
    const { name, description, price, mrp, stock_quantity, category, subcategory } = req.body;

    const productData = {
      ...(name && { name }),
      ...(description && { description }),
      ...(price && { price: parseFloat(price) }),
      ...(mrp && { mrp: parseFloat(mrp) }),
      ...(stock_quantity && { stock_quantity: parseInt(stock_quantity) }),
      ...(category && { category }),
      ...(subcategory && { subcategory })
    };

    const success = await productCatalogService.updateProduct(productId, productData);

    if (success) {
      res.json({
        success: true,
        message: "Product updated successfully"
      });
    } else {
      res.status(404).json({
        success: false,
        error: "Product not found or no changes made"
      });
    }

  } catch (error: any) {
    console.error("Error updating product:", error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
};

/**
 * Delete a product
 */
export const deleteProduct: RequestHandler = async (req, res) => {
  try {
    const productId = req.params.id;

    const success = await productCatalogService.deleteProduct(productId);

    if (success) {
      res.json({
        success: true,
        message: "Product deleted successfully"
      });
    } else {
      res.status(404).json({
        success: false,
        error: "Product not found"
      });
    }

  } catch (error: any) {
    console.error("Error deleting product:", error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
};

/**
 * Bulk create products
 */
export const bulkCreateProducts: RequestHandler = async (req, res) => {
  try {
    const userId = (req.headers['x-user-id'] as string) || "anonymous";
    const productsData = req.body.products;

    if (!Array.isArray(productsData)) {
      return res.status(400).json({
        success: false,
        error: "Products must be an array"
      });
    }

    const createdProducts = await productCatalogService.bulkCreateProducts(userId, productsData);

    res.json({
      success: true,
      products: createdProducts,
      count: createdProducts.length,
      message: `${createdProducts.length} products created successfully`
    });

  } catch (error: any) {
    console.error("Error bulk creating products:", error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
};

/**
 * Get product catalog statistics
 */
export const getProductStats: RequestHandler = async (req, res) => {
  try {
    const userId = (req.headers['x-user-id'] as string) || "anonymous";
    const pool = getPool();

    const result = await pool.query(`
      SELECT 
        COUNT(*) as total_products,
        SUM(stock_quantity) as total_stock,
        AVG(price) as average_price,
        COUNT(DISTINCT category) as unique_categories
      FROM products 
      WHERE user_id = $1
    `, [userId]);

    const stats = result.rows[0];

    res.json({
      success: true,
      stats: {
        totalProducts: parseInt(stats.total_products) || 0,
        totalStock: parseInt(stats.total_stock) || 0,
        averagePrice: parseFloat(stats.average_price) || 0,
        uniqueCategories: parseInt(stats.unique_categories) || 0
      }
    });

  } catch (error: any) {
    console.error("Error getting product stats:", error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
};
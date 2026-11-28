import { RequestHandler } from "express";
import { getPool } from "../db.js";
import { v4 as uuidv4 } from "uuid";
import multer from "multer";
import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";

import sharp from "sharp";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PRODUCT_UPLOADS_DIR = path.resolve(__dirname, "../../uploads/products");

async function saveProductImage(buffer: Buffer, originalName: string): Promise<string> {
  try {
    await fs.mkdir(PRODUCT_UPLOADS_DIR, { recursive: true });
    const ext = path.extname(originalName || "").toLowerCase() || ".jpg";
    const safeExt = [".jpg", ".jpeg", ".png", ".webp"].includes(ext) ? ext : ".jpg";
    const filename = `${uuidv4()}${safeExt}`;
    await fs.writeFile(path.join(PRODUCT_UPLOADS_DIR, filename), buffer);

    // On ephemeral cloud containers (Render/Heroku), persist compressed thumbnail data URL in DB
    if (process.env.RENDER || process.env.NODE_ENV === "production") {
      const thumb = await sharp(buffer)
        .rotate()
        .resize({ width: 640, height: 640, fit: "inside", withoutEnlargement: true })
        .jpeg({ quality: 80 })
        .toBuffer();
      return `data:image/jpeg;base64,${thumb.toString("base64")}`;
    }

    return `/uploads/products/${filename}`;
  } catch {
    const thumb = await sharp(buffer)
      .rotate()
      .resize({ width: 640, height: 640, fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 80 })
      .toBuffer();
    return `data:image/jpeg;base64,${thumb.toString("base64")}`;
  }
}

declare global {
  namespace Express {
    interface Request {
      userId?: string;
      files?: any;
    }
  }
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 50 },
});

function formatProductRow(row: any) {
  const metadata = typeof row.metadata === "string" ? JSON.parse(row.metadata || "{}") : (row.metadata || {});
  return {
    ...row,
    dimensions: typeof row.dimensions === "string" ? JSON.parse(row.dimensions) : row.dimensions,
    images: typeof row.images === "string" ? JSON.parse(row.images) : row.images,
    tags: typeof row.tags === "string" ? JSON.parse(row.tags) : row.tags,
    metadata,
    attributes: metadata.attributes || row.attributes || {},
    confidence: metadata.ai_analysis?.confidence ?? row.confidence,
    detections: metadata.ai_analysis?.detections || [],
    imageSize: metadata.ai_analysis?.imageSize,
    inStock: row.in_stock,
    stockQuantity: row.stock_quantity,
    ondcCompliant: row.ondc_compliant,
    taxonomyCode: row.taxonomy_code,
  };
}

export const listProducts: RequestHandler = async (req, res) => {
  try {
    const pool = getPool();
    if (!pool) {
      return res.status(503).json({ error: "Database not available. Running in offline mode.", mockData: [] });
    }
    const userId = (req.headers['x-user-id'] as string) || "anonymous";

    const result = await pool.query(
      `SELECT
        id, name, description, category, subcategory, taxonomy_code, price, mrp, currency,
        sku, hsn, weight, dimensions, images, tags, in_stock, stock_quantity,
        rating, ondc_compliant, fulfillment_type, country_of_origin, metadata, created_at, updated_at
       FROM products
       WHERE user_id = $1
       ORDER BY created_at DESC`,
      [userId]
    );

    res.json(result.rows.map(formatProductRow));
  } catch (error: any) {
    console.error("Error listing products:", error);
    res.status(500).json({ error: error.message });
  }
};

export const getProduct: RequestHandler = async (req, res) => {
  try {
    const pool = getPool();
    if (!pool) {
      return res.status(503).json({ error: "Database not available. Running in offline mode." });
    }
    const { id } = req.params;
    const userId = (req.headers['x-user-id'] as string) || "anonymous";

    const result = await pool.query(
      `SELECT
        id, name, description, category, subcategory, taxonomy_code, price, mrp, currency,
        sku, hsn, weight, dimensions, images, tags, in_stock, stock_quantity,
        rating, ondc_compliant, fulfillment_type, country_of_origin, metadata, created_at, updated_at
       FROM products WHERE id = $1 AND user_id = $2`,
      [id, userId]
    );

    if (result.rows.length === 0) {
      res.status(404).json({ error: "Product not found" });
      return;
    }

    res.json(formatProductRow(result.rows[0]));
  } catch (error: any) {
    console.error("Error getting product:", error);
    res.status(500).json({ error: error.message });
  }
};

export const createProduct: RequestHandler = async (req, res) => {
  try {
    const pool = getPool();
    if (!pool) {
      return res.status(503).json({ error: "Database not available. Running in offline mode." });
    }
    const userId = (req.headers['x-user-id'] as string) || "anonymous";
    const {
      name, description, category, subcategory, taxonomyCode, price, mrp,
      sku, hsn, weight, dimensions, images, tags, inStock, stockQuantity, rating, ondcCompliant,
    } = req.body;

    const productId = uuidv4();

    await pool.query(
      `INSERT INTO products (
        id, user_id, name, description, category, subcategory, taxonomy_code, price, mrp, currency,
        sku, hsn, weight, dimensions, images, tags, in_stock, stock_quantity,
        rating, ondc_compliant, metadata
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21)`,
      [
        productId, userId, name, description, category, subcategory, taxonomyCode || 'nic2004:52110',
        price, mrp, "INR", sku, hsn, weight,
        JSON.stringify(dimensions || {}),
        JSON.stringify(images || []),
        JSON.stringify(tags || []),
        inStock ?? true,
        stockQuantity ?? 0,
        rating,
        ondcCompliant ?? false,
        JSON.stringify({}),
      ]
    );

    res.status(201).json({ id: productId, message: "Product created successfully" });
  } catch (error: any) {
    console.error("Error creating product:", error);
    res.status(500).json({ error: error.message });
  }
};

export const updateProduct: RequestHandler = async (req, res) => {
  try {
    const pool = getPool();
    if (!pool) {
      return res.status(503).json({ error: "Database not available. Running in offline mode." });
    }
    const { id } = req.params;
    const userId = (req.headers['x-user-id'] as string) || "anonymous";
    const updates = req.body;

    const fields: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    const allowedFields = [
      "name", "description", "category", "subcategory", "taxonomy_code",
      "price", "mrp", "sku", "hsn", "weight", "dimensions", "images",
      "tags", "in_stock", "stock_quantity", "rating", "ondc_compliant",
    ];

    for (const [key, value] of Object.entries(updates)) {
      const dbKey = key === "inStock" ? "in_stock"
        : key === "stockQuantity" ? "stock_quantity"
        : key === "ondcCompliant" ? "ondc_compliant"
        : key === "taxonomyCode" ? "taxonomy_code"
        : key;

      if (allowedFields.includes(dbKey)) {
        if (["dimensions", "images", "tags"].includes(dbKey)) {
          fields.push(`${dbKey} = $${paramIndex}`);
          values.push(JSON.stringify(value));
        } else {
          fields.push(`${dbKey} = $${paramIndex}`);
          values.push(value);
        }
        paramIndex++;
      }
    }

    if (updates.attributes) {
      fields.push(`metadata = COALESCE(metadata, '{}'::jsonb) || $${paramIndex}::jsonb`);
      values.push(JSON.stringify({ attributes: updates.attributes }));
      paramIndex++;
    }

    if (fields.length === 0) {
      res.status(400).json({ error: "No valid fields to update" });
      return;
    }

    fields.push(`updated_at = CURRENT_TIMESTAMP`);
    values.push(id, userId);

    await pool.query(
      `UPDATE products SET ${fields.join(", ")} WHERE id = $${paramIndex} AND user_id = $${paramIndex + 1}`,
      values
    );

    res.json({ message: "Product updated successfully" });
  } catch (error: any) {
    console.error("Error updating product:", error);
    res.status(500).json({ error: error.message });
  }
};

export const deleteProduct: RequestHandler = async (req, res) => {
  try {
    const pool = getPool();
    if (!pool) {
      return res.status(503).json({ error: "Database not available. Running in offline mode." });
    }
    const { id } = req.params;
    const userId = (req.headers['x-user-id'] as string) || "anonymous";

    await pool.query(`DELETE FROM products WHERE id = $1 AND user_id = $2`, [id, userId]);
    res.json({ message: "Product deleted successfully" });
  } catch (error: any) {
    console.error("Error deleting product:", error);
    res.status(500).json({ error: error.message });
  }
};

export const clearProducts: RequestHandler = async (req, res) => {
  try {
    const pool = getPool();
    if (!pool) {
      return res.status(503).json({ error: "Database not available. Running in offline mode." });
    }
    const userId = (req.headers['x-user-id'] as string) || "anonymous";

    const result = await pool.query(`DELETE FROM products WHERE user_id = $1 RETURNING id`, [userId]);
    const deletedCount = result.rowCount || 0;

    res.json({ message: `Cleared ${deletedCount} products`, deletedCount });
  } catch (error: any) {
    console.error("Error clearing products:", error);
    res.status(500).json({ error: error.message });
  }
};

interface ExtractedProduct {
  name: string;
  attributes: string;
  price: number;
  color?: string;
  size?: string;
  brand?: string;
  quantity?: number;
  unit?: string;
}

function advancedParseProductLine(line: string): ExtractedProduct | null {
  if (!line || line.trim().length === 0) return null;

  const cleanLine = line.trim();
  let price = 0;
  let name = '';
  let attributes = '';
  let color = '';
  let brand = '';
  let size = '';
  let quantity = 1;
  let unit = 'piece';

  const rsPattern = /[Rr][Ss]\.?\s*(\d+(?:,\d{3})*(?:\.\d{2})?)/;
  const rupeeSymbolPattern = /₹\s*(\d+(?:,\d{3})*(?:\.\d{2})?)/;
  const inrPattern = /[Ii][Nn][Rr]\s*(\d+(?:,\d{3})*(?:\.\d{2})?)/;
  const priceWordPattern = /[Pp]rice[:\s]*(\d+(?:,\d{3})*(?:\.\d{2})?)/;
  const dashNumberPattern = /[\-\u2013]\s*(\d+(?:,\d{3})*(?:\.\d{2})?)\s*$/;
  const endNumberPattern = /[\-\u2013\/\|]\s*(\d{2,})\s*$/;

  const priceMatch = cleanLine.match(rsPattern) ||
    cleanLine.match(rupeeSymbolPattern) ||
    cleanLine.match(inrPattern) ||
    cleanLine.match(priceWordPattern) ||
    cleanLine.match(dashNumberPattern) ||
    cleanLine.match(endNumberPattern);

  if (priceMatch) {
    price = parseFloat(priceMatch[1].replace(/,/g, ''));
  }

  const withoutPrice = cleanLine
    .replace(/[\-\u2013\s]*[Rr][Ss]\.?\s*\d+(?:,\d{3})*(?:\.\d{2})?/g, '')
    .replace(/[\-\u2013\s]*₹\s*\d+(?:,\d{3})*(?:\.\d{2})?/g, '')
    .replace(/[\-\u2013\s]*[Ii][Nn][Rr]\s*\d+(?:,\d{3})*(?:\.\d{2})?/g, '')
    .replace(/[\-\u2013\s]*[Pp]rice[:\s]*\d+(?:,\d{3})*(?:\.\d{2})?/g, '')
    .replace(/[\-\u2013]\s*\d+(?:,\d{3})*(?:\.\d{2})?\s*$/g, '')
    .trim();

  const colorPatterns = [
    /\b(red|blue|green|yellow|black|white|pink|purple|orange|brown|grey|gray|silver|gold|navy|maroon|beige|cream|teal|cyan|magenta)\s*(?:color|colou?r)?\b/i,
    /\b(?:color|colour)[:\s]*(\w+)\b/i
  ];
  for (const pattern of colorPatterns) {
    const m = withoutPrice.match(pattern);
    if (m) {
      color = m[1].charAt(0).toUpperCase() + m[1].slice(1).toLowerCase();
      break;
    }
  }

  const sizePatterns = [
    /\b(XS|S|M|L|XL|XXL|XXXL|small|medium|large|extra\s*large)\b/i,
    /\b(\d+(?:\.\d+)?\s*(?:ml|L|kg|g|cm|mm|inch|inches|oz))\b/i,
    /\bsize[:\s]*(\w+)\b/i
  ];
  for (const pattern of sizePatterns) {
    const m = withoutPrice.match(pattern);
    if (m) {
      size = m[1].toUpperCase();
      break;
    }
  }

  const knownBrands = ['hp', 'dell', 'samsung', 'apple', 'iphone', 'sony', 'lg', 'nike', 'adidas', 'puma', 'dsc', 'sg', 'mrf', 'ss', 'reebok', 'levis', 'zara', 'h&m', 'boat', 'jbl', 'bata', 'woodland'];
  const brandMatch = withoutPrice.toLowerCase().match(new RegExp(`\\b(${knownBrands.join('|')})\\b`, 'i'));
  if (brandMatch) {
    brand = brandMatch[1].toUpperCase();
  }

  const qtyMatch = withoutPrice.match(/\b(\d+)\s*(pcs?|pieces?|units?|items?|pack|set)\b/i);
  if (qtyMatch) {
    quantity = parseInt(qtyMatch[1]);
    unit = qtyMatch[2].toLowerCase();
  }

  const parts = withoutPrice.split(/[\-\u2013\|,\/]/).map(p => p.trim()).filter(p => p.length > 0);
  if (parts.length > 0) {
    name = parts[0]
      .replace(new RegExp(`\\b(${[color, brand, size].filter(Boolean).join('|') || '__none__' })\\b`, 'gi'), '')
      .replace(/\s+/g, ' ')
      .trim();
    attributes = parts.slice(1).filter(p => !p.match(/^\d+$/)).join(' ').trim();
  }

  if (!name && withoutPrice) {
    name = withoutPrice.split(/[\-\u2013\|,\/]/)[0].trim();
  }

  if (!name) return null;

  return {
    name: name.charAt(0).toUpperCase() + name.slice(1),
    attributes,
    price,
    color: color || undefined,
    size: size || undefined,
    brand: brand || undefined,
    quantity,
    unit,
  };
}

const categoryKeywords: Record<string, string[]> = {
  'Books & Media': ['book', 'novel', 'textbook', 'magazine', 'cd', 'dvd', 'literature', 'fiction', 'notebook', 'diary', 'journal', 'pen', 'pencil', 'stationery', 'paper'],
  'Food & Beverages': ['burger', 'pizza', 'food', 'drink', 'snack', 'beverage', 'coffee', 'tea', 'veg', 'non-veg', 'paneer', 'chicken', 'biryani', 'rice', 'noodles', 'pasta', 'sandwich', 'cake', 'ice cream', 'icecream', 'juice', 'water', 'soda', 'chips', 'chocolate', 'biscuit', 'cookie', 'bread', 'milk', 'egg', 'fruit', 'vegetable', 'grocery', 'spice', 'oil', 'flour', 'sugar', 'salt', 'dessert', 'sweet', 'candy'],
  'Health & Personal Care': ['medicine', 'cream', 'lotion', 'shampoo', 'soap', 'comb', 'brush', 'health', 'care', 'beauty', 'hair', 'skin', 'face', 'toothpaste', 'toothbrush', 'sanitizer', 'mask', 'vitamin', 'tablet', 'capsule', 'perfume', 'deodorant', 'makeup', 'lipstick', 'skincare'],
  'Fashion & Lifestyle': ['shirt', 't-shirt', 'tshirt', 't shirt', 'pants', 'dress', 'shoes', 'sneaker', 'watch', 'bag', 'clothes', 'wear', 'fashion', 'accessory', 'jeans', 'jacket', 'coat', 'sweater', 'hoodie', 'socks', 'belt', 'wallet', 'purse', 'handbag', 'saree', 'kurta', 'salwar', 'cap', 'hat', 'scarf', 'ring', 'necklace', 'bracelet', 'earring', 'jewellery', 'sunglasses', 'footwear', 'sandal', 'slipper', 'boot', 'jersey', 'backpack'],
  'Electronics & Appliances': ['phone', 'iphone', 'smartphone', 'laptop', 'computer', 'tv', 'mobile', 'tablet', 'camera', 'headphones', 'earbuds', 'speaker', 'hp', 'dell', 'samsung', 'apple', 'charger', 'cable', 'earphones', 'mouse', 'keyboard', 'monitor', 'printer', 'router', 'fan', 'ac', 'refrigerator', 'washing machine', 'microwave', 'oven', 'mixer', 'grinder', 'iron', 'kettle', 'vacuum', 'remote', 'usb'],
  'Sports & Fitness': ['bat', 'ball', 'badminton', 'cricket', 'sports', 'fitness', 'gym', 'exercise', 'racket', 'tennis', 'football', 'basketball', 'volleyball', 'hockey', 'yoga', 'mat', 'dumbbell', 'weight', 'cycle', 'bicycle', 'skateboard', 'helmet'],
  'Home & Garden': ['furniture', 'table', 'chair', 'lamp', 'garden', 'decor', 'home', 'sofa', 'bed', 'mattress', 'pillow', 'blanket', 'curtain', 'carpet', 'rug', 'vase', 'plant', 'pot', 'mirror', 'clock', 'shelf', 'cabinet', 'kitchen', 'utensil', 'pan', 'spoon', 'fork', 'knife', 'plate', 'bowl', 'cup', 'mug', 'bottle', 'flask', 'jug', 'container'],
  'Toys & Games': ['toy', 'game', 'puzzle', 'doll', 'lego', 'teddy', 'bear', 'robot', 'drone', 'board game', 'plush'],
  'Automotive': ['car', 'bike', 'motorcycle', 'scooter', 'vehicle', 'tire', 'tyre', 'wheel', 'lubricant', 'dash cam'],
  'Office & Business': ['office', 'file', 'folder', 'stapler', 'marker', 'whiteboard', 'projector', 'calculator', 'planner'],
  'Pet Supplies': ['pet', 'dog', 'cat', 'bird', 'fish', 'aquarium', 'leash', 'collar', 'pet food']
};

const ondcTaxonomy: Record<string, string> = {
  'Fashion & Lifestyle': 'nic2004:14101',
  'Electronics & Appliances': 'nic2004:26401',
  'Food & Beverages': 'nic2004:55201',
  'Health & Personal Care': 'nic2004:20221',
  'Home & Garden': 'nic2004:46411',
  'Sports & Fitness': 'nic2004:32301',
  'Automotive': 'nic2004:29301',
  'Books & Media': 'nic2004:58111',
  'Toys & Games': 'nic2004:32401',
  'Office & Business': 'nic2004:52110',
  'Pet Supplies': 'nic2004:47990',
  'General': 'nic2004:52110',
};

const hsnDefaults: Record<string, string> = {
  'Fashion & Lifestyle': '61091000',
  'Electronics & Appliances': '85171300',
  'Food & Beverages': '21069099',
  'Health & Personal Care': '33049990',
  'Home & Garden': '73239390',
  'Sports & Fitness': '95069990',
  'Automotive': '87089900',
  'Books & Media': '49011010',
  'Toys & Games': '95030090',
  'Office & Business': '48201090',
  'Pet Supplies': '23091000',
  'General': '999799',
};

function classifyWithConfidence(name: string, attributes: string): { category: string; confidence: number; matchedKeyword?: string } {
  const searchText = `${name} ${attributes}`.toLowerCase()
    .replace(/ice[- ]?cream/g, 'ice cream')
    .replace(/non[- ]?veg/g, 'non-veg');

  let bestCategory = 'General';
  let bestConfidence = 0;
  let bestKeyword = '';

  for (const [category, keywords] of Object.entries(categoryKeywords)) {
    const sortedKeywords = [...keywords].sort((a, b) => b.length - a.length);
    for (const keyword of sortedKeywords) {
      const kw = keyword.toLowerCase();
      if (searchText.includes(kw)) {
        const confidence = Math.min(0.95, 0.85 + kw.length / 100);
        if (confidence > bestConfidence) {
          bestCategory = category;
          bestConfidence = confidence;
          bestKeyword = keyword;
        }
        break;
      }
    }
  }

  if (bestCategory !== 'General') {
    return { category: bestCategory, confidence: bestConfidence, matchedKeyword: bestKeyword };
  }
  return { category: 'General', confidence: 0.2 };
}

export const generateProducts: RequestHandler = async (req, res) => {
  upload.array("images", 50)(req, res, async (err) => {
    if (err) {
      return res.status(400).json({ success: false, error: err.message });
    }

    try {
      const userId = (req.headers['x-user-id'] as string) || "anonymous";
      const description = req.body.description || "";
      const images = (req.files as any[]) || [];

      if (images.length < 1) {
        return res.status(400).json({
          success: false,
          error: "At least 1 product image is required."
        });
      }

      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.setHeader('Transfer-Encoding', 'chunked');

      const pool = getPool();
      const generatedProducts: any[] = [];

      if (pool) {
        try {
          await pool.query(`DELETE FROM products WHERE user_id = $1`, [userId]);
        } catch (deleteError: any) {
          console.warn('Failed to clear old products:', deleteError.message);
        }
      }

      let parsedItems: any[] = [];
      let isJsonDescription = false;
      try {
        if (description.trim().startsWith('[')) {
          parsedItems = JSON.parse(description);
          isJsonDescription = true;
        }
      } catch {
        // ignore
      }

      const descriptionLines = !isJsonDescription
        ? description.split('\n').filter((line: string) => line.trim().length > 0)
        : [];

      for (let i = 0; i < images.length; i++) {
        const image = images[i];
        const productId = uuidv4();
        const imageName = image.originalname || `product-${i + 1}.jpg`;

        const preAnalyzed = isJsonDescription && parsedItems[i] ? parsedItems[i] : null;
        const savedImageUrl = preAnalyzed?.imageUrl || await saveProductImage(image.buffer, imageName);

        let descLine = descriptionLines[i] || '';
        let parsedProduct: any = null;
        let hasRealDescription = false;

        if (preAnalyzed) {
          parsedProduct = {
            name: preAnalyzed.name || `Product ${i + 1}`,
            attributes: preAnalyzed.other || '',
            price: preAnalyzed.price ? parseFloat(preAnalyzed.price) : 0,
            color: preAnalyzed.color || '',
            brand: preAnalyzed.brand || '',
            size: preAnalyzed.size || '',
          };
          hasRealDescription = true;
          descLine = parsedProduct.name;
        } else if (descLine && descLine.trim().length > 0) {
          parsedProduct = advancedParseProductLine(descLine);
          hasRealDescription = true;
        }

        let productName = `Product ${i + 1}`;
        let productAttributes = '';
        let productPrice = 0;
        let category = 'General';
        let productSubcategory = 'General';
        let productColor = '';
        let productColorHex = '';
        let productColorPalette: any[] = [];
        let productBrand = '';
        let productSize = '';
        let textClassification = classifyWithConfidence(productName, '');
        let productConfidence = 0;
        let visionResult: any = null;
        let visionAISuccess = false;
        let visionTaxonomyCode = '';
        let aiMethod = 'YOLOv11 Vision';

        if (parsedProduct && hasRealDescription) {
          productName = parsedProduct.name;
          productAttributes = parsedProduct.attributes;
          productPrice = parsedProduct.price;
          productColor = parsedProduct.color || '';
          productBrand = parsedProduct.brand || '';
          productSize = parsedProduct.size || '';
          textClassification = classifyWithConfidence(parsedProduct.name, parsedProduct.attributes);
          category = textClassification.category;
          productConfidence = textClassification.confidence;
        }

        // Reuse pre-analyzed YOLOv11 vision metadata if present; otherwise run YOLOv11 now!
        if (preAnalyzed && (preAnalyzed.detections?.length || preAnalyzed.colorPalette?.length || preAnalyzed.taxonomyCode)) {
          visionAISuccess = true;
          visionResult = {
            success: true,
            productName: preAnalyzed.name,
            category: preAnalyzed.category || category,
            subcategory: preAnalyzed.subcategory || 'General',
            taxonomyCode: preAnalyzed.taxonomyCode || '',
            confidence: preAnalyzed.confidence || 0.85,
            dominantColors: preAnalyzed.dominantColors || (preAnalyzed.colorHex ? [preAnalyzed.colorHex] : []),
            colorNames: preAnalyzed.colorNames || (preAnalyzed.color ? [preAnalyzed.color] : []),
            colorPalette: preAnalyzed.colorPalette || [],
            detectedObjects: preAnalyzed.detectedObjects || [],
            detections: preAnalyzed.detections || [],
            imageSize: preAnalyzed.imageSize,
            engines: preAnalyzed.engines || ['yolov11'],
            attributes: {
              color: preAnalyzed.color,
              colorHex: preAnalyzed.colorHex,
              type: preAnalyzed.category,
            },
          };
          aiMethod = `YOLOv11 (${visionResult.engines.join(' + ')})`;
        } else {
          try {
            const { analyzeProductWithVision, processDocumentWithEnhancedOCR } = await import('../services/enhancedAIService.js');
            const vRes = await analyzeProductWithVision(image.buffer, hasRealDescription ? descLine : "");
            visionResult = vRes;
            if (!productBrand && visionResult?.attributes?.brand) {
              productBrand = String(visionResult.attributes.brand);
            }
            if (!productBrand && !visionResult?.engines?.includes('cloud-vision') && (visionResult?.engines?.includes('yolov11') || process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY)) {
              const ocrRes = await processDocumentWithEnhancedOCR(image.buffer, image.mimetype, 'PRODUCT_IMAGE');
              if (ocrRes?.success && ocrRes.rawText) {
                const candidate = extractBrandCandidate(ocrRes.rawText, visionResult.productName || '');
                if (candidate) productBrand = candidate;
              }
            }
            visionAISuccess = !!visionResult.success;
            if (visionResult.engines?.length) {
              aiMethod = visionResult.engines.includes('yolov11')
                ? `YOLOv11 (${visionResult.engines.join(' + ')})`
                : `AI Vision (${visionResult.engines.join(' + ')})`;
            }
          } catch (pyError: any) {
            console.log(`   ⚠️ Vision AI unavailable: ${pyError.message}`);
          }
        }

        let productDescription = productName;

        if (visionAISuccess && visionResult) {
          const visionCat = visionResult.category && visionResult.category !== 'General' ? visionResult.category : '';
          const visionConf = visionResult.confidence || 0;

          if (!hasRealDescription) {
            // Priority: vision product name > detected objects > category-based fallback > filename
            if (visionResult.productName) {
              productName = visionResult.productName;
            } else if (visionResult.detectedObjects?.length) {
              const colorPrefix = visionResult.primaryColor?.name ? `${visionResult.primaryColor.name} ` : '';
              productName = `${colorPrefix}${visionResult.detectedObjects[0]}`.trim();
            } else if (visionResult.attributes?.detection) {
              const colorPrefix = visionResult.primaryColor?.name ? `${visionResult.primaryColor.name} ` : '';
              productName = `${colorPrefix}${visionResult.attributes.detection}`.trim();
            } else if (visionCat && visionCat !== 'General') {
              const colorPrefix = visionResult.primaryColor?.name ? `${visionResult.primaryColor.name} ` : '';
              productName = `${colorPrefix}${visionResult.subcategory || visionCat} Product`.trim();
            }
          } else if (visionResult.productName && productName === `Product ${i + 1}`) {
            // Even with description, prefer vision name over default "Product N"
            productName = visionResult.productName;
          }
          if (visionCat && (!hasRealDescription || category === 'General' || visionConf >= 0.65)) {
            category = visionCat;
            if (visionResult.subcategory) productSubcategory = visionResult.subcategory;
            if (visionResult.taxonomyCode) visionTaxonomyCode = visionResult.taxonomyCode;
          }
          if (!productColor) {
            productColor = visionResult.primaryColor?.name || visionResult.attributes?.color || visionResult.colorNames?.[0] || '';
          }
          productColorHex = visionResult.primaryColor?.hex || visionResult.attributes?.colorHex || visionResult.dominantColors?.[0] || '';
          productColorPalette = visionResult.colorPalette || [];
        } else if (!hasRealDescription) {
          const rawBase = imageName.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
          const isGenericName = /^(images?|img|photo|pic|whatsapp[\s_-]*image|screenshot|download|file|dsc|pxl|cam|scan|untitled)[\s_\-()0-9]*$/i.test(rawBase);
          const colorPrefix = visionResult?.primaryColor?.name ? `${visionResult.primaryColor.name} ` : '';
          productName = isGenericName || !rawBase
            ? `${colorPrefix}Retail Product`.trim()
            : rawBase.charAt(0).toUpperCase() + rawBase.slice(1);
          const fc = classifyWithConfidence(productName, '');
          category = fc.category;
          productConfidence = fc.confidence;
        }

        const finalCorrection = classifyWithConfidence(productName, productAttributes);
        if (finalCorrection.category !== 'General' && (category === 'General' || finalCorrection.confidence >= 0.85)) {
          category = finalCorrection.category;
        }

        const visionConf = visionAISuccess ? (visionResult?.confidence || 0) : 0;
        productConfidence = Math.max(textClassification.confidence, finalCorrection.confidence, visionConf);

        const taxonomyCode = visionTaxonomyCode || ondcTaxonomy[category] || 'nic2004:52110';
        if (!productSubcategory || productSubcategory === 'General') {
          productSubcategory = category;
        }

        if (visionAISuccess && visionResult?.detectedObjects?.length) {
          productDescription = `${productName} (Detected: ${visionResult.detectedObjects.join(', ')})`;
        }
        if (productAttributes) productDescription += ` - ${productAttributes}`;
        if (productColor) productDescription += ` in ${productColor}`;
        if (productBrand) productDescription += ` by ${productBrand}`;
        productDescription += '. High quality product available for ONDC delivery.';

        const attributesObj: Record<string, any> = {
          ...(productAttributes ? { variant: productAttributes } : {}),
          ...(productColor ? { color: productColor } : {}),
          ...(productColorHex ? { colorHex: productColorHex } : {}),
          ...(productColorPalette.length ? { colorPalette: productColorPalette } : {}),
          ...(visionResult?.dominantColors?.length ? { dominantColors: visionResult.dominantColors } : {}),
          ...(visionResult?.colorNames?.length ? { colorNames: visionResult.colorNames } : {}),
          ...(productBrand ? { brand: productBrand } : {}),
          ...(productSize ? { size: productSize } : {}),
          ...(visionResult?.detectedObjects?.length ? { detectedObjects: visionResult.detectedObjects } : {}),
          ...(visionResult?.detections?.length ? { detections: visionResult.detections } : {}),
        };

        const specs = estimateProductSpecs(category, productPrice);
        const estimatedMrp = productPrice > 0 ? Math.round(productPrice * specs.mrpMultiplier) : 0;
        const estimatedWeight = Math.round(specs.weight);
        const estimatedDims = specs.dimensions;

        const product = {
          id: productId,
          name: productName,
          description: productDescription,
          category,
          subcategory: productSubcategory,
          taxonomyCode,
          price: productPrice,
          mrp: estimatedMrp,
          sku: `SKU-${productId.substring(0, 8).toUpperCase()}`,
          hsn: hsnDefaults[category] || '999799',
          weight: estimatedWeight,
          dimensions: estimatedDims,
          images: [savedImageUrl],
          tags: [
            productName.toLowerCase(),
            category.toLowerCase(),
            ...(productSubcategory && productSubcategory !== category ? [productSubcategory.toLowerCase()] : []),
            ...(productColor ? [productColor.toLowerCase().replace(/\s+/g, '-')] : []),
            ...(productBrand ? [productBrand.toLowerCase()] : [])
          ],
          inStock: true,
          stockQuantity: 25,
          rating: 4.5,
          ondcCompliant: productPrice > 0 && taxonomyCode.startsWith('nic2004:'),
          attributes: attributesObj,
          detections: visionResult?.detections || [],
          imageSize: visionResult?.imageSize,
          confidence: Math.round(productConfidence * 1000) / 1000,
          aiMethod,
          visionEngines: visionResult?.engines || [],
        };

        if (pool) {
          try {
            await pool.query(
              `INSERT INTO products (
                id, user_id, name, description, category, subcategory, taxonomy_code,
                price, mrp, currency, sku, hsn, weight, dimensions, images, tags,
                in_stock, stock_quantity, rating, ondc_compliant, metadata
              ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21)`,
              [
                product.id,
                userId,
                product.name,
                product.description,
                product.category,
                product.subcategory,
                product.taxonomyCode,
                product.price,
                product.mrp,
                'INR',
                product.sku,
                product.hsn,
                product.weight,
                JSON.stringify(product.dimensions),
                JSON.stringify(product.images),
                JSON.stringify(product.tags),
                product.inStock,
                product.stockQuantity,
                product.rating,
                product.ondcCompliant,
                JSON.stringify({
                  attributes: product.attributes,
                  generatedAt: new Date().toISOString(),
                  ai_analysis: {
                    confidence: product.confidence,
                    method: aiMethod,
                    detections: product.detections,
                    imageSize: product.imageSize,
                    engines: product.visionEngines,
                    version: '3.0-yolov11',
                  },
                }),
              ]
            );
          } catch (dbError: any) {
            console.error(`Failed to save product ${i + 1} to database:`, dbError.message);
          }
        }

        generatedProducts.push(product);
        const progress = Math.round(((i + 1) / images.length) * 100);
        res.write(JSON.stringify({ progress }) + '\n');
      }

      if (pool && generatedProducts.length > 0) {
        try {
          await pool.query(
            `INSERT INTO onboarding_progress (id, user_id, step, status, progress, data, completed_at)
             VALUES ($1, $2, 'product-catalog', 'completed', 100, $3, CURRENT_TIMESTAMP)
             ON CONFLICT (user_id, step) DO UPDATE SET
               status = 'completed',
               progress = 100,
               data = $3,
               completed_at = CURRENT_TIMESTAMP,
               updated_at = CURRENT_TIMESTAMP`,
            [
              uuidv4(),
              userId,
              JSON.stringify({ productCount: generatedProducts.length, generatedAt: new Date().toISOString() })
            ]
          );
        } catch (progressError) {
          console.error('Failed to update onboarding progress:', progressError);
        }
      }

      const categories = [...new Set(generatedProducts.map(p => p.category))];
      const enginesUsed = [...new Set(generatedProducts.flatMap(p => p.visionEngines || []))].sort();
      const processingMethod = enginesUsed.length ? `YOLOv11 (${enginesUsed.join(' + ')})` : 'Keyword classifier';
      const totalInventoryValue = generatedProducts.reduce((sum, p) => sum + (p.price * p.stockQuantity), 0);
      const totalCatalogValue = generatedProducts.reduce((sum, p) => sum + p.price, 0);
      const avgPrice = generatedProducts.length > 0 ? totalCatalogValue / generatedProducts.length : 0;
      const avgStock = generatedProducts.length > 0 ? generatedProducts.reduce((sum, p) => sum + p.stockQuantity, 0) / generatedProducts.length : 0;

      res.write(JSON.stringify({
        type: 'result',
        success: true,
        products: generatedProducts,
        summary: {
          totalProducts: generatedProducts.length,
          categories,
          totalCatalogValue,
          totalInventoryValue,
          estimatedValue: totalInventoryValue,
          averagePrice: Math.round(avgPrice),
          averageStock: Math.round(avgStock),
          aiProcessingUsed: true,
          processingMethod
        },
        message: `Successfully generated ${generatedProducts.length} products using ${processingMethod}`,
        nextStep: '/taxonomy-mapping'
      }) + '\n');
      res.end();
    } catch (error: any) {
      console.error("Product generation error:", error);
      res.write(JSON.stringify({
        type: 'result',
        success: false,
        error: error.message
      }) + '\n');
      res.end();
    }
  });
};

function estimateProductSpecs(category: string, price: number): { weight: number, dimensions: { length: number, width: number, height: number, unit: string }, mrpMultiplier: number } {
  let weight = 500;
  let dims = { length: 20, width: 15, height: 10, unit: 'cm' };
  let multiplier = 1.2;

  switch (category) {
    case 'Electronics & Appliances':
      multiplier = 1.2;
      weight = price > 10000 ? 2200 : 250;
      dims = price > 10000 ? { length: 38, width: 28, height: 5, unit: 'cm' } : { length: 12, width: 9, height: 4, unit: 'cm' };
      break;
    case 'Fashion & Lifestyle':
      multiplier = 1.3;
      weight = 350;
      dims = { length: 32, width: 24, height: 4, unit: 'cm' };
      break;
    case 'Food & Beverages':
      multiplier = 1.1;
      weight = 500;
      dims = { length: 15, width: 15, height: 8, unit: 'cm' };
      break;
    case 'Home & Garden':
      multiplier = 1.25;
      weight = price > 5000 ? 4500 : 750;
      dims = price > 5000 ? { length: 70, width: 50, height: 35, unit: 'cm' } : { length: 20, width: 18, height: 18, unit: 'cm' };
      break;
    case 'Books & Media':
      multiplier = 1.15;
      weight = 350;
      dims = { length: 21, width: 14, height: 3, unit: 'cm' };
      break;
    case 'Sports & Fitness':
      multiplier = 1.25;
      weight = price > 1000 ? 1100 : 400;
      dims = price > 1000 ? { length: 55, width: 20, height: 10, unit: 'cm' } : { length: 16, width: 16, height: 16, unit: 'cm' };
      break;
  }
  return { weight, dimensions: dims, mrpMultiplier: multiplier };
}

function extractBrandCandidate(rawText: string, productName: string): string {
  const firstLine = (rawText || '').split('\n')[0]?.trim() || '';
  if (!firstLine) return '';

  const words = firstLine
    .split(/\s+/)
    .map(w => w.replace(/[^A-Za-z]/g, ''))
    .filter(w => w.length >= 3 && w.length <= 24);

  for (const word of words) {
    if (word === word.toUpperCase() && word.length <= 5) continue;
    if (!/^[A-Z][a-z]+$/.test(word) && !/^[a-z]{3,}$/.test(word)) continue;
    const candidate = word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    if (productName.toLowerCase().includes(candidate.toLowerCase())) continue;
    return candidate;
  }
  return '';
}

export const analyzeBatchImages: RequestHandler = async (req, res) => {
  upload.array("images", 50)(req, res, async (err) => {
    if (err) {
      return res.status(400).json({ success: false, error: err.message });
    }

    try {
      const images = (req.files as any[]) || [];
      if (images.length === 0) {
        return res.status(400).json({ success: false, error: "No images provided" });
      }

      res.setHeader('Content-Type', 'application/x-ndjson');
      res.setHeader('Transfer-Encoding', 'chunked');

      console.log(`Analyzing batch of ${images.length} images with YOLOv11...`);

      for (let i = 0; i < images.length; i++) {
        const image = images[i];
        const imageUrl = await saveProductImage(image.buffer, image.originalname || `product-${i + 1}.jpg`);

        let detectedName = "";
        let detectedBrand = "";
        let detectedColor = "";
        let detectedColorHex = "";
        let colorPalette: any[] = [];
        let dominantColors: string[] = [];
        let colorNames: string[] = [];
        let detectedOther = "";
        let category = "General";
        let subcategory = "General";
        let taxonomyCode = "nic2004:52110";
        let ondcDomain = "ONDC:RET10";
        let confidence = 0;
        let detections: any[] = [];
        let detectedObjects: string[] = [];
        let imageSize: any = null;
        let engines: string[] = [];

        try {
          const { analyzeProductWithVision, processDocumentWithEnhancedOCR } = await import('../services/enhancedAIService.js');
          const visionResult = await analyzeProductWithVision(image.buffer, "");

          if (visionResult && visionResult.success) {
            detectedName = visionResult.productName || "";
            detectedBrand = visionResult.attributes?.brand || "";
            if (!detectedBrand && !visionResult.engines?.includes('cloud-vision') && (visionResult.engines?.includes('yolov11') || process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY)) {
              const ocrResult = await processDocumentWithEnhancedOCR(image.buffer, image.mimetype, 'PRODUCT_IMAGE');
              detectedBrand = extractBrandCandidate(ocrResult?.rawText || '', detectedName);
            }
            detectedColor = visionResult.primaryColor?.name || visionResult.attributes?.color || "";
            detectedColorHex = visionResult.primaryColor?.hex || visionResult.attributes?.colorHex || "";
            colorPalette = visionResult.colorPalette || [];
            dominantColors = visionResult.dominantColors || [];
            colorNames = visionResult.colorNames || [];
            category = visionResult.category || "General";
            subcategory = visionResult.subcategory || "General";
            taxonomyCode = visionResult.taxonomyCode || "nic2004:52110";
            ondcDomain = visionResult.ondcDomain || "ONDC:RET10";
            confidence = visionResult.confidence || 0;
            detections = visionResult.detections || [];
            detectedObjects = visionResult.detectedObjects || [];
            imageSize = visionResult.imageSize || null;
            engines = visionResult.engines || [];
            if (detectedObjects.length > 0) {
              detectedOther = detectedObjects.join(', ');
            }
          }
        } catch (e: any) {
          console.warn(`Vision analysis failed for image ${i + 1}:`, e.message);
        }

        if (!detectedName) {
          const rawBase = image.originalname.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
          const isGenericName = /^(images?|img|photo|pic|whatsapp[\s_-]*image|screenshot|download|file|dsc|pxl|cam|scan|untitled)[\s_\-()0-9]*$/i.test(rawBase);
          const fallbackLabel = detectedObjects[0]
            || (subcategory && subcategory !== 'General' ? subcategory : '')
            || (category && category !== 'General' ? category : '');
          if (fallbackLabel) {
            detectedName = `${detectedColor ? detectedColor + ' ' : ''}${fallbackLabel}`.trim();
          } else if (!isGenericName && rawBase) {
            detectedName = rawBase.charAt(0).toUpperCase() + rawBase.slice(1);
          } else {
            detectedName = `${detectedColor ? detectedColor + ' ' : ''}Retail Product ${i + 1}`.trim();
          }
        }

        const item = {
          id: i + 1,
          name: detectedName,
          price: '',
          color: detectedColor,
          colorHex: detectedColorHex,
          colorPalette,
          dominantColors,
          colorNames,
          brand: detectedBrand,
          other: detectedOther,
          category,
          subcategory,
          taxonomyCode,
          ondcDomain,
          confidence,
          detections,
          detectedObjects,
          imageSize,
          imageUrl,
          engines,
        };

        const progress = Math.round(((i + 1) / images.length) * 100);
        res.write(JSON.stringify({ progress, item }) + '\n');
      }

      res.end();
    } catch (error: any) {
      console.error("Batch analyze error:", error);
      res.status(500).json({ success: false, error: error.message });
    }
  });
};

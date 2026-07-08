import { getPool } from '../db.js';
import { v4 as uuidv4 } from 'uuid';

interface TaxonomyMapping {
  id: string;
  product_id: string;
  ondc_category: string;
  ondc_subcategory: string;
  mapped_by: string;
  confidence: number;
  mapping_source: 'ai' | 'manual' | 'hybrid';
  created_at: Date;
  updated_at: Date;
}

interface CategoryTree {
  id: string;
  name: string;
  parent_id: string | null;
  level: number;
  children: CategoryTree[];
}

class TaxonomyMappingService {
  /**
   * Map product to ONDC taxonomy using AI and manual validation
   */
  /**
   * Map product to ONDC taxonomy using AI and manual validation
   */
  async mapProductToTaxonomy(
    productId: string,
    userId: string,
    suggestedCategory?: string
  ): Promise<TaxonomyMapping> {
    const pool = getPool();

    try {
      // Get product details
      const productResult = await pool.query(
        'SELECT * FROM products WHERE id = $1',
        [productId]
      );

      if (productResult.rows.length === 0) {
        throw new Error('Product not found');
      }

      const product = productResult.rows[0];

      // Determine category based on AI analysis or suggestion
      let ondcCategory: string;
      let ondcSubcategory: string;
      let taxonomyCode: string;
      let confidence: number;
      let mappingSource: 'ai' | 'manual' | 'hybrid';

      if (suggestedCategory) {
        // Manual mapping - expects "taxonomyCode" or "Category/Subcategory"
        if (suggestedCategory.startsWith('nic2004:')) {
          taxonomyCode = suggestedCategory;
          ondcCategory = 'Mapped'; // Can fetch name if needed
          ondcSubcategory = 'Mapped';
        } else {
          const parts = suggestedCategory.split('/');
          ondcCategory = parts[0] || 'General';
          ondcSubcategory = parts[1] || 'General';
          taxonomyCode = 'nic2004:52110'; // Default if code not provided
        }
        confidence = 1.0;
        mappingSource = 'manual';
      } else {
        // AI-based mapping using product analysis
        const aiResult = await this.performAIMapping(product);
        ondcCategory = aiResult.category;
        ondcSubcategory = aiResult.subcategory;
        taxonomyCode = aiResult.taxonomyCode;
        confidence = aiResult.confidence;
        mappingSource = 'ai';
      }

      // Create mapping record
      const mappingId = uuidv4();
      const mapping: TaxonomyMapping = {
        id: mappingId,
        product_id: productId,
        ondc_category: ondcCategory,
        ondc_subcategory: ondcSubcategory,
        mapped_by: userId,
        confidence,
        mapping_source: mappingSource,
        created_at: new Date(),
        updated_at: new Date()
      };

      // Save to database
      await pool.query(
        `INSERT INTO taxonomy_mappings (
          id, product_id, ondc_category, ondc_subcategory, 
          mapped_by, confidence, mapping_source, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [
          mapping.id,
          mapping.product_id,
          mapping.ondc_category,
          mapping.ondc_subcategory,
          mapping.mapped_by,
          mapping.confidence,
          mapping.mapping_source,
          mapping.created_at,
          mapping.updated_at
        ]
      );

      // Update product with taxonomy info AND taxonomy_code
      await pool.query(
        `UPDATE products SET 
          category = $1, 
          subcategory = $2,
          taxonomy_code = $3,
          updated_at = NOW()
        WHERE id = $4`,
        [ondcCategory, ondcSubcategory, taxonomyCode, productId]
      );

      console.log(`✅ Product ${productId} mapped to ${taxonomyCode} (${ondcCategory})`);
      return mapping;
    } catch (error: any) {
      console.error('❌ Error mapping product to taxonomy:', error);
      throw error;
    }
  }

  /**
   * Perform AI-based category mapping
   */
  public async performAIMapping(product: any): Promise<{
    category: string;
    subcategory: string;
    taxonomyCode: string;
    confidence: number;
    reasoning?: string;
  }> {
    try {
      const { huggingfaceNLPService } = await import('./huggingfaceNLPService.js');

      // Real ONDC Taxonomy Mapping (NIC-2004) - Expanded for Production Use
      // Normalize common spelling variants so "icecream" matches "ice cream"
      const normalize = (s: string) =>
        (s || '').toLowerCase()
          .replace(/ice[- ]?cream/g, 'ice cream')
          .replace(/non[- ]?veg/g, 'non-veg')
          .replace(/e[- ]?commerce/g, 'ecommerce');
      const productName = normalize(product.name || '');
      const productDescription = normalize(product.description || '');
      const inputCategory = normalize(product.category || '');

      // Production-grade mapping logic: Keywords -> [Category, Subcategory, NIC Code]
      const categoryMap: [string[], string, string, string][] = [
        // Electronics
        [['mobile', 'phone', 'smartphone', 'android', 'iphone'], 'Electronics', 'Mobiles', 'nic2004:26401'],
        [['laptop', 'computer', 'pc', 'macbook', 'dell', 'hp', 'monitor'], 'Electronics', 'Computers', 'nic2004:26401'],
        [['tablet', 'ipad', 'tab'], 'Electronics', 'Tablets', 'nic2004:26401'],
        [['tv', 'television', 'smart tv', 'led tv'], 'Electronics', 'Video', 'nic2004:26401'],
        [['audio', 'speaker', 'headphone', 'earbud', 'earphone', 'mics'], 'Electronics', 'Audio', 'nic2004:26401'],
        [['camera', 'dslr', 'lens', 'photography'], 'Electronics', 'Cameras', 'nic2004:26401'],
        [['fridge', 'refrigerator', 'washing machine', 'ac', 'air conditioner', 'microwave', 'oven'], 'Electronics', 'Appliances', 'nic2004:26401'],

        // Fashion
        [['shirt', 't-shirt', 'top', 'kurta', 'dress', 'clothing', 'apparel'], 'Fashion', 'Clothing', 'nic2004:14101'],
        [['jeans', 'pant', 'trousers', 'legging', 'shorts'], 'Fashion', 'Bottomwear', 'nic2004:14101'],
        [['saree', 'etnic', 'lengha', 'salwar'], 'Fashion', 'Ethnic Wear', 'nic2004:14101'],
        [['shoe', 'footwear', 'sandal', 'sneaker', 'boot', 'flip flop'], 'Fashion', 'Footwear', 'nic2004:14101'],
        [['bag', 'wallet', 'purse', 'backpack', 'handbag'], 'Fashion', 'Accessories', 'nic2004:14101'],
        [['watch', 'smartwatch', 'analog watch'], 'Fashion', 'Watches', 'nic2004:14101'],
        [['jewellery', 'necklace', 'earring', 'ring', 'gold', 'silver'], 'Fashion', 'Jewellery', 'nic2004:14101'],

        // Grocery & Food
        [['rice', 'wheat', 'dal', 'flour', 'atta', 'oil', 'sugar', 'salt', 'spices'], 'Grocery', 'Grains & Spices', 'nic2004:55201'],
        [['snack', 'biscuit', 'chips', 'chocolate', 'candy', 'namkeen'], 'Grocery', 'Snacks', 'nic2004:55201'],
        [['ice cream', 'icecream', 'ice-cream', 'kulfi', 'gelato', 'frozen dessert', 'sundae'], 'Grocery', 'Ice Cream & Desserts', 'nic2004:55201'],
        [['cake', 'pastry', 'dessert', 'sweet', 'mithai', 'sweet', 'pudding'], 'Grocery', 'Sweets & Desserts', 'nic2004:55201'],
        [['tea', 'coffee', 'juice', 'drink', 'beverage', 'water', 'soda'], 'Grocery', 'Beverages', 'nic2004:55201'],
        [['fruit', 'vegetable', 'apple', 'banana', 'potato', 'onion', 'tomato'], 'Grocery', 'Fruits & Veg', 'nic2004:55201'],
        [['milk', 'curd', 'cheese', 'butter', 'dairy', 'egg', 'yogurt'], 'Grocery', 'Dairy & Eggs', 'nic2004:55201'],
        [['soap', 'shampoo', 'detergent', 'cleaner', 'household'], 'Grocery', 'Household', 'nic2004:55201'],

        // Health & Personal Care
        [['medicine', 'tablet', 'syrup', 'capsule', 'healthcare'], 'Health', 'Medicines', 'nic2004:20221'],
        [['vitamin', 'supplement', 'protein', 'health food'], 'Health', 'Supplements', 'nic2004:20221'],
        [['face wash', 'cream', 'lotion', 'makeup', 'skincare', 'cosmetic'], 'Personal Care', 'Skincare', 'nic2004:20221'],
        [['hair oil', 'shampoo', 'conditioner', 'hair care'], 'Personal Care', 'Hair Care', 'nic2004:20221'],

        // Home & Living
        [['furniture', 'sofa', 'bed', 'chair', 'table', 'wardrobe'], 'Home', 'Furniture', 'nic2004:46411'],
        [['bedsheet', 'curtain', 'towel', 'linen', 'cushion'], 'Home', 'Decor', 'nic2004:46411'],
        [['cookware', 'pan', 'bottle', 'container', 'plate', 'spoon'], 'Home', 'Kitchen', 'nic2004:46411'],
        [['light', 'bulb', 'fan', 'lamp'], 'Home', 'Electricals', 'nic2004:46411'],

        // Other Categories
        [['book', 'novel', 'textbook', 'stationery', 'pen', 'notebook'], 'Books', 'Stationery', 'nic2004:58111'],
        [['toy', 'game', 'puzzle', 'doll', 'board game'], 'Toys', 'Games', 'nic2004:32401'],
        [['gym', 'fitness', 'weight', 'cricket', 'football', 'yoga'], 'Sports', 'Fitness', 'nic2004:32301'],
        [['car', 'bike', 'motor', 'helmet', 'tyre', 'lubricant'], 'Automotive', 'Parts', 'nic2004:29301'],
        [['pet', 'dog', 'cat', 'food', 'pet care'], 'Pets', 'Pet Supplies', 'nic2004:47990'],
      ];

      // Step 1: Use HuggingFace Zero-Shot Classification for "Real" AI matching
      const labels = [...new Set(categoryMap.map(c => c[1]))];

      const nlpResult = await huggingfaceNLPService.classifyProduct(
        product.name || '',
        product.description || '',
        labels
      );

      if (nlpResult.success && nlpResult.result.confidence > 0.35) {
        const topCategory = nlpResult.result.category;

        // Now find the best subcategory within this category using keyword scores
        const categoryMatches = categoryMap.filter(c => c[1] === topCategory);

        let bestSub = categoryMatches[0];
        let maxSubScore = -1;

        for (const match of categoryMatches) {
          let score = 0;
          for (const keyword of match[0]) {
            if (productName.includes(keyword)) score += 5;
            if (productDescription.includes(keyword)) score += 2;
          }
          if (score > maxSubScore) {
            maxSubScore = score;
            bestSub = match;
          }
        }

        return {
          category: bestSub[1],
          subcategory: bestSub[2],
          taxonomyCode: bestSub[3],
          confidence: nlpResult.result.confidence,
          reasoning: `Matched to ${topCategory}/${bestSub[2]} via ONDC AI Classifier (BART-Large-MNLI) with ${Math.round(nlpResult.result.confidence * 100)}% confidence based on product semantic analysis.`
        };
      }

      // Step 2: Fallback to keyword matching if AI is uncertain
      let bestMatch: [string, string, string] | null = null;
      let maxScore = 0;

      for (const [keywords, category, subcategory, code] of categoryMap) {
        let score = 0;

        if (inputCategory.includes(category.toLowerCase())) score += 10;

        for (const keyword of keywords) {
          if (productName.includes(keyword)) score += 5;
          if (productDescription.includes(keyword)) score += 2;
        }

        if (score > maxScore) {
          maxScore = score;
          bestMatch = [category, subcategory, code];
        }
      }

      if (bestMatch && maxScore > 0) {
        // Strong, well-matched keywords map to 90-95% confidence
        const confidence = Math.min(0.6 + (maxScore * 0.05), 0.97);
        return {
          category: bestMatch[0],
          subcategory: bestMatch[1],
          taxonomyCode: bestMatch[2],
          confidence: parseFloat(confidence.toFixed(2)),
          reasoning: `Categorised as ${bestMatch[0]} using heuristic keyword matching against ONDC master catalog.`
        };
      }

      // Step 3: Global NIC-2004 Code for General Retail (nic2004:52110)
      return {
        category: 'General Merchandise',
        subcategory: 'Retail',
        taxonomyCode: 'nic2004:52110',
        confidence: 0.2,
        reasoning: 'Reverted to ONDC general retail taxonomy due to low classification confidence across specific categories.'
      };
    } catch (error) {
      console.error('⚠️ AI mapping failed:', error);
      return {
        category: 'General',
        subcategory: 'General',
        taxonomyCode: 'nic2004:52110',
        confidence: 0.0,
        reasoning: 'Taxonomy mapping service encountered an internal error. Using ONDC default code.'
      };
    }
  }

  /**
   * Get ONDC category tree
   */
  async getCategoryTree(): Promise<CategoryTree[]> {
    // In a real implementation, this would fetch from ONDC's official taxonomy
    // For now, we'll return a sample tree structure
    return [
      {
        id: 'electronics',
        name: 'Electronics',
        parent_id: null,
        level: 0,
        children: [
          {
            id: 'mobiles',
            name: 'Mobiles',
            parent_id: 'electronics',
            level: 1,
            children: []
          },
          {
            id: 'computers',
            name: 'Computers',
            parent_id: 'electronics',
            level: 1,
            children: []
          }
        ]
      },
      {
        id: 'fashion',
        name: 'Fashion',
        parent_id: null,
        level: 0,
        children: [
          {
            id: 'clothing',
            name: 'Clothing',
            parent_id: 'fashion',
            level: 1,
            children: []
          },
          {
            id: 'footwear',
            name: 'Footwear',
            parent_id: 'fashion',
            level: 1,
            children: []
          }
        ]
      },
      {
        id: 'home',
        name: 'Home & Kitchen',
        parent_id: null,
        level: 0,
        children: [
          {
            id: 'furnishing',
            name: 'Furnishing',
            parent_id: 'home',
            level: 1,
            children: []
          }
        ]
      }
    ];
  }

  /**
   * Get products with their taxonomy mappings
   */
  async getProductsWithMappings(userId: string, limit: number = 50, offset: number = 0): Promise<Array<{
    product: any;
    taxonomy_mapping: TaxonomyMapping | null;
  }>> {
    const pool = getPool();

    const result = await pool.query(`
      SELECT p.*, tm.*
      FROM products p
      LEFT JOIN taxonomy_mappings tm ON p.id = tm.product_id
      WHERE p.user_id = $1
      ORDER BY p.created_at DESC
      LIMIT $2 OFFSET $3
    `, [userId, limit, offset]);

    return result.rows.map(row => {
      const product = { ...row };
      // Remove taxonomy mapping fields from product object
      const taxonomy_mapping = {
        id: row.id,
        product_id: row.product_id,
        ondc_category: row.ondc_category,
        ondc_subcategory: row.ondc_subcategory,
        mapped_by: row.mapped_by,
        confidence: row.confidence,
        mapping_source: row.mapping_source,
        created_at: row.created_at,
        updated_at: row.updated_at
      };

      // Clean up product object by removing taxonomy mapping fields
      delete product.id; // This is the mapping ID, not product ID
      delete product.product_id;
      delete product.ondc_category;
      delete product.ondc_subcategory;
      delete product.mapped_by;
      delete product.confidence;
      delete product.mapping_source;

      return { product, taxonomy_mapping };
    });
  }

  /**
   * Get mapping by product ID
   */
  async getMappingByProductId(productId: string): Promise<TaxonomyMapping | null> {
    const pool = getPool();

    const result = await pool.query(
      'SELECT * FROM taxonomy_mappings WHERE product_id = $1 ORDER BY created_at DESC LIMIT 1',
      [productId]
    );

    return result.rows.length > 0 ? result.rows[0] : null;
  }

  /**
   * Update taxonomy mapping
   */
  async updateMapping(mappingId: string, category: string, subcategory: string, confidence: number): Promise<boolean> {
    const pool = getPool();

    const result = await pool.query(
      `UPDATE taxonomy_mappings 
       SET ondc_category = $1, ondc_subcategory = $2, confidence = $3, updated_at = NOW()
       WHERE id = $4`,
      [category, subcategory, confidence, mappingId]
    );

    return result.rowCount !== null && result.rowCount > 0;
  }

  /**
   * Validate category against ONDC taxonomy
   */
  async validateCategory(category: string, subcategory: string): Promise<boolean> {
    // In a real implementation, this would validate against ONDC's official taxonomy
    // For now, we'll do basic validation

    const validCategories = [
      'Electronics', 'Fashion', 'Home', 'Books', 'Toys', 'Grocery', 'Healthcare', 'Sports'
    ];

    const validSubcategories = [
      'Mobiles', 'Computers', 'Clothing', 'Footwear', 'Furnishing', 'Print Books', 'Games',
      'Food Grains', 'Medicines', 'Fitness', 'General'
    ];

    return validCategories.includes(category) && validSubcategories.includes(subcategory);
  }
}

export const taxonomyMappingService = new TaxonomyMappingService();
export default taxonomyMappingService;
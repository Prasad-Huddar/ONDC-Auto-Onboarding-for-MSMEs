import { getPool } from '../db.js';
import { v4 as uuidv4 } from 'uuid';
import {
  ONDC_TAXONOMY,
  matchONDCTaxonomy,
  getCategoryByCode,
  isValidTaxonomyCode,
  getFlattenedTaxonomyOptions,
} from '../../shared/ondcTaxonomy.js';

interface TaxonomyMapping {
  id: string;
  user_id: string;
  product_id: string;
  merchant_category: string;
  ondc_category_id: string;
  ondc_category_name: string;
  taxonomy_code: string;
  confidence: number;
  mapping_reason: string;
  suggested_attributes: any;
  alternatives: any;
  created_at: Date;
  updated_at: Date;
}

interface CategoryTree {
  id: string;
  name: string;
  code: string;
  domain: string;
  parent_id: string | null;
  level: number;
  children: CategoryTree[];
}

class TaxonomyMappingService {
  /**
   * Map a product in DB to ONDC taxonomy using AI/semantic matcher or manual override.
   */
  async mapProductToTaxonomy(
    productId: string,
    userId: string,
    suggestedCategory?: string
  ): Promise<TaxonomyMapping> {
    const pool = getPool();
    if (!pool) throw new Error('Database not available');

    const productResult = await pool.query(
      'SELECT * FROM products WHERE id = $1',
      [productId]
    );

    if (productResult.rows.length === 0) {
      throw new Error('Product not found');
    }

    const product = productResult.rows[0];
    const metadata = typeof product.metadata === 'string'
      ? JSON.parse(product.metadata || '{}')
      : (product.metadata || {});
    const detectedObjects = metadata?.attributes?.detectedObjects || [];

    let ondcCategory: string;
    let ondcSubcategory: string;
    let taxonomyCode: string;
    let ondcDomain: string;
    let hsnCode: string;
    let confidence: number;
    let reasoning: string;
    let suggestedAttributes: string[] = [];
    let alternatives: any[] = [];

    if (suggestedCategory) {
      if (suggestedCategory.startsWith('nic2004:')) {
        taxonomyCode = suggestedCategory;
        const matchedName = getCategoryByCode(taxonomyCode) || product.category || 'Retail';
        const parts = matchedName.split(' - ');
        ondcCategory = parts[0] || 'Retail';
        ondcSubcategory = parts[1] || parts[0] || 'General Merchandise';
        ondcDomain = ONDC_TAXONOMY[ondcCategory]?.domain || 'ONDC:RET10';
        hsnCode = ONDC_TAXONOMY[ondcCategory]?.hsn || product.hsn || '999799';
      } else {
        const parts = suggestedCategory.split('/');
        ondcCategory = parts[0] || 'Retail';
        ondcSubcategory = parts[1] || parts[0] || 'General';
        taxonomyCode = ONDC_TAXONOMY[ondcCategory]?.code || 'nic2004:52110';
        ondcDomain = ONDC_TAXONOMY[ondcCategory]?.domain || 'ONDC:RET10';
        hsnCode = ONDC_TAXONOMY[ondcCategory]?.hsn || product.hsn || '999799';
      }
      confidence = 1.0;
      reasoning = `Manually mapped to ${ondcCategory} (${taxonomyCode}).`;
    } else {
      const aiResult = await this.performAIMapping({
        ...product,
        detectedObjects,
      });
      ondcCategory = aiResult.category;
      ondcSubcategory = aiResult.subcategory;
      taxonomyCode = aiResult.taxonomyCode;
      ondcDomain = aiResult.ondcDomain || 'ONDC:RET10';
      hsnCode = aiResult.hsnCode || product.hsn || '999799';
      confidence = aiResult.confidence;
      reasoning = aiResult.reasoning || 'AI semantic taxonomy match';
      suggestedAttributes = aiResult.suggestedAttributes || [];
      alternatives = aiResult.alternatives || [];
    }

    const mappingId = uuidv4();
    const mapping: TaxonomyMapping = {
      id: mappingId,
      user_id: userId,
      product_id: productId,
      merchant_category: product.category || 'General',
      ondc_category_id: ondcDomain,
      ondc_category_name: `${ondcCategory} - ${ondcSubcategory}`,
      taxonomy_code: taxonomyCode,
      confidence,
      mapping_reason: reasoning,
      suggested_attributes: suggestedAttributes,
      alternatives,
      created_at: new Date(),
      updated_at: new Date(),
    };

    await pool.query(
      `INSERT INTO taxonomy_mappings (
        id, user_id, product_id, merchant_category, ondc_category_id,
        ondc_category_name, taxonomy_code, confidence, mapping_reason,
        suggested_attributes, alternatives, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb, $11::jsonb, NOW(), NOW())
      ON CONFLICT (user_id, product_id) DO UPDATE SET
        merchant_category = EXCLUDED.merchant_category,
        ondc_category_id = EXCLUDED.ondc_category_id,
        ondc_category_name = EXCLUDED.ondc_category_name,
        taxonomy_code = EXCLUDED.taxonomy_code,
        confidence = EXCLUDED.confidence,
        mapping_reason = EXCLUDED.mapping_reason,
        suggested_attributes = EXCLUDED.suggested_attributes,
        alternatives = EXCLUDED.alternatives,
        updated_at = NOW()`,
      [
        mapping.id,
        mapping.user_id,
        mapping.product_id,
        mapping.merchant_category,
        mapping.ondc_category_id,
        mapping.ondc_category_name,
        mapping.taxonomy_code,
        mapping.confidence,
        mapping.mapping_reason,
        JSON.stringify(mapping.suggested_attributes),
        JSON.stringify(mapping.alternatives),
      ]
    );

    await pool.query(
      `UPDATE products SET
        category = $1,
        subcategory = $2,
        taxonomy_code = $3,
        hsn = COALESCE(NULLIF(hsn, '12345678'), $4),
        updated_at = NOW()
      WHERE id = $5`,
      [ondcCategory, ondcSubcategory, taxonomyCode, hsnCode, productId]
    );

    return mapping;
  }

  /**
   * Perform realistic multi-signal ONDC category mapping.
   */
  public async performAIMapping(product: any): Promise<{
    category: string;
    subcategory: string;
    taxonomyCode: string;
    ondcDomain: string;
    hsnCode: string;
    gstRate: number;
    confidence: number;
    reasoning: string;
    suggestedAttributes: string[];
    alternatives: any[];
  }> {
    const metadata = typeof product.metadata === 'string'
      ? JSON.parse(product.metadata || '{}')
      : (product.metadata || {});
    const tags = Array.isArray(product.tags) ? product.tags : [];
    const detectedObjects = Array.isArray(product.detectedObjects)
      ? product.detectedObjects
      : (metadata?.attributes?.detectedObjects || []);

    const match = matchONDCTaxonomy({
      name: product.name || '',
      description: product.description || '',
      category: product.category || '',
      subcategory: product.subcategory || '',
      tags,
      detectedObjects,
    });

    return {
      category: match.category,
      subcategory: match.subcategory,
      taxonomyCode: match.taxonomyCode,
      ondcDomain: match.ondcDomain,
      hsnCode: match.hsnCode,
      gstRate: match.gstRate,
      confidence: match.confidence,
      reasoning: match.reasoning,
      suggestedAttributes: match.suggestedAttributes,
      alternatives: match.alternatives,
    };
  }

  async getCategoryTree(): Promise<CategoryTree[]> {
    return Object.entries(ONDC_TAXONOMY).map(([key, cat]) => ({
      id: key.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      name: cat.name,
      code: cat.code,
      domain: cat.domain,
      parent_id: null,
      level: 0,
      children: (cat.subcategories || []).map(sub => ({
        id: sub.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        name: sub.name,
        code: sub.code,
        domain: sub.domain,
        parent_id: key.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        level: 1,
        children: [],
      })),
    }));
  }

  async getTaxonomyOptions() {
    return getFlattenedTaxonomyOptions();
  }

  async getProductsWithMappings(userId: string, limit: number = 100, offset: number = 0): Promise<Array<{
    product: any;
    taxonomy_mapping: any | null;
  }>> {
    const pool = getPool();
    if (!pool) return [];

    const result = await pool.query(`
      SELECT
        p.*,
        tm.id as tm_id,
        tm.ondc_category_id,
        tm.ondc_category_name,
        tm.taxonomy_code as tm_taxonomy_code,
        tm.confidence as tm_confidence,
        tm.mapping_reason,
        tm.suggested_attributes,
        tm.alternatives,
        tm.updated_at as tm_updated_at
      FROM products p
      LEFT JOIN taxonomy_mappings tm ON p.id::text = tm.product_id AND tm.user_id = p.user_id
      WHERE p.user_id = $1
      ORDER BY p.created_at DESC
      LIMIT $2 OFFSET $3
    `, [userId, limit, offset]);

    return result.rows.map(row => ({
      product: {
        id: row.id,
        name: row.name,
        description: row.description,
        category: row.category,
        subcategory: row.subcategory,
        taxonomyCode: row.taxonomy_code,
        price: row.price,
        hsn: row.hsn,
      },
      taxonomy_mapping: row.tm_id ? {
        id: row.tm_id,
        product_id: row.id,
        ondc_category_id: row.ondc_category_id,
        ondc_category_name: row.ondc_category_name,
        taxonomy_code: row.tm_taxonomy_code,
        confidence: Number(row.tm_confidence) || 0,
        mapping_reason: row.mapping_reason,
        suggested_attributes: row.suggested_attributes,
        alternatives: row.alternatives,
        updated_at: row.tm_updated_at,
      } : null,
    }));
  }

  async getMappingByProductId(productId: string): Promise<any | null> {
    const pool = getPool();
    if (!pool) return null;
    const result = await pool.query(
      'SELECT * FROM taxonomy_mappings WHERE product_id = $1 ORDER BY updated_at DESC LIMIT 1',
      [productId]
    );
    return result.rows[0] || null;
  }

  async updateMapping(mappingId: string, category: string, subcategory: string, confidence: number): Promise<boolean> {
    const pool = getPool();
    if (!pool) return false;
    const result = await pool.query(
      `UPDATE taxonomy_mappings
       SET ondc_category_name = $1, confidence = $2, updated_at = NOW()
       WHERE id = $3`,
      [`${category} - ${subcategory}`, confidence, mappingId]
    );
    return result.rowCount !== null && result.rowCount > 0;
  }

  async validateCategory(category: string, taxonomyCode?: string): Promise<boolean> {
    if (taxonomyCode && isValidTaxonomyCode(taxonomyCode)) return true;
    return Boolean(ONDC_TAXONOMY[category]);
  }
}

export const taxonomyMappingService = new TaxonomyMappingService();
export default taxonomyMappingService;

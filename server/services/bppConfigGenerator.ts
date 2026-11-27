import { getPool } from '../db.js';
import { bppAutoGenerationService } from './bppAutoGenerationService.js';

export interface BPPConfiguration {
  id: string;
  userId: string;
  bppId: string;
  bppUri: string;
  domain: string;
  supportedDomains: string[];
  supportedApis: string[];
  callbackUrl: string;
  providerName: string;
  providerDescription: string;
  supportEmail: string;
  supportPhone: string;
  configJson: any;
  catalogJson: any;
  status: string;
  complianceScore: number;
  createdAt: Date;
  updatedAt: Date;
}

class BPPConfigGenerator {
  async generateBPPConfig(userId: string): Promise<BPPConfiguration> {
    const pool = getPool();
    if (!pool) {
      throw new Error('Database not connected');
    }

    const [profileRes, prodRes] = await Promise.all([
      pool.query(`SELECT * FROM business_profiles WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 1`, [userId]),
      pool.query(`SELECT * FROM products WHERE user_id = $1 ORDER BY created_at DESC`, [userId]),
    ]);

    const profile = profileRes.rows?.[0] || {};
    const products = prodRes.rows || [];
    const generated = await bppAutoGenerationService.generateCompleteBPP(profile, products, userId);

    const saved = await this.getConfigByUserId(userId);
    if (saved) return saved;

    return {
      id: `bpp-${userId}`,
      userId,
      bppId: generated.config.bpp_id,
      bppUri: generated.config.bpp_uri,
      domain: generated.config.domain,
      supportedDomains: generated.config.supported_domains,
      supportedApis: generated.config.supported_apis,
      callbackUrl: generated.config.callback_url,
      providerName: generated.config.provider.descriptor.name,
      providerDescription: generated.config.provider.descriptor.short_desc,
      supportEmail: generated.config.support.email,
      supportPhone: generated.config.support.phone,
      configJson: generated.config,
      catalogJson: generated.catalog,
      status: 'configured',
      complianceScore: generated.validation.overallScore,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  }

  async getConfigByUserId(userId: string): Promise<BPPConfiguration | null> {
    const pool = getPool();
    if (!pool) return null;

    const result = await pool.query(
      `SELECT * FROM bpp_configurations WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 1`,
      [userId]
    );
    if (result.rows.length === 0) return null;
    const row = result.rows[0];
    return {
      id: row.id,
      userId: row.user_id,
      bppId: row.bpp_id,
      bppUri: row.bpp_uri,
      domain: row.domain || 'ONDC:RET12',
      supportedDomains: typeof row.supported_domains === 'string' ? JSON.parse(row.supported_domains) : (row.supported_domains || []),
      supportedApis: typeof row.supported_apis === 'string' ? JSON.parse(row.supported_apis) : (row.supported_apis || []),
      callbackUrl: row.callback_url || '',
      providerName: row.provider_name || '',
      providerDescription: row.provider_description || '',
      supportEmail: row.support_email || '',
      supportPhone: row.support_phone || '',
      configJson: typeof row.config_json === 'string' ? JSON.parse(row.config_json) : row.config_json,
      catalogJson: typeof row.catalog_json === 'string' ? JSON.parse(row.catalog_json) : row.catalog_json,
      status: row.status || 'configured',
      complianceScore: row.compliance_score || 0,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  async updateConfig(configId: string, updates: Partial<BPPConfiguration>): Promise<boolean> {
    const pool = getPool();
    if (!pool) return false;

    const result = await pool.query(
      `UPDATE bpp_configurations
       SET bpp_uri = COALESCE($1, bpp_uri),
           domain = COALESCE($2, domain),
           provider_name = COALESCE($3, provider_name),
           support_email = COALESCE($4, support_email),
           support_phone = COALESCE($5, support_phone),
           status = COALESCE($6, status),
           updated_at = CURRENT_TIMESTAMP
       WHERE id::text = $7 OR user_id = $7`,
      [
        updates.bppUri || null,
        updates.domain || null,
        updates.providerName || null,
        updates.supportEmail || null,
        updates.supportPhone || null,
        updates.status || null,
        configId,
      ]
    );
    return (result.rowCount || 0) > 0;
  }
}

export const bppConfigGenerator = new BPPConfigGenerator();
export default bppConfigGenerator;

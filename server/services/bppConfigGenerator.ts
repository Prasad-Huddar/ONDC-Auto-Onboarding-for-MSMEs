import { getPool } from '../db.js';
import { v4 as uuidv4 } from 'uuid';

interface BPPConfiguration {
  id: string;
  user_id: string;
  bpp_id: string;
  bpp_uri: string;
  subscriber_id: string;
  unique_key_id: string;
  encryption_public_key: string;
  signing_public_key: string;
  city: string;
  country: string;
  ttl: number;
  domain: string;
  provider: {
    id: string;
    descriptor: {
      name: string;
      short_desc: string;
      long_desc: string;
      images: string[];
    };
    locations: Array<{
      id: string;
      descriptor: {
        name: string;
        short_desc: string;
      };
      gps: string;
      address: {
        door: string;
        name: string;
        building: string;
        street: string;
        locality: string;
        ward: string;
        city: string;
        state: string;
        country: string;
        area_code: string;
      };
      time: {
        label: string;
        days: string;
        schedule: {
          holidays: string[];
          times: string[];
        };
      };
      circle: {
        gps: string;
        radius: {
          type: string;
          value: number;
        };
      };
      rating: number;
    }>;
  };
  fulfillment: Array<{
    id: string;
    type: string;
    tracking: boolean;
    customer_will_pickup: boolean;
    stops: Array<{
      id: string;
      type: string;
      location: {
        id: string;
        descriptor: {
          name: string;
          short_desc: string;
        };
        gps: string;
        address: {
          door: string;
          name: string;
          building: string;
          street: string;
          locality: string;
          ward: string;
          city: string;
          state: string;
          country: string;
          area_code: string;
        };
        time: {
          label: string;
          days: string;
          schedule: {
            holidays: string[];
            times: string[];
          };
        };
        circle: {
          gps: string;
          radius: {
            type: string;
            value: number;
          };
        };
        rating: number;
      };
      time: {
        duration: string;
      };
      instructions: {
        name: string;
        short_desc: string;
        long_desc: string;
        images: string[];
      };
      contact: {
        phone: string;
        email: string;
      };
    }>;
  }>;
  payment: Array<{
    id: string;
    type: string;
    uri: string;
    tl_method: string;
    params: {
      transaction_id: string;
      transaction_status: string;
    };
    status: string;
    tags: any[];
  }>;
  created_at: Date;
  updated_at: Date;
}

interface BusinessProfile {
  id: string;
  user_id: string;
  business_name: string;
  gstin: string;
  pan: string;
  udyam: string;
  fssai_license: string;
  address: string;
  pincode: string;
  state: string;
  ifsc_code: string;
  bank_account_number: string;
  enterprise_type: string;
  date_of_incorporation: string;
  contact_person: string;
  contact_email: string;
  contact_phone: string;
  created_at: Date;
  updated_at: Date;
}

class BPPConfigGenerator {
  /**
   * Generate BPP configuration from business profile
   */
  async generateBPPConfig(userId: string): Promise<BPPConfiguration> {
    const pool = getPool();
    const configId = uuidv4();
    
    try {
      // Get business profile
      const businessProfileResult = await pool.query(
        'SELECT * FROM business_profiles WHERE user_id = $1',
        [userId]
      );
      
      if (businessProfileResult.rows.length === 0) {
        throw new Error('Business profile not found');
      }
      
      const businessProfile: BusinessProfile = businessProfileResult.rows[0];
      
      // Generate BPP ID based on business name
      const bppId = this.generateBPPId(businessProfile.business_name);
      
      // Generate BPP URI
      const bppUri = `https://${bppId}.ondc-sandbox.org`;
      
      // Get user's products for catalog
      const productsResult = await pool.query(
        'SELECT * FROM products WHERE user_id = $1 LIMIT 50',
        [userId]
      );
      
      // Get mapped categories for domain determination
      const categoryResult = await pool.query(`
        SELECT DISTINCT tm.ondc_category 
        FROM products p
        JOIN taxonomy_mappings tm ON p.id = tm.product_id
        WHERE p.user_id = $1
        LIMIT 1
      `, [userId]);
      
      const domain = categoryResult.rows.length > 0 ? 
        `nic2004:${categoryResult.rows[0].ondc_category.toUpperCase()}` : 
        'nic2004:RETAIL';
      
      // Generate BPP configuration
      const config: BPPConfiguration = {
        id: configId,
        user_id: userId,
        bpp_id: bppId,
        bpp_uri: bppUri,
        subscriber_id: `${bppId}@ondc.org`,
        unique_key_id: `ondc.${bppId}`,
        encryption_public_key: this.generatePublicKey(), // Placeholder
        signing_public_key: this.generatePublicKey(),   // Placeholder
        city: businessProfile.state || 'DELHI',
        country: 'IND',
        ttl: 1000,
        domain: domain,
        provider: {
          id: businessProfile.id,
          descriptor: {
            name: businessProfile.business_name,
            short_desc: `${businessProfile.business_name} - ONDC Registered Seller`,
            long_desc: businessProfile.business_name,
            images: [] // Will be populated with logo if available
          },
          locations: [{
            id: uuidv4(),
            descriptor: {
              name: businessProfile.business_name,
              short_desc: 'Main Business Location'
            },
            gps: '28.7041,77.1025', // Delhi coordinates as default
            address: this.parseAddress(businessProfile.address, businessProfile.pincode, businessProfile.state),
            time: {
              label: 'operating_hours',
              days: '1-7', // All days
              schedule: {
                holidays: [],
                times: ['09:00-18:00']
              }
            },
            circle: {
              gps: '28.7041,77.1025',
              radius: {
                type: 'CONSTANT',
                value: 10 // 10 km radius
              }
            },
            rating: 4.5
          }]
        },
        fulfillment: [{
          id: uuidv4(),
          type: 'Delivery',
          tracking: true,
          customer_will_pickup: false,
          stops: [{
            id: uuidv4(),
            type: 'start',
            location: {
              id: uuidv4(),
              descriptor: {
                name: businessProfile.business_name,
                short_desc: 'Pickup Location'
              },
              gps: '28.7041,77.1025',
              address: this.parseAddress(businessProfile.address, businessProfile.pincode, businessProfile.state),
              time: {
                label: 'ready_time',
                days: '1-7',
                schedule: {
                  holidays: [],
                  times: ['09:00-17:00']
                }
              },
              circle: {
                gps: '28.7041,77.1025',
                radius: {
                  type: 'CONSTANT',
                  value: 1
                }
              },
              rating: 4.5
            },
            time: {
              duration: 'PT30M' // 30 minutes
            },
            instructions: {
              name: 'Package Pickup',
              short_desc: 'Please prepare package for pickup',
              long_desc: 'Your order will be picked up from the specified location',
              images: []
            },
            contact: {
              phone: businessProfile.contact_phone || '',
              email: businessProfile.contact_email || ''
            }
          }]
        }],
        payment: [{
          id: 'pay_ondc',
          type: 'ON-ORDER',
          uri: `${bppUri}/payments`,
          tl_method: 'http/get',
          params: {
            transaction_id: '',
            transaction_status: ''
          },
          status: 'ACTIVE',
          tags: []
        }],
        created_at: new Date(),
        updated_at: new Date()
      };
      
      // Save to database
      await pool.query(
        `INSERT INTO bpp_configs (
          id, user_id, bpp_id, bpp_uri, subscriber_id, unique_key_id,
          encryption_public_key, signing_public_key, city, country, ttl, domain,
          provider, fulfillment, payment, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)`,
        [
          config.id,
          config.user_id,
          config.bpp_id,
          config.bpp_uri,
          config.subscriber_id,
          config.unique_key_id,
          config.encryption_public_key,
          config.signing_public_key,
          config.city,
          config.country,
          config.ttl,
          config.domain,
          JSON.stringify(config.provider),
          JSON.stringify(config.fulfillment),
          JSON.stringify(config.payment),
          config.created_at,
          config.updated_at
        ]
      );
      
      console.log(`✅ BPP configuration generated for ${businessProfile.business_name} (${bppId})`);
      return config;
    } catch (error: any) {
      console.error('❌ Error generating BPP config:', error);
      throw error;
    }
  }

  /**
   * Generate BPP ID from business name
   */
  private generateBPPId(businessName: string): string {
    // Convert business name to a valid BPP ID
    // Remove special characters, convert to lowercase, replace spaces with hyphens
    let cleanName = businessName
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, '')
      .replace(/\s+/g, '-')
      .substring(0, 32); // Limit length
    
    // Ensure it starts with a letter
    if (!/^[a-z]/.test(cleanName)) {
      cleanName = 'bpp-' + cleanName;
    }
    
    // Ensure it doesn't end with hyphen
    cleanName = cleanName.replace(/-+$/, '');
    
    return cleanName;
  }

  /**
   * Generate a placeholder public key
   */
  private generatePublicKey(): string {
    // In a real implementation, this would generate an actual RSA public key
    // For now, returning a placeholder
    return `-----BEGIN PUBLIC KEY-----
MIICIjANBgkqhkiG9w0BAQEFAAOCAg8AMIICCgKCAgEAwJTRrXfV9q+QkPD8wzYJ
vWvqG4tNnY+7u52Py2Zc3r8B+3eJdQmL7YH54lqJ6YvJ4qzQx5z8z4y5r9z8
-----END PUBLIC KEY-----`;
  }

  /**
   * Parse address string into structured format
   */
  private parseAddress(address: string, pincode: string, state: string): any {
    // Simple address parsing - in a real implementation, this would be more sophisticated
    const addrParts = address.split(',');
    
    return {
      door: addrParts[0] || 'N/A',
      name: 'Business Premises',
      building: addrParts.slice(0, 2).join(', ') || 'N/A',
      street: addrParts.slice(2, 4).join(', ') || 'N/A',
      locality: addrParts.slice(4, 6).join(', ') || 'N/A',
      ward: 'N/A',
      city: state || 'DELHI', // Use state as city if available
      state: state || 'DELHI',
      country: 'IND',
      area_code: pincode || '110001'
    };
  }

  /**
   * Get BPP configuration by user ID
   */
  async getConfigByUserId(userId: string): Promise<BPPConfiguration | null> {
    const pool = getPool();
    
    const result = await pool.query(
      'SELECT * FROM bpp_configs WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1',
      [userId]
    );
    
    if (result.rows.length === 0) {
      return null;
    }
    
    const row = result.rows[0];
    return {
      ...row,
      provider: typeof row.provider === 'string' ? JSON.parse(row.provider) : row.provider,
      fulfillment: typeof row.fulfillment === 'string' ? JSON.parse(row.fulfillment) : row.fulfillment,
      payment: typeof row.payment === 'string' ? JSON.parse(row.payment) : row.payment
    };
  }

  /**
   * Update BPP configuration
   */
  async updateConfig(configId: string, updates: Partial<BPPConfiguration>): Promise<boolean> {
    const pool = getPool();
    
    // Build update query dynamically
    const updateFields: string[] = [];
    const values: any[] = [];
    let paramIndex = 2; // $1 is configId
    
    for (const [key, value] of Object.entries(updates)) {
      if (['id', 'user_id', 'created_at', 'updated_at'].includes(key)) continue;
      
      if (['provider', 'fulfillment', 'payment'].includes(key)) {
        // These fields need JSON serialization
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
    values.push(configId); // Add configId as last parameter
    
    const query = `UPDATE bpp_configs SET ${updateFields.join(', ')} WHERE id = $1`;
    
    const result = await pool.query(query, values);
    return result.rowCount !== null && result.rowCount > 0;
  }

  /**
   * Validate BPP configuration
   */
  validateConfig(config: BPPConfiguration): { valid: boolean; errors: string[] } {
    const errors: string[] = [];
    
    if (!config.bpp_id || config.bpp_id.length < 3) {
      errors.push('BPP ID must be at least 3 characters long');
    }
    
    if (!config.bpp_uri || !config.bpp_uri.startsWith('https://')) {
      errors.push('BPP URI must be a valid HTTPS URL');
    }
    
    if (!config.domain) {
      errors.push('Domain is required');
    }
    
    if (!config.provider || !config.provider.descriptor || !config.provider.descriptor.name) {
      errors.push('Provider name is required');
    }
    
    return {
      valid: errors.length === 0,
      errors
    };
  }

  /**
   * Generate ONDC-compliant API endpoints
   */
  generateAPIEndpoints(bppId: string): Record<string, string> {
    return {
      search: `https://${bppId}.ondc-sandbox.org/search`,
      select: `https://${bppId}.ondc-sandbox.org/select`,
      init: `https://${bppId}.ondc-sandbox.org/init`,
      confirm: `https://${bppId}.ondc-sandbox.org/confirm`,
      status: `https://${bppId}.ondc-sandbox.org/status`,
      track: `https://${bppId}.ondc-sandbox.org/track`,
      cancel: `https://${bppId}.ondc-sandbox.org/cancel`,
      update: `https://${bppId}.ondc-sandbox.org/update`,
      rating: `https://${bppId}.ondc-sandbox.org/rating`,
      support: `https://${bppId}.ondc-sandbox.org/support`
    };
  }
}

export const bppConfigGenerator = new BPPConfigGenerator();
export default bppConfigGenerator;
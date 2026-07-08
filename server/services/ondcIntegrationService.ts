import axios from 'axios';
import { getPool } from "../db.js";

interface ONDCSellerApplication {
  bpp_id: string;
  bpp_uri: string;
  domain: string;
  city: string;
  country: string;
  provider: {
    id: string;
    descriptor: {
      name: string;
      short_desc: string;
      long_desc: string;
    };
    categories: Array<{
      id: string;
      descriptor: {
        name: string;
      };
    }>;
    items: Array<{
      id: string;
      descriptor: {
        name: string;
        short_desc: string;
        long_desc: string;
      };
      price: {
        currency: string;
        value: string;
      };
      category_id: string;
      fulfillment_id: string;
      location_id: string;
    }>;
    locations: Array<{
      id: string;
      descriptor: {
        name: string;
      };
      address: {
        street: string;
        locality: string;
        city: string;
        state: string;
        area_code: string;
      };
      gps: string;
    }>;
    fulfillments: Array<{
      id: string;
      type: string;
      tracking: boolean;
    }>;
  };
}

interface ONDCResponse {
  success: boolean;
  data?: any;
  error?: string;
  requestId?: string;
}

class ONDCIntegrationService {
  private baseUrl: string;
  private apiKey?: string;

  constructor() {
    this.baseUrl = process.env.ONDC_SANDBOX_URL || 'https://sandbox.ondc.org';
    this.apiKey = process.env.ONDC_API_KEY;
  }

  async registerSellerApplication(application: ONDCSellerApplication): Promise<ONDCResponse> {
    try {
      const payload = {
        context: {
          domain: application.domain,
          country: application.country,
          city: application.city,
          action: 'register',
          core_version: '1.2.0',
          bap_id: 'auto-onboarder.ondc.org',
          bap_uri: 'https://auto-onboarder.ondc.org/protocol/v1',
          transaction_id: this.generateTransactionId(),
          message_id: this.generateMessageId(),
          timestamp: new Date().toISOString(),
          ttl: 'PT30S'
        },
        message: {
          provider: application.provider
        }
      };

      const response = await axios.post(`${this.baseUrl}/bpp/register`, payload, {
        headers: {
          'Content-Type': 'application/json',
          ...(this.apiKey && { 'Authorization': `Bearer ${this.apiKey}` })
        },
        timeout: 30000
      });

      return {
        success: true,
        data: response.data,
        requestId: payload.context.transaction_id
      };
    } catch (error: any) {
      console.error('ONDC seller registration failed:', error);
      return {
        success: false,
        error: error.response?.data?.message || error.message,
        requestId: this.generateTransactionId()
      };
    }
  }

  async updateSellerCatalog(bppId: string, items: any[]): Promise<ONDCResponse> {
    try {
      const payload = {
        context: {
          domain: 'nic2004:52110',
          country: 'IND',
          city: 'std:080',
          action: 'catalog',
          core_version: '1.2.0',
          bap_id: 'auto-onboarder.ondc.org',
          bap_uri: 'https://auto-onboarder.ondc.org/protocol/v1',
          bpp_id: bppId,
          bpp_uri: `https://${bppId}.ondc.org/protocol/v1`,
          transaction_id: this.generateTransactionId(),
          message_id: this.generateMessageId(),
          timestamp: new Date().toISOString(),
          ttl: 'PT30S'
        },
        message: {
          catalog: {
            descriptor: {
              name: 'Product Catalog'
            },
            items: items
          }
        }
      };

      const response = await axios.post(`${this.baseUrl}/bpp/catalog`, payload, {
        headers: {
          'Content-Type': 'application/json',
          ...(this.apiKey && { 'Authorization': `Bearer ${this.apiKey}` })
        },
        timeout: 30000
      });

      return {
        success: true,
        data: response.data,
        requestId: payload.context.transaction_id
      };
    } catch (error: any) {
      console.error('ONDC catalog update failed:', error);
      return {
        success: false,
        error: error.response?.data?.message || error.message
      };
    }
  }

  async testONDCConnection(): Promise<ONDCResponse> {
    try {
      const payload = {
        context: {
          domain: 'nic2004:52110',
          country: 'IND',
          city: 'std:080',
          action: 'search',
          core_version: '1.2.0',
          bap_id: 'auto-onboarder.ondc.org',
          bap_uri: 'https://auto-onboarder.ondc.org/protocol/v1',
          transaction_id: this.generateTransactionId(),
          message_id: this.generateMessageId(),
          timestamp: new Date().toISOString(),
          ttl: 'PT30S'
        },
        message: {
          intent: {
            item: {
              descriptor: {
                name: 'test'
              }
            }
          }
        }
      };

      const response = await axios.post(`${this.baseUrl}/search`, payload, {
        headers: {
          'Content-Type': 'application/json',
          ...(this.apiKey && { 'Authorization': `Bearer ${this.apiKey}` })
        },
        timeout: 10000
      });

      return {
        success: true,
        data: response.data,
        requestId: payload.context.transaction_id
      };
    } catch (error: any) {
      return {
        success: false,
        error: error.response?.data?.message || error.message
      };
    }
  }

  generateSellerApplication(
    businessInfo: any,
    products: any[],
    userId: string
  ): ONDCSellerApplication {
    const bppId = `bpp-${userId}-${Date.now()}`;
    const domain = this.mapBusinessToONDomain(businessInfo.industry);

    return {
      bpp_id: bppId,
      bpp_uri: `https://${bppId}.ondc.org/protocol/v1`,
      domain,
      city: 'std:080', // Bangalore
      country: 'IND',
      provider: {
        id: `provider-${userId}`,
        descriptor: {
          name: businessInfo.businessName,
          short_desc: businessInfo.description.substring(0, 100),
          long_desc: businessInfo.description
        },
        categories: this.generateCategories(products),
        items: this.convertProductsToONDCItems(products),
        locations: [{
          id: 'L1',
          descriptor: {
            name: `${businessInfo.businessName} Main Store`
          },
          address: {
            street: businessInfo.address.split(',')[0] || businessInfo.address,
            locality: businessInfo.address.split(',')[1] || businessInfo.address,
            city: 'Bangalore',
            state: 'Karnataka',
            area_code: '560001'
          },
          gps: '12.9716,77.5946' // Bangalore coordinates
        }],
        fulfillments: [{
          id: 'F1',
          type: 'Delivery',
          tracking: true
        }]
      }
    };
  }

  private mapBusinessToONDomain(industry: string): string {
    const domainMap: Record<string, string> = {
      'Food & Beverages': 'nic2004:52110',
      'Fashion & Lifestyle': 'nic2004:52110',
      'Electronics & Appliances': 'nic2004:52110',
      'Health & Personal Care': 'nic2004:52110',
      'Home & Garden': 'nic2004:52110',
      'Sports & Fitness': 'nic2004:52110',
      'Books & Media': 'nic2004:52110'
    };

    return domainMap[industry] || 'nic2004:52110'; // Default to retail
  }

  private generateCategories(products: any[]): Array<{ id: string; descriptor: { name: string } }> {
    const categories = new Set(products.map(p => p.category));
    return Array.from(categories).map((cat, index) => ({
      id: `C${index + 1}`,
      descriptor: {
        name: cat
      }
    }));
  }

  private convertProductsToONDCItems(products: any[]): Array<any> {
    return products.slice(0, 100).map((product, index) => ({
      id: product.id,
      descriptor: {
        name: product.name,
        short_desc: product.description.substring(0, 100),
        long_desc: product.description
      },
      price: {
        currency: 'INR',
        value: product.price.toString(),
        maximum_value: product.mrp.toString()
      },
      category_id: `C${Array.from(new Set(products.map(p => p.category))).indexOf(product.category) + 1}`,
      fulfillment_id: 'F1',
      location_id: 'L1',
      quantity: {
        available: {
          count: product.stockQuantity
        },
        maximum: {
          count: product.stockQuantity
        }
      },
      tags: product.tags || []
    }));
  }

  private generateTransactionId(): string {
    return `txn-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  private generateMessageId(): string {
    return `msg-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  async validateONDCCompliance(application: ONDCSellerApplication): Promise<{
    isValid: boolean;
    issues: string[];
    score: number;
  }> {
    const issues: string[] = [];
    let score = 100;

    // Check required fields
    if (!application.bpp_id) {
      issues.push('BPP ID is required');
      score -= 20;
    }

    if (!application.provider.descriptor.name) {
      issues.push('Provider name is required');
      score -= 15;
    }

    if (application.provider.items.length === 0) {
      issues.push('At least one product is required');
      score -= 25;
    }

    if (application.provider.locations.length === 0) {
      issues.push('At least one location is required');
      score -= 20;
    }

    // Check product compliance
    application.provider.items.forEach((item, index) => {
      if (!item.descriptor.name) {
        issues.push(`Product ${index + 1}: Name is required`);
        score -= 5;
      }
      if (!item.price.value) {
        issues.push(`Product ${index + 1}: Price is required`);
        score -= 5;
      }
    });

    return {
      isValid: issues.length === 0,
      issues,
      score: Math.max(0, score)
    };
  }

  /**
   * Generate BPP Configuration with auto-detection
   */
  async generateBPPConfig(userId: string, businessInfo: any, catalogData: any): Promise<{
    bppConfig: any;
    ondcCatalog: any;
    validation: {
      isValid: boolean;
      errors: string[];
      warnings: string[];
    };
  }> {
    // Auto-detect domains from catalog
    const categories = catalogData?.products?.map((p: any) => p.category) || [];
    const uniqueCategories = [...new Set(categories)];

    const domainMap: Record<string, string> = {
      'Fashion & Lifestyle': 'nic2004:14101',
      'Electronics & Appliances': 'nic2004:26401',
      'Food & Beverages': 'nic2004:55201',
      'Health & Personal Care': 'nic2004:20221',
      'Home & Garden': 'nic2004:46411',
      'Sports & Fitness': 'nic2004:32301',
      'Automotive': 'nic2004:29301',
      'Books & Media': 'nic2004:58111'
    };

    const primaryDomain = domainMap[uniqueCategories[0] as keyof typeof domainMap] || 'nic2004:52110';
    const supportedDomains = uniqueCategories.map(cat => domainMap[cat as keyof typeof domainMap]).filter(Boolean);

    // Generate BPP ID
    const bppId = `ondc.bpp.${userId.substring(0, 8)}.${Date.now()}`;

    // Create BPP configuration
    const bppConfig = {
      bpp_descriptor: {
        name: businessInfo?.businessName || 'ONDC Provider',
        code: bppId,
        short_desc: businessInfo?.description?.substring(0, 100) || 'ONDC provider implementation',
        long_desc: businessInfo?.description || 'Complete ONDC provider implementation',
        images: businessInfo?.logo ? [businessInfo.logo] : []
      },
      bpp_fulfillments: [
        {
          id: "F1",
          type: "Delivery",
          tracking: true
        },
        {
          id: "F2",
          type: "Self-Pickup",
          tracking: false
        }
      ],
      bpp_payments: [
        {
          id: "P1",
          type: "ON-ORDER",
          collected_by: "BPP"
        },
        {
          id: "P2",
          type: "POST-FULFILLMENT",
          collected_by: "BPP"
        }
      ],
      bpp_id: bppId,
      bpp_uri: `https://${bppId}.ondc.org`,
      domain: primaryDomain,
      supported_domains: supportedDomains,
      country: "IND",
      city: "std:080", // Bangalore
      ttl: "PT30S",
      webhook_url: `https://${bppId}.ondc.org/webhook`,
      api_key: `api_key_${userId}`,
      secret_key: `secret_key_${userId}`,
      support_details: {
        email: businessInfo?.email || 'support@example.com',
        phone: businessInfo?.phone || '+91-XXXXXXXXXX'
      },
      business_details: {
        gstin: businessInfo?.gstin,
        pan: businessInfo?.pan,
        address: businessInfo?.address,
        categories: uniqueCategories,
        total_products: catalogData?.products?.length || 0
      },
      compliance_score: catalogData?.summary?.averageConfidence || 0,
      created_at: new Date().toISOString()
    };

    // Create ONDC catalog
    const ondcCatalog = {
      '@context': 'https://ondc.org/schema',
      catalog: {
        descriptor: {
          name: `${businessInfo?.businessName || 'Provider'} Catalog`,
          short_desc: `Product catalog for ${businessInfo?.businessName || 'Provider'}`,
          long_desc: `Complete product catalog with ${catalogData?.products?.length || 0} items`
        },
        providers: [{
          id: `provider-${userId}`,
          descriptor: {
            name: businessInfo?.businessName || 'ONDC Provider',
            short_desc: businessInfo?.description?.substring(0, 100) || 'ONDC provider',
            long_desc: businessInfo?.description || 'Complete ONDC provider implementation',
            images: businessInfo?.logo ? [businessInfo.logo] : []
          },
          categories: uniqueCategories.map((cat: string, index: number) => ({
            id: `C${index + 1}`,
            descriptor: {
              name: cat
            },
            tags: [{
              code: "type",
              list: [{ code: "type", value: "product" }]
            }]
          })),
          items: (catalogData?.products || []).slice(0, 100).map((product: any, index: number) => ({
            id: product.id || `item-${index + 1}`,
            descriptor: {
              name: product.name,
              code: product.sku,
              short_desc: product.description?.substring(0, 100),
              long_desc: product.description,
              images: product.images || []
            },
            price: {
              currency: 'INR',
              value: product.price?.toString(),
              maximum_value: product.mrp?.toString()
            },
            category_id: `C${uniqueCategories.indexOf(product.category) + 1}`,
            fulfillment_id: 'F1',
            location_id: 'L1',
            quantity: {
              available: { count: product.stockQuantity || 10 },
              maximum: { count: product.stockQuantity || 10 }
            },
            tags: product.tags || []
          })),
          fulfillments: [
            {
              id: "F1",
              type: "Delivery",
              tracking: true
            }
          ],
          payments: [
            {
              id: "P1",
              type: "ON-ORDER",
              collected_by: "BPP"
            }
          ],
          locations: [{
            id: "L1",
            descriptor: {
              name: `${businessInfo?.businessName || 'Provider'} Main Location`
            },
            address: {
              street: businessInfo?.address || 'Business Address',
              locality: 'Business Locality',
              city: 'Bangalore',
              state: 'Karnataka',
              area_code: '560001'
            },
            gps: '12.9716,77.5946'
          }]
        }]
      }
    };

    // Validate configuration
    const validation = this.validateBPPConfig(bppConfig, ondcCatalog);

    return {
      bppConfig,
      ondcCatalog,
      validation
    };
  }

  /**
   * Validate BPP configuration and catalog
   */
  private validateBPPConfig(bppConfig: any, ondcCatalog: any): {
    isValid: boolean;
    errors: string[];
    warnings: string[];
  } {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Required BPP config fields
    if (!bppConfig.bpp_id) errors.push('BPP ID is required');
    if (!bppConfig.bpp_uri) errors.push('BPP URI is required');
    if (!bppConfig.domain) errors.push('Domain is required');
    if (!bppConfig.country || bppConfig.country !== 'IND') errors.push('Country must be IND');
    if (!bppConfig.city || !bppConfig.city.startsWith('std:')) errors.push('City must be in std: format');

    // Provider validation
    if (!bppConfig.bpp_descriptor?.name) errors.push('Provider name is required');
    if (!bppConfig.support_details?.email) errors.push('Support email is required');

    // Domain validation
    if (!bppConfig.domain.startsWith('nic2004:')) {
      errors.push('Domain must be in nic2004: format');
    }

    // Catalog validation
    if (!ondcCatalog.catalog?.providers?.length) {
      errors.push('At least one provider required in catalog');
    }

    const provider = ondcCatalog.catalog.providers[0];
    if (!provider.items?.length) {
      errors.push('At least one item required in catalog');
    }

    // Item validation
    provider.items?.forEach((item: any, index: number) => {
      if (!item.descriptor?.name) {
        errors.push(`Item ${index + 1}: Name is required`);
      }
      if (!item.price?.value) {
        errors.push(`Item ${index + 1}: Price is required`);
      }
      if (!item.category_id) {
        errors.push(`Item ${index + 1}: Category ID is required`);
      }
    });

    // Warnings
    if (!bppConfig.webhook_url) {
      warnings.push('Webhook URL not configured - real-time updates will not work');
    }

    if (provider.items?.length < 10) {
      warnings.push('Low number of items - consider adding more products for better discoverability');
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings
    };
  }

  /**
   * Generate ONDC API payloads with field mapping from business data
   */
  async generateONDCAPIPayload(
    action: 'search' | 'select' | 'init' | 'confirm' | 'track' | 'cancel',
    userId: string,
    businessInfo: any,
    catalogData: any,
    bppConfig: any,
    customParams?: any
  ): Promise<{
    context: any;
    message: any;
    signature?: string;
  }> {
    const transactionId = this.generateTransactionId();
    const messageId = this.generateMessageId();

    const baseContext: any = {
      domain: bppConfig?.domain || 'nic2004:52110',
      country: 'IND',
      city: 'std:080',
      action,
      core_version: '1.2.0',
      bap_id: 'buyer-app.ondc.org',
      bap_uri: 'https://buyer-app.ondc.org/protocol/v1',
      transaction_id: transactionId,
      message_id: messageId,
      timestamp: new Date().toISOString(),
      ttl: 'PT30S'
    };

    let message: any = {};

    switch (action) {
      case 'search':
        message = {
          intent: {
            item: {
              descriptor: {
                name: customParams?.searchQuery || 'Coffee'
              }
            },
            fulfillment: {
              type: 'Delivery',
              end: {
                location: {
                  gps: customParams?.location || '12.9351929,77.6239478'
                }
              }
            },
            payment: {
              '@ondc/org/buyer_app_finder_fee_type': 'percent',
              '@ondc/org/buyer_app_finder_fee_amount': '3.0'
            }
          }
        };
        break;

      case 'select':
        baseContext.bpp_id = bppConfig?.bpp_id;
        baseContext.bpp_uri = bppConfig?.bpp_uri;
        message = {
          order: {
            provider: {
              id: customParams?.providerId || 'P1'
            },
            items: (customParams?.items || [{
              id: 'I1',
              quantity: { count: 2 }
            }]).map((item: any) => ({
              id: item.id,
              quantity: { count: item.quantity || 1 },
              location_id: item.location_id || 'L1'
            })),
            fulfillments: [{
              id: 'F1',
              type: 'Delivery',
              tracking: true,
              '@ondc/org/provider_name': businessInfo?.businessName || 'Provider',
              '@ondc/org/category': 'Delivery',
              '@ondc/org/TAT': 'PT60M'
            }]
          }
        };
        break;

      case 'init':
        baseContext.bpp_id = bppConfig?.bpp_id;
        baseContext.bpp_uri = bppConfig?.bpp_uri;
        message = {
          order: {
            provider: {
              id: customParams?.providerId || 'P1'
            },
            items: (customParams?.items || [{
              id: 'I1',
              quantity: { count: 2 }
            }]).map((item: any) => ({
              id: item.id,
              quantity: { count: item.quantity || 1 },
              fulfillment_id: 'F1'
            })),
            billing: {
              name: customParams?.billing?.name || 'John Doe',
              address: {
                name: customParams?.billing?.name || 'John Doe',
                building: customParams?.billing?.building || '123',
                locality: customParams?.billing?.locality || 'ABC Street',
                city: customParams?.billing?.city || 'Bangalore',
                state: customParams?.billing?.state || 'Karnataka',
                country: 'IND',
                area_code: customParams?.billing?.area_code || '560001'
              },
              phone: customParams?.billing?.phone || '9876543210',
              email: customParams?.billing?.email || 'john.doe@example.com',
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString()
            },
            fulfillment: {
              id: 'F1',
              type: 'Delivery',
              tracking: true,
              '@ondc/org/provider_name': businessInfo?.businessName || 'Provider',
              '@ondc/org/category': 'Immediate Delivery',
              '@ondc/org/TAT': 'PT60M',
              end: {
                location: {
                  gps: customParams?.delivery?.gps || '12.9351929,77.6239478',
                  address: {
                    name: customParams?.delivery?.name || 'John Doe',
                    building: customParams?.delivery?.building || '123',
                    locality: customParams?.delivery?.locality || 'ABC Street',
                    city: customParams?.delivery?.city || 'Bangalore',
                    state: customParams?.delivery?.state || 'Karnataka',
                    country: 'IND',
                    area_code: customParams?.delivery?.area_code || '560001'
                  }
                },
                contact: {
                  phone: customParams?.delivery?.phone || '9876543210',
                  email: customParams?.delivery?.email || 'john.doe@example.com'
                },
                person: {
                  name: customParams?.delivery?.name || 'John Doe'
                },
                instructions: {
                  short_desc: customParams?.delivery?.instructions || 'Handle with care'
                }
              }
            },
            quote: customParams?.quote,
            payment: {
              '@ondc/org/buyer_app_finder_fee_type': 'percent',
              '@ondc/org/buyer_app_finder_fee_amount': '3.0',
              '@ondc/org/withholding_amount': '0.0',
              '@ondc/org/return_window': 'PT3H',
              '@ondc/org/settlement_basis': 'Collection',
              '@ondc/org/settlement_window': 'PT2D',
              collected_by: 'BPP',
              type: 'ON-ORDER',
              status: 'NOT-PAID'
            },
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
          }
        };
        break;

      case 'confirm':
        baseContext.bpp_id = bppConfig?.bpp_id;
        baseContext.bpp_uri = bppConfig?.bpp_uri;
        message = {
          order: {
            id: customParams?.orderId || 'O1',
            state: 'Created',
            updated_at: new Date().toISOString()
          }
        };
        break;

      case 'track':
        baseContext.bpp_id = bppConfig?.bpp_id;
        baseContext.bpp_uri = bppConfig?.bpp_uri;
        message = {
          order: {
            id: customParams?.orderId || 'O1'
          }
        };
        break;

      case 'cancel':
        baseContext.bpp_id = bppConfig?.bpp_id;
        baseContext.bpp_uri = bppConfig?.bpp_uri;
        message = {
          order: {
            id: customParams?.orderId || 'O1',
            cancellation_reason_id: customParams?.reasonId || '001'
          }
        };
        break;
    }

    // Generate signature for production use
    const payload = { context: baseContext, message };
    const signature = await this.generateONDCRequestSignature(payload);

    return {
      context: baseContext,
      message,
      signature
    };
  }

  /**
   * Generate ONDC request signature
   */
  private async generateONDCRequestSignature(payload: any): Promise<string> {
    // In production, this would use proper cryptographic signing
    // For now, return a mock signature
    const payloadString = JSON.stringify(payload);
    const mockSignature = `sig_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    return mockSignature;
  }

  /**
   * Send ONDC API request with proper error handling
   */
  async sendONDCAPIRequest(
    endpoint: string,
    payload: any,
    environment: 'sandbox' | 'staging' | 'production' = 'sandbox'
  ): Promise<{
    success: boolean;
    response?: any;
    error?: {
      type: 'NETWORK_ERROR' | 'VALIDATION_ERROR' | 'SIGNATURE_ERROR' | 'SCHEMA_ERROR' | 'TIMEOUT_ERROR';
      code: number;
      message: string;
      details?: any;
    };
    requestId: string;
    responseTime: number;
  }> {
    const startTime = Date.now();
    const requestId = payload.context?.transaction_id || this.generateTransactionId();

    try {
      const baseUrls = {
        sandbox: 'https://sandbox.ondc.org',
        staging: 'https://staging.ondc.org',
        production: 'https://api.ondc.org'
      };

      const url = `${baseUrls[environment]}${endpoint}`;

      // Add signature to headers if available
      const headers: any = {
        'Content-Type': 'application/json',
        'X-Request-ID': requestId,
        'X-Timestamp': new Date().toISOString()
      };

      if (payload.signature) {
        headers['X-Gateway-Authorization'] = payload.signature;
      }

      const response = await axios.post(url, payload, {
        headers,
        timeout: 30000,
        validateStatus: (status) => status < 600 // Accept all status codes for error handling
      });

      const responseTime = Date.now() - startTime;

      // Handle different response status codes
      if (response.status >= 200 && response.status < 300) {
        return {
          success: true,
          response: response.data,
          requestId,
          responseTime
        };
      } else {
        return {
          success: false,
          error: this.categorizeONDCError(response.status, response.data),
          requestId,
          responseTime
        };
      }

    } catch (error: any) {
      const responseTime = Date.now() - startTime;

      if (error.code === 'ECONNABORTED') {
        return {
          success: false,
          error: {
            type: 'TIMEOUT_ERROR',
            code: 408,
            message: 'Request timeout - ONDC network may be slow',
            details: error.message
          },
          requestId,
          responseTime
        };
      }

      if (error.response) {
        return {
          success: false,
          error: this.categorizeONDCError(error.response.status, error.response.data),
          requestId,
          responseTime
        };
      }

      return {
        success: false,
        error: {
          type: 'NETWORK_ERROR',
          code: 0,
          message: 'Network error - unable to reach ONDC network',
          details: error.message
        },
        requestId,
        responseTime
      };
    }
  }

  /**
   * Categorize ONDC API errors
   */
  private categorizeONDCError(statusCode: number, responseData: any): {
    type: 'NETWORK_ERROR' | 'VALIDATION_ERROR' | 'SIGNATURE_ERROR' | 'SCHEMA_ERROR' | 'TIMEOUT_ERROR';
    code: number;
    message: string;
    details?: any;
  } {
    switch (statusCode) {
      case 400:
        return {
          type: 'VALIDATION_ERROR',
          code: 400,
          message: 'Bad Request - Invalid payload structure',
          details: responseData?.error || responseData
        };

      case 401:
        return {
          type: 'SIGNATURE_ERROR',
          code: 401,
          message: 'Unauthorized - Invalid or missing signature',
          details: 'Check your API credentials and signing process'
        };

      case 403:
        return {
          type: 'SIGNATURE_ERROR',
          code: 403,
          message: 'Forbidden - Access denied or invalid permissions',
          details: 'Verify your BPP registration and API keys'
        };

      case 404:
        return {
          type: 'VALIDATION_ERROR',
          code: 404,
          message: 'Not Found - Endpoint or resource does not exist',
          details: 'Check the API endpoint URL'
        };

      case 422:
        return {
          type: 'SCHEMA_ERROR',
          code: 422,
          message: 'Schema Validation Error - Payload does not match ONDC schema',
          details: responseData?.error || responseData
        };

      case 500:
        return {
          type: 'NETWORK_ERROR',
          code: 500,
          message: 'Internal Server Error - ONDC network issue',
          details: 'Try again later or contact ONDC support'
        };

      case 502:
      case 503:
      case 504:
        return {
          type: 'NETWORK_ERROR',
          code: statusCode,
          message: 'Gateway Error - ONDC network temporarily unavailable',
          details: 'Service may be down for maintenance'
        };

      default:
        return {
          type: 'NETWORK_ERROR',
          code: statusCode,
          message: `HTTP ${statusCode} - Unexpected error`,
          details: responseData
        };
    }
  }

  /**
   * Log API request/response for debugging
   */
  async logAPIRequest(
    userId: string,
    endpoint: string,
    request: any,
    response: any,
    error?: any
  ): Promise<void> {
    const pool = getPool();
    if (!pool) return;

    try {
      await pool.query(
        `INSERT INTO api_logs (
          id, user_id, endpoint, request_payload, response_payload, error_details,
          status_code, response_time, created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [
          this.generateTransactionId(),
          userId,
          endpoint,
          JSON.stringify(request),
          JSON.stringify(response),
          error ? JSON.stringify(error) : null,
          response?.status || error?.code || null,
          response?.responseTime || null,
          new Date().toISOString()
        ]
      );
    } catch (dbError) {
      console.warn('Failed to log API request:', dbError);
    }
  }

  /**
   * Get callback logs for webhook monitoring
   */
  async getCallbackLogs(userId: string, limit: number = 50): Promise<any[]> {
    const pool = getPool();
    if (!pool) return [];

    try {
      const result = await pool.query(
        `SELECT * FROM callback_logs
         WHERE user_id = $1
         ORDER BY created_at DESC
         LIMIT $2`,
        [userId, limit]
      );

      return result.rows.map(row => ({
        id: row.id,
        action: row.action,
        payload: row.payload,
        status: row.status,
        created_at: row.created_at,
        response: row.response
      }));
    } catch (dbError) {
      console.warn('Failed to get callback logs:', dbError);
      return [];
    }
  }
}

export const ondcIntegrationService = new ONDCIntegrationService();
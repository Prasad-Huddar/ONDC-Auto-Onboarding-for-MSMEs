import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import { getPool } from '../db.js';
import { matchONDCTaxonomy } from '../../shared/ondcTaxonomy.js';
import { validateBusinessProfile } from '../validators/ondcValidator.js';

export interface BusinessProfileInput {
  id?: string;
  user_id?: string;
  businessName?: string;
  business_name?: string;
  legalName?: string;
  legal_name?: string;
  businessType?: string;
  business_type?: string;
  enterpriseType?: string;
  enterprise_type?: string;
  gstin?: string;
  pan?: string;
  udyam?: string;
  fssai_license?: string;
  shop_license?: string;
  address?: string;
  registered_address?: string;
  city?: string;
  state?: string;
  pincode?: string;
  email?: string;
  phone?: string;
  bankAccount?: string;
  bank_account?: string;
  bank_account_number?: string;
  ifsc?: string;
  ifsc_code?: string;
  bank_ifsc?: string;
  bankName?: string;
  bank_name?: string;
  ownerName?: string;
  owner_name?: string;
  gps?: string;
}

export interface ProductInput {
  id: string;
  name: string;
  description?: string;
  price: number;
  mrp?: number;
  category?: string;
  subcategory?: string;
  taxonomyCode?: string;
  taxonomy_code?: string;
  hsnCode?: string;
  hsn_code?: string;
  sku?: string;
  brand?: string;
  unit?: string;
  currency?: string;
  images?: string[];
  attributes?: Record<string, any>;
  stockQuantity?: number;
  stock_quantity?: number;
  ondcDomain?: string;
}

export interface BPPGenerateOptions {
  bppUri?: string;
  domain?: string;
  supportedDomains?: string[];
  supportedApis?: string[];
  fulfillmentTypes?: string[];
  paymentMethods?: string[];
  baseOrigin?: string;
}

export interface ValidationOutcome {
  isValid: boolean;
  complianceScore: number;
  errors: Array<{ field: string; message: string; severity: 'critical' | 'error' }>;
  warnings: Array<{ field: string; message: string }>;
  checksPassed: number;
  totalChecks: number;
}

function parseJsonSafe<T = any>(val: any, fallback: T): T {
  if (val == null) return fallback;
  if (typeof val === 'string') {
    try {
      return JSON.parse(val);
    } catch {
      return fallback;
    }
  }
  return val as T;
}

function generateOndcKeypairs() {
  const { publicKey: signingPublicKey, privateKey: signingPrivateKey } = crypto.generateKeyPairSync('ed25519', {
    publicKeyEncoding: { type: 'spki', format: 'der' },
    privateKeyEncoding: { type: 'pkcs8', format: 'der' },
  });
  const { publicKey: encryptionPublicKey, privateKey: encryptionPrivateKey } = crypto.generateKeyPairSync('x25519', {
    publicKeyEncoding: { type: 'spki', format: 'der' },
    privateKeyEncoding: { type: 'pkcs8', format: 'der' },
  });

  return {
    unique_key_id: `uk_${crypto.randomBytes(8).toString('hex')}`,
    signing_public_key: signingPublicKey.toString('base64'),
    signing_private_key: signingPrivateKey.toString('base64'),
    encryption_public_key: encryptionPublicKey.toString('base64'),
    encryption_private_key: encryptionPrivateKey.toString('base64'),
    algorithm: 'Ed25519 / X25519 (ONDC v1.2.0)',
  };
}

function deriveSubscriberId(businessName: string, gstin: string, userId: string): string {
  const slug = (businessName || 'msme-seller')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 24) || 'msme-seller';
  const suffix = gstin && gstin.length >= 6
    ? gstin.slice(0, 6).toLowerCase()
    : crypto.createHash('sha1').update(userId || 'anon').digest('hex').slice(0, 6);
  return `${slug}-${suffix}.ondc-seller.local`;
}

function normalizeProfile(raw: BusinessProfileInput = {}) {
  const businessName = raw.businessName || raw.business_name || raw.legalName || raw.legal_name || '';
  const legalName = raw.legalName || raw.legal_name || businessName;
  const gstin = (raw.gstin || '').toUpperCase().trim();
  const pan = (raw.pan || (gstin.length === 15 ? gstin.slice(2, 12) : '')).toUpperCase().trim();
  const udyam = (raw.udyam || '').toUpperCase().trim();
  const fssai = (raw.fssai_license || '').trim();
  const address = raw.registered_address || raw.address || '';
  const city = raw.city || 'Bengaluru';
  const state = raw.state || 'Karnataka';
  const pincode = (raw.pincode || '560001').trim();
  const email = raw.email || '';
  const phone = raw.phone || '';
  const bankAccount = raw.bank_account_number || raw.bankAccount || raw.bank_account || '';
  const ifsc = (raw.bank_ifsc || raw.ifsc_code || raw.ifsc || '').toUpperCase().trim();
  const bankName = raw.bank_name || raw.bankName || '';
  const ownerName = raw.owner_name || raw.ownerName || '';
  const businessType = raw.business_type || raw.businessType || raw.enterprise_type || raw.enterpriseType || 'Retail';

  return {
    businessName,
    legalName,
    gstin,
    pan,
    udyam,
    fssai,
    shopLicense: raw.shop_license || '',
    address,
    city,
    state,
    pincode,
    email,
    phone,
    bankAccount,
    ifsc,
    bankName,
    ownerName,
    businessType,
    gps: raw.gps || '12.9716,77.5946',
  };
}

function inferDomainsFromProducts(products: ProductInput[], fallbackDomain = 'ONDC:RET12'): string[] {
  const domainSet = new Set<string>();
  for (const p of products) {
    const attrs = parseJsonSafe<Record<string, any>>(p.attributes, {});
    const explicitDomain = p.ondcDomain || attrs.ondcDomain;
    if (explicitDomain && explicitDomain.startsWith('ONDC:')) {
      domainSet.add(explicitDomain);
      continue;
    }
    const match = matchONDCTaxonomy({
      name: p.name || '',
      category: p.category || '',
      description: p.description || '',
      detectedObjects: Array.isArray(attrs.detectedObjects) ? attrs.detectedObjects : undefined,
    });
    domainSet.add(match.ondcDomain || fallbackDomain);
  }
  if (domainSet.size === 0) domainSet.add(fallbackDomain);
  return Array.from(domainSet);
}

class BPPAutoGenerationService {
  private outputBaseDir: string;
  private retailBppDir: string;

  constructor() {
    this.outputBaseDir = path.join(process.cwd(), 'generated', 'bpp');
    this.retailBppDir = path.join(process.cwd(), 'retail-bpp');
  }

  /**
   * Generate complete ONDC v1.2.0 BPP Seller App Configuration
   */
  async generateBPPConfig(businessProfile: BusinessProfileInput, options: BPPGenerateOptions = {}) {
    const profile = normalizeProfile(businessProfile);
    const userId = businessProfile.user_id || 'anonymous';
    const subscriberId = deriveSubscriberId(profile.businessName, profile.gstin, userId);
    const port = process.env.PORT || process.env.BPP_PORT || '8080';
    const origin = (options.baseOrigin || process.env.BPP_PUBLIC_URL || `http://localhost:${port}`).replace(/\/$/, '');
    const bppUri = options.bppUri || `${origin}/api/bpp`;
    const primaryDomain = options.domain || 'ONDC:RET12';
    const supportedDomains = options.supportedDomains?.length ? options.supportedDomains : [primaryDomain];
    const supportedApis = options.supportedApis?.length
      ? options.supportedApis
      : ['search', 'select', 'init', 'confirm', 'status', 'track', 'cancel'];

    const keys = generateOndcKeypairs();
    const providerId = `P_${crypto.createHash('md5').update(subscriberId).digest('hex').slice(0, 8).toUpperCase()}`;

    const config = {
      schema_version: '1.2.0',
      generated_at: new Date().toISOString(),
      user_id: userId,
      subscriber_id: subscriberId,
      bpp_id: subscriberId,
      bpp_uri: bppUri,
      callback_url: `${bppUri}/callbacks`,
      country: 'IND',
      city: `std:${profile.pincode.slice(0, 3) || '080'}`,
      domain: primaryDomain,
      supported_domains: supportedDomains,
      supported_apis: supportedApis,
      environment: process.env.ONDC_ENV || 'staging',
      keys,
      provider: {
        id: providerId,
        descriptor: {
          name: profile.businessName || profile.legalName || 'Unnamed MSME Seller',
          short_desc: `${profile.businessName || 'Seller'} — ${profile.businessType} ONDC Seller`,
          long_desc: `${profile.legalName || profile.businessName || 'MSME Seller'} operating at ${profile.address || profile.city}`,
          symbol: '/placeholder.svg',
          images: ['/placeholder.svg'],
        },
        gstin: profile.gstin,
        pan: profile.pan,
        udyam: profile.udyam,
        fssai_license_no: profile.fssai,
        shop_license_no: profile.shopLicense,
        locations: [
          {
            id: 'L1',
            gps: profile.gps,
            address: {
              street: profile.address,
              locality: profile.city,
              city: profile.city,
              state: profile.state,
              country: 'IND',
              area_code: profile.pincode,
            },
            time: {
              days: '1,2,3,4,5,6,7',
              schedule: {
                holidays: [],
                frequency: 'PT4H',
                times: ['09:00', '21:00'],
              },
              range: {
                start: '0900',
                end: '2100',
              },
            },
          },
        ],
        settlement_details: {
          settlement_counterparty: 'seller-app',
          settlement_phase: 'sale-amount',
          settlement_type: 'neft',
          settlement_bank_account_no: profile.bankAccount,
          settlement_ifsc_code: profile.ifsc,
          bank_name: profile.bankName,
          beneficiary_name: profile.legalName || profile.businessName,
        },
      },
      support: {
        email: profile.email,
        phone: profile.phone,
        uri: bppUri,
      },
      fulfillments: [
        {
          id: 'F1',
          type: 'Delivery',
          contact: {
            phone: profile.phone,
            email: profile.email,
          },
          tracking: true,
        },
        {
          id: 'F2',
          type: 'Self-Pickup',
          contact: {
            phone: profile.phone,
            email: profile.email,
          },
          tracking: false,
        },
      ],
      payments: [
        {
          type: 'ON-ORDER',
          collected_by: 'BAP',
          '@ondc/org/buyer_app_finder_fee_type': 'percent',
          '@ondc/org/buyer_app_finder_fee_amount': '3.0',
          '@ondc/org/settlement_details': [
            {
              settlement_counterparty: 'seller-app',
              settlement_phase: 'sale-amount',
              settlement_type: 'neft',
              settlement_bank_account_no: profile.bankAccount,
              settlement_ifsc_code: profile.ifsc,
              beneficiary_name: profile.legalName || profile.businessName,
              bank_name: profile.bankName,
            },
          ],
        },
      ],
      api_endpoints: Object.fromEntries(
        supportedApis.map((api) => [api, `${bppUri}/${api}`])
      ),
    };

    return config;
  }

  /**
   * Generate ONDC v1.2.0 Beckn Catalog JSON from user's real DB products
   */
  async generateBPPCatalog(products: ProductInput[], businessProfile: BusinessProfileInput = {}, config?: any) {
    const profile = normalizeProfile(businessProfile);
    const domains = config?.supported_domains || inferDomainsFromProducts(products);
    const primaryDomain = config?.domain || domains[0] || 'ONDC:RET12';
    const providerId = config?.provider?.id || 'P1';
    const nowIso = new Date().toISOString();

    const mappedItems = (products || []).map((raw, idx) => {
      const attrs = parseJsonSafe<Record<string, any>>(raw.attributes, {});
      const match = matchONDCTaxonomy({
        name: raw.name || `Item ${idx + 1}`,
        category: raw.category || '',
        description: raw.description || '',
        subcategory: raw.subcategory || attrs.subcategory || '',
        detectedObjects: attrs.detectedObjects,
      });

      const taxonomyCode = (raw.taxonomy_code || raw.taxonomyCode || match.taxonomyCode).startsWith('nic2004:')
        ? (raw.taxonomy_code || raw.taxonomyCode || match.taxonomyCode)
        : match.taxonomyCode;

      const hsnCode = raw.hsn_code || raw.hsnCode || attrs.hsnCode || match.hsnCode;
      const numericPrice = Math.max(1, Number(raw.price || 100));
      const numericMrp = Math.max(numericPrice, Number(raw.mrp || Math.round(numericPrice * 1.15)));
      const stockQty = Number(raw.stock_quantity ?? raw.stockQuantity ?? 25);
      const imageList = Array.isArray(raw.images) && raw.images.length > 0 ? raw.images : ['/placeholder.svg'];

      const tagList = [
        { code: 'hsn_code', value: hsnCode },
        { code: 'taxonomy_code', value: taxonomyCode },
        { code: 'ondc_domain', value: attrs.ondcDomain || match.ondcDomain },
        ...(attrs.color ? [{ code: 'colour', value: String(attrs.color) }] : []),
        ...(attrs.colorHex ? [{ code: 'colour_hex', value: String(attrs.colorHex) }] : []),
        ...(raw.brand || attrs.brand ? [{ code: 'brand', value: String(raw.brand || attrs.brand) }] : []),
      ];

      return {
        id: String(raw.id),
        descriptor: {
          name: raw.name || `Product ${idx + 1}`,
          code: `1:${raw.sku || String(raw.id).slice(0, 8)}`,
          symbol: imageList[0],
          short_desc: (raw.description || raw.name || '').slice(0, 140),
          long_desc:
            raw.description && raw.description.trim().length >= 20
              ? raw.description
              : `${raw.name || 'Product'} in ${match.category} (${match.subcategory}), NIC ${taxonomyCode}`,
          images: imageList,
        },
        price: {
          currency: raw.currency || 'INR',
          value: numericPrice.toFixed(2),
          maximum_value: numericMrp.toFixed(2),
        },
        quantity: {
          unitized: {
            measure: {
              unit: raw.unit || 'unit',
              value: '1',
            },
          },
          available: { count: String(Math.max(0, stockQty)) },
          maximum: { count: String(Math.min(20, Math.max(1, stockQty))) },
        },
        category_id: taxonomyCode,
        fulfillment_id: 'F1',
        location_id: 'L1',
        time: {
          label: 'enable',
          timestamp: nowIso,
        },
        '@ondc/org/returnable': true,
        '@ondc/org/cancellable': true,
        '@ondc/org/return_window': 'P7D',
        '@ondc/org/seller_pickup_return': true,
        '@ondc/org/time_to_ship': 'PT45M',
        '@ondc/org/available_on_cod': true,
        '@ondc/org/contact_details_consumer_care': `${profile.businessName || 'Seller'},${profile.email || 'support@seller.in'},${profile.phone || '9999999999'}`,
        tags: [
          {
            code: 'attribute',
            list: tagList,
          },
        ],
      };
    });

    const uniqueCategories = Array.from(
      new Map(
        mappedItems.map((item) => [
          item.category_id,
          {
            id: item.category_id,
            descriptor: { name: item.category_id },
          },
        ])
      ).values()
    );

    return {
      context: {
        domain: primaryDomain,
        country: 'IND',
        city: config?.city || 'std:080',
        action: 'on_search',
        core_version: '1.2.0',
        bpp_id: config?.bpp_id || 'msme-seller.ondc-seller.local',
        bpp_uri: config?.bpp_uri || 'http://localhost:8080/api/bpp',
        transaction_id: crypto.randomUUID(),
        message_id: crypto.randomUUID(),
        timestamp: nowIso,
      },
      message: {
        catalog: {
          'bpp/descriptor': config?.provider?.descriptor || {
            name: profile.businessName || 'MSME Seller',
            short_desc: `${profile.businessName || 'MSME Seller'} Catalog`,
            long_desc: `${profile.legalName || profile.businessName || 'MSME Seller'} ONDC Catalog`,
            images: ['/placeholder.svg'],
          },
          'bpp/fulfillments': config?.fulfillments || [
            { id: 'F1', type: 'Delivery' },
            { id: 'F2', type: 'Self-Pickup' },
          ],
          'bpp/providers': [
            {
              id: providerId,
              time: { label: 'enable', timestamp: nowIso },
              descriptor: config?.provider?.descriptor || {
                name: profile.businessName || 'MSME Seller',
                short_desc: profile.businessType || 'Retail',
                long_desc: profile.address || 'Registered ONDC Seller',
                images: ['/placeholder.svg'],
              },
              locations: config?.provider?.locations || [
                {
                  id: 'L1',
                  gps: profile.gps,
                  address: {
                    street: profile.address,
                    city: profile.city,
                    state: profile.state,
                    country: 'IND',
                    area_code: profile.pincode,
                  },
                },
              ],
              categories: uniqueCategories,
              items: mappedItems,
              fulfillments: config?.fulfillments || [{ id: 'F1', type: 'Delivery' }],
            },
          ],
        },
      },
    };
  }

  /**
   * Generate ready-to-use ONDC v1.2.0 Beckn protocol request payload templates
   */
  generatePayloadTemplates(config: any, catalog: any) {
    const provider = catalog?.message?.catalog?.['bpp/providers']?.[0] || {};
    const firstItem = provider.items?.[0];
    const sampleItemId = firstItem?.id || 'ITEM-1';
    const sampleItemPrice = firstItem?.price?.value || '100.00';
    const providerId = provider.id || config.provider?.id || 'P1';
    const pincode = config.provider?.locations?.[0]?.address?.area_code || '560001';
    const gps = config.provider?.locations?.[0]?.gps || '12.9716,77.5946';

    const baseContext = (action: string) => ({
      domain: config.domain || 'ONDC:RET12',
      country: 'IND',
      city: config.city || 'std:080',
      action,
      core_version: '1.2.0',
      bap_id: 'ondc-buyer-app.example.in',
      bap_uri: `${config.bpp_uri}/callbacks`,
      bpp_id: config.bpp_id,
      bpp_uri: config.bpp_uri,
      transaction_id: `TXN-${crypto.randomUUID().slice(0, 8)}`,
      message_id: `MSG-${crypto.randomUUID().slice(0, 8)}`,
      timestamp: new Date().toISOString(),
      ttl: 'PT30S',
    });

    return {
      search: {
        context: baseContext('search'),
        message: {
          intent: {
            item: { descriptor: { name: firstItem?.descriptor?.name || '' } },
            fulfillment: {
              type: 'Delivery',
              end: { location: { gps, address: { area_code: pincode } } },
            },
            payment: { '@ondc/org/buyer_app_finder_fee_type': 'percent', '@ondc/org/buyer_app_finder_fee_amount': '3.0' },
          },
        },
      },
      select: {
        context: baseContext('select'),
        message: {
          order: {
            provider: { id: providerId, locations: [{ id: 'L1' }] },
            items: [{ id: sampleItemId, location_id: 'L1', quantity: { count: 1 } }],
            fulfillments: [{ end: { location: { gps, address: { area_code: pincode } } } }],
          },
        },
      },
      init: {
        context: baseContext('init'),
        message: {
          order: {
            provider: { id: providerId, locations: [{ id: 'L1' }] },
            items: [{ id: sampleItemId, fulfillment_id: 'F1', quantity: { count: 1 } }],
            billing: {
              name: 'Demo Buyer',
              address: {
                name: 'Demo Buyer',
                building: '12 MG Road',
                locality: config.provider?.locations?.[0]?.address?.city || 'Bengaluru',
                city: config.provider?.locations?.[0]?.address?.city || 'Bengaluru',
                state: config.provider?.locations?.[0]?.address?.state || 'Karnataka',
                country: 'IND',
                area_code: pincode,
              },
              email: 'buyer@example.in',
              phone: '9876543210',
            },
            fulfillments: [
              {
                id: 'F1',
                type: 'Delivery',
                end: {
                  contact: { email: 'buyer@example.in', phone: '9876543210' },
                  location: { gps, address: { area_code: pincode, city: config.provider?.locations?.[0]?.address?.city || 'Bengaluru' } },
                },
              },
            ],
          },
        },
      },
      confirm: {
        context: baseContext('confirm'),
        message: {
          order: {
            id: `ORD-${Date.now()}`,
            state: 'Created',
            provider: { id: providerId, locations: [{ id: 'L1' }] },
            items: [{ id: sampleItemId, fulfillment_id: 'F1', quantity: { count: 1 } }],
            billing: {
              name: 'Demo Buyer',
              phone: '9876543210',
              email: 'buyer@example.in',
              address: { city: config.provider?.locations?.[0]?.address?.city || 'Bengaluru', area_code: pincode, country: 'IND' },
            },
            fulfillments: [{ id: 'F1', type: 'Delivery', end: { location: { gps, address: { area_code: pincode } } } }],
            payment: {
              type: 'ON-ORDER',
              collected_by: 'BAP',
              status: 'PAID',
              params: { amount: sampleItemPrice, currency: 'INR', transaction_id: `PAY-${Date.now()}` },
            },
          },
        },
      },
      status: {
        context: baseContext('status'),
        message: { order_id: 'ORD-LATEST' },
      },
      track: {
        context: baseContext('track'),
        message: { order_id: 'ORD-LATEST' },
      },
      cancel: {
        context: baseContext('cancel'),
        message: { order_id: 'ORD-LATEST', cancellation_reason_id: '001' },
      },
    };
  }

  /**
   * Generate OpenAPI 3.0.3 API Specification for the ONDC BPP Seller App
   */
  generateOpenAPISpec(config: any) {
    const serverUrl = (config?.bpp_uri || 'http://localhost:8080/api/bpp').replace(/\/$/, '');
    const endpoints = ['search', 'select', 'init', 'confirm', 'status', 'track', 'cancel'];

    const paths: Record<string, any> = {
      '/health': {
        get: {
          summary: 'BPP Seller App Health Check',
          responses: {
            '200': { description: 'Seller app is live and ready to receive ONDC Beckn protocol requests' },
          },
        },
      },
    };

    for (const ep of endpoints) {
      paths[`/${ep}`] = {
        post: {
          summary: `ONDC v1.2.0 /${ep} endpoint`,
          description: `Handles Beckn /${ep} request and emits corresponding /on_${ep} callback`,
          parameters: [
            {
              name: 'X-User-Id',
              in: 'header',
              required: false,
              schema: { type: 'string' },
            },
          ],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['context', 'message'],
                  properties: {
                    context: { type: 'object' },
                    message: { type: 'object' },
                  },
                },
              },
            },
          },
          responses: {
            '200': {
              description: `ACK response returned immediately; on_${ep} callback recorded`,
            },
          },
        },
      };
    }

    return {
      openapi: '3.0.3',
      info: {
        title: `${config?.provider?.descriptor?.name || 'ONDC MSME'} BPP Seller App API`,
        version: '1.2.0',
        description: `Auto-generated ONDC Beckn Protocol v1.2.0 Seller App Specification (Subscriber ID: ${config?.subscriber_id || 'N/A'})`,
      },
      servers: [{ url: serverUrl }],
      paths,
    };
  }

  /**
   * Real TypeScript ONDC v1.2.0 BPP Config Validator (replaces missing compliance_validator.py)
   */
  async validateBPPConfig(config: any): Promise<ValidationOutcome> {
    const errors: ValidationOutcome['errors'] = [];
    const warnings: ValidationOutcome['warnings'] = [];
    let totalChecks = 8;
    let checksPassed = 0;

    if (config?.subscriber_id && config?.bpp_uri) {
      checksPassed++;
    } else {
      errors.push({ field: 'subscriber_id', message: 'Missing subscriber_id or bpp_uri', severity: 'critical' });
    }

    if (config?.keys?.signing_public_key && config?.keys?.encryption_public_key) {
      checksPassed++;
    } else {
      errors.push({ field: 'keys', message: 'Missing Ed25519 signing or X25519 encryption public keys', severity: 'critical' });
    }

    const profileValidation = validateBusinessProfile({
      business_name: config?.provider?.descriptor?.name,
      gstin: config?.provider?.gstin,
      pan: config?.provider?.pan,
      address: config?.provider?.locations?.[0]?.address?.street,
      city: config?.provider?.locations?.[0]?.address?.city,
      state: config?.provider?.locations?.[0]?.address?.state,
      pincode: config?.provider?.locations?.[0]?.address?.area_code,
      email: config?.support?.email,
      phone: config?.support?.phone,
    });

    if (profileValidation.errors.length === 0) {
      checksPassed += 4;
    } else {
      const gstErr = profileValidation.errors.some((e) => e.field.toLowerCase().includes('gst'));
      const panErr = profileValidation.errors.some((e) => e.field.toLowerCase().includes('pan'));
      const bankErr = profileValidation.errors.some((e) => e.field.toLowerCase().includes('bank') || e.field.toLowerCase().includes('ifsc'));
      const contactErr = profileValidation.errors.some((e) => e.field.toLowerCase().includes('email') || e.field.toLowerCase().includes('phone') || e.field.toLowerCase().includes('address'));
      if (!gstErr) checksPassed++;
      if (!panErr) checksPassed++;
      if (!bankErr) checksPassed++;
      if (!contactErr) checksPassed++;

      for (const e of profileValidation.errors) {
        errors.push({
          field: e.field,
          message: e.message,
          severity: e.severity === 'critical' ? 'critical' : 'error',
        });
      }
    }

    for (const w of profileValidation.warnings) {
      warnings.push({ field: w.field, message: w.message });
    }

    if (Array.isArray(config?.fulfillments) && config.fulfillments.length > 0) {
      checksPassed++;
    } else {
      errors.push({ field: 'fulfillments', message: 'At least one fulfillment option (Delivery/Self-Pickup) required', severity: 'error' });
    }

    if (Array.isArray(config?.supported_apis) && config.supported_apis.includes('search') && config.supported_apis.includes('confirm')) {
      checksPassed++;
    } else {
      errors.push({ field: 'supported_apis', message: 'Core Beckn APIs (search, select, init, confirm) must be enabled', severity: 'error' });
    }

    const complianceScore = Math.max(0, Math.min(100, Math.round((checksPassed / totalChecks) * 100)));
    return {
      isValid: errors.length === 0,
      complianceScore,
      errors,
      warnings,
      checksPassed,
      totalChecks,
    };
  }

  /**
   * Real TypeScript ONDC v1.2.0 Catalog Validator
   */
  async validateBPPCatalog(catalog: any): Promise<ValidationOutcome & { itemCount: number }> {
    const errors: ValidationOutcome['errors'] = [];
    const warnings: ValidationOutcome['warnings'] = [];
    const providers = catalog?.message?.catalog?.['bpp/providers'] || [];
    const items = providers[0]?.items || [];

    if (!providers.length || !items.length) {
      return {
        isValid: false,
        complianceScore: 0,
        errors: [{ field: 'items', message: 'Catalog contains zero items', severity: 'critical' }],
        warnings: [],
        checksPassed: 0,
        totalChecks: 5,
        itemCount: 0,
      };
    }

    let validNameCount = 0;
    let validPriceCount = 0;
    let validTaxonomyCount = 0;
    let validDescCount = 0;
    let validImageCount = 0;

    for (const item of items) {
      if (item?.descriptor?.name?.trim()) validNameCount++;
      if (Number(item?.price?.value) > 0 && item?.price?.currency === 'INR') validPriceCount++;
      if (typeof item?.category_id === 'string' && item.category_id.startsWith('nic2004:')) validTaxonomyCount++;
      if ((item?.descriptor?.long_desc || '').trim().length >= 20) validDescCount++;
      if (Array.isArray(item?.descriptor?.images) && item.descriptor.images.length > 0) validImageCount++;
    }

    const n = items.length;
    if (validNameCount < n) errors.push({ field: 'items.descriptor.name', message: `${n - validNameCount} item(s) missing name`, severity: 'critical' });
    if (validPriceCount < n) errors.push({ field: 'items.price', message: `${n - validPriceCount} item(s) missing valid INR price`, severity: 'critical' });
    if (validTaxonomyCount < n) errors.push({ field: 'items.category_id', message: `${n - validTaxonomyCount} item(s) missing NIC-2004 taxonomy code`, severity: 'critical' });
    if (validDescCount < n) warnings.push({ field: 'items.descriptor.long_desc', message: `${n - validDescCount} item(s) have short descriptions (<20 chars)` });
    if (validImageCount < n) warnings.push({ field: 'items.descriptor.images', message: `${n - validImageCount} item(s) missing product images` });

    const scoreParts = [
      validNameCount / n,
      validPriceCount / n,
      validTaxonomyCount / n,
      validDescCount / n,
      validImageCount / n,
    ];
    const complianceScore = Math.round((scoreParts.reduce((a, b) => a + b, 0) / scoreParts.length) * 100);

    return {
      isValid: errors.length === 0,
      complianceScore,
      errors,
      warnings,
      checksPassed: [validNameCount === n, validPriceCount === n, validTaxonomyCount === n, validDescCount === n, validImageCount === n].filter(Boolean).length,
      totalChecks: 5,
      itemCount: n,
    };
  }

  /**
   * One-Click Complete BPP Seller App Generation + DB Persistence + Retail-BPP Sync
   */
  async generateCompleteBPP(
    businessProfile: BusinessProfileInput,
    products: ProductInput[],
    userId: string = 'anonymous',
    options: BPPGenerateOptions = {}
  ) {
    const profileWithUser: BusinessProfileInput = { ...businessProfile, user_id: userId };
    const domains = options.supportedDomains?.length ? options.supportedDomains : inferDomainsFromProducts(products, options.domain || 'ONDC:RET12');

    const config = await this.generateBPPConfig(profileWithUser, {
      ...options,
      domain: options.domain || domains[0],
      supportedDomains: domains,
    });
    const catalog = await this.generateBPPCatalog(products, profileWithUser, config);
    const payloadTemplates = this.generatePayloadTemplates(config, catalog);
    const openApiSpec = this.generateOpenAPISpec(config);

    const [configValidation, catalogValidation] = await Promise.all([
      this.validateBPPConfig(config),
      this.validateBPPCatalog(catalog),
    ]);

    const overallScore = Math.round((configValidation.complianceScore + catalogValidation.complianceScore) / 2);

    // Write files to user-scoped directory & retail-bpp runtime directory
    const userDir = path.join(this.outputBaseDir, userId.replace(/[^a-zA-Z0-9_-]/g, '_'));
    const retailConfigDir = path.join(this.retailBppDir, 'config');
    const retailCatalogDir = path.join(this.retailBppDir, 'catalog');

    await Promise.all([
      fs.mkdir(userDir, { recursive: true }),
      fs.mkdir(retailConfigDir, { recursive: true }),
      fs.mkdir(retailCatalogDir, { recursive: true }),
    ]);

    const configStr = JSON.stringify(config, null, 2);
    const catalogStr = JSON.stringify(catalog, null, 2);
    const templatesStr = JSON.stringify(payloadTemplates, null, 2);
    const openApiStr = JSON.stringify(openApiSpec, null, 2);

    await Promise.all([
      fs.writeFile(path.join(userDir, 'bpp-config.json'), configStr),
      fs.writeFile(path.join(userDir, 'ondc-catalog.json'), catalogStr),
      fs.writeFile(path.join(userDir, 'payload-templates.json'), templatesStr),
      fs.writeFile(path.join(userDir, 'openapi-spec.json'), openApiStr),
      fs.writeFile(path.join(retailConfigDir, 'bpp-config.json'), configStr),
      fs.writeFile(path.join(retailCatalogDir, 'ondc-catalog.json'), catalogStr),
    ]);

    // Persist into PostgreSQL `bpp_configurations`
    const pool = getPool();
    if (pool) {
      const fullConfigJson = {
        ...config,
        payloadTemplates,
        openApiSpec,
        validation: {
          config: configValidation,
          catalog: catalogValidation,
          overallScore,
        },
      };

      const existing = await pool.query(
        `SELECT id FROM bpp_configurations WHERE user_id = $1 LIMIT 1`,
        [userId]
      );

      if (existing.rows.length > 0) {
        await pool.query(
          `UPDATE bpp_configurations
           SET bpp_id = $1,
               bpp_uri = $2,
               domain = $3,
               callback_url = $4,
               provider_name = $5,
               provider_description = $6,
               support_email = $7,
               support_phone = $8,
               supported_apis = $9,
               supported_domains = $10,
               config_json = $11,
               catalog_json = $12,
               status = 'configured',
               compliance_score = $13,
               updated_at = CURRENT_TIMESTAMP
           WHERE id = $14`,
          [
            config.bpp_id,
            config.bpp_uri,
            config.domain,
            config.callback_url,
            config.provider.descriptor.name,
            config.provider.descriptor.short_desc,
            config.support.email,
            config.support.phone,
            JSON.stringify(config.supported_apis),
            JSON.stringify(config.supported_domains),
            JSON.stringify(fullConfigJson),
            catalogStr,
            overallScore,
            existing.rows[0].id,
          ]
        );
      } else {
        await pool.query(
          `INSERT INTO bpp_configurations (
             id, user_id, bpp_id, bpp_uri, domain, callback_url,
             provider_name, provider_description, support_email, support_phone,
             supported_apis, supported_domains, config_json, catalog_json,
             status, compliance_score
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,'configured',$15)`,
          [
            crypto.randomUUID(),
            userId,
            config.bpp_id,
            config.bpp_uri,
            config.domain,
            config.callback_url,
            config.provider.descriptor.name,
            config.provider.descriptor.short_desc,
            config.support.email,
            config.support.phone,
            JSON.stringify(config.supported_apis),
            JSON.stringify(config.supported_domains),
            JSON.stringify(fullConfigJson),
            catalogStr,
            overallScore,
          ]
        );
      }
    }

    return {
      success: true,
      config,
      catalog,
      payloadTemplates,
      openApiSpec,
      validation: {
        config: configValidation,
        catalog: catalogValidation,
        overallScore,
        overallValid: configValidation.isValid && catalogValidation.isValid,
      },
      files: {
        configPath: path.join(userDir, 'bpp-config.json'),
        catalogPath: path.join(userDir, 'ondc-catalog.json'),
        templatesPath: path.join(userDir, 'payload-templates.json'),
        openApiPath: path.join(userDir, 'openapi-spec.json'),
      },
    };
  }
}

export const bppAutoGenerationService = new BPPAutoGenerationService();
export default bppAutoGenerationService;

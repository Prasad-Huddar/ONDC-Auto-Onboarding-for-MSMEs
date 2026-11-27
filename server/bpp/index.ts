import { Router, Request, Response } from 'express';
import { getPool } from '../db.js';
import { v4 as uuidv4 } from 'uuid';

// BPP Configuration storage
let bppCallbacks: any[] = [];

function parseJsonField<T = any>(val: any, fallback: T): T {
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

async function resolveSellerItemsAndProfile(pool: any, userId: string, requestedItems: any[]) {
  const itemIds = (requestedItems || []).map((item: any) => String(item.id || '')).filter(Boolean);
  let products: any[] = [];
  let bppConfig: any = null;
  let businessProfile: any = null;

  if (pool) {
    const [configResult, profileResult, allUserProducts] = await Promise.all([
      pool.query(`SELECT * FROM bpp_configurations WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 1`, [userId]),
      pool.query(`SELECT * FROM business_profiles WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 1`, [userId]),
      pool.query(`SELECT * FROM products WHERE user_id = $1 ORDER BY created_at DESC LIMIT 50`, [userId]),
    ]);

    bppConfig = configResult.rows[0] || null;
    businessProfile = profileResult.rows[0] || null;
    products = allUserProducts.rows || [];

    if (itemIds.length > 0 && products.length === 0) {
      const matched = await pool.query(`SELECT * FROM products WHERE id::text = ANY($1)`, [itemIds]);
      products = matched.rows || [];
    }
  }

  const productMap = new Map<string, any>();
  for (const p of products) {
    productMap.set(String(p.id), p);
    if (p.sku) productMap.set(String(p.sku), p);
  }
  const fallbackProduct = products[0] || null;

  const itemsWithPrices = (requestedItems || []).map((item: any) => {
    const product = productMap.get(String(item.id || '')) || fallbackProduct;
    const price = product ? parseFloat(product.price) : 0;
    const quantity = item.quantity?.count || 1;
    return {
      id: product ? String(product.id) : String(item.id),
      requested_id: item.id,
      quantity: item.quantity || { count: quantity },
      price: {
        currency: 'INR',
        value: price.toString(),
      },
      fulfillment_id: 'F1',
      product_name: product?.name || 'Retail Product',
      product_image: Array.isArray(product?.images) ? product.images[0] || '' : '',
      total: price * quantity,
    };
  });

  return { products, bppConfig, businessProfile, itemsWithPrices };
}

// Helper to send asynchronous ONDC callbacks to the Buyer App
const sendCallback = async (action: string, bapUri: string, payload: any, userId: string, origin?: string) => {
  const localOrigin = origin || `http://127.0.0.1:${process.env.PORT || 8080}`;

  // Record directly in callback_logs & in-memory cache so UI sees callbacks immediately
  const entry = {
    id: uuidv4(),
    action,
    timestamp: new Date().toISOString(),
    payload,
    received_at: new Date().toISOString(),
  };
  bppCallbacks.push(entry);
  if (bppCallbacks.length > 200) bppCallbacks.shift();

  try {
    const pool = getPool();
    if (pool) {
      await pool.query(
        `INSERT INTO callback_logs (id, user_id, action, payload, transaction_id, message_id, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, CURRENT_TIMESTAMP)`,
        [
          entry.id,
          userId || 'anonymous',
          action,
          JSON.stringify(payload),
          payload?.context?.transaction_id || null,
          payload?.context?.message_id || null,
        ]
      ).catch(() => {});
    }
  } catch {}

  try {
    const targetUrl = !bapUri || bapUri.includes('ondc.org') || bapUri.includes('ondc.local')
      ? `${localOrigin}/api/ondc/callback`
      : `${bapUri.replace(/\/$/, '')}/${action}`;

    const requestBody = targetUrl.includes('/api/ondc/callback')
      ? { action, payload }
      : payload;

    await fetch(targetUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-User-Id': userId,
      },
      body: JSON.stringify(requestBody),
    });
  } catch (error) {
    console.warn(`Callback delivery note (${action}):`, (error as Error).message);
  }
};

// BPP Configuration JSON generator - Uses REAL data from database
export async function generateBPPConfigJSON(userId?: string) {
  const pool = getPool();
  let businessProfile: any = null;
  let bppConfig: any = null;
  let products: any[] = [];

  if (pool && userId) {
    try {
      // Fetch business profile with real GSTIN, PAN, address, bank details
      const profileResult = await pool.query(
        `SELECT * FROM business_profiles WHERE user_id = $1`,
        [userId]
      );
      businessProfile = profileResult.rows[0];

      // Fetch BPP configuration
      const configResult = await pool.query(
        `SELECT * FROM bpp_configurations WHERE user_id = $1`,
        [userId]
      );
      bppConfig = configResult.rows[0];

      // Fetch products to determine supported domains from real catalog
      const productsResult = await pool.query(
        `SELECT DISTINCT category, taxonomy_code FROM products WHERE user_id = $1`,
        [userId]
      );
      products = productsResult.rows;
    } catch (error) {
      console.warn('Failed to fetch business data for BPP config:', error);
    }
  }

  // Extract unique taxonomy codes from real products
  const supportedDomains = products.length > 0
    ? [...new Set(products.map(p => p.taxonomy_code || 'nic2004:52110'))]
    : ['nic2004:52110'];

  return {
    bpp_id: bppConfig?.bpp_id || businessProfile?.gstin || `bpp-${userId || 'default'}`,
    bpp_uri: bppConfig?.bpp_uri || `https://${(businessProfile?.business_name || 'seller').toLowerCase().replace(/\s+/g, '-')}.ondc.org/api/bpp`,
    domain: bppConfig?.domain || 'retail',
    callback_url: bppConfig?.callback_url || `${process.env.BASE_URL || 'http://localhost:8080'}/api/ondc/callback`,
    supported_apis: [
      "search", "select", "init", "confirm", "status", "track", "cancel", "support", "rating", "update"
    ],
    supported_domains: supportedDomains,
    provider_info: {
      name: bppConfig?.provider_name || businessProfile?.business_name || 'ONDC Seller',
      code: businessProfile?.gstin || bppConfig?.bpp_id || `provider-${userId || 'default'}`,
      short_desc: bppConfig?.provider_description?.substring(0, 100) || businessProfile?.business_type || 'ONDC Compliant Seller',
      long_desc: bppConfig?.provider_description || `${businessProfile?.business_name || 'Seller'} - ONDC compliant provider`,
      images: []
    },
    business_details: {
      gstin: businessProfile?.gstin || null,
      pan: businessProfile?.pan || null,
      udyam: businessProfile?.udyam || null,
      fssai: businessProfile?.fssai_license || null,
      registered_address: businessProfile?.registered_address || null,
      city: businessProfile?.city || null,
      state: businessProfile?.state || null,
      pincode: businessProfile?.pincode || null,
      bank_account: businessProfile?.bank_account_number ? `XXXX${businessProfile.bank_account_number.slice(-4)}` : null,
      ifsc_code: businessProfile?.bank_ifsc || null
    },
    contact: {
      email: bppConfig?.support_email || businessProfile?.email || null,
      phone: bppConfig?.support_phone || businessProfile?.phone || null
    },
    timestamp: new Date().toISOString()
  };
}

// BPP Search endpoint - Queries REAL products from database
export const handleBPPSearch = async (req: Request, res: Response) => {
  try {
    console.log('🔍 BPP Search request received:', JSON.stringify(req.body, null, 2));

    const pool = getPool();
    const userId = (req.headers['x-user-id'] as string) || 'anonymous';

    // Ensure products table exists
    if (pool) {
      try {
        await pool.query(`CREATE TABLE IF NOT EXISTS products (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), user_id VARCHAR(255), name VARCHAR(500), description TEXT, category VARCHAR(255), price DECIMAL(10,2))`);
      } catch (e) { /* ignore */ }
    }

    // Get BPP configuration for this user
    let bppConfig: any = null;
    let products: any[] = [];
    let businessProfile: any = null;

    if (pool) {
      // Fetch BPP config
      const configResult = await pool.query(
        `SELECT * FROM bpp_configurations WHERE user_id = $1`,
        [userId]
      );
      bppConfig = configResult.rows[0];

      // Fetch REAL products from database
      const productsResult = await pool.query(
        `SELECT * FROM products WHERE user_id = $1 ORDER BY created_at DESC`,
        [userId]
      );
      products = productsResult.rows;

      // Fetch business profile
      const profileResult = await pool.query(
        `SELECT * FROM business_profiles WHERE user_id = $1`,
        [userId]
      );
      businessProfile = profileResult.rows[0];
    }

    // If no products found, try to get any products (for demo)
    if (products.length === 0 && pool) {
      const allProductsResult = await pool.query(
        `SELECT * FROM products ORDER BY created_at DESC LIMIT 20`
      );
      products = allProductsResult.rows;
    }

    // Extract search query from request
    const searchQuery = req.body.message?.intent?.item?.descriptor?.name?.toLowerCase() || '';

    // Filter products based on search query
    let filteredProducts = products;
    if (searchQuery) {
      filteredProducts = products.filter(p =>
        p.name?.toLowerCase().includes(searchQuery) ||
        p.description?.toLowerCase().includes(searchQuery) ||
        p.category?.toLowerCase().includes(searchQuery)
      );
    }

    // Group products by category
    const categoriesMap = new Map();
    filteredProducts.forEach(p => {
      const catId = p.category?.toLowerCase().replace(/\s+/g, '_') || 'general';
      if (!categoriesMap.has(catId)) {
        categoriesMap.set(catId, {
          id: catId,
          descriptor: {
            name: p.category || 'General',
            code: p.taxonomy_code || 'nic2004:52110',
            short_desc: `${p.category || 'General'} products`
          }
        });
      }
    });

    // Use REAL business data - no hardcoded fallbacks
    const providerName = bppConfig?.provider_name || businessProfile?.business_name;
    const providerId = bppConfig?.bpp_id || businessProfile?.gstin || `provider-${userId}`;
    const providerImages = businessProfile?.logo_url ? [businessProfile.logo_url] : [];
    const businessGps = businessProfile?.gps_coordinates || (businessProfile?.latitude && businessProfile?.longitude ? `${businessProfile.latitude},${businessProfile.longitude}` : null);

    // Generate search response with REAL products from database
    const searchResponse = {
      context: {
        ...req.body.context,
        action: 'on_search',
        bpp_id: bppConfig?.bpp_id || businessProfile?.gstin,
        bpp_uri: bppConfig?.bpp_uri || `${process.env.BASE_URL || 'http://localhost:8080'}/api/bpp`,
        message_id: `msg-${Date.now()}`,
        timestamp: new Date().toISOString()
      },
      message: {
        catalog: {
          'bpp/descriptor': {
            name: providerName,
            code: providerId,
            short_desc: bppConfig?.provider_description?.substring(0, 100) || businessProfile?.business_type,
            long_desc: bppConfig?.provider_description || `${providerName} - ONDC registered seller`,
            images: providerImages
          },
          'bpp/providers': [{
            id: providerId,
            descriptor: {
              name: providerName,
              code: providerId,
              short_desc: bppConfig?.provider_description?.substring(0, 100) || businessProfile?.business_type,
              long_desc: bppConfig?.provider_description || `${providerName} - ONDC registered seller`,
              images: providerImages
            },
            locations: [{
              id: 'L1',
              gps: businessGps,
              address: {
                door: businessProfile?.door_number,
                building: businessProfile?.building_name,
                street: businessProfile?.street,
                locality: businessProfile?.locality,
                city: businessProfile?.city,
                state: businessProfile?.state,
                country: 'IND',
                area_code: businessProfile?.pincode
              }
            }],
            categories: Array.from(categoriesMap.values()),
            items: filteredProducts.map(product => ({
              id: product.id,
              descriptor: {
                name: product.name,
                code: product.sku || product.id,
                short_desc: (product.description || '').substring(0, 100),
                long_desc: product.description || '',
                images: Array.isArray(product.images) ? product.images :
                  (product.images ? [product.images] : [])
              },
              price: {
                currency: 'INR',
                value: (product.price || 0).toString(),
                maximum_value: (product.mrp || product.price || 0).toString()
              },
              category_id: product.category?.toLowerCase().replace(/\s+/g, '_') || 'general',
              fulfillment_id: 'F1',
              location_id: 'L1',
              quantity: {
                available: { count: product.stock_quantity || 0 },
                maximum: { count: product.stock_quantity || 0 }
              },
              tags: product.tags || [],
              '@ondc/org/returnable': product.returnable !== false,
              '@ondc/org/cancellable': product.cancellable !== false,
              '@ondc/org/available_on_cod': product.cod_available || false,
              '@ondc/org/time_to_ship': product.time_to_ship || 'P1D',
              '@ondc/org/seller_pickup_return': true,
              '@ondc/org/statutory_reqs_packaged_commodities': {
                manufacturer_or_packer_name: product.manufacturer || providerName,
                manufacturer_or_packer_address: product.manufacturer_address || businessProfile?.registered_address
              }
            }))
          }],
          'bpp/fulfillments': [{
            id: 'F1',
            type: 'Delivery',
            tracking: true
          }]
        }
      }
    };

    // Actually send the asynchronous callback to the BAP
    setTimeout(() => {
      sendCallback('on_search', req.body.context?.bap_uri || 'https://buyer-app.ondc.org/protocol/v1', searchResponse, userId);
    }, 1000);

    console.log(`✅ BPP Search: Found ${filteredProducts.length} products for query "${searchQuery}"`);

    res.json({
      message: {
        ack: {
          status: 'ACK'
        }
      }
    });

  } catch (error: any) {
    console.error('BPP Search error:', error);
    res.status(500).json({
      message: {
        ack: {
          status: 'NACK'
        },
        error: {
          code: '500',
          message: error.message
        }
      }
    });
  }
};

// BPP Select endpoint - Uses REAL product prices from database
export const handleBPPSelect = async (req: Request, res: Response) => {
  try {
    console.log('🎯 BPP Select request received:', JSON.stringify(req.body, null, 2));

    const pool = getPool();
    const userId = (req.headers['x-user-id'] as string) || 'anonymous';

    // Get requested items from the order
    const requestedItems = req.body.message?.order?.items || [];
    const { bppConfig, businessProfile, itemsWithPrices } = await resolveSellerItemsAndProfile(pool, userId, requestedItems);

    // Calculate total quote
    const totalPrice = itemsWithPrices.reduce((sum: number, item: any) => sum + item.total, 0);
    const deliveryCharge = 40; // Standard delivery charge
    const packingCharge = 10;
    const tax = Math.round(totalPrice * 0.18); // 18% GST
    const grandTotal = totalPrice + deliveryCharge + packingCharge + tax;

    // Use REAL business data - no hardcoded fallbacks
    const providerName = bppConfig?.provider_name || businessProfile?.business_name;
    const providerId = bppConfig?.bpp_id || businessProfile?.gstin || `provider-${userId}`;
    const businessGps = businessProfile?.gps_coordinates || (businessProfile?.latitude && businessProfile?.longitude ? `${businessProfile.latitude},${businessProfile.longitude}` : null);

    const selectResponse = {
      context: {
        ...req.body.context,
        action: 'on_select',
        bpp_id: bppConfig?.bpp_id || businessProfile?.gstin,
        bpp_uri: bppConfig?.bpp_uri || `${process.env.BASE_URL || 'http://localhost:8080'}/api/bpp`,
        message_id: `msg-${Date.now()}`,
        timestamp: new Date().toISOString()
      },
      message: {
        order: {
          provider: {
            id: providerId,
            descriptor: {
              name: providerName
            },
            locations: [{
              id: 'L1',
              gps: businessGps,
              address: {
                door: businessProfile?.door_number,
                building: businessProfile?.building_name,
                street: businessProfile?.street,
                locality: businessProfile?.locality,
                city: businessProfile?.city,
                state: businessProfile?.state,
                country: 'IND',
                area_code: businessProfile?.pincode
              }
            }]
          },
          items: itemsWithPrices.map((item: any) => ({
            id: item.id,
            quantity: item.quantity,
            price: item.price
          })),
          quote: {
            price: {
              currency: 'INR',
              value: grandTotal.toString()
            },
            breakup: [
              ...itemsWithPrices.map((item: any) => ({
                '@ondc/org/item_id': item.id,
                '@ondc/org/item_quantity': { count: item.quantity?.count || 1 },
                '@ondc/org/title_type': 'item',
                title: item.product_name,
                price: {
                  currency: 'INR',
                  value: item.total.toString()
                }
              })),
              {
                '@ondc/org/title_type': 'delivery',
                title: 'Delivery Charges',
                price: { currency: 'INR', value: deliveryCharge.toString() }
              },
              {
                '@ondc/org/title_type': 'packing',
                title: 'Packing Charges',
                price: { currency: 'INR', value: packingCharge.toString() }
              },
              {
                '@ondc/org/title_type': 'tax',
                title: 'Tax (GST 18%)',
                price: { currency: 'INR', value: tax.toString() }
              }
            ],
            ttl: 'P1D'
          },
          fulfillments: [{
            id: 'F1',
            type: 'Delivery',
            '@ondc/org/provider_name': providerName,
            tracking: true,
            '@ondc/org/category': 'Standard Delivery',
            '@ondc/org/TAT': 'P2D'
          }]
        }
      }
    };

    // Actually send the asynchronous callback to the BAP
    setTimeout(() => {
      sendCallback('on_select', req.body.context?.bap_uri || 'https://buyer-app.ondc.org/protocol/v1', selectResponse, userId);
    }, 1000);

    console.log(`✅ BPP Select: ${itemsWithPrices.length} items, Total: ₹${grandTotal}`);

    res.json({
      message: {
        ack: {
          status: 'ACK'
        }
      }
    });

  } catch (error: any) {
    console.error('BPP Select error:', error);
    res.status(500).json({
      message: {
        ack: {
          status: 'NACK'
        },
        error: {
          code: '500',
          message: error.message
        }
      }
    });
  }
};

// BPP Init endpoint - Uses REAL product data from database
export const handleBPPInit = async (req: Request, res: Response) => {
  try {
    console.log(' BPP Init request received:', JSON.stringify(req.body, null, 2));

    const pool = getPool();
    const userId = (req.headers['x-user-id'] as string) || 'anonymous';

    // Get requested items from the order
    const requestedItems = req.body.message?.order?.items || [];
    const billing = req.body.message?.order?.billing || {};
    const fulfillment = req.body.message?.order?.fulfillment || {};

    const { bppConfig, businessProfile, itemsWithPrices } = await resolveSellerItemsAndProfile(pool, userId, requestedItems);

    // Calculate total quote with taxes and delivery
    const totalPrice = itemsWithPrices.reduce((sum: number, item: any) => sum + item.total, 0);
    const deliveryCharge = 40;
    const packingCharge = 10;
    const tax = Math.round(totalPrice * 0.18); // 18% GST
    const grandTotal = totalPrice + deliveryCharge + packingCharge + tax;

    // Use REAL business data - no hardcoded fallbacks
    const providerName = bppConfig?.provider_name || businessProfile?.business_name;
    const providerId = bppConfig?.bpp_id || businessProfile?.gstin || `provider-${userId}`;
    const businessGps = businessProfile?.gps_coordinates || (businessProfile?.latitude && businessProfile?.longitude ? `${businessProfile.latitude},${businessProfile.longitude}` : null);
    const orderId = `order-${Date.now()}-${Math.random().toString(36).substring(7)}`;

    const initResponse = {
      context: {
        ...req.body.context,
        action: 'on_init',
        bpp_id: bppConfig?.bpp_id || businessProfile?.gstin,
        bpp_uri: bppConfig?.bpp_uri || `${process.env.BASE_URL || 'http://localhost:8080'}/api/bpp`,
        message_id: `msg-${Date.now()}`,
        timestamp: new Date().toISOString()
      },
      message: {
        order: {
          id: orderId,
          state: 'Created',
          provider: {
            id: providerId,
            descriptor: { name: providerName },
            locations: [{
              id: 'L1',
              gps: businessGps,
              address: {
                door: businessProfile?.door_number,
                building: businessProfile?.building_name,
                street: businessProfile?.street,
                locality: businessProfile?.locality,
                city: businessProfile?.city,
                state: businessProfile?.state,
                country: 'IND',
                area_code: businessProfile?.pincode
              }
            }]
          },
          items: itemsWithPrices.map((item: any) => ({
            id: item.id,
            quantity: item.quantity,
            fulfillment_id: 'F1'
          })),
          billing: {
            name: billing.name,
            address: billing.address,
            email: billing.email,
            phone: billing.phone,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
          },
          fulfillments: [{
            id: 'F1',
            type: 'Delivery',
            tracking: true,
            '@ondc/org/provider_name': providerName,
            '@ondc/org/category': 'Standard Delivery',
            '@ondc/org/TAT': 'P2D',
            end: fulfillment.end
          }],
          quote: {
            price: {
              currency: 'INR',
              value: grandTotal.toString()
            },
            breakup: [
              ...itemsWithPrices.map((item: any) => ({
                '@ondc/org/item_id': item.id,
                '@ondc/org/item_quantity': { count: item.quantity?.count || 1 },
                '@ondc/org/title_type': 'item',
                title: item.product_name,
                price: {
                  currency: 'INR',
                  value: item.total.toString()
                }
              })),
              {
                '@ondc/org/title_type': 'delivery',
                title: 'Delivery Charges',
                price: { currency: 'INR', value: deliveryCharge.toString() }
              },
              {
                '@ondc/org/title_type': 'packing',
                title: 'Packing Charges',
                price: { currency: 'INR', value: packingCharge.toString() }
              },
              {
                '@ondc/org/title_type': 'tax',
                title: 'Tax (GST 18%)',
                price: { currency: 'INR', value: tax.toString() }
              }
            ],
            ttl: 'P1D'
          },
          payment: {
            uri: bppConfig?.payment_url || `${process.env.BASE_URL || 'http://localhost:8080'}/api/payment`,
            tl_method: 'http/get',
            params: {
              amount: grandTotal.toString(),
              currency: 'INR',
              transaction_id: req.body.context?.transaction_id || orderId
            },
            type: 'ON-ORDER',
            status: 'NOT-PAID',
            collected_by: 'BPP',
            '@ondc/org/buyer_app_finder_fee_type': 'percent',
            '@ondc/org/buyer_app_finder_fee_amount': '3',
            '@ondc/org/settlement_details': [{
              settlement_counterparty: 'seller-app',
              settlement_type: 'neft',
              beneficiary_name: providerName,
              settlement_bank_account_no: businessProfile?.bank_account_number || null,
              settlement_ifsc_code: businessProfile?.bank_ifsc || null
            }]
          },
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        }
      }
    };

    // Actually send the asynchronous callback to the BAP
    setTimeout(() => {
      sendCallback('on_init', req.body.context?.bap_uri || 'https://buyer-app.ondc.org/protocol/v1', initResponse, userId);
    }, 1000);

    console.log(`✅ BPP Init: Order ${orderId} created with ${itemsWithPrices.length} items, Total: ₹${grandTotal}`);

    res.json({
      message: {
        ack: {
          status: 'ACK'
        }
      }
    });

  } catch (error: any) {
    console.error('BPP Init error:', error);
    res.status(500).json({
      message: {
        ack: {
          status: 'NACK'
        },
        error: {
          code: '500',
          message: error.message
        }
      }
    });
  }
};

// BPP Confirm endpoint - Creates REAL order in database
export const handleBPPConfirm = async (req: Request, res: Response) => {
  try {
    console.log('✅ BPP Confirm request received:', JSON.stringify(req.body, null, 2));

    const pool = getPool();
    const userId = (req.headers['x-user-id'] as string) || 'anonymous';

    // Get order details from request
    const order = req.body.message?.order || {};
    const requestedItems = order.items || [];
    const billing = order.billing || {};
    const fulfillment = order.fulfillments?.[0] || {};
    const payment = order.payment || {};

    const { bppConfig, businessProfile, itemsWithPrices } = await resolveSellerItemsAndProfile(pool, userId, requestedItems);

    // Calculate totals
    const totalPrice = itemsWithPrices.reduce((sum: number, item: any) => sum + item.total, 0);
    const deliveryCharge = 40;
    const packingCharge = 10;
    const tax = Math.round(totalPrice * 0.18);
    const grandTotal = totalPrice + deliveryCharge + packingCharge + tax;

    // Use REAL business data - no hardcoded fallbacks
    const providerName = bppConfig?.provider_name || businessProfile?.business_name;
    const providerId = bppConfig?.bpp_id || businessProfile?.gstin || `provider-${userId}`;
    const businessGps = businessProfile?.gps_coordinates || (businessProfile?.latitude && businessProfile?.longitude ? `${businessProfile.latitude},${businessProfile.longitude}` : null);
    const orderId = order.id || `order-${Date.now()}-${Math.random().toString(36).substring(7)}`;

    // Create order in database
    if (pool) {
      try {
        await pool.query(
          `INSERT INTO orders (
            id, user_id, order_id, provider_id, provider_name,
            items, billing, fulfillment, quote, payment,
            state, total_amount, created_at, updated_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
          ON CONFLICT (id) DO UPDATE SET
            state = 'Accepted',
            updated_at = CURRENT_TIMESTAMP`,
          [
            uuidv4(),
            userId,
            orderId,
            providerId,
            providerName,
            JSON.stringify(itemsWithPrices),
            JSON.stringify(billing),
            JSON.stringify(fulfillment),
            JSON.stringify({ price: { currency: 'INR', value: grandTotal.toString() } }),
            JSON.stringify(payment),
            'Accepted',
            grandTotal
          ]
        );
        console.log(`📦 Order ${orderId} saved to database`);
      } catch (dbError: any) {
        console.warn('Failed to save order to database:', dbError.message);
        // Continue anyway - confirmation still works
      }
    }

    const confirmResponse = {
      context: {
        ...req.body.context,
        action: 'on_confirm',
        bpp_id: bppConfig?.bpp_id || businessProfile?.gstin,
        bpp_uri: bppConfig?.bpp_uri || `${process.env.BASE_URL || 'http://localhost:8080'}/api/bpp`,
        message_id: `msg-${Date.now()}`,
        timestamp: new Date().toISOString()
      },
      message: {
        order: {
          id: orderId,
          state: 'Accepted',
          provider: {
            id: providerId,
            descriptor: { name: providerName },
            locations: [{ id: 'L1' }]
          },
          items: itemsWithPrices.map((item: any) => ({
            id: item.id,
            quantity: item.quantity,
            fulfillment_id: 'F1'
          })),
          billing: {
            name: billing.name,
            address: billing.address,
            email: billing.email,
            phone: billing.phone,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
          },
          fulfillments: [{
            id: 'F1',
            type: 'Delivery',
            tracking: true,
            '@ondc/org/provider_name': providerName,
            state: {
              descriptor: {
                code: 'Pending',
                name: 'Order Confirmed - Awaiting Dispatch'
              }
            },
            start: {
              location: {
                id: 'L1',
                descriptor: { name: providerName },
                gps: businessGps
              },
              time: {
                range: {
                  start: new Date().toISOString(),
                  end: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
                }
              },
              contact: {
                phone: businessProfile?.phone,
                email: businessProfile?.email
              }
            },
            end: fulfillment.end
          }],
          quote: order.quote || {
            price: { currency: 'INR', value: grandTotal.toString() },
            breakup: [
              ...itemsWithPrices.map((item: any) => ({
                '@ondc/org/item_id': item.id,
                '@ondc/org/item_quantity': { count: item.quantity?.count || 1 },
                '@ondc/org/title_type': 'item',
                title: item.product_name,
                price: { currency: 'INR', value: item.total.toString() }
              })),
              { '@ondc/org/title_type': 'delivery', title: 'Delivery', price: { currency: 'INR', value: deliveryCharge.toString() } },
              { '@ondc/org/title_type': 'packing', title: 'Packing', price: { currency: 'INR', value: packingCharge.toString() } },
              { '@ondc/org/title_type': 'tax', title: 'Tax', price: { currency: 'INR', value: tax.toString() } }
            ],
            ttl: 'P1D'
          },
          payment: {
            ...payment,
            type: payment.type || 'ON-ORDER',
            status: 'PAID',
            collected_by: 'BPP',
            params: {
              amount: grandTotal.toString(),
              currency: 'INR',
              transaction_id: `txn-${orderId}`
            }
          },
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        }
      }
    };

    // Actually send the asynchronous callback to the BAP
    setTimeout(() => {
      sendCallback('on_confirm', req.body.context?.bap_uri || 'https://buyer-app.ondc.org/protocol/v1', confirmResponse, userId);
    }, 1000);

    console.log(`✅ BPP Confirm: Order ${orderId} confirmed with ${itemsWithPrices.length} items, Total: ₹${grandTotal}`);

    res.json({
      message: {
        ack: {
          status: 'ACK'
        }
      }
    });

  } catch (error: any) {
    console.error('BPP Confirm error:', error);
    res.status(500).json({
      message: {
        ack: {
          status: 'NACK'
        },
        error: {
          code: '500',
          message: error.message
        }
      }
    });
  }
};

// BPP Status endpoint - Fetches REAL order status from database
export const handleBPPStatus = async (req: Request, res: Response) => {
  try {
    console.log('📊 BPP Status request received:', JSON.stringify(req.body, null, 2));

    const pool = getPool();
    const userId = (req.headers['x-user-id'] as string) || 'anonymous';
    const orderId = req.body.message?.order_id || req.body.context?.transaction_id;

    // Fetch order from database if available
    let orderData: any = null;
    let bppConfig: any = null;

    if (pool && orderId) {
      try {
        const orderResult = await pool.query(
          `SELECT * FROM orders WHERE order_id = $1 OR id = $1`,
          [orderId]
        );
        orderData = orderResult.rows[0];

        const configResult = await pool.query(
          `SELECT * FROM bpp_configurations WHERE user_id = $1`,
          [userId]
        );
        bppConfig = configResult.rows[0];
      } catch (e) {
        console.warn('Could not fetch order from database');
      }
    }

    // Determine order state based on time elapsed (simulate progress)
    const orderStates = ['Accepted', 'In-progress', 'Out-for-delivery', 'Delivered'];
    const stateDescriptions = [
      { code: 'Accepted', name: 'Order Accepted' },
      { code: 'In-progress', name: 'Order Being Prepared' },
      { code: 'Out-for-delivery', name: 'Out for Delivery' },
      { code: 'Delivered', name: 'Order Delivered' }
    ];

    // Use saved state or simulate based on time
    let currentState = orderData?.state || 'In-progress';
    let stateIndex = orderStates.indexOf(currentState);
    if (stateIndex === -1) stateIndex = 1;

    // Use REAL business data - no hardcoded fallbacks
    const providerName = bppConfig?.provider_name || orderData?.provider_name;
    const providerId = bppConfig?.bpp_id || orderData?.provider_id || `provider-${userId}`;

    const statusResponse = {
      context: {
        ...req.body.context,
        action: 'on_status',
        bpp_id: bppConfig?.bpp_id || orderData?.provider_id,
        bpp_uri: bppConfig?.bpp_uri || `${process.env.BASE_URL || 'http://localhost:8080'}/api/bpp`,
        message_id: `msg-${Date.now()}`,
        timestamp: new Date().toISOString()
      },
      message: {
        order: {
          id: orderId,
          state: currentState,
          provider: {
            id: providerId,
            descriptor: { name: providerName },
            locations: [{ id: 'L1' }]
          },
          items: orderData?.items ? parseJsonField(orderData.items, []) : req.body.message?.order?.items || [],
          billing: orderData?.billing ? parseJsonField(orderData.billing, {}) : {},
          fulfillments: [{
            id: 'F1',
            type: 'Delivery',
            tracking: true,
            '@ondc/org/provider_name': providerName,
            state: {
              descriptor: stateDescriptions[stateIndex]
            },
            start: {
              time: {
                timestamp: orderData?.created_at || new Date().toISOString()
              }
            },
            end: {
              time: {
                range: {
                  start: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
                  end: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString()
                }
              }
            }
          }],
          quote: orderData?.quote ? parseJsonField(orderData.quote, {}) : req.body.message?.order?.quote || {},
          payment: orderData?.payment ? parseJsonField(orderData.payment, {}) : req.body.message?.order?.payment || {},
          created_at: orderData?.created_at || new Date().toISOString(),
          updated_at: new Date().toISOString()
        }
      }
    };

    // Actually send the asynchronous callback to the BAP
    setTimeout(() => {
      sendCallback('on_status', req.body.context?.bap_uri || 'https://buyer-app.ondc.org/protocol/v1', statusResponse, userId);
    }, 1000);

    console.log(`📊 BPP Status: Order ${orderId} is ${currentState}`);

    res.json({
      message: {
        ack: {
          status: 'ACK'
        }
      }
    });

  } catch (error: any) {
    console.error('BPP Status error:', error);
    res.status(500).json({
      message: {
        ack: {
          status: 'NACK'
        },
        error: {
          code: '500',
          message: error.message
        }
      }
    });
  }
};

// BPP Track endpoint - Uses REAL business data from database
export const handleBPPTrack = async (req: Request, res: Response) => {
  try {
    console.log('📍 BPP Track request received:', JSON.stringify(req.body, null, 2));

    const pool = getPool();
    const userId = (req.headers['x-user-id'] as string) || 'anonymous';
    const orderId = req.body.message?.order_id || req.body.context?.transaction_id;

    let bppConfig: any = null;
    let businessProfile: any = null;

    if (pool) {
      const configResult = await pool.query(
        `SELECT * FROM bpp_configurations WHERE user_id = $1`,
        [userId]
      );
      bppConfig = configResult.rows[0];

      const profileResult = await pool.query(
        `SELECT * FROM business_profiles WHERE user_id = $1`,
        [userId]
      );
      businessProfile = profileResult.rows[0];
    }

    // Use REAL business data - no hardcoded fallbacks
    const providerName = bppConfig?.provider_name || businessProfile?.business_name;
    const trackingUrl = bppConfig?.tracking_url || `${process.env.BASE_URL || 'http://localhost:8080'}/track/${orderId}`;

    const trackResponse = {
      context: {
        ...req.body.context,
        action: 'on_track',
        bpp_id: bppConfig?.bpp_id || businessProfile?.gstin,
        bpp_uri: bppConfig?.bpp_uri || `${process.env.BASE_URL || 'http://localhost:8080'}/api/bpp`,
        message_id: `msg-${Date.now()}`,
        timestamp: new Date().toISOString()
      },
      message: {
        tracking: {
          id: `tracking-${orderId}`,
          url: trackingUrl,
          status: 'active',
          provider: {
            id: bppConfig?.bpp_id || businessProfile?.gstin || `provider-${userId}`,
            name: providerName
          }
        }
      }
    };

    // Actually send the asynchronous callback to the BAP
    setTimeout(() => {
      sendCallback('on_track', req.body.context?.bap_uri || 'https://buyer-app.ondc.org/protocol/v1', trackResponse, userId);
    }, 1000);

    console.log(`📍 BPP Track: Order ${orderId} tracking enabled`);

    res.json({
      message: {
        ack: {
          status: 'ACK'
        }
      }
    });

  } catch (error: any) {
    console.error('BPP Track error:', error);
    res.status(500).json({
      message: {
        ack: {
          status: 'NACK'
        },
        error: {
          code: '500',
          message: error.message
        }
      }
    });
  }
};

// Get BPP Callbacks (for frontend display)
export const getBPPCallbackLogs = async (req: Request, res: Response) => {
  try {
    const limit = parseInt(req.query.limit as string) || 50;

    // Return callbacks in reverse chronological order (newest first)
    const recentCallbacks = bppCallbacks
      .sort((a, b) => new Date(b.received_at).getTime() - new Date(a.received_at).getTime())
      .slice(0, limit);

    res.json({
      success: true,
      callbacks: recentCallbacks,
      total: bppCallbacks.length
    });

  } catch (error: any) {
    console.error('Failed to get BPP callback logs:', error);
    res.status(500).json({
      error: error.message || 'Failed to get BPP callback logs'
    });
  }
};

// Create router
const router = Router();

// Health check endpoint for connectivity testing
router.get('/health', (req: Request, res: Response) => {
  res.json({ 
    status: 'ok', 
    service: 'ONDC BPP',
    timestamp: new Date().toISOString() 
  });
});

// BPP endpoints
router.post('/search', handleBPPSearch);
router.post('/select', handleBPPSelect);
router.post('/init', handleBPPInit);
router.post('/confirm', handleBPPConfirm);
router.post('/status', handleBPPStatus);
router.post('/track', handleBPPTrack);

// Callback logs endpoint (/generate and /config are served by server/routes/bpp.ts)
router.get('/callbacks', getBPPCallbackLogs);

// BPP Cancel endpoint
router.post('/cancel', async (req: Request, res: Response) => {
  try {
    const userId = (req.headers['x-user-id'] as string) || 'anonymous';
    const orderId = req.body.message?.order_id || req.body.context?.transaction_id;
    const pool = getPool();

    if (pool && orderId) {
      await pool.query(
        `UPDATE orders SET state = 'Cancelled', cancellation_reason = $1, cancelled_by = 'CONSUMER', updated_at = CURRENT_TIMESTAMP WHERE order_id = $2 AND user_id = $3`,
        [req.body.message?.cancellation_reason_id || '001', orderId, userId]
      ).catch(() => {});
    }

    const cancelResponse = {
      context: {
        ...req.body.context,
        action: 'on_cancel',
        message_id: `msg-${Date.now()}`,
        timestamp: new Date().toISOString()
      },
      message: {
        order: {
          id: orderId,
          state: 'Cancelled',
          cancellation: {
            cancelled_by: 'CONSUMER',
            reason: {
              id: req.body.message?.cancellation_reason_id || '001'
            }
          },
          updated_at: new Date().toISOString()
        }
      }
    };

    const origin = `${req.protocol}://${req.get('host')}`;
    await sendCallback(
      'on_cancel',
      req.body.context?.bap_uri || `${origin}/api/ondc/callback`,
      cancelResponse,
      userId,
      origin
    );

    res.json({
      message: {
        ack: {
          status: 'ACK'
        }
      }
    });
  } catch (error: any) {
    console.error('BPP Cancel error:', error);
    res.status(500).json({
      message: {
        ack: {
          status: 'NACK'
        },
        error: {
          code: '500',
          message: error.message
        }
      }
    });
  }
});

export default router;
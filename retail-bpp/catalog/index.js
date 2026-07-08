const fs = require('fs');
const path = require('path');

const catalogs = {
  // Retail Domain
  'nic2004:52110': {
    providers: [
      {
        id: 'retail-provider-1',
        descriptor: {
          name: 'Demo Retail Store',
          code: 'demo-retail',
          short_desc: 'Complete retail products',
          long_desc: 'One-stop shop for all retail needs',
          images: ['https://example.com/retail-store.jpg']
        },
        categories: [
          {
            id: 'fashion',
            descriptor: { name: 'Fashion', code: 'fashion' }
          },
          {
            id: 'electronics',
            descriptor: { name: 'Electronics', code: 'electronics' }
          }
        ],
        items: [
          {
            id: 'retail-001',
            descriptor: {
              name: 'Cotton T-Shirt',
              code: 'cotton-tshirt',
              short_desc: 'Comfortable cotton t-shirt',
              long_desc: 'Premium quality cotton t-shirt available in multiple colors',
              images: ['https://example.com/tshirt.jpg']
            },
            price: { currency: 'INR', value: '899' },
            category_id: 'fashion',
            quantity: { available: { count: 100 }, maximum: { count: 200 } }
          },
          {
            id: 'retail-002',
            descriptor: {
              name: 'Wireless Headphones',
              code: 'wireless-headphones',
              short_desc: 'Premium wireless headphones',
              long_desc: 'High-quality wireless headphones with noise cancellation',
              images: ['https://example.com/headphones.jpg']
            },
            price: { currency: 'INR', value: '2999' },
            category_id: 'electronics',
            quantity: { available: { count: 50 }, maximum: { count: 100 } }
          }
        ]
      }
    ]
  },

  // F&B Domain
  'nic2004:55201': {
    providers: [
      {
        id: 'fnb-provider-1',
        descriptor: {
          name: 'Demo Restaurant',
          code: 'demo-restaurant',
          short_desc: 'Authentic cuisine',
          long_desc: 'Traditional and modern cuisine served fresh',
          images: ['https://example.com/restaurant.jpg']
        },
        categories: [
          {
            id: 'main-course',
            descriptor: { name: 'Main Course', code: 'main-course' }
          },
          {
            id: 'desserts',
            descriptor: { name: 'Desserts', code: 'desserts' }
          }
        ],
        items: [
          {
            id: 'fnb-001',
            descriptor: {
              name: 'Butter Chicken',
              code: 'butter-chicken',
              short_desc: 'Rich and creamy butter chicken',
              long_desc: 'Traditional butter chicken with authentic spices',
              images: ['https://example.com/butter-chicken.jpg']
            },
            price: { currency: 'INR', value: '299' },
            category_id: 'main-course',
            quantity: { available: { count: 20 }, maximum: { count: 50 } }
          },
          {
            id: 'fnb-002',
            descriptor: {
              name: 'Gulab Jamun',
              code: 'gulab-jamun',
              short_desc: 'Sweet dumplings in rose syrup',
              long_desc: 'Traditional Indian dessert made with milk solids',
              images: ['https://example.com/gulab-jamun.jpg']
            },
            price: { currency: 'INR', value: '149' },
            category_id: 'desserts',
            quantity: { available: { count: 30 }, maximum: { count: 100 } }
          }
        ]
      }
    ]
  },

  // Personal Care Domain
  'nic2004:20221': {
    providers: [
      {
        id: 'personal-care-provider-1',
        descriptor: {
          name: 'Beauty & Care Store',
          code: 'beauty-care',
          short_desc: 'Personal care products',
          long_desc: 'Complete range of beauty and personal care products',
          images: ['https://example.com/beauty-store.jpg']
        },
        categories: [
          {
            id: 'skincare',
            descriptor: { name: 'Skin Care', code: 'skincare' }
          }
        ],
        items: [
          {
            id: 'pc-001',
            descriptor: {
              name: 'Hydrating Face Cream',
              code: 'hydrating-cream',
              short_desc: 'Moisturizing face cream',
              long_desc: 'Advanced hydrating formula for all skin types',
              images: ['https://example.com/face-cream.jpg']
            },
            price: { currency: 'INR', value: '599' },
            category_id: 'skincare',
            quantity: { available: { count: 75 }, maximum: { count: 150 } }
          }
        ]
      }
    ]
  },

  // Electronics Domain
  'nic2004:26401': {
    providers: [
      {
        id: 'electronics-provider-1',
        descriptor: {
          name: 'Tech Hub Electronics',
          code: 'tech-hub',
          short_desc: 'Latest electronics',
          long_desc: 'Cutting-edge technology and electronics',
          images: ['https://example.com/electronics-store.jpg']
        },
        categories: [
          {
            id: 'smartphones',
            descriptor: { name: 'Smartphones', code: 'smartphones' }
          }
        ],
        items: [
          {
            id: 'elec-001',
            descriptor: {
              name: 'Smartphone X Pro',
              code: 'smartphone-x-pro',
              short_desc: 'Flagship smartphone',
              long_desc: 'Latest smartphone with advanced features',
              images: ['https://example.com/smartphone.jpg']
            },
            price: { currency: 'INR', value: '45999' },
            category_id: 'smartphones',
            quantity: { available: { count: 25 }, maximum: { count: 50 } }
          }
        ]
      }
    ]
  },

  // Food Logistics Domain
  'nic2004:60212': {
    providers: [
      {
        id: 'logistics-provider-1',
        descriptor: {
          name: 'Quick Delivery Services',
          code: 'quick-delivery',
          short_desc: 'Fast and reliable delivery',
          long_desc: 'Express delivery services for goods and food',
          images: ['https://example.com/delivery.jpg']
        },
        categories: [
          {
            id: 'standard-delivery',
            descriptor: { name: 'Standard Delivery', code: 'standard-delivery' }
          }
        ],
        items: [
          {
            id: 'log-001',
            descriptor: {
              name: 'Standard Delivery',
              code: 'standard-delivery',
              short_desc: 'Same-day delivery service',
              long_desc: 'Reliable same-day delivery within city limits',
              images: ['https://example.com/delivery-service.jpg']
            },
            price: { currency: 'INR', value: '99' },
            category_id: 'standard-delivery',
            quantity: { available: { count: 100 }, maximum: { count: 200 } }
          }
        ]
      }
    ]
  },

  // Mobility Domain
  'nic2004:60221': {
    providers: [
      {
        id: 'mobility-provider-1',
        descriptor: {
          name: 'City Cab Services',
          code: 'city-cab',
          short_desc: 'Ride sharing and taxi services',
          long_desc: 'Safe and affordable transportation services',
          images: ['https://example.com/cab-service.jpg']
        },
        categories: [
          {
            id: 'city-rides',
            descriptor: { name: 'City Rides', code: 'city-rides' }
          }
        ],
        items: [
          {
            id: 'mob-001',
            descriptor: {
              name: 'City Cab Ride',
              code: 'city-cab-ride',
              short_desc: 'Comfortable city taxi service',
              long_desc: 'Safe and comfortable rides within city',
              images: ['https://example.com/cab-ride.jpg']
            },
            price: { currency: 'INR', value: '150' },
            category_id: 'city-rides',
            quantity: { available: { count: 50 }, maximum: { count: 100 } }
          }
        ]
      }
    ]
  },

  // Agriculture Domain
  'nic2004:01111': {
    providers: [
      {
        id: 'agri-provider-1',
        descriptor: {
          name: 'Fresh Farms',
          code: 'fresh-farms',
          short_desc: 'Fresh agricultural products',
          long_desc: 'Direct from farm to your doorstep',
          images: ['https://example.com/farm.jpg']
        },
        categories: [
          {
            id: 'vegetables',
            descriptor: { name: 'Vegetables', code: 'vegetables' }
          }
        ],
        items: [
          {
            id: 'agri-001',
            descriptor: {
              name: 'Organic Tomatoes',
              code: 'organic-tomatoes',
              short_desc: 'Fresh organic tomatoes',
              long_desc: 'Chemical-free, farm-fresh tomatoes',
              images: ['https://example.com/tomatoes.jpg']
            },
            price: { currency: 'INR', value: '80' },
            category_id: 'vegetables',
            quantity: { available: { count: 200 }, maximum: { count: 500 } }
          }
        ]
      }
    ]
  },

  // Fashion Domain
  'nic2004:14101': {
    providers: [
      {
        id: 'fashion-provider-1',
        descriptor: {
          name: 'Designer Boutique',
          code: 'designer-boutique',
          short_desc: 'Designer fashion and apparel',
          long_desc: 'Exclusive designer collection',
          images: ['https://example.com/boutique.jpg']
        },
        categories: [
          {
            id: 'ethnic-wear',
            descriptor: { name: 'Ethnic Wear', code: 'ethnic-wear' }
          }
        ],
        items: [
          {
            id: 'fashion-001',
            descriptor: {
              name: 'Silk Saree',
              code: 'silk-saree',
              short_desc: 'Designer silk saree',
              long_desc: 'Handwoven silk saree with intricate designs',
              images: ['https://example.com/saree.jpg']
            },
            price: { currency: 'INR', value: '8999' },
            category_id: 'ethnic-wear',
            quantity: { available: { count: 15 }, maximum: { count: 30 } }
          }
        ]
      }
    ]
  }
};

// Try to load generated catalog
try {
  const generatedCatalogPath = path.join(__dirname, 'ondc-catalog.json');
  if (fs.existsSync(generatedCatalogPath)) {
    const generatedData = JSON.parse(fs.readFileSync(generatedCatalogPath, 'utf8'));
    console.log('📖 Loading generated ONDC catalog from ondc-catalog.json');
    const domain = 'nic2004:52110';
    if (!catalogs[domain]) catalogs[domain] = { providers: [] };
    catalogs[domain].providers.push({
      id: 'generated-provider-1',
      descriptor: {
        name: 'Generated Catalog Provider',
        short_desc: 'Catalog generated from user products',
        long_desc: 'This provider contains products automatically mapped to ONDC taxonomy.'
      },
      categories: generatedData.categories || [],
      items: (generatedData.items || []).map(item => ({
        ...item,
        quantity: item.quantity || { available: { count: 100 }, maximum: { count: 1000 } }
      }))
    });
  }
} catch (error) {
  console.warn('⚠️ Could not load generated ONDC catalog:', error.message);
}

/**
 * Get catalog for specific domain
 */
function getCatalogForDomain(domain) {
  return catalogs[domain] || catalogs['nic2004:52110']; // Default to retail
}

/**
 * Get all supported domains
 */
function getSupportedDomains() {
  return Object.keys(catalogs);
}

/**
 * Get domain display name
 */
function getDomainDisplayName(domain) {
  const domainNames = {
    'nic2004:52110': 'Retail',
    'nic2004:55201': 'F&B',
    'nic2004:20221': 'Personal Care',
    'nic2004:26401': 'Electronics',
    'nic2004:60212': 'Food Logistics',
    'nic2004:60221': 'Mobility',
    'nic2004:01111': 'Agriculture',
    'nic2004:14101': 'Fashion'
  };
  return domainNames[domain] || 'Unknown';
}

module.exports = {
  catalogs,
  getCatalogForDomain,
  getSupportedDomains,
  getDomainDisplayName
};
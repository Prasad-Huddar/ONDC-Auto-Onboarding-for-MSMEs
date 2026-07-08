/**
 * Complete ONDC Taxonomy Mapping
 * Based on NIC 2004 Classification
 * Updated for ONDC v1.2.0
 */

export interface TaxonomyCategory {
    code: string;
    name: string;
    description: string;
    subcategories?: TaxonomySubcategory[];
    keywords: string[];
}

export interface TaxonomySubcategory {
    code: string;
    name: string;
    keywords: string[];
}

/**
 * Complete ONDC Taxonomy - NIC 2004 Codes
 * Covers all major retail categories
 */
export const ONDC_TAXONOMY: Record<string, TaxonomyCategory> = {
    // RETAIL - GENERAL
    'Retail': {
        code: 'nic2004:52110',
        name: 'Retail - General Merchandise',
        description: 'General retail trade in non-specialized stores',
        keywords: ['retail', 'general', 'store', 'shop', 'merchandise']
    },

    // FASHION & APPAREL
    'Fashion & Lifestyle': {
        code: 'nic2004:14101',
        name: 'Fashion & Lifestyle',
        description: 'Manufacture and retail of wearing apparel',
        subcategories: [
            { code: 'nic2004:14101', name: 'Clothing & Apparel', keywords: ['shirt', 'pants', 'dress', 'clothes'] },
            { code: 'nic2004:14102', name: 'Leather Goods', keywords: ['leather', 'jacket', 'bag', 'wallet'] },
            { code: 'nic2004:14103', name: 'Footwear', keywords: ['shoes', 'sandals', 'boots', 'slippers'] },
            { code: 'nic2004:14104', name: 'Accessories', keywords: ['belt', 'tie', 'scarf', 'hat'] }
        ],
        keywords: ['fashion', 'clothing', 'apparel', 'wear', 'garments', 'textile']
    },

    'Textiles': {
        code: 'nic2004:13101',
        name: 'Textiles',
        description: 'Manufacture of textiles',
        keywords: ['fabric', 'cloth', 'textile', 'yarn', 'cotton', 'silk']
    },

    // ELECTRONICS & APPLIANCES
    'Electronics & Appliances': {
        code: 'nic2004:26401',
        name: 'Electronics & Appliances',
        description: 'Consumer electronics and home appliances',
        subcategories: [
            { code: 'nic2004:26401', name: 'Consumer Electronics', keywords: ['phone', 'laptop', 'tv', 'camera'] },
            { code: 'nic2004:27101', name: 'Electrical Equipment', keywords: ['fan', 'light', 'switch', 'wire'] },
            { code: 'nic2004:28101', name: 'Machinery', keywords: ['machine', 'equipment', 'tool'] },
            { code: 'nic2004:29301', name: 'Home Appliances', keywords: ['refrigerator', 'washing machine', 'ac', 'microwave'] }
        ],
        keywords: ['electronics', 'appliances', 'gadgets', 'devices', 'electrical']
    },

    'Computers & IT': {
        code: 'nic2004:30010',
        name: 'Computers & IT Equipment',
        description: 'Office, accounting and computing machinery',
        keywords: ['computer', 'laptop', 'desktop', 'server', 'hardware', 'software']
    },

    // FOOD & BEVERAGES
    'Food & Beverages': {
        code: 'nic2004:55201',
        name: 'Food & Beverages',
        description: 'Food service and beverage retail',
        subcategories: [
            { code: 'nic2004:15201', name: 'Packaged Food', keywords: ['snacks', 'chips', 'biscuits', 'packaged'] },
            { code: 'nic2004:15301', name: 'Fruits & Vegetables', keywords: ['fruits', 'vegetables', 'fresh', 'produce'] },
            { code: 'nic2004:15401', name: 'Dairy Products', keywords: ['milk', 'cheese', 'butter', 'yogurt'] },
            { code: 'nic2004:15501', name: 'Bakery Products', keywords: ['bread', 'cake', 'pastry', 'bakery'] },
            { code: 'nic2004:15540', name: 'Beverages', keywords: ['juice', 'soda', 'water', 'drinks'] }
        ],
        keywords: ['food', 'beverages', 'grocery', 'edible', 'consumable']
    },

    'Restaurants': {
        code: 'nic2004:55201',
        name: 'Restaurants & Food Services',
        description: 'Restaurant and food service activities',
        keywords: ['restaurant', 'cafe', 'food service', 'dining', 'catering']
    },

    // HEALTH & PERSONAL CARE
    'Health & Personal Care': {
        code: 'nic2004:20221',
        name: 'Health & Personal Care',
        description: 'Pharmaceuticals and personal care products',
        subcategories: [
            { code: 'nic2004:21001', name: 'Pharmaceuticals', keywords: ['medicine', 'drugs', 'pharmacy', 'tablets'] },
            { code: 'nic2004:20221', name: 'Cosmetics & Toiletries', keywords: ['cosmetics', 'makeup', 'beauty', 'skincare'] },
            { code: 'nic2004:20222', name: 'Personal Hygiene', keywords: ['soap', 'shampoo', 'toothpaste', 'hygiene'] },
            { code: 'nic2004:33101', name: 'Medical Equipment', keywords: ['medical', 'equipment', 'devices', 'instruments'] }
        ],
        keywords: ['health', 'personal care', 'beauty', 'wellness', 'hygiene']
    },

    'Ayurveda & Wellness': {
        code: 'nic2004:21002',
        name: 'Ayurveda & Wellness Products',
        description: 'Ayurvedic and wellness products',
        keywords: ['ayurveda', 'herbal', 'wellness', 'natural', 'organic']
    },

    // HOME & GARDEN
    'Home & Garden': {
        code: 'nic2004:46411',
        name: 'Home & Garden',
        description: 'Home furnishings and garden supplies',
        subcategories: [
            { code: 'nic2004:36101', name: 'Furniture', keywords: ['furniture', 'sofa', 'table', 'chair', 'bed'] },
            { code: 'nic2004:36911', name: 'Home Decor', keywords: ['decor', 'decoration', 'art', 'frames'] },
            { code: 'nic2004:36912', name: 'Kitchen & Dining', keywords: ['kitchen', 'utensils', 'cookware', 'dining'] },
            { code: 'nic2004:01120', name: 'Garden & Plants', keywords: ['garden', 'plants', 'seeds', 'gardening'] }
        ],
        keywords: ['home', 'garden', 'household', 'domestic', 'living']
    },

    'Hardware & Sanitary': {
        code: 'nic2004:26991',
        name: 'Hardware & Sanitary',
        description: 'Hardware and sanitary ware',
        keywords: ['hardware', 'sanitary', 'plumbing', 'fittings', 'fixtures']
    },

    // SPORTS & FITNESS
    'Sports & Fitness': {
        code: 'nic2004:32301',
        name: 'Sports & Fitness',
        description: 'Sports goods and fitness equipment',
        subcategories: [
            { code: 'nic2004:32301', name: 'Sports Equipment', keywords: ['bat', 'ball', 'racket', 'sports'] },
            { code: 'nic2004:32302', name: 'Fitness Equipment', keywords: ['gym', 'fitness', 'exercise', 'workout'] },
            { code: 'nic2004:32303', name: 'Outdoor & Adventure', keywords: ['camping', 'hiking', 'outdoor', 'adventure'] }
        ],
        keywords: ['sports', 'fitness', 'gym', 'exercise', 'athletics']
    },

    // AUTOMOTIVE
    'Automotive': {
        code: 'nic2004:29301',
        name: 'Automotive',
        description: 'Motor vehicles and parts',
        subcategories: [
            { code: 'nic2004:29301', name: 'Auto Parts', keywords: ['parts', 'spare', 'components', 'accessories'] },
            { code: 'nic2004:29302', name: 'Two-Wheeler Parts', keywords: ['bike', 'motorcycle', 'scooter', 'two-wheeler'] },
            { code: 'nic2004:50201', name: 'Auto Services', keywords: ['service', 'repair', 'maintenance', 'garage'] }
        ],
        keywords: ['automotive', 'auto', 'vehicle', 'car', 'bike']
    },

    // BOOKS & MEDIA
    'Books & Media': {
        code: 'nic2004:58111',
        name: 'Books & Media',
        description: 'Publishing and media',
        subcategories: [
            { code: 'nic2004:58111', name: 'Books', keywords: ['books', 'novels', 'textbooks', 'literature'] },
            { code: 'nic2004:58112', name: 'Magazines & Newspapers', keywords: ['magazine', 'newspaper', 'periodicals'] },
            { code: 'nic2004:58113', name: 'Stationery', keywords: ['stationery', 'pen', 'paper', 'notebook'] },
            { code: 'nic2004:59111', name: 'Music & Videos', keywords: ['music', 'video', 'cd', 'dvd'] }
        ],
        keywords: ['books', 'media', 'publishing', 'reading', 'education']
    },

    // TOYS & GAMES
    'Toys & Games': {
        code: 'nic2004:32401',
        name: 'Toys & Games',
        description: 'Games and toys',
        keywords: ['toys', 'games', 'play', 'children', 'kids', 'baby']
    },

    // OFFICE & BUSINESS
    'Office & Business': {
        code: 'nic2004:52110',
        name: 'Office & Business Supplies',
        description: 'Office equipment and supplies',
        keywords: ['office', 'business', 'supplies', 'stationery', 'equipment']
    },

    // PET SUPPLIES
    'Pet Supplies': {
        code: 'nic2004:47990',
        name: 'Pet Supplies',
        description: 'Pet food and supplies',
        keywords: ['pet', 'dog', 'cat', 'animal', 'pet food']
    },

    // JEWELRY & ACCESSORIES
    'Jewelry & Accessories': {
        code: 'nic2004:32121',
        name: 'Jewelry & Accessories',
        description: 'Jewelry and related articles',
        keywords: ['jewelry', 'jewellery', 'gold', 'silver', 'ornaments', 'accessories']
    },

    // AGRICULTURE
    'Agriculture': {
        code: 'nic2004:01110',
        name: 'Agriculture & Farming',
        description: 'Agricultural products and supplies',
        subcategories: [
            { code: 'nic2004:01110', name: 'Crops & Grains', keywords: ['crops', 'grains', 'wheat', 'rice'] },
            { code: 'nic2004:01120', name: 'Seeds & Fertilizers', keywords: ['seeds', 'fertilizer', 'pesticide', 'farming'] },
            { code: 'nic2004:01210', name: 'Livestock', keywords: ['livestock', 'cattle', 'poultry', 'animals'] }
        ],
        keywords: ['agriculture', 'farming', 'agri', 'crops', 'rural']
    },

    // CONSTRUCTION & BUILDING
    'Construction & Building': {
        code: 'nic2004:26991',
        name: 'Construction & Building Materials',
        description: 'Building materials and supplies',
        keywords: ['construction', 'building', 'cement', 'steel', 'materials']
    },

    // SERVICES
    'Services': {
        code: 'nic2004:96000',
        name: 'Services',
        description: 'Other personal service activities',
        subcategories: [
            { code: 'nic2004:96010', name: 'Laundry & Cleaning', keywords: ['laundry', 'cleaning', 'dry clean'] },
            { code: 'nic2004:96020', name: 'Beauty & Salon', keywords: ['salon', 'beauty', 'spa', 'grooming'] },
            { code: 'nic2004:96030', name: 'Repair Services', keywords: ['repair', 'service', 'fix', 'maintenance'] }
        ],
        keywords: ['services', 'professional', 'personal']
    },

    'Professional Services': {
        code: 'nic2004:74101',
        name: 'Professional Services',
        description: 'Professional, scientific and technical activities',
        keywords: ['professional', 'consulting', 'technical', 'expert']
    },

    // MANUFACTURING
    'Manufacturing': {
        code: 'nic2004:31000',
        name: 'Manufacturing',
        description: 'Manufacturing activities',
        keywords: ['manufacturing', 'production', 'factory', 'industrial']
    }
};

/**
 * Get taxonomy code by category name
 */
export function getTaxonomyCode(category: string): string {
    const taxonomy = ONDC_TAXONOMY[category];
    return taxonomy ? taxonomy.code : 'nic2004:52110'; // Default to General Retail
}

/**
 * Get category by taxonomy code
 */
export function getCategoryByCode(code: string): string | null {
    for (const [category, taxonomy] of Object.entries(ONDC_TAXONOMY)) {
        if (taxonomy.code === code) {
            return category;
        }
        if (taxonomy.subcategories) {
            const subcategory = taxonomy.subcategories.find(sub => sub.code === code);
            if (subcategory) {
                return subcategory.name;
            }
        }
    }
    return null;
}

/**
 * Auto-detect category from product name/description
 */
export function detectCategory(productName: string, description: string = ''): string {
    const searchText = `${productName} ${description}`.toLowerCase();

    let bestMatch: { category: string; score: number } = { category: 'Retail', score: 0 };

    for (const [category, taxonomy] of Object.entries(ONDC_TAXONOMY)) {
        let score = 0;

        // Check main keywords
        for (const keyword of taxonomy.keywords) {
            if (searchText.includes(keyword.toLowerCase())) {
                score += 2;
            }
        }

        // Check subcategory keywords
        if (taxonomy.subcategories) {
            for (const subcategory of taxonomy.subcategories) {
                for (const keyword of subcategory.keywords) {
                    if (searchText.includes(keyword.toLowerCase())) {
                        score += 3; // Higher weight for subcategory matches
                    }
                }
            }
        }

        if (score > bestMatch.score) {
            bestMatch = { category, score };
        }
    }

    return bestMatch.category;
}

/**
 * Get all available categories
 */
export function getAllCategories(): string[] {
    return Object.keys(ONDC_TAXONOMY);
}

/**
 * Get category details
 */
export function getCategoryDetails(category: string): TaxonomyCategory | null {
    return ONDC_TAXONOMY[category] || null;
}

/**
 * Validate taxonomy code
 */
export function isValidTaxonomyCode(code: string): boolean {
    if (!code.startsWith('nic2004:')) {
        return false;
    }

    // Check if code exists in taxonomy
    for (const taxonomy of Object.values(ONDC_TAXONOMY)) {
        if (taxonomy.code === code) {
            return true;
        }
        if (taxonomy.subcategories) {
            if (taxonomy.subcategories.some(sub => sub.code === code)) {
                return true;
            }
        }
    }

    return false;
}

export default {
    ONDC_TAXONOMY,
    getTaxonomyCode,
    getCategoryByCode,
    detectCategory,
    getAllCategories,
    getCategoryDetails,
    isValidTaxonomyCode
};

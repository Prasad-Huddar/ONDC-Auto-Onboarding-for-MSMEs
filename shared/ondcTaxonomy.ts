/**
 * Complete ONDC Taxonomy Mapping
 * Based on NIC 2004 Classification & ONDC Retail v1.2.0 Domains (RET10-RET18)
 */

export interface TaxonomySubcategory {
    code: string;
    name: string;
    domain: string;
    hsn: string;
    gstRate: number;
    requiredAttributes: string[];
    keywords: string[];
}

export interface TaxonomyCategory {
    code: string;
    domain: string;
    name: string;
    description: string;
    hsn: string;
    gstRate: number;
    requiredAttributes: string[];
    subcategories?: TaxonomySubcategory[];
    keywords: string[];
}

export const ONDC_TAXONOMY: Record<string, TaxonomyCategory> = {
    'Retail': {
        code: 'nic2004:52110',
        domain: 'ONDC:RET10',
        name: 'Retail - General Merchandise',
        description: 'General retail trade in non-specialized stores',
        hsn: '999799',
        gstRate: 18,
        requiredAttributes: ['brand', 'country_of_origin'],
        keywords: ['retail', 'general', 'store', 'shop', 'merchandise']
    },

    'Fashion & Lifestyle': {
        code: 'nic2004:14101',
        domain: 'ONDC:RET12',
        name: 'Fashion & Lifestyle',
        description: 'Wearing apparel, footwear, bags, and fashion accessories',
        hsn: '61091000',
        gstRate: 12,
        requiredAttributes: ['size', 'color', 'gender', 'material', 'brand'],
        subcategories: [
            { code: 'nic2004:14101', domain: 'ONDC:RET12', name: 'Clothing & Apparel', hsn: '61091000', gstRate: 12, requiredAttributes: ['size', 'color', 'fabric', 'gender'], keywords: ['shirt', 't-shirt', 'tshirt', 'pants', 'trousers', 'jeans', 'dress', 'kurta', 'saree', 'jacket', 'hoodie', 'sweater', 'jersey', 'clothing', 'apparel'] },
            { code: 'nic2004:14102', domain: 'ONDC:RET12', name: 'Bags & Luggage', hsn: '42022200', gstRate: 18, requiredAttributes: ['color', 'material', 'capacity'], keywords: ['bag', 'backpack', 'handbag', 'purse', 'wallet', 'suitcase', 'luggage', 'leather'] },
            { code: 'nic2004:14103', domain: 'ONDC:RET12', name: 'Footwear', hsn: '64041100', gstRate: 12, requiredAttributes: ['size', 'color', 'gender', 'sole_material'], keywords: ['shoe', 'shoes', 'sneaker', 'sneakers', 'running shoe', 'running shoes', 'sandal', 'sandals', 'boot', 'boots', 'slipper', 'slippers', 'flip flop', 'flip flops', 'flip-flop', 'slides', 'chappal', 'chappals', 'clog', 'clogs', 'loafer', 'loafers', 'heel', 'heels', 'footwear'] },
            { code: 'nic2004:14104', domain: 'ONDC:RET12', name: 'Fashion Accessories', hsn: '91021100', gstRate: 18, requiredAttributes: ['color', 'brand', 'material'], keywords: ['watch', 'wristwatch', 'sunglasses', 'eyeglass', 'belt', 'tie', 'scarf', 'hat', 'cap', 'umbrella'] }
        ],
        keywords: ['fashion', 'clothing', 'apparel', 'wear', 'garments', 'footwear', 'textile']
    },

    'Electronics & Appliances': {
        code: 'nic2004:26401',
        domain: 'ONDC:RET14',
        name: 'Electronics & Appliances',
        description: 'Consumer electronics, mobiles, computers, and home appliances',
        hsn: '85171300',
        gstRate: 18,
        requiredAttributes: ['brand', 'model', 'warranty', 'color'],
        subcategories: [
            { code: 'nic2004:26401', domain: 'ONDC:RET14', name: 'Mobiles & Audio/Video', hsn: '85171300', gstRate: 18, requiredAttributes: ['brand', 'model', 'color', 'warranty'], keywords: ['phone', 'smartphone', 'iphone', 'mobile', 'cell phone', 'tv', 'television', 'camera', 'headphone', 'headphones', 'wireless headphones', 'earphone', 'earphones', 'earbud', 'earbuds', 'neckband', 'speaker', 'bluetooth speaker', 'charger', 'wall charger', 'usb charger', 'usb', 'power adapter', 'charger adapter', 'power bank', 'charging cable', 'cable', 'remote'] },
            { code: 'nic2004:30010', domain: 'ONDC:RET14', name: 'Computers & IT', hsn: '84713010', gstRate: 18, requiredAttributes: ['brand', 'model', 'ram', 'storage'], keywords: ['laptop', 'computer', 'pc', 'macbook', 'keyboard', 'mouse', 'monitor', 'printer', 'router', 'tablet', 'ipad'] },
            { code: 'nic2004:27101', domain: 'ONDC:RET15', name: 'Electrical Equipment', hsn: '84145100', gstRate: 18, requiredAttributes: ['brand', 'wattage', 'warranty'], keywords: ['fan', 'ceiling fan', 'light', 'bulb', 'led', 'switch', 'wire', 'extension board', 'surge protector'] },
            { code: 'nic2004:29301', domain: 'ONDC:RET15', name: 'Home & Kitchen Appliances', hsn: '85165000', gstRate: 18, requiredAttributes: ['brand', 'capacity', 'wattage', 'warranty'], keywords: ['refrigerator', 'fridge', 'washing machine', 'ac', 'microwave', 'oven', 'toaster', 'mixer', 'grinder', 'blender', 'iron', 'kettle', 'vacuum', 'immersion', 'water heater', 'heater rod', 'heater', 'geyser', 'coil heater', 'air fryer', 'induction', 'hair dryer'] }
        ],
        keywords: ['electronics', 'appliances', 'gadgets', 'devices', 'electrical', 'wireless', 'bluetooth']
    },

    'Food & Beverages': {
        code: 'nic2004:55201',
        domain: 'ONDC:RET10',
        name: 'Food & Beverages',
        description: 'Groceries, packaged food, beverages, and prepared food items',
        hsn: '21069099',
        gstRate: 5,
        requiredAttributes: ['veg_non_veg', 'net_weight', 'fssai_license', 'expiry_date'],
        subcategories: [
            { code: 'nic2004:15201', domain: 'ONDC:RET10', name: 'Packaged Food & Snacks', hsn: '19059090', gstRate: 12, requiredAttributes: ['veg_non_veg', 'net_weight', 'shelf_life'], keywords: ['snack', 'snacks', 'chips', 'biscuit', 'biscuits', 'chocolate', 'candy', 'namkeen', 'noodles', 'pasta', 'rice', 'wheat', 'dal', 'atta', 'flour', 'spice', 'oil', 'sugar', 'salt'] },
            { code: 'nic2004:15301', domain: 'ONDC:RET10', name: 'Fruits & Vegetables', hsn: '08081000', gstRate: 0, requiredAttributes: ['net_weight', 'origin'], keywords: ['fruit', 'fruits', 'vegetable', 'vegetables', 'apple', 'banana', 'orange', 'mango', 'potato', 'tomato', 'onion', 'carrot', 'broccoli'] },
            { code: 'nic2004:15401', domain: 'ONDC:RET10', name: 'Dairy & Frozen Desserts', hsn: '04012000', gstRate: 5, requiredAttributes: ['veg_non_veg', 'net_weight', 'storage_temp'], keywords: ['milk', 'cheese', 'butter', 'curd', 'yogurt', 'dairy', 'egg', 'ice cream', 'icecream', 'kulfi', 'gelato'] },
            { code: 'nic2004:15501', domain: 'ONDC:RET11', name: 'Bakery & Prepared Food', hsn: '19059010', gstRate: 5, requiredAttributes: ['veg_non_veg', 'serving_size'], keywords: ['bread', 'cake', 'pastry', 'donut', 'bakery', 'pizza', 'burger', 'sandwich', 'biryani', 'hot dog'] },
            { code: 'nic2004:15540', domain: 'ONDC:RET10', name: 'Beverages', hsn: '22021010', gstRate: 12, requiredAttributes: ['volume', 'veg_non_veg'], keywords: ['juice', 'soda', 'water', 'tea', 'coffee', 'drink', 'beverage'] }
        ],
        keywords: ['food', 'beverages', 'grocery', 'edible', 'consumable']
    },

    'Health & Personal Care': {
        code: 'nic2004:20221',
        domain: 'ONDC:RET13',
        name: 'Health & Personal Care',
        description: 'Beauty, personal care, cosmetics, hygiene, and wellness products',
        hsn: '33049990',
        gstRate: 18,
        requiredAttributes: ['brand', 'net_quantity', 'expiry_date'],
        subcategories: [
            { code: 'nic2004:21001', domain: 'ONDC:RET18', name: 'Medicines & Supplements', hsn: '30049099', gstRate: 12, requiredAttributes: ['manufacturer', 'expiry_date', 'dosage'], keywords: ['medicine', 'tablet', 'capsule', 'syrup', 'vitamin', 'supplement', 'protein', 'pharmacy', 'first aid'] },
            { code: 'nic2004:20221', domain: 'ONDC:RET13', name: 'Cosmetics & Skincare', hsn: '33049990', gstRate: 18, requiredAttributes: ['brand', 'skin_type', 'net_volume'], keywords: ['cosmetics', 'makeup', 'makeup brush', 'cosmetic brush', 'foundation brush', 'beauty', 'skincare', 'cream', 'lotion', 'face wash', 'face powder', 'compact', 'lipstick', 'eyeliner', 'mascara', 'kajal', 'eyeshadow', 'concealer', 'serum', 'perfume', 'sunscreen', 'moisturizer', 'toner'] },
            { code: 'nic2004:20222', domain: 'ONDC:RET13', name: 'Personal Hygiene & Hair Care', hsn: '33051090', gstRate: 18, requiredAttributes: ['brand', 'net_volume'], keywords: ['soap', 'shampoo', 'conditioner', 'hair oil', 'hair brush', 'comb', 'toothpaste', 'toothbrush', 'sanitizer', 'deodorant', 'hair drier', 'trimmer', 'razor'] }
        ],
        keywords: ['health', 'personal care', 'beauty', 'wellness', 'hygiene']
    },

    'Home & Garden': {
        code: 'nic2004:46411',
        domain: 'ONDC:RET16',
        name: 'Home & Garden',
        description: 'Home furnishings, cleaning utility, cookware, drinkware, decor, and garden supplies',
        hsn: '73239390',
        gstRate: 12,
        requiredAttributes: ['material', 'color', 'dimensions'],
        subcategories: [
            { code: 'nic2004:46411', domain: 'ONDC:RET16', name: 'Cleaning & Bath Utility', hsn: '96039000', gstRate: 18, requiredAttributes: ['material', 'color'], keywords: ['broom', 'floor broom', 'broomstick', 'mop', 'dustpan', 'bucket', 'bath mug', 'plastic mug', 'bathroom mug', 'mug plastic', 'jug', 'dustbin', 'wiper', 'scrubber', 'sponge', 'duster', 'hanger', 'cleaning'] },
            { code: 'nic2004:36101', domain: 'ONDC:RET16', name: 'Furniture', hsn: '94036000', gstRate: 18, requiredAttributes: ['material', 'dimensions', 'color'], keywords: ['furniture', 'sofa', 'couch', 'table', 'dining table', 'chair', 'bed', 'wardrobe', 'shelf', 'desk', 'bench'] },
            { code: 'nic2004:36911', domain: 'ONDC:RET16', name: 'Home Decor & Textiles', hsn: '63041990', gstRate: 12, requiredAttributes: ['color', 'material'], keywords: ['decor', 'vase', 'clock', 'lamp', 'curtain', 'bedsheet', 'pillow', 'cushion', 'blanket', 'towel', 'carpet', 'mirror', 'frame'] },
            { code: 'nic2004:36912', domain: 'ONDC:RET16', name: 'Kitchen, Drinkware & Cookware', hsn: '73239390', gstRate: 12, requiredAttributes: ['material', 'capacity', 'color'], keywords: ['kitchen', 'utensil', 'cookware', 'bottle', 'water bottle', 'flask', 'cup', 'coffee mug', 'mug', 'wine glass', 'bowl', 'plate', 'pan', 'spoon', 'fork', 'knife', 'container', 'jar', 'scissors'] },
            { code: 'nic2004:01120', domain: 'ONDC:RET16', name: 'Garden & Plants', hsn: '06029090', gstRate: 5, requiredAttributes: ['plant_type'], keywords: ['garden', 'plant', 'potted plant', 'flowerpot', 'seeds', 'gardening'] }
        ],
        keywords: ['home', 'garden', 'household', 'domestic', 'living']
    },

    'Sports & Fitness': {
        code: 'nic2004:32301',
        domain: 'ONDC:RET12',
        name: 'Sports & Fitness',
        description: 'Sports goods, cycles, and fitness equipment',
        hsn: '95069990',
        gstRate: 12,
        requiredAttributes: ['brand', 'material', 'sport_type'],
        subcategories: [
            { code: 'nic2004:32301', domain: 'ONDC:RET12', name: 'Sports Equipment', hsn: '95066990', gstRate: 12, requiredAttributes: ['brand', 'material'], keywords: ['bat', 'cricket', 'ball', 'sports ball', 'racket', 'tennis racket', 'badminton', 'football', 'basketball', 'skateboard', 'bicycle', 'cycle'] },
            { code: 'nic2004:32302', domain: 'ONDC:RET12', name: 'Fitness Equipment', hsn: '95069190', gstRate: 18, requiredAttributes: ['weight', 'material'], keywords: ['gym', 'fitness', 'dumbbell', 'yoga', 'mat', 'treadmill', 'exercise'] }
        ],
        keywords: ['sports', 'fitness', 'gym', 'exercise', 'athletics']
    },

    'Automotive': {
        code: 'nic2004:50300',
        domain: 'ONDC:RET14',
        name: 'Automotive',
        description: 'Motor vehicle accessories, helmets, and spare parts',
        hsn: '87089900',
        gstRate: 18,
        requiredAttributes: ['brand', 'vehicle_compatibility'],
        keywords: ['automotive', 'auto', 'vehicle', 'car', 'bike', 'motorcycle', 'scooter', 'helmet', 'tyre', 'tire', 'lubricant', 'dash cam']
    },

    'Books & Media': {
        code: 'nic2004:58111',
        domain: 'ONDC:RET16',
        name: 'Books & Media',
        description: 'Books, notebooks, and office stationery',
        hsn: '49011010',
        gstRate: 0,
        requiredAttributes: ['language', 'binding'],
        subcategories: [
            { code: 'nic2004:58111', domain: 'ONDC:RET16', name: 'Books', hsn: '49011010', gstRate: 0, requiredAttributes: ['author', 'isbn'], keywords: ['book', 'books', 'novel', 'textbook', 'literature'] },
            { code: 'nic2004:58113', domain: 'ONDC:RET16', name: 'Stationery & Office', hsn: '48201090', gstRate: 12, requiredAttributes: ['brand', 'pack_size'], keywords: ['stationery', 'pen', 'pencil', 'paper', 'notebook', 'diary', 'planner', 'folder', 'stapler'] }
        ],
        keywords: ['books', 'media', 'publishing', 'reading', 'stationery']
    },

    'Toys & Games': {
        code: 'nic2004:32401',
        domain: 'ONDC:RET16',
        name: 'Toys & Games',
        description: 'Games, soft toys, and puzzles',
        hsn: '95030090',
        gstRate: 12,
        requiredAttributes: ['age_group', 'material'],
        keywords: ['toy', 'toys', 'game', 'games', 'puzzle', 'doll', 'teddy', 'teddy bear', 'plush', 'lego', 'board game']
    },

    'Pet Supplies': {
        code: 'nic2004:47990',
        domain: 'ONDC:RET10',
        name: 'Pet Supplies',
        description: 'Pet food and pet care accessories',
        hsn: '23091000',
        gstRate: 18,
        requiredAttributes: ['pet_type', 'net_weight'],
        keywords: ['pet', 'dog', 'cat', 'bird', 'fish', 'leash', 'collar', 'pet food']
    },

    'Jewelry & Accessories': {
        code: 'nic2004:32121',
        domain: 'ONDC:RET12',
        name: 'Jewelry & Accessories',
        description: 'Jewelry and imitation ornaments',
        hsn: '71179090',
        gstRate: 3,
        requiredAttributes: ['material', 'color'],
        keywords: ['jewelry', 'jewellery', 'gold', 'silver', 'necklace', 'ring', 'earring', 'bracelet']
    },
};

export interface TaxonomyMatchResult {
    category: string;
    subcategory: string;
    taxonomyCode: string;
    ondcDomain: string;
    hsnCode: string;
    gstRate: number;
    suggestedAttributes: string[];
    confidence: number;
    reasoning: string;
    alternatives: Array<{
        category: string;
        subcategory: string;
        taxonomyCode: string;
        ondcDomain: string;
        confidence: number;
    }>;
}

/**
 * Multi-signal semantic + keyword ONDC taxonomy mapper.
 * Evaluates product name, description, detected visual objects, and merchant category
 * against all ONDC categories and subcategories, returning ranked candidates.
 */
export function matchONDCTaxonomy(input: {
    name?: string;
    description?: string;
    category?: string;
    subcategory?: string;
    tags?: string[];
    detectedObjects?: string[];
}): TaxonomyMatchResult {
    const nameText = (input.name || '').toLowerCase().replace(/ice[- ]?cream/g, 'ice cream');
    const descText = (input.description || '').toLowerCase();
    const hintCategory = (input.category || '').toLowerCase();
    const extraText = [
        ...(input.tags || []),
        ...(input.detectedObjects || []),
        input.subcategory || '',
    ].join(' ').toLowerCase();

    interface ScoredCandidate {
        category: string;
        subcategory: string;
        code: string;
        domain: string;
        hsn: string;
        gstRate: number;
        requiredAttributes: string[];
        score: number;
        matchedKeywords: string[];
    }

    const candidates: ScoredCandidate[] = [];

    for (const [catName, cat] of Object.entries(ONDC_TAXONOMY)) {
        const subs = cat.subcategories && cat.subcategories.length > 0
            ? cat.subcategories
            : [{
                code: cat.code,
                domain: cat.domain,
                name: cat.name,
                hsn: cat.hsn,
                gstRate: cat.gstRate,
                requiredAttributes: cat.requiredAttributes,
                keywords: cat.keywords,
            }];

        for (const sub of subs) {
            let score = 0;
            const matched: string[] = [];

            if (hintCategory && (catName.toLowerCase() === hintCategory || hintCategory.includes(catName.toLowerCase()))) {
                score += 4;
            }

            const allKws = [...new Set([...sub.keywords, ...cat.keywords])].sort((a, b) => b.length - a.length);
            for (const kw of allKws) {
                const k = kw.toLowerCase();
                const isSubKw = sub.keywords.includes(kw);
                const phraseBoost = k.includes(' ') ? 1.35 : 1.0;
                const weight = (isSubKw ? 1.4 : 0.8) * phraseBoost;
                const escaped = k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                const wordBoundary = new RegExp(`\\b${escaped}(?:es|s)?\\b`);

                if (wordBoundary.test(nameText)) {
                    score += 8 * weight;
                    matched.push(kw);
                } else if (nameText.includes(k)) {
                    score += 5 * weight;
                    matched.push(kw);
                }
                if (wordBoundary.test(extraText)) {
                    score += 4 * weight;
                    if (!matched.includes(kw)) matched.push(kw);
                }
                if (wordBoundary.test(descText)) {
                    score += 2.5 * weight;
                    if (!matched.includes(kw)) matched.push(kw);
                }
            }

            candidates.push({
                category: catName,
                subcategory: sub.name,
                code: sub.code,
                domain: sub.domain,
                hsn: sub.hsn,
                gstRate: sub.gstRate,
                requiredAttributes: sub.requiredAttributes,
                score,
                matchedKeywords: matched.slice(0, 4),
            });
        }
    }

    candidates.sort((a, b) => b.score - a.score);
    const best = candidates[0];

    if (!best || best.score <= 0) {
        return {
            category: 'Retail',
            subcategory: 'General Merchandise',
            taxonomyCode: 'nic2004:52110',
            ondcDomain: 'ONDC:RET10',
            hsnCode: '999799',
            gstRate: 18,
            suggestedAttributes: ['brand', 'country_of_origin'],
            confidence: 0.45,
            reasoning: 'No specific domain keyword matched; mapped to ONDC General Merchandise (nic2004:52110).',
            alternatives: candidates.slice(0, 3).map(c => ({
                category: c.category,
                subcategory: c.subcategory,
                taxonomyCode: c.code,
                ondcDomain: c.domain,
                confidence: 0.35,
            })),
        };
    }

    const toConf = (s: number) => Math.min(0.98, Math.round((0.52 + Math.min(s, 22) * 0.021) * 100) / 100);
    const topConf = toConf(best.score);

    const seenCodes = new Set<string>([`${best.category}:${best.code}`]);
    const alternatives: TaxonomyMatchResult['alternatives'] = [];
    for (const c of candidates.slice(1)) {
        const key = `${c.category}:${c.code}`;
        if (seenCodes.has(key) || c.score <= 0) continue;
        seenCodes.add(key);
        alternatives.push({
            category: c.category,
            subcategory: c.subcategory,
            taxonomyCode: c.code,
            ondcDomain: c.domain,
            confidence: toConf(c.score),
        });
        if (alternatives.length >= 3) break;
    }

    return {
        category: best.category,
        subcategory: best.subcategory,
        taxonomyCode: best.code,
        ondcDomain: best.domain,
        hsnCode: best.hsn,
        gstRate: best.gstRate,
        suggestedAttributes: best.requiredAttributes,
        confidence: topConf,
        reasoning: best.matchedKeywords.length
            ? `Matched "${best.matchedKeywords.join(', ')}" -> ${best.category} / ${best.subcategory} (${best.code}, ${best.domain}).`
            : `Matched category "${best.category}" (${best.code}, ${best.domain}).`,
        alternatives,
    };
}

export function getTaxonomyCode(category: string): string {
    const taxonomy = ONDC_TAXONOMY[category];
    return taxonomy ? taxonomy.code : 'nic2004:52110';
}

export function getCategoryByCode(code: string): string | null {
    for (const [category, taxonomy] of Object.entries(ONDC_TAXONOMY)) {
        if (taxonomy.code === code) return category;
        if (taxonomy.subcategories) {
            const sub = taxonomy.subcategories.find(s => s.code === code);
            if (sub) return `${category} - ${sub.name}`;
        }
    }
    return null;
}

export function detectCategory(productName: string, description: string = ''): string {
    return matchONDCTaxonomy({ name: productName, description }).category;
}

export function getAllCategories(): string[] {
    return Object.keys(ONDC_TAXONOMY);
}

export function getCategoryDetails(category: string): TaxonomyCategory | null {
    return ONDC_TAXONOMY[category] || null;
}

export function isValidTaxonomyCode(code: string): boolean {
    if (!code.startsWith('nic2004:')) return false;
    for (const taxonomy of Object.values(ONDC_TAXONOMY)) {
        if (taxonomy.code === code) return true;
        if (taxonomy.subcategories?.some(sub => sub.code === code)) return true;
    }
    return false;
}

export function getFlattenedTaxonomyOptions() {
    const options: Array<{ value: string; label: string; category: string; subcategory: string; domain: string; hsn: string }> = [];
    const seen = new Set<string>();
    for (const [catName, cat] of Object.entries(ONDC_TAXONOMY)) {
        if (cat.subcategories && cat.subcategories.length > 0) {
            for (const sub of cat.subcategories) {
                const key = `${sub.code}:${sub.name}`;
                if (seen.has(key)) continue;
                seen.add(key);
                options.push({
                    value: sub.code,
                    label: `${catName} › ${sub.name} (${sub.code})`,
                    category: catName,
                    subcategory: sub.name,
                    domain: sub.domain,
                    hsn: sub.hsn,
                });
            }
        } else {
            options.push({
                value: cat.code,
                label: `${catName} (${cat.code})`,
                category: catName,
                subcategory: cat.name,
                domain: cat.domain,
                hsn: cat.hsn,
            });
        }
    }
    if (!options.some(o => o.value === 'nic2004:52110')) {
        options.push({
            value: 'nic2004:52110',
            label: 'Retail › General Merchandise (nic2004:52110)',
            category: 'Retail',
            subcategory: 'General Merchandise',
            domain: 'ONDC:RET10',
            hsn: '999799',
        });
    }
    return options;
}

export default {
    ONDC_TAXONOMY,
    matchONDCTaxonomy,
    getTaxonomyCode,
    getCategoryByCode,
    detectCategory,
    getAllCategories,
    getCategoryDetails,
    isValidTaxonomyCode,
    getFlattenedTaxonomyOptions,
};

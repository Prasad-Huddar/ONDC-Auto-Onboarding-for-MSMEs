import { spawn } from 'child_process';
import fs from 'fs/promises';
import { existsSync } from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import sharp from 'sharp';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface ColorSwatch {
    name: string;
    hex: string;
    percentage?: number;
}

export interface Detection {
    class: string;
    confidence: number;
    bbox: { x1: number; y1: number; x2: number; y2: number; width: number; height: number };
    source: 'yolov11' | 'yolov11-cls' | 'yolov8' | 'coco-ssd' | 'mobilenet' | 'cloud-vision' | 'siglip';
    color?: string;
    colorHex?: string;
}

export interface VisionResult {
    success: boolean;
    productName: string;
    category: string;
    subcategory: string;
    taxonomyCode: string;
    ondcDomain: string;
    confidence: number;
    dominantColors: string[];
    colorNames: string[];
    primaryColor?: ColorSwatch | null;
    colorPalette: ColorSwatch[];
    detectedObjects: string[];
    detections: Detection[];
    classificationTop5: Array<{ class: string; confidence: number }>;
    imageSize?: { width: number; height: number };
    attributes: Record<string, any>;
    engines: string[];
    error?: string;
}

// ─── Model category mapping ─────────────────────────────────────────────────
const COCO_TO_CATEGORY: Record<string, { category: string; subcategory: string; nic: string; domain: string }> = {
    person: { category: 'Fashion & Lifestyle', subcategory: 'Apparel', nic: 'nic2004:14101', domain: 'ONDC:RET12' },

    // Food & Beverages
    banana: { category: 'Food & Beverages', subcategory: 'Fruits', nic: 'nic2004:55201', domain: 'ONDC:RET10' },
    apple: { category: 'Food & Beverages', subcategory: 'Fruits', nic: 'nic2004:55201', domain: 'ONDC:RET10' },
    orange: { category: 'Food & Beverages', subcategory: 'Fruits', nic: 'nic2004:55201', domain: 'ONDC:RET10' },
    broccoli: { category: 'Food & Beverages', subcategory: 'Vegetables', nic: 'nic2004:55201', domain: 'ONDC:RET10' },
    carrot: { category: 'Food & Beverages', subcategory: 'Vegetables', nic: 'nic2004:55201', domain: 'ONDC:RET10' },
    'hot dog': { category: 'Food & Beverages', subcategory: 'Ready to Eat', nic: 'nic2004:55201', domain: 'ONDC:RET11' },
    pizza: { category: 'Food & Beverages', subcategory: 'Ready to Eat', nic: 'nic2004:55201', domain: 'ONDC:RET11' },
    donut: { category: 'Food & Beverages', subcategory: 'Bakery', nic: 'nic2004:55201', domain: 'ONDC:RET11' },
    cake: { category: 'Food & Beverages', subcategory: 'Bakery', nic: 'nic2004:55201', domain: 'ONDC:RET11' },
    sandwich: { category: 'Food & Beverages', subcategory: 'Ready to Eat', nic: 'nic2004:55201', domain: 'ONDC:RET11' },

    // Home & Garden / Kitchen / Cleaning / Tools
    broom: { category: 'Home & Garden', subcategory: 'Cleaning Supplies', nic: 'nic2004:46411', domain: 'ONDC:RET16' },
    mop: { category: 'Home & Garden', subcategory: 'Cleaning Supplies', nic: 'nic2004:46411', domain: 'ONDC:RET16' },
    bucket: { category: 'Home & Garden', subcategory: 'Utility & Storage', nic: 'nic2004:46411', domain: 'ONDC:RET16' },
    masher: { category: 'Home & Garden', subcategory: 'Kitchen Tools', nic: 'nic2004:46411', domain: 'ONDC:RET16' },
    bottle: { category: 'Home & Garden', subcategory: 'Drinkware', nic: 'nic2004:46411', domain: 'ONDC:RET16' },
    'wine glass': { category: 'Home & Garden', subcategory: 'Drinkware', nic: 'nic2004:46411', domain: 'ONDC:RET16' },
    cup: { category: 'Home & Garden', subcategory: 'Drinkware', nic: 'nic2004:46411', domain: 'ONDC:RET16' },
    fork: { category: 'Home & Garden', subcategory: 'Cutlery', nic: 'nic2004:46411', domain: 'ONDC:RET16' },
    knife: { category: 'Home & Garden', subcategory: 'Cutlery', nic: 'nic2004:46411', domain: 'ONDC:RET16' },
    spoon: { category: 'Home & Garden', subcategory: 'Cutlery', nic: 'nic2004:46411', domain: 'ONDC:RET16' },
    bowl: { category: 'Home & Garden', subcategory: 'Tableware', nic: 'nic2004:46411', domain: 'ONDC:RET16' },
    chair: { category: 'Home & Garden', subcategory: 'Furniture', nic: 'nic2004:46411', domain: 'ONDC:RET16' },
    couch: { category: 'Home & Garden', subcategory: 'Furniture', nic: 'nic2004:46411', domain: 'ONDC:RET16' },
    'potted plant': { category: 'Home & Garden', subcategory: 'Garden & Plants', nic: 'nic2004:46411', domain: 'ONDC:RET16' },
    bed: { category: 'Home & Garden', subcategory: 'Furniture', nic: 'nic2004:46411', domain: 'ONDC:RET16' },
    'dining table': { category: 'Home & Garden', subcategory: 'Furniture', nic: 'nic2004:46411', domain: 'ONDC:RET16' },
    toilet: { category: 'Home & Garden', subcategory: 'Bathroom', nic: 'nic2004:46411', domain: 'ONDC:RET16' },
    sink: { category: 'Home & Garden', subcategory: 'Kitchen Fixtures', nic: 'nic2004:46411', domain: 'ONDC:RET16' },
    bench: { category: 'Home & Garden', subcategory: 'Furniture', nic: 'nic2004:46411', domain: 'ONDC:RET16' },
    vase: { category: 'Home & Garden', subcategory: 'Home Decor', nic: 'nic2004:46411', domain: 'ONDC:RET16' },
    scissors: { category: 'Home & Garden', subcategory: 'Tools', nic: 'nic2004:46411', domain: 'ONDC:RET16' },
    clock: { category: 'Home & Garden', subcategory: 'Home Decor', nic: 'nic2004:46411', domain: 'ONDC:RET16' },

    // Electronics & Appliances
    headphones: { category: 'Electronics & Appliances', subcategory: 'Audio & Video', nic: 'nic2004:26401', domain: 'ONDC:RET14' },
    headset: { category: 'Electronics & Appliances', subcategory: 'Audio & Video', nic: 'nic2004:26401', domain: 'ONDC:RET14' },
    earphones: { category: 'Electronics & Appliances', subcategory: 'Audio & Video', nic: 'nic2004:26401', domain: 'ONDC:RET14' },
    charger: { category: 'Electronics & Appliances', subcategory: 'Mobile Accessories', nic: 'nic2004:26401', domain: 'ONDC:RET14' },
    'power adapter': { category: 'Electronics & Appliances', subcategory: 'Mobile Accessories', nic: 'nic2004:26401', domain: 'ONDC:RET14' },
    tv: { category: 'Electronics & Appliances', subcategory: 'Television', nic: 'nic2004:26401', domain: 'ONDC:RET14' },
    laptop: { category: 'Electronics & Appliances', subcategory: 'Computers', nic: 'nic2004:30010', domain: 'ONDC:RET14' },
    mouse: { category: 'Electronics & Appliances', subcategory: 'Computer Accessories', nic: 'nic2004:30010', domain: 'ONDC:RET14' },
    remote: { category: 'Electronics & Appliances', subcategory: 'Accessories', nic: 'nic2004:26401', domain: 'ONDC:RET14' },
    keyboard: { category: 'Electronics & Appliances', subcategory: 'Computer Accessories', nic: 'nic2004:30010', domain: 'ONDC:RET14' },
    'cell phone': { category: 'Electronics & Appliances', subcategory: 'Mobiles', nic: 'nic2004:26401', domain: 'ONDC:RET14' },
    microwave: { category: 'Electronics & Appliances', subcategory: 'Kitchen Appliances', nic: 'nic2004:29301', domain: 'ONDC:RET15' },
    oven: { category: 'Electronics & Appliances', subcategory: 'Kitchen Appliances', nic: 'nic2004:29301', domain: 'ONDC:RET15' },
    toaster: { category: 'Electronics & Appliances', subcategory: 'Kitchen Appliances', nic: 'nic2004:29301', domain: 'ONDC:RET15' },
    refrigerator: { category: 'Electronics & Appliances', subcategory: 'Home Appliances', nic: 'nic2004:29301', domain: 'ONDC:RET15' },

    // Fashion & Lifestyle
    backpack: { category: 'Fashion & Lifestyle', subcategory: 'Bags & Luggage', nic: 'nic2004:14102', domain: 'ONDC:RET12' },
    umbrella: { category: 'Fashion & Lifestyle', subcategory: 'Accessories', nic: 'nic2004:14104', domain: 'ONDC:RET12' },
    handbag: { category: 'Fashion & Lifestyle', subcategory: 'Bags & Luggage', nic: 'nic2004:14102', domain: 'ONDC:RET12' },
    tie: { category: 'Fashion & Lifestyle', subcategory: 'Accessories', nic: 'nic2004:14104', domain: 'ONDC:RET12' },
    suitcase: { category: 'Fashion & Lifestyle', subcategory: 'Bags & Luggage', nic: 'nic2004:14102', domain: 'ONDC:RET12' },

    // Sports & Fitness
    frisbee: { category: 'Sports & Fitness', subcategory: 'Outdoor', nic: 'nic2004:32301', domain: 'ONDC:RET12' },
    skis: { category: 'Sports & Fitness', subcategory: 'Winter Sports', nic: 'nic2004:32301', domain: 'ONDC:RET12' },
    snowboard: { category: 'Sports & Fitness', subcategory: 'Winter Sports', nic: 'nic2004:32301', domain: 'ONDC:RET12' },
    'sports ball': { category: 'Sports & Fitness', subcategory: 'Sports Equipment', nic: 'nic2004:32301', domain: 'ONDC:RET12' },
    kite: { category: 'Sports & Fitness', subcategory: 'Outdoor', nic: 'nic2004:32301', domain: 'ONDC:RET12' },
    'baseball bat': { category: 'Sports & Fitness', subcategory: 'Sports Equipment', nic: 'nic2004:32301', domain: 'ONDC:RET12' },
    'baseball glove': { category: 'Sports & Fitness', subcategory: 'Sports Equipment', nic: 'nic2004:32301', domain: 'ONDC:RET12' },
    skateboard: { category: 'Sports & Fitness', subcategory: 'Skating', nic: 'nic2004:32301', domain: 'ONDC:RET12' },
    surfboard: { category: 'Sports & Fitness', subcategory: 'Water Sports', nic: 'nic2004:32301', domain: 'ONDC:RET12' },
    'tennis racket': { category: 'Sports & Fitness', subcategory: 'Sports Equipment', nic: 'nic2004:32301', domain: 'ONDC:RET12' },
    bicycle: { category: 'Sports & Fitness', subcategory: 'Cycling', nic: 'nic2004:32301', domain: 'ONDC:RET12' },

    // Automotive / Books / Toys / Personal Care
    car: { category: 'Automotive', subcategory: 'Four Wheeler', nic: 'nic2004:29301', domain: 'ONDC:RET14' },
    motorcycle: { category: 'Automotive', subcategory: 'Two Wheeler', nic: 'nic2004:29301', domain: 'ONDC:RET14' },
    book: { category: 'Books & Media', subcategory: 'Books', nic: 'nic2004:58111', domain: 'ONDC:RET16' },
    'teddy bear': { category: 'Toys & Games', subcategory: 'Soft Toys', nic: 'nic2004:32401', domain: 'ONDC:RET16' },
    'hair drier': { category: 'Health & Personal Care', subcategory: 'Personal Care', nic: 'nic2004:20221', domain: 'ONDC:RET13' },
    toothbrush: { category: 'Health & Personal Care', subcategory: 'Oral Care', nic: 'nic2004:20221', domain: 'ONDC:RET13' },
};

const IMAGENET_RULES: Array<{ match: RegExp; category: string; subcategory: string; nic: string; domain: string }> = [
    { match: /\b(t-?shirt|jersey|polo|sweater|sweatshirt|hoodie|blazer|coat|raincoat|trench|suit|gown|kimono|poncho|cape|vest|trousers|jean|shorts|miniskirt|overskirt|brassiere|swimwear|bikini|leotard|hosiery|pajama|cardigan|sari|kurta|shirt|apparel|maillot)\b/i, category: 'Fashion & Lifestyle', subcategory: 'Apparel', nic: 'nic2004:14101', domain: 'ONDC:RET12' },
    { match: /\b(sandal|slipper|flip[\s-]?flop|slide|boot|shoe|loafer|heel|clog|oxford|sneaker|trainer|footwear|running shoe|moccasin)\b/i, category: 'Fashion & Lifestyle', subcategory: 'Footwear', nic: 'nic2004:14103', domain: 'ONDC:RET12' },
    { match: /\b(purse|handbag|suitcase|wallet|briefcase|backpack|bag|mailbag)\b/i, category: 'Fashion & Lifestyle', subcategory: 'Bags & Luggage', nic: 'nic2004:14102', domain: 'ONDC:RET12' },
    { match: /\b(wristwatch|digital watch|analog clock|wall clock|stopwatch|sunglass|eyeglass|spectacle|necklace|ring|bracelet|earring|brooch|bow tie|necktie)\b/i, category: 'Fashion & Lifestyle', subcategory: 'Accessories', nic: 'nic2004:14104', domain: 'ONDC:RET12' },
    { match: /\b(laptop|notebook|desktop computer|computer keyboard|keyboard|computer mouse|mouse|monitor|printer|scanner|hard disc|modem|router)\b/i, category: 'Electronics & Appliances', subcategory: 'Computers', nic: 'nic2004:30010', domain: 'ONDC:RET14' },
    { match: /\b(cellphone|cellular telephone|smartphone|iphone|handset|ipod|charger|power adapter|ac adapter|usb|power bank|cable|plug)\b/i, category: 'Electronics & Appliances', subcategory: 'Mobiles & Accessories', nic: 'nic2004:26401', domain: 'ONDC:RET14' },
    { match: /\b(television|screen|camera|reflex camera|polaroid|webcam|speaker|loudspeaker|microphone|amplifier|radio|headphone|headset|earphone|earbud|cassette|cd player)\b/i, category: 'Electronics & Appliances', subcategory: 'Audio & Video', nic: 'nic2004:26401', domain: 'ONDC:RET14' },
    { match: /\b(fridge|refrigerator|freezer|microwave|oven|stove|toaster|blender|mixer|coffeepot|espresso maker|dishwasher|washing machine|iron|vacuum|space heater|water heater|immersion rod|geyser|electric fan|hair drier|waffle iron)\b/i, category: 'Electronics & Appliances', subcategory: 'Home Appliances', nic: 'nic2004:29301', domain: 'ONDC:RET15' },
    { match: /\b(banana|apple|orange|lemon|strawberry|pineapple|fig|grape|pomegranate|mango|coconut|peach|pear|plum)\b/i, category: 'Food & Beverages', subcategory: 'Fruits', nic: 'nic2004:55201', domain: 'ONDC:RET10' },
    { match: /\b(broccoli|cauliflower|cucumber|bell pepper|cabbage|potato|tomato|carrot|onion|garlic|mushroom|zucchini)\b/i, category: 'Food & Beverages', subcategory: 'Vegetables', nic: 'nic2004:55201', domain: 'ONDC:RET10' },
    { match: /\b(pizza|cheeseburger|hotdog|burrito|sandwich|hamburger|bagel|bread|pretzel|ice cream|ice lolly|chocolate|cupcake|cake|biscuit|cookie)\b/i, category: 'Food & Beverages', subcategory: 'Packaged & Bakery Food', nic: 'nic2004:55201', domain: 'ONDC:RET11' },
    { match: /\b(wine bottle|beer bottle|water bottle|pop bottle|soda bottle|beer glass|wine glass|cup|coffee mug|mug|teapot|coffeepot|pitcher|water jug|flask)\b/i, category: 'Home & Garden', subcategory: 'Drinkware', nic: 'nic2004:46411', domain: 'ONDC:RET16' },
    { match: /\b(broom|whisk broom|mop|swab|dustpan|bucket|pail|tub|sponge|duster)\b/i, category: 'Home & Garden', subcategory: 'Cleaning & Utility', nic: 'nic2004:46411', domain: 'ONDC:RET16' },
    { match: /\b(bowl|plate|tray|saucepan|frying pan|skillet|caldron|wok|pot|jar|ladle|spatula|masher|whisk|peeler|strainer|colander|tongs|grater|fork|knife|spoon)\b/i, category: 'Home & Garden', subcategory: 'Cookware & Kitchen Tools', nic: 'nic2004:46411', domain: 'ONDC:RET16' },
    { match: /\b(chair|sofa|couch|desk|dining table|wardrobe|bookcase|cabinet|bed|pillow|cushion|blanket|quilt|lamp|table lamp|vase|flowerpot)\b/i, category: 'Home & Garden', subcategory: 'Furniture & Decor', nic: 'nic2004:46411', domain: 'ONDC:RET16' },
    { match: /\b(bicycle|mountain bike|tennis ball|soccer ball|basketball|volleyball|tennis racket|golf ball|baseball|skateboard|dumbbell|barbell)\b/i, category: 'Sports & Fitness', subcategory: 'Sports Equipment', nic: 'nic2004:32301', domain: 'ONDC:RET12' },
    { match: /\b(book|book jacket|notebook|binder|envelope|fountain pen|ballpoint)\b/i, category: 'Books & Media', subcategory: 'Books & Stationery', nic: 'nic2004:58111', domain: 'ONDC:RET16' },
    { match: /\b(teddy|teddy bear|doll|jigsaw puzzle|balloon|toy)\b/i, category: 'Toys & Games', subcategory: 'Toys', nic: 'nic2004:32401', domain: 'ONDC:RET16' },
    { match: /\b(perfume|lotion|serum|face powder|lipstick|makeup|cosmetic|makeup brush|paintbrush|blush brush|hairbrush|comb|soap dispenser|sunscreen|shampoo|toothbrush|pill bottle|medicine)\b/i, category: 'Health & Personal Care', subcategory: 'Personal Care & Beauty', nic: 'nic2004:20221', domain: 'ONDC:RET13' },
    { match: /\b(car|minivan|pickup|motorcycle|scooter|helmet|car wheel|tire)\b/i, category: 'Automotive', subcategory: 'Automotive', nic: 'nic2004:29301', domain: 'ONDC:RET14' },
];

const CATEGORY_TO_NIC: Record<string, { nic: string; domain: string }> = {
    'Fashion & Lifestyle': { nic: 'nic2004:14101', domain: 'ONDC:RET12' },
    'Electronics & Appliances': { nic: 'nic2004:26401', domain: 'ONDC:RET14' },
    'Food & Beverages': { nic: 'nic2004:55201', domain: 'ONDC:RET10' },
    'Health & Personal Care': { nic: 'nic2004:20221', domain: 'ONDC:RET13' },
    'Home & Garden': { nic: 'nic2004:46411', domain: 'ONDC:RET16' },
    'Sports & Fitness': { nic: 'nic2004:32301', domain: 'ONDC:RET12' },
    'Automotive': { nic: 'nic2004:29301', domain: 'ONDC:RET14' },
    'Books & Media': { nic: 'nic2004:58111', domain: 'ONDC:RET16' },
    'Toys & Games': { nic: 'nic2004:32401', domain: 'ONDC:RET16' },
    'Office & Business': { nic: 'nic2004:52110', domain: 'ONDC:RET16' },
    'Pet Supplies': { nic: 'nic2004:47990', domain: 'ONDC:RET10' },
    'General': { nic: 'nic2004:52110', domain: 'ONDC:RET10' },
};

function humanize(label: string): string {
    return label
        .replace(/_/g, ' ')
        .replace(/\b\w/g, c => c.toUpperCase())
        .trim();
}

function normalizeLabel(label: string): string {
    return label.trim().toLowerCase().replace(/_/g, ' ');
}

function mapDetection(label: string): { category: string; subcategory: string; nic: string; domain: string } | null {
    const norm = normalizeLabel(label);

    const direct = COCO_TO_CATEGORY[norm];
    if (direct) return direct;

    for (const [cocoKey, value] of Object.entries(COCO_TO_CATEGORY)) {
        if (cocoKey === 'default') continue;
        if (norm.includes(cocoKey) || cocoKey.includes(norm)) return value;
    }

    for (const rule of IMAGENET_RULES) {
        if (rule.match.test(label)) {
            return { category: rule.category, subcategory: rule.subcategory, nic: rule.nic, domain: rule.domain };
        }
    }

    return null;
}

function resolvePython(): string | null {
    if (process.env.PYTHON_PATH === 'none' || process.env.DISABLE_YOLO_PYTHON === 'true') {
        return null;
    }
    const candidates = [
        process.env.PYTHON_PATH,
        path.resolve(__dirname, '../../.venv/Scripts/python.exe'),
        path.resolve(__dirname, '../../.venv/bin/python'),
        path.resolve(__dirname, '../../python/venv/Scripts/python.exe'),
        path.resolve(__dirname, '../../python/venv/bin/python'),
        process.env.PYTHON_BIN || '',
    ].filter(Boolean) as string[];

    for (const candidate of candidates) {
        if (existsSync(candidate)) return candidate;
    }
    return null;
}

async function runYolo11(imagePath: string, conf: number, timeoutMs = 120000): Promise<any | null> {
    const python = resolvePython();
    if (!python) return null;

    const script = path.resolve(__dirname, '../../python/product_detect.py');
    if (!existsSync(script)) return null;

    const model = process.env.YOLO_MODEL || 'yolo11s.pt';

    return new Promise((resolve) => {
        let stdout = '';
        let stderr = '';
        let settled = false;
        const done = (value: any) => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            resolve(value);
        };

        const proc = spawn(python, [script, '--image', imagePath, '--conf', String(conf), '--model', model], {
            windowsHide: true,
        });

        const timer = setTimeout(() => {
            try { proc.kill(); } catch { /* already dead */ }
            done(null);
        }, timeoutMs);

        proc.stdout.on('data', d => { stdout += d.toString(); });
        proc.stderr.on('data', d => { stderr += d.toString(); });
        proc.on('error', () => done(null));
        proc.on('close', () => {
            const marker = stdout.indexOf('@@');
            const rawJson = marker !== -1
                ? stdout.slice(marker + 2).trim()
                : (stdout.trim().split('\n').filter(Boolean).pop() || '');
            if (!rawJson) {
                if (stderr) console.warn(`[ProductVision] YOLOv11 stderr: ${stderr.trim().slice(0, 250)}`);
                return done(null);
            }
            try {
                const parsed = JSON.parse(rawJson);
                done(parsed?.success ? parsed : null);
            } catch {
                done(null);
            }
        });
    });
}

// ─── TF.js models (optional fallback if Python unavailable) ───────────────────

let cocoSsdPromise: Promise<any> | null = null;
let mobilenetPromise: Promise<any> | null = null;
let tfReadyPromise: Promise<any> | null = null;

async function getTf() {
    if (!tfReadyPromise) {
        tfReadyPromise = (async () => {
            const tf: any = await import('@tensorflow/tfjs');
            await tf.ready();
            return tf;
        })().catch(() => {
            tfReadyPromise = null;
            return null;
        });
    }
    return tfReadyPromise;
}

async function getCocoSsd() {
    if (!cocoSsdPromise) {
        cocoSsdPromise = (async () => {
            const tf = await getTf();
            if (!tf) return null;
            const cocoSsd: any = await import('@tensorflow-models/coco-ssd');
            return await cocoSsd.load({ base: 'lite_mobilenet_v2' });
        })().catch(() => {
            cocoSsdPromise = null;
            return null;
        });
    }
    return cocoSsdPromise;
}

async function getMobilenet() {
    if (!mobilenetPromise) {
        mobilenetPromise = (async () => {
            const tf = await getTf();
            if (!tf) return null;
            const mobilenet: any = await import('@tensorflow-models/mobilenet');
            try {
                // Direct Google Cloud Storage CDN avoids flaky tfhub.dev redirects
                return await mobilenet.load({
                    version: 2,
                    alpha: 1.0,
                    modelUrl: 'https://storage.googleapis.com/tfjs-models/savedmodel/mobilenet_v2_1.0_224/model.json',
                    inputRange: [0, 1],
                });
            } catch {
                return await mobilenet.load({ version: 2, alpha: 1.0 });
            }
        })().catch(() => {
            mobilenetPromise = null;
            return null;
        });
    }
    return mobilenetPromise;
}

// ─── Open-Vocabulary SigLIP Retail Classifier (Zero-API-Key, ~244MB RSS) ─────

interface SiglipItem {
    name: string;
    category: string;
    subcategory: string;
    nic: string;
    domain: string;
    emb: number[];
}

interface SiglipIndex {
    model: string;
    dim: number;
    items: SiglipItem[];
}

let siglipRuntimePromise: Promise<{ processor: any; visionModel: any; RawImage: any; index: SiglipIndex } | null> | null = null;

function resolveSiglipIndexPath(): string | null {
    const candidates = [
        path.resolve(process.cwd(), 'server/data/retailSiglipEmbeddings.json'),
        path.resolve(__dirname, '../data/retailSiglipEmbeddings.json'),
        path.resolve(__dirname, '../../server/data/retailSiglipEmbeddings.json'),
    ];
    for (const p of candidates) {
        if (existsSync(p)) return p;
    }
    return null;
}

async function getSiglipRuntime() {
    if (!siglipRuntimePromise) {
        siglipRuntimePromise = (async () => {
            const indexPath = resolveSiglipIndexPath();
            if (!indexPath) return null;
            const rawIndex = await fs.readFile(indexPath, 'utf8');
            const index: SiglipIndex = JSON.parse(rawIndex);
            const { AutoProcessor, SiglipVisionModel, RawImage } = await import('@huggingface/transformers');
            const [processor, visionModel] = await Promise.all([
                AutoProcessor.from_pretrained(index.model),
                SiglipVisionModel.from_pretrained(index.model, { dtype: 'q8' }),
            ]);
            return { processor, visionModel, RawImage, index };
        })().catch((err) => {
            console.warn('[Vision] SigLIP init failed:', err?.message);
            siglipRuntimePromise = null;
            return null;
        });
    }
    return siglipRuntimePromise;
}

async function extractSubjectBoundingBox(
    imageBuffer: Buffer,
    imgW: number,
    imgH: number
): Promise<{ x1: number; y1: number; x2: number; y2: number; width: number; height: number }> {
    const fallback = {
        x1: Math.round(imgW * 0.1),
        y1: Math.round(imgH * 0.1),
        x2: Math.round(imgW * 0.9),
        y2: Math.round(imgH * 0.9),
        width: Math.round(imgW * 0.8),
        height: Math.round(imgH * 0.8),
    };
    try {
        const size = 96;
        const raw = await sharp(imageBuffer)
            .rotate()
            .resize(size, size, { fit: 'fill' })
            .removeAlpha()
            .raw()
            .toBuffer();

        const corners = [0, (size - 1) * 3, size * (size - 1) * 3, (size * size - 1) * 3];
        const bg = [
            Math.round(corners.reduce((s, o) => s + raw[o], 0) / 4),
            Math.round(corners.reduce((s, o) => s + raw[o + 1], 0) / 4),
            Math.round(corners.reduce((s, o) => s + raw[o + 2], 0) / 4),
        ];
        const cornerSpread = Math.max(
            ...corners.map(o => Math.abs(raw[o] - bg[0]) + Math.abs(raw[o + 1] - bg[1]) + Math.abs(raw[o + 2] - bg[2]))
        );
        if (cornerSpread > 80) return fallback;

        let minX = size, minY = size, maxX = -1, maxY = -1, count = 0;
        for (let y = 2; y < size - 2; y++) {
            for (let x = 2; x < size - 2; x++) {
                const i = (y * size + x) * 3;
                const diff = Math.abs(raw[i] - bg[0]) + Math.abs(raw[i + 1] - bg[1]) + Math.abs(raw[i + 2] - bg[2]);
                if (diff > 42) {
                    count++;
                    if (x < minX) minX = x;
                    if (y < minY) minY = y;
                    if (x > maxX) maxX = x;
                    if (y > maxY) maxY = y;
                }
            }
        }
        const coverage = count / (size * size);
        if (maxX <= minX || maxY <= minY || coverage < 0.03 || coverage > 0.94) return fallback;

        const padX = Math.max(2, Math.round((maxX - minX) * 0.05));
        const padY = Math.max(2, Math.round((maxY - minY) * 0.05));
        const x1 = Math.max(0, Math.round(((minX - padX) / size) * imgW));
        const y1 = Math.max(0, Math.round(((minY - padY) / size) * imgH));
        const x2 = Math.min(imgW, Math.round(((maxX + padX) / size) * imgW));
        const y2 = Math.min(imgH, Math.round(((maxY + padY) / size) * imgH));
        return { x1, y1, x2, y2, width: Math.max(12, x2 - x1), height: Math.max(12, y2 - y1) };
    } catch {
        return fallback;
    }
}

async function runSiglipRetailVision(imageBuffer: Buffer): Promise<{
    detections: Detection[];
    classification: Array<{ class: string; confidence: number }>;
    imageSize: { width: number; height: number };
    topItem: SiglipItem;
    confidence: number;
} | null> {
    const rt = await getSiglipRuntime();
    if (!rt) return null;
    try {
        const origMeta = await sharp(imageBuffer).rotate().metadata();
        const imgW = origMeta.width || 224;
        const imgH = origMeta.height || 224;

        // Letterbox to square white canvas so wide/tall items (bicycles, desks, refrigerators, brooms) never get cropped or distorted
        const { data } = await sharp(imageBuffer)
            .rotate()
            .resize(224, 224, { fit: 'contain', background: { r: 255, g: 255, b: 255 } })
            .removeAlpha()
            .raw()
            .toBuffer({ resolveWithObject: true });

        const rawImg = new rt.RawImage(new Uint8ClampedArray(data), 224, 224, 3);
        const inputs = await rt.processor(rawImg);
        const { pooler_output } = await rt.visionModel(inputs);
        const vec = pooler_output.data as Float32Array;
        const dim = rt.index.dim;

        let sq = 0;
        for (let j = 0; j < dim; j++) sq += vec[j] * vec[j];
        const inv = 1 / Math.sqrt(Math.max(1e-12, sq));

        const scored = rt.index.items.map(item => {
            let dot = 0;
            for (let j = 0; j < dim; j++) dot += (vec[j] * inv) * item.emb[j];
            return { item, dot };
        }).sort((a, b) => b.dot - a.dot);

        const top = scored[0];
        if (!top) return null;

        // Softmax confidence over top candidates (temperature 50 over prompt-ensembled SigLIP logits)
        const topK = scored.slice(0, 8);
        const maxDot = topK[0].dot;
        const exps = topK.map(s => Math.exp((s.dot - maxDot) * 50));
        const sumExp = exps.reduce((a, b) => a + b, 0) || 1;
        const rawProb = exps[0] / sumExp;
        const calibratedConf = Math.round(Math.min(0.96, Math.max(0.62, 0.52 + rawProb * 0.44)) * 10000) / 10000;

        const bbox = await extractSubjectBoundingBox(imageBuffer, imgW, imgH);
        const detections: Detection[] = [{
            class: top.item.name,
            confidence: calibratedConf,
            bbox,
            source: 'siglip',
        }];

        const classification = topK.slice(0, 5).map((s, idx) => ({
            class: s.item.name,
            confidence: Math.round(Math.min(0.96, Math.max(0.15, (exps[idx] / sumExp))) * 10000) / 10000,
        }));

        return {
            detections,
            classification,
            imageSize: { width: imgW, height: imgH },
            topItem: top.item,
            confidence: calibratedConf,
        };
    } catch (err: any) {
        console.warn('[Vision] SigLIP inference failed:', err?.message);
        return null;
    }
}

interface TensorPrep {
    tf: any;
    tensor: any;
    imgW: number;
    imgH: number;
    scale: number;
    padX: number;
    padY: number;
}

async function toTensor(imageBuffer: Buffer, size: number): Promise<TensorPrep | null> {
    const tf = await getTf();
    if (!tf) return null;
    try {
        const meta = await sharp(imageBuffer).metadata();
        const imgW = meta.width || size;
        const imgH = meta.height || size;
        const scale = Math.min(size / imgW, size / imgH);
        const fitW = Math.round(imgW * scale);
        const fitH = Math.round(imgH * scale);
        const padX = Math.floor((size - fitW) / 2);
        const padY = Math.floor((size - fitH) / 2);

        const raw = await sharp(imageBuffer)
            .rotate()
            .resize(size, size, { fit: 'contain', background: { r: 255, g: 255, b: 255 } })
            .removeAlpha()
            .raw()
            .toBuffer();
        return {
            tf,
            tensor: tf.tensor3d(new Uint8Array(raw), [size, size, 3]),
            imgW,
            imgH,
            scale,
            padX,
            padY,
        };
    } catch {
        return null;
    }
}

async function runCocoSsd(imageBuffer: Buffer): Promise<{ detections: Detection[]; imageSize?: { width: number; height: number } }> {
    const model = await getCocoSsd();
    const prepared = await toTensor(imageBuffer, 300);
    if (!model || !prepared) return { detections: [] };

    const { imgW, imgH, scale, padX, padY } = prepared;
    try {
        const results: any[] = await model.detect(prepared.tensor, 0.35);
        const detections = (results || [])
            .filter(r => r?.class && r?.score >= 0.35)
            .map(r => {
                const bx1 = Math.max(0, Math.round((r.bbox[0] - padX) / scale));
                const by1 = Math.max(0, Math.round((r.bbox[1] - padY) / scale));
                const bx2 = Math.min(imgW, Math.round((r.bbox[0] + r.bbox[2] - padX) / scale));
                const by2 = Math.min(imgH, Math.round((r.bbox[1] + r.bbox[3] - padY) / scale));
                return {
                    class: String(r.class),
                    confidence: Math.round(Number(r.score) * 10000) / 10000,
                    bbox: {
                        x1: bx1, y1: by1, x2: bx2, y2: by2,
                        width: Math.max(10, bx2 - bx1), height: Math.max(10, by2 - by1),
                    },
                    source: 'coco-ssd' as const,
                };
            })
            .sort((a, b) => b.confidence - a.confidence)
            .slice(0, 10);
        return { detections, imageSize: { width: imgW, height: imgH } };
    } catch {
        return { detections: [] };
    } finally {
        prepared.tensor.dispose();
    }
}

async function runMobilenet(imageBuffer: Buffer): Promise<Detection[]> {
    const model = await getMobilenet();
    const prepared = await toTensor(imageBuffer, 224);
    if (!model || !prepared) return [];

    try {
        const predictions: any[] = await model.classify(prepared.tensor, 6);
        return (predictions || [])
            .filter(p => p?.className)
            .map(p => ({
                class: String(p.className),
                confidence: Math.round(Number(p.probability) * 10000) / 10000,
                bbox: { x1: 0, y1: 0, x2: 224, y2: 224, width: 224, height: 224 },
                source: 'mobilenet' as const,
            }));
    } catch {
        return [];
    } finally {
        prepared.tensor.dispose();
    }
}

// ─── Fallback Color Extraction (used only if Python OpenCV/KMeans didn't run) ─

async function extractDominantColorsFallback(imageBuffer: Buffer): Promise<ColorSwatch[]> {
    try {
        const size = 64;
        const raw = await sharp(imageBuffer)
            .resize(size, size, { fit: 'cover' })
            .removeAlpha()
            .raw()
            .toBuffer();

        // Sample the 4 corners to learn studio background color (if solid/uniform)
        const cornerOffsets = [0, (size - 1) * 3, (size * (size - 1)) * 3, (size * size - 1) * 3];
        const cornerRgb = cornerOffsets.map(o => [raw[o], raw[o + 1], raw[o + 2]]);
        const bgNearWhite = cornerRgb.every(([r, g, b]) => r > 235 && g > 235 && b > 235);

        const buckets = new Map<number, { count: number; r: number; g: number; b: number }>();
        let considered = 0;

        // Focus primarily on the center 76% ROI where the product sits
        const margin = Math.floor(size * 0.12);
        for (let y = margin; y < size - margin; y++) {
            for (let x = margin; x < size - margin; x++) {
                const i = (y * size + x) * 3;
                const r = raw[i], g = raw[i + 1], b = raw[i + 2];
                const max = Math.max(r, g, b), min = Math.min(r, g, b);
                if (bgNearWhite && max > 240 && max - min < 12) continue;

                considered++;
                const key = (Math.round(r / 32) << 16) | (Math.round(g / 32) << 8) | Math.round(b / 32);
                const existing = buckets.get(key);
                if (existing) {
                    existing.count++; existing.r += r; existing.g += g; existing.b += b;
                } else {
                    buckets.set(key, { count: 1, r, g, b });
                }
            }
        }

        const denom = Math.max(1, considered);
        const swatches = [...buckets.values()]
            .filter(c => c.count / denom >= 0.025)
            .sort((a, b) => b.count - a.count)
            .slice(0, 4)
            .map(c => {
                const r = Math.round(c.r / c.count);
                const g = Math.round(c.g / c.count);
                const b = Math.round(c.b / c.count);
                const hex = `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
                return {
                    name: colorName(hex),
                    hex,
                    percentage: Math.round((c.count / denom) * 1000) / 10,
                };
            });

        if (swatches.length === 0 && bgNearWhite) {
            return [{ name: 'White', hex: '#f8fafc', percentage: 100 }];
        }
        return swatches;
    } catch {
        return [];
    }
}

export function colorName(hex: string): string {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const delta = max - min;
    const l = (max + min) / 2 / 255;

    if (delta < 18) {
        if (l > 0.92) return 'Pure White';
        if (l > 0.78) return 'Off White';
        if (l < 0.12) return 'Jet Black';
        if (l < 0.25) return 'Charcoal';
        if (l > 0.55) return 'Silver Grey';
        return 'Dark Grey';
    }

    let h = 0;
    if (max === r) h = ((g - b) / delta) % 6;
    else if (max === g) h = (b - r) / delta + 2;
    else h = (r - g) / delta + 4;
    h = Math.round(h * 60);
    if (h < 0) h += 360;

    const sat = delta / 255 / (l < 0.5 ? l * 2 : 2 - l * 2);
    if (sat < 0.18) return l > 0.6 ? 'Silver Grey' : 'Dark Grey';

    const light = l > 0.72 ? 'Light ' : l < 0.26 ? 'Dark ' : '';
    const names: [number, string][] = [
        [15, 'Red'], [40, 'Orange'], [65, 'Yellow'], [95, 'Lime Green'],
        [155, 'Green'], [185, 'Teal'], [210, 'Sky Blue'], [250, 'Blue'],
        [285, 'Purple'], [330, 'Magenta'], [360, 'Red'],
    ];
    for (const [limit, name] of names) {
        if (h <= limit) return `${light}${name}`.trim();
    }
    return 'Grey';
}

const NAMED_COLOR_HEX: Record<string, string> = {
    black: '#111827', white: '#f8fafc', silver: '#cbd5e1', grey: '#9ca3af', gray: '#9ca3af',
    charcoal: '#374151', red: '#dc2626', maroon: '#7f1d1d', blue: '#2563eb', navy: '#1e3a8a',
    sky: '#38bdf8', green: '#16a34a', olive: '#65a30d', yellow: '#eab308', gold: '#d97706',
    orange: '#ea580c', brown: '#92400e', beige: '#d6d3d1', cream: '#fef3c7', pink: '#ec4899',
    purple: '#7c3aed', violet: '#6d28d9', teal: '#0d9488',
};

const COCO_SUSPICIOUS_FOR_RETAIL = new Set([
    'scissors', 'vase', 'cup', 'toothbrush', 'remote', 'frisbee', 'knife', 'fork', 'tie',
    'cake', 'snowboard', 'skis', 'surfboard', 'kite', 'airplane', 'cell phone',
    'cat', 'dog', 'bird', 'bear', 'horse', 'sheep', 'cow', 'elephant',
]);

async function callGeminiWithTimeout(
    model: string,
    body: object,
    timeoutMs: number
): Promise<Response | null> {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
        const resp = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(process.env.GEMINI_API_KEY!)}`,
            {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body),
                signal: ctrl.signal as any,
            }
        );
        clearTimeout(timer);
        return resp;
    } catch {
        clearTimeout(timer);
        return null;
    }
}

async function runCloudVisionFallback(
    imageBuffer: Buffer,
    textDescription: string
): Promise<{
    detections: Detection[];
    classification: Array<{ class: string; confidence: number }>;
    imageSize?: { width: number; height: number };
    productName?: string;
    category?: string;
    subcategory?: string;
    brand?: string;
    primaryColorName?: string;
    modelUsed?: string;
} | null> {
    try {
        const meta = await sharp(imageBuffer).metadata();
        const imgW = meta.width || 640;
        const imgH = meta.height || 640;
        const resized = await sharp(imageBuffer).rotate().resize({ width: 768, withoutEnlargement: true }).jpeg({ quality: 82 }).toBuffer();
        const b64 = resized.toString('base64');
        const hint = textDescription ? ` Seller hint: "${textDescription}".` : '';
        const prompt = `You are an expert Indian ONDC e-commerce product classifier.${hint}
Analyze the product image carefully. Return ONLY valid JSON (no markdown):
{
  "product_name": "EXACT specific product name as it would appear in an e-commerce catalog. Examples: 'Floor Cleaning Broom', 'Wireless Bluetooth Headphones', 'Blue Plastic Bucket', 'Flip Flop Slippers', 'Running Sports Shoes', 'USB Wall Charger', 'Electric Immersion Rod Water Heater', 'Makeup Foundation Brush', 'Steel Potato Masher', 'Cotton Kurta', 'LED Desk Lamp'",
  "brand": "brand name visible in image, or empty string if not visible",
  "category": "one of: Fashion & Lifestyle | Electronics & Appliances | Food & Beverages | Health & Personal Care | Home & Garden | Sports & Fitness | Books & Media | Toys & Games | Automotive | Office & Business | Pet Supplies",
  "subcategory": "2-3 word specific subcategory e.g. 'Cleaning Tools', 'Over-Ear Headphones', 'Utility Buckets', 'Casual Footwear', 'Kitchen Tools'",
  "primary_color": "dominant product color: Black | White | Brown | Blue | Red | Green | Yellow | Orange | Pink | Purple | Silver | Grey | Gold | Transparent",
  "objects": [{"label": "object label matching product_name", "confidence": 0.95, "bbox_norm": [100, 100, 900, 900]}]
}
CRITICAL RULES:
- If you see a broom/mop → product_name must include 'Broom' or 'Mop'
- If you see headphones/earphones → product_name must include 'Headphones' NOT 'Scissors'  
- If you see a bucket/pail → product_name must include 'Bucket' NOT 'Cup'
- If you see shoes/sandals/slippers → include the specific footwear type
- If you see a water heater/immersion rod → include 'Water Heater' or 'Immersion Rod'
- bbox_norm values must be integers 0..1000 representing [ymin, xmin, ymax, xmax]`;

        let parsed: any = null;
        let modelUsed = 'cloud-vision';

        if (process.env.GEMINI_API_KEY) {
            // Cascade: gemini-3.5-flash-lite is confirmed fastest & most reliable for image vision
            // gemini-3.5-flash / gemini-3.1-flash-lite as backup (may hit 503 under load)
            const modelCandidates = [
                { name: 'gemini-2.5-flash-lite', timeout: 15000 },
                { name: 'gemini-2.5-flash', timeout: 20000 },
                { name: 'gemini-flash-latest', timeout: 20000 },
                { name: 'gemini-3.1-flash-lite', timeout: 20000 },
            ];

            const requestBody = {
                contents: [{
                    parts: [
                        { text: prompt },
                        { inline_data: { mime_type: 'image/jpeg', data: b64 } },
                    ],
                }],
                generationConfig: { temperature: 0.05, responseMimeType: 'application/json', maxOutputTokens: 512 },
            };

            for (const { name: model, timeout } of modelCandidates) {
                // Try each model up to 2 times (once for 503, once for 429)
                for (let attempt = 0; attempt < 2; attempt++) {
                    const resp = await callGeminiWithTimeout(model, requestBody, timeout);
                    if (!resp) {
                        console.log(`[Vision] ${model} timed out after ${timeout}ms, trying next`);
                        break; // timeout → try next model
                    }
                    if (resp.ok) {
                        const gJson: any = await resp.json().catch(() => ({}));
                        const rawText = gJson?.candidates?.[0]?.content?.parts?.[0]?.text || '';
                        if (rawText) {
                            try {
                                parsed = JSON.parse(rawText);
                                modelUsed = model;
                            } catch {
                                const m = rawText.match(/\{[\s\S]*\}/);
                                if (m) {
                                    try { parsed = JSON.parse(m[0]); modelUsed = model; } catch { /* ignore */ }
                                }
                            }
                        }
                        break;
                    }
                    if ((resp.status === 429 || resp.status === 503) && attempt === 0) {
                        console.log(`[Vision] ${model} returned ${resp.status}, retrying after 1.5s...`);
                        await new Promise(r => setTimeout(r, 1500));
                        continue;
                    }
                    console.log(`[Vision] ${model} returned ${resp.status}, trying next model`);
                    break;
                }
                if (parsed) break;
            }
        }

        if (!parsed && process.env.OPENAI_API_KEY) {
            const ctrl = new AbortController();
            const timer = setTimeout(() => ctrl.abort(), 20000);
            try {
                const resp = await fetch('https://api.openai.com/v1/chat/completions', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
                    },
                    body: JSON.stringify({
                        model: 'gpt-4o-mini',
                        response_format: { type: 'json_object' },
                        messages: [{
                            role: 'user',
                            content: [
                                { type: 'text', text: prompt },
                                { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${b64}` } },
                            ],
                        }],
                        max_tokens: 400,
                    }),
                    signal: ctrl.signal as any,
                });
                if (resp.ok) {
                    const oJson: any = await resp.json();
                    const content = oJson?.choices?.[0]?.message?.content || '';
                    if (content) {
                        parsed = JSON.parse(content);
                        modelUsed = 'gpt-4o-mini';
                    }
                }
            } finally {
                clearTimeout(timer);
            }
        }

        if (!parsed) return null;

        const productName = String(parsed.product_name || parsed.category_label || '').trim();
        const objs = Array.isArray(parsed.objects) ? parsed.objects : [];
        const detections: Detection[] = objs.map((o: any) => {
            const box = Array.isArray(o.bbox_norm) && o.bbox_norm.length === 4 ? o.bbox_norm : [120, 120, 880, 880];
            const y1 = Math.max(0, Math.round((Number(box[0]) / 1000) * imgH));
            const x1 = Math.max(0, Math.round((Number(box[1]) / 1000) * imgW));
            const y2 = Math.min(imgH, Math.round((Number(box[2]) / 1000) * imgH));
            const x2 = Math.min(imgW, Math.round((Number(box[3]) / 1000) * imgW));
            return {
                class: String(o.label || productName || 'retail product'),
                confidence: Math.min(0.98, Math.max(0.75, Number(o.confidence) || 0.9)),
                bbox: { x1, y1, x2, y2, width: Math.max(10, x2 - x1), height: Math.max(10, y2 - y1) },
                source: 'cloud-vision' as const,
                color: parsed.primary_color ? String(parsed.primary_color) : undefined,
            };
        });
        if (detections.length === 0 && productName) {
            detections.push({
                class: productName,
                confidence: 0.9,
                bbox: {
                    x1: Math.round(imgW * 0.1),
                    y1: Math.round(imgH * 0.1),
                    x2: Math.round(imgW * 0.9),
                    y2: Math.round(imgH * 0.9),
                    width: Math.round(imgW * 0.8),
                    height: Math.round(imgH * 0.8),
                },
                source: 'cloud-vision',
                color: parsed.primary_color ? String(parsed.primary_color) : undefined,
            });
        }
        const classification: Array<{ class: string; confidence: number }> = [];
        if (productName) {
            classification.push({ class: productName, confidence: 0.92 });
        }
        for (const d of detections) {
            classification.push({ class: d.class, confidence: d.confidence });
        }
        return {
            detections,
            classification,
            imageSize: { width: imgW, height: imgH },
            productName: productName || undefined,
            category: parsed.category ? String(parsed.category).trim() : undefined,
            subcategory: parsed.subcategory ? String(parsed.subcategory).trim() : undefined,
            brand: parsed.brand ? String(parsed.brand).trim() : undefined,
            primaryColorName: parsed.primary_color ? String(parsed.primary_color).trim() : undefined,
            modelUsed,
        };
    } catch {
        return null;
    }
}

export async function analyzeProductImage(
    imageBuffer: Buffer,
    textDescription: string = ''
): Promise<VisionResult> {
    const empty: VisionResult = {
        success: false, productName: '', category: 'General', subcategory: 'General',
        taxonomyCode: 'nic2004:52110', ondcDomain: 'ONDC:RET10', confidence: 0,
        dominantColors: [], colorNames: [], primaryColor: null, colorPalette: [],
        detectedObjects: [], detections: [], classificationTop5: [], attributes: {}, engines: [],
    };

    if (!imageBuffer || imageBuffer.length < 100) {
        return { ...empty, error: 'Image buffer too small' };
    }

    const tmpDir = path.join(os.tmpdir(), 'ondc-vision');
    await fs.mkdir(tmpDir, { recursive: true });
    const tmpPath = path.join(tmpDir, `img-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`);

    const engines: string[] = [];
    let detections: Detection[] = [];
    let colorPalette: ColorSwatch[] = [];
    let classificationTop5: Array<{ class: string; confidence: number }> = [];
    let imageSize: { width: number; height: number } | undefined;
    let cloudMeta: {
        productName?: string;
        category?: string;
        subcategory?: string;
        brand?: string;
        primaryColorName?: string;
        nic?: string;
        domain?: string;
    } | null = null;

    try {
        await fs.writeFile(tmpPath, imageBuffer);

        // 1. Primary (when local Python + YOLO weights exist): YOLOv11
        const yolo11 = await runYolo11(tmpPath, 0.2);

        if (yolo11) {
            engines.push('yolov11');
            imageSize = yolo11.imageSize;
            if (Array.isArray(yolo11.colors) && yolo11.colors.length) {
                colorPalette = yolo11.colors;
            }
            if (Array.isArray(yolo11.classification)) {
                classificationTop5 = yolo11.classification;
            }
            if (Array.isArray(yolo11.detections) && yolo11.detections.length) {
                detections.push(...yolo11.detections.map((d: any) => ({
                    class: String(d.class),
                    confidence: Number(d.confidence) || 0,
                    bbox: d.bbox,
                    source: 'yolov11' as const,
                    color: d.color || undefined,
                    colorHex: d.colorHex || undefined,
                })));
            }
        }

        // Check whether local YOLOv11 produced an ambiguous or COCO-80 false-positive label
        const topDet = detections[0];
        const yoloUncertain =
            (detections.length === 0 && classificationTop5.length === 0) ||
            !topDet ||
            topDet.confidence < 0.72 ||
            (COCO_SUSPICIOUS_FOR_RETAIL.has(normalizeLabel(topDet.class)) && topDet.confidence < 0.90);

        // 2. Cloud Vision (Gemini 3.5 Flash-Lite / OpenAI GPT-4o-mini) when API keys are configured
        if (yoloUncertain && (process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY)) {
            console.log(`[Vision] Running Cloud Vision (yoloUncertain=${yoloUncertain}, detections=${detections.length})`);
            const cloud = await runCloudVisionFallback(imageBuffer, textDescription);
            if (cloud && (cloud.detections.length > 0 || cloud.classification.length > 0)) {
                engines.push('cloud-vision');
                if (!imageSize && cloud.imageSize) imageSize = cloud.imageSize;
                cloudMeta = {
                    productName: cloud.productName,
                    category: cloud.category,
                    subcategory: cloud.subcategory,
                    brand: cloud.brand,
                    primaryColorName: cloud.primaryColorName,
                };
                detections = [...cloud.detections, ...detections.filter(d => d.source === 'yolov11' && d.confidence >= 0.80)];
                classificationTop5 = [...cloud.classification, ...classificationTop5];
                console.log(`[Vision] Cloud Vision OK: productName="${cloud.productName}" model=${cloud.modelUsed}`);
            } else {
                console.log(`[Vision] Cloud Vision returned no results`);
            }
        }

        // 3. Open-Vocabulary SigLIP Retail Classifier (~244MB RSS, zero API key required, 109+ Indian retail classes)
        // Runs whenever Cloud Vision didn't run AND YOLOv11 was absent or uncertain
        if (!cloudMeta && yoloUncertain) {
            const siglip = await runSiglipRetailVision(imageBuffer);
            if (siglip) {
                engines.push('siglip');
                if (!imageSize) imageSize = siglip.imageSize;
                cloudMeta = {
                    productName: siglip.topItem.name,
                    category: siglip.topItem.category,
                    subcategory: siglip.topItem.subcategory,
                    nic: siglip.topItem.nic,
                    domain: siglip.topItem.domain,
                };
                detections = [...siglip.detections, ...detections.filter(d => d.source === 'yolov11' && d.confidence >= 0.80)];
                classificationTop5 = [...siglip.classification, ...classificationTop5];
                console.log(`[Vision] SigLIP OK: productName="${siglip.topItem.name}" conf=${siglip.confidence}`);
            }
        }

        // 4. Last-resort TF.js fallback ONLY if YOLOv11, Cloud Vision, and SigLIP all produced nothing
        if (detections.length === 0 && classificationTop5.length === 0) {
            const [cocoRes, mobile] = await Promise.all([
                runCocoSsd(imageBuffer),
                runMobilenet(imageBuffer),
            ]);
            if (cocoRes.imageSize && !imageSize) {
                imageSize = cocoRes.imageSize;
            }
            if (cocoRes.detections.length) {
                engines.push('coco-ssd');
                detections.push(...cocoRes.detections);
            }
            if (mobile.length) {
                engines.push('mobilenet');
                classificationTop5.push(...mobile.map(m => ({ class: m.class, confidence: m.confidence })));
            }
        }

        if (!imageSize) {
            try {
                const m = await sharp(imageBuffer).metadata();
                if (m.width && m.height) imageSize = { width: m.width, height: m.height };
            } catch { /* ignore */ }
        }

        if (colorPalette.length === 0) {
            colorPalette = await extractDominantColorsFallback(imageBuffer);
        }
        if (colorPalette.length === 0 && cloudMeta?.primaryColorName) {
            const key = cloudMeta.primaryColorName.toLowerCase().split(/\s+/)[0];
            colorPalette = [{
                name: humanize(cloudMeta.primaryColorName),
                hex: NAMED_COLOR_HEX[key] || '#6b7280',
                percentage: 100,
            }];
        }
    } catch (e: any) {
        console.warn('[ProductVision] analysis error:', e?.message);
    } finally {
        await fs.unlink(tmpPath).catch(() => { });
    }

    if (engines.length === 0 && colorPalette.length === 0 && !cloudMeta) {
        return { ...empty, error: 'No vision engine produced a result' };
    }

    // Choose best product identity:
    // 1. High-accuracy Cloud Vision product identification when present
    // 2. Non-"person" YOLOv11 / TF.js detection (avoiding notorious COCO false positives when MobileNet has a strong retail match)
    // 3. Fine-grained classification label (shoes, brooms, buckets, cosmetics, chargers not in COCO-80)
    const nonPersonBoxes = detections.filter(d => normalizeLabel(d.class) !== 'person');
    const bestBox = nonPersonBoxes[0] || detections[0];
    const bestCls = classificationTop5[0];
    const bestRetailCls = classificationTop5.find(c => c.confidence >= 0.10 && mapDetection(c.class));

    let chosenLabel = '';
    let chosenConf = 0;
    let mapped = null as { category: string; subcategory: string; nic: string; domain: string } | null;

    if (cloudMeta?.productName) {
        chosenLabel = cloudMeta.productName;
        chosenConf = (bestBox?.source === 'cloud-vision' || bestBox?.source === 'siglip') ? bestBox.confidence : 0.92;
        mapped = (cloudMeta.nic && cloudMeta.domain && cloudMeta.category)
            ? { category: cloudMeta.category, subcategory: cloudMeta.subcategory || cloudMeta.category, nic: cloudMeta.nic, domain: cloudMeta.domain }
            : (mapDetection(cloudMeta.productName) || mapDetection(cloudMeta.subcategory || ''));
    } else if (bestBox && normalizeLabel(bestBox.class) !== 'person' && bestBox.confidence >= 0.35) {
        const isSuspiciousCoco =
            (bestBox.source === 'coco-ssd' || bestBox.source === 'yolov11') &&
            COCO_SUSPICIOUS_FOR_RETAIL.has(normalizeLabel(bestBox.class)) &&
            bestBox.confidence < 0.90;
        if (isSuspiciousCoco && bestRetailCls) {
            chosenLabel = bestRetailCls.class.split(',')[0].trim();
            chosenConf = Math.max(bestRetailCls.confidence, 0.55);
            mapped = mapDetection(bestRetailCls.class);
            // Replace misleading COCO box label (e.g. "snowboard" -> "Running Shoe") for clean UI display
            detections = detections.map((d, idx) => idx === 0
                ? { ...d, class: humanize(chosenLabel), confidence: chosenConf, source: 'mobilenet' as const }
                : d
            );
        } else {
            chosenLabel = bestBox.class;
            chosenConf = bestBox.confidence;
            mapped = mapDetection(bestBox.class);
            // Refine generic labels ("bottle", "cup", "bowl") with higher-specificity retail classification
            if (bestRetailCls && bestRetailCls.confidence >= 0.30 && mapDetection(bestRetailCls.class)) {
                chosenLabel = bestRetailCls.class.split(',')[0].trim();
                chosenConf = Math.max(chosenConf, bestRetailCls.confidence);
                mapped = mapDetection(bestRetailCls.class);
            }
        }
    } else if (bestRetailCls) {
        chosenLabel = bestRetailCls.class.split(',')[0].trim();
        chosenConf = bestRetailCls.confidence;
        mapped = mapDetection(bestRetailCls.class);
    } else if (bestCls && bestCls.confidence >= 0.15) {
        chosenLabel = bestCls.class.split(',')[0].trim();
        chosenConf = bestCls.confidence;
        mapped = mapDetection(bestCls.class);
        if (bestBox && bestBox.confidence > chosenConf && normalizeLabel(bestBox.class) !== 'person') {
            chosenLabel = bestBox.class;
            chosenConf = bestBox.confidence;
            mapped = mapDetection(bestBox.class) || mapped;
        }
    } else if (bestBox) {
        chosenLabel = bestBox.class;
        chosenConf = bestBox.confidence;
        mapped = mapDetection(bestBox.class);
    }

    const cloudCatMeta = cloudMeta?.category && CATEGORY_TO_NIC[cloudMeta.category]
        ? { category: cloudMeta.category, ...CATEGORY_TO_NIC[cloudMeta.category] }
        : null;

    const productName = chosenLabel ? humanize(chosenLabel) : '';
    let category = cloudCatMeta?.category || mapped?.category || 'General';
    let subcategory = cloudMeta?.subcategory || mapped?.subcategory || 'General';
    let taxonomyCode = mapped?.nic || cloudCatMeta?.nic || CATEGORY_TO_NIC[category]?.nic || 'nic2004:52110';
    let ondcDomain = mapped?.domain || cloudCatMeta?.domain || CATEGORY_TO_NIC[category]?.domain || 'ONDC:RET10';
    let confidence = chosenConf;

    const descriptionText = textDescription.trim().toLowerCase();
    if (descriptionText) {
        for (const rule of IMAGENET_RULES) {
            if (rule.match.test(descriptionText)) {
                if (confidence < 0.65) {
                    category = rule.category;
                    subcategory = rule.subcategory;
                    taxonomyCode = rule.nic;
                    ondcDomain = rule.domain;
                    confidence = Math.max(confidence, 0.7);
                }
                break;
            }
        }
    }

    const dominantColors = colorPalette.map(c => c.hex);
    const colorNames = colorPalette.map(c => c.name);
    const primaryColor = colorPalette[0] || null;

    if (detections.length === 0 && productName && imageSize) {
        detections.push({
            class: productName,
            confidence: Math.round(confidence * 10000) / 10000,
            bbox: {
                x1: Math.round(imageSize.width * 0.1),
                y1: Math.round(imageSize.height * 0.1),
                x2: Math.round(imageSize.width * 0.9),
                y2: Math.round(imageSize.height * 0.9),
                width: Math.round(imageSize.width * 0.8),
                height: Math.round(imageSize.height * 0.8),
            },
            source: engines.includes('yolov11') ? 'yolov11' : 'mobilenet',
            color: primaryColor?.name,
            colorHex: primaryColor?.hex,
        });
    }

    const detectedObjects = cloudMeta?.productName
        ? [
            ...new Set([
                productName,
                ...detections
                    .filter(d => d.source === 'cloud-vision' || d.source === 'siglip')
                    .map(d => humanize(d.class)),
            ]),
        ].slice(0, 4)
        : [
            ...new Set([
                ...(productName ? [productName] : []),
                ...detections
                    .filter(d => !COCO_SUSPICIOUS_FOR_RETAIL.has(normalizeLabel(d.class)) || normalizeLabel(d.class) === normalizeLabel(productName))
                    .map(d => humanize(d.class)),
                ...classificationTop5.slice(0, 2).filter(c => c.confidence >= 0.40 && mapDetection(c.class)).map(c => humanize(c.class.split(',')[0])),
            ]),
        ].slice(0, 4);

    const attributes: Record<string, any> = {
        type: category,
        subcategory,
        ...(cloudMeta?.brand ? { brand: cloudMeta.brand } : {}),
        ...(primaryColor ? { color: primaryColor.name, colorHex: primaryColor.hex } : {}),
        ...(dominantColors.length ? { dominantColors } : {}),
        ...(colorNames.length ? { colorNames } : {}),
        ...(colorPalette.length ? { colorPalette } : {}),
        ...(chosenLabel ? { detection: chosenLabel, detectionSource: engines.join(' + ') } : {}),
        ...(detections.length ? { objectCount: detections.length } : {}),
    };

    return {
        success: true,
        productName,
        category,
        subcategory,
        taxonomyCode,
        ondcDomain,
        confidence: Math.round(confidence * 10000) / 10000,
        dominantColors,
        colorNames,
        primaryColor,
        colorPalette,
        detectedObjects,
        detections: detections.slice(0, 15),
        classificationTop5,
        imageSize,
        attributes,
        engines,
    };
}

export async function analyzeWithYOLOv11(imageBuffer: Buffer, userId?: string) {
    const startTime = Date.now();
    try {
        const vision = await analyzeProductImage(imageBuffer);
        const productId = `prod-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
        const detectedObjects = vision.detections.map((d) => ({
            class: d.class,
            confidence: d.confidence,
            bbox: d.bbox || { x1: 0, y1: 0, x2: 100, y2: 100 },
            category: vision.category,
            subcategory: vision.subcategory,
            color: d.color,
            colorHex: d.colorHex,
        }));

        const analysis = {
            productId,
            detectedObjects,
            primaryProduct: detectedObjects[0],
            productCount: detectedObjects.length,
            categories: [vision.category],
            attributes: Object.values(vision.attributes || {}).filter((v) => typeof v === 'string'),
            colors: vision.colorNames.length ? vision.colorNames : vision.dominantColors,
            colorPalette: vision.colorPalette,
            confidence: vision.confidence,
            imageMetadata: {
                width: vision.imageSize?.width || 0,
                height: vision.imageSize?.height || 0,
                format: 'jpeg',
                hasAlpha: false,
            },
        };

        const { getPool } = await import('../db.js');
        const pool = getPool();
        if (pool) {
            await pool.query(
                `INSERT INTO product_analysis (
                  id, user_id, detected_objects, primary_category,
                  attributes, colors, confidence_score, processing_method, created_at
                ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())
                ON CONFLICT (id) DO UPDATE SET
                  detected_objects = EXCLUDED.detected_objects,
                  primary_category = EXCLUDED.primary_category,
                  attributes = EXCLUDED.attributes,
                  colors = EXCLUDED.colors,
                  confidence_score = EXCLUDED.confidence_score,
                  updated_at = NOW()`,
                [
                    productId,
                    userId || 'anonymous',
                    JSON.stringify(analysis.detectedObjects),
                    vision.category,
                    JSON.stringify(vision.attributes),
                    JSON.stringify(vision.colorPalette),
                    vision.confidence,
                    'YOLOv11',
                ]
            ).catch(() => {});
        }

        return {
            success: true,
            productId,
            analysis,
            processingTime: Date.now() - startTime,
        };
    } catch (error: any) {
        return {
            success: false,
            error: error.message || 'YOLOv11 analysis failed',
        };
    }
}

export const productVisionService = {
    analyzeProductImage,
    analyzeWithYOLOv11,
};

export default productVisionService;

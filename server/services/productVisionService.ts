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
    source: 'yolov11' | 'yolov11-cls' | 'yolov8' | 'coco-ssd' | 'mobilenet';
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

    // Home & Garden / Kitchen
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
    { match: /\b(sandal|boot|shoe|loafer|heel|clog|oxford|sneaker|footwear|running shoe)\b/i, category: 'Fashion & Lifestyle', subcategory: 'Footwear', nic: 'nic2004:14103', domain: 'ONDC:RET12' },
    { match: /\b(purse|handbag|suitcase|wallet|briefcase|backpack|bag|mailbag)\b/i, category: 'Fashion & Lifestyle', subcategory: 'Bags & Luggage', nic: 'nic2004:14102', domain: 'ONDC:RET12' },
    { match: /\b(wristwatch|digital watch|analog clock|wall clock|stopwatch|sunglass|eyeglass|spectacle|necklace|ring|bracelet|earring|brooch|bow tie|necktie)\b/i, category: 'Fashion & Lifestyle', subcategory: 'Accessories', nic: 'nic2004:14104', domain: 'ONDC:RET12' },
    { match: /\b(laptop|notebook|desktop computer|computer keyboard|keyboard|computer mouse|mouse|monitor|printer|scanner|hard disc|modem|router)\b/i, category: 'Electronics & Appliances', subcategory: 'Computers', nic: 'nic2004:30010', domain: 'ONDC:RET14' },
    { match: /\b(cellphone|cellular telephone|smartphone|iphone|handset|ipod)\b/i, category: 'Electronics & Appliances', subcategory: 'Mobiles', nic: 'nic2004:26401', domain: 'ONDC:RET14' },
    { match: /\b(television|screen|camera|reflex camera|polaroid|webcam|speaker|loudspeaker|microphone|amplifier|radio|headphone|earphone|earbud|cassette|cd player)\b/i, category: 'Electronics & Appliances', subcategory: 'Audio & Video', nic: 'nic2004:26401', domain: 'ONDC:RET14' },
    { match: /\b(fridge|refrigerator|freezer|microwave|oven|stove|toaster|blender|mixer|coffeepot|espresso maker|dishwasher|washing machine|iron|vacuum|space heater|electric fan|hair drier|waffle iron)\b/i, category: 'Electronics & Appliances', subcategory: 'Home Appliances', nic: 'nic2004:29301', domain: 'ONDC:RET15' },
    { match: /\b(banana|apple|orange|lemon|strawberry|pineapple|fig|grape|pomegranate|mango|coconut|peach|pear|plum)\b/i, category: 'Food & Beverages', subcategory: 'Fruits', nic: 'nic2004:55201', domain: 'ONDC:RET10' },
    { match: /\b(broccoli|cauliflower|cucumber|bell pepper|cabbage|potato|tomato|carrot|onion|garlic|mushroom|zucchini)\b/i, category: 'Food & Beverages', subcategory: 'Vegetables', nic: 'nic2004:55201', domain: 'ONDC:RET10' },
    { match: /\b(pizza|cheeseburger|hotdog|burrito|sandwich|hamburger|bagel|bread|pretzel|ice cream|ice lolly|chocolate|cupcake|cake|biscuit|cookie)\b/i, category: 'Food & Beverages', subcategory: 'Packaged & Bakery Food', nic: 'nic2004:55201', domain: 'ONDC:RET11' },
    { match: /\b(wine bottle|beer bottle|water bottle|pop bottle|soda bottle|beer glass|wine glass|cup|coffee mug|mug|teapot|coffeepot|pitcher|water jug|flask)\b/i, category: 'Home & Garden', subcategory: 'Drinkware', nic: 'nic2004:46411', domain: 'ONDC:RET16' },
    { match: /\b(bowl|plate|tray|saucepan|frying pan|skillet|caldron|wok|pot|jar|ladle|spatula|fork|knife|spoon)\b/i, category: 'Home & Garden', subcategory: 'Cookware & Tableware', nic: 'nic2004:46411', domain: 'ONDC:RET16' },
    { match: /\b(chair|sofa|couch|desk|dining table|wardrobe|bookcase|cabinet|bed|pillow|cushion|blanket|quilt|lamp|table lamp|vase|flowerpot)\b/i, category: 'Home & Garden', subcategory: 'Furniture & Decor', nic: 'nic2004:46411', domain: 'ONDC:RET16' },
    { match: /\b(bicycle|mountain bike|tennis ball|soccer ball|basketball|volleyball|tennis racket|golf ball|baseball|skateboard|dumbbell|barbell)\b/i, category: 'Sports & Fitness', subcategory: 'Sports Equipment', nic: 'nic2004:32301', domain: 'ONDC:RET12' },
    { match: /\b(book|book jacket|notebook|binder|envelope|fountain pen|ballpoint)\b/i, category: 'Books & Media', subcategory: 'Books & Stationery', nic: 'nic2004:58111', domain: 'ONDC:RET16' },
    { match: /\b(teddy|teddy bear|doll|jigsaw puzzle|balloon|toy)\b/i, category: 'Toys & Games', subcategory: 'Toys', nic: 'nic2004:32401', domain: 'ONDC:RET16' },
    { match: /\b(perfume|lotion|face powder|lipstick|soap dispenser|sunscreen|shampoo|toothbrush|pill bottle|medicine)\b/i, category: 'Health & Personal Care', subcategory: 'Personal Care', nic: 'nic2004:20221', domain: 'ONDC:RET13' },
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
        })().catch(() => null);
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
        })().catch(() => null);
    }
    return cocoSsdPromise;
}

async function getMobilenet() {
    if (!mobilenetPromise) {
        mobilenetPromise = (async () => {
            const tf = await getTf();
            if (!tf) return null;
            const mobilenet: any = await import('@tensorflow-models/mobilenet');
            return await mobilenet.load({ version: 2, alpha: 1.0 });
        })().catch(() => null);
    }
    return mobilenetPromise;
}

async function toTensor(imageBuffer: Buffer, size: number): Promise<{ tf: any; tensor: any } | null> {
    const tf = await getTf();
    if (!tf) return null;
    try {
        const raw = await sharp(imageBuffer)
            .resize(size, size, { fit: 'cover' })
            .removeAlpha()
            .raw()
            .toBuffer();
        return { tf, tensor: tf.tensor3d(new Uint8Array(raw), [size, size, 3]) };
    } catch {
        return null;
    }
}

async function runCocoSsd(imageBuffer: Buffer): Promise<Detection[]> {
    const model = await getCocoSsd();
    const prepared = await toTensor(imageBuffer, 300);
    if (!model || !prepared) return [];

    try {
        const results: any[] = await model.detect(prepared.tensor, 0.35);
        return (results || [])
            .filter(r => r?.class && r?.score >= 0.35)
            .map(r => ({
                class: String(r.class),
                confidence: Math.round(Number(r.score) * 10000) / 10000,
                bbox: {
                    x1: Math.round(r.bbox[0]), y1: Math.round(r.bbox[1]),
                    x2: Math.round(r.bbox[0] + r.bbox[2]), y2: Math.round(r.bbox[1] + r.bbox[3]),
                    width: Math.round(r.bbox[2]), height: Math.round(r.bbox[3]),
                },
                source: 'coco-ssd' as const,
            }))
            .sort((a, b) => b.confidence - a.confidence)
            .slice(0, 10);
    } catch {
        return [];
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
        const raw = await sharp(imageBuffer)
            .resize(48, 48, { fit: 'cover' })
            .removeAlpha()
            .raw()
            .toBuffer();

        const buckets = new Map<number, { count: number; r: number; g: number; b: number }>();

        for (let i = 0; i < raw.length; i += 3) {
            const r = raw[i], g = raw[i + 1], b = raw[i + 2];
            const max = Math.max(r, g, b), min = Math.min(r, g, b);
            if (max > 238 && max - min < 12) continue;

            const key = (Math.round(r / 32) << 16) | (Math.round(g / 32) << 8) | Math.round(b / 32);
            const existing = buckets.get(key);
            if (existing) {
                existing.count++; existing.r += r; existing.g += g; existing.b += b;
            } else {
                buckets.set(key, { count: 1, r, g, b });
            }
        }

        const total = raw.length / 3;
        return [...buckets.values()]
            .filter(c => c.count / total >= 0.02)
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
                    percentage: Math.round((c.count / total) * 1000) / 10,
                };
            });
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

async function runCloudVisionFallback(
    imageBuffer: Buffer,
    textDescription: string
): Promise<{ detections: Detection[]; classification: Array<{ class: string; confidence: number }>; imageSize?: { width: number; height: number } } | null> {
    try {
        const meta = await sharp(imageBuffer).metadata();
        const imgW = meta.width || 640;
        const imgH = meta.height || 640;
        const resized = await sharp(imageBuffer).rotate().resize({ width: 768, withoutEnlargement: true }).jpeg({ quality: 82 }).toBuffer();
        const b64 = resized.toString('base64');
        const prompt = `Identify the retail product(s) in this image${textDescription ? ` (hint: "${textDescription}")` : ''}. Return strict JSON with schema: {"objects":[{"label":"short product name","confidence":0.92,"bbox_norm":[ymin,xmin,ymax,xmax]}],"category_label":"specific retail item label"} where bbox_norm coordinates are 0..1000 integers.`;

        let parsed: any = null;

        if (process.env.GEMINI_API_KEY) {
            const resp = await fetch(
                `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(process.env.GEMINI_API_KEY)}`,
                {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        contents: [{
                            parts: [
                                { text: prompt },
                                { inline_data: { mime_type: 'image/jpeg', data: b64 } },
                            ],
                        }],
                        generationConfig: { temperature: 0.1, responseMimeType: 'application/json' },
                    }),
                }
            );
            if (resp.ok) {
                const gJson: any = await resp.json();
                const rawText = gJson?.candidates?.[0]?.content?.parts?.[0]?.text || '';
                if (rawText) parsed = JSON.parse(rawText);
            }
        }

        if (!parsed && process.env.OPENAI_API_KEY) {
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
            });
            if (resp.ok) {
                const oJson: any = await resp.json();
                const content = oJson?.choices?.[0]?.message?.content || '';
                if (content) parsed = JSON.parse(content);
            }
        }

        if (!parsed) return null;

        const objs = Array.isArray(parsed.objects) ? parsed.objects : [];
        const detections: Detection[] = objs.map((o: any) => {
            const box = Array.isArray(o.bbox_norm) && o.bbox_norm.length === 4 ? o.bbox_norm : [120, 120, 880, 880];
            const y1 = Math.max(0, Math.round((Number(box[0]) / 1000) * imgH));
            const x1 = Math.max(0, Math.round((Number(box[1]) / 1000) * imgW));
            const y2 = Math.min(imgH, Math.round((Number(box[2]) / 1000) * imgH));
            const x2 = Math.min(imgW, Math.round((Number(box[3]) / 1000) * imgW));
            return {
                class: String(o.label || parsed.category_label || 'retail product'),
                confidence: Math.min(0.99, Math.max(0.5, Number(o.confidence) || 0.85)),
                bbox: { x1, y1, x2, y2, width: Math.max(10, x2 - x1), height: Math.max(10, y2 - y1) },
                source: 'yolov11' as const,
            };
        });
        const classification: Array<{ class: string; confidence: number }> = [];
        if (parsed.category_label) {
            classification.push({ class: String(parsed.category_label), confidence: 0.9 });
        }
        for (const d of detections) {
            classification.push({ class: d.class, confidence: d.confidence });
        }
        return { detections, classification, imageSize: { width: imgW, height: imgH } };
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

    try {
        await fs.writeFile(tmpPath, imageBuffer);

        // Primary: YOLOv11 (detection + classification + bbox KMeans colors)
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

        // Cloud Vision fallback when Python YOLOv11 models are absent (e.g. Render Node cloud)
        if (detections.length === 0 && classificationTop5.length === 0) {
            const cloud = await runCloudVisionFallback(imageBuffer, textDescription);
            if (cloud && (cloud.detections.length > 0 || cloud.classification.length > 0)) {
                engines.push('cloud-vision');
                if (!imageSize && cloud.imageSize) imageSize = cloud.imageSize;
                detections.push(...cloud.detections);
                classificationTop5.push(...cloud.classification);
            }
        }

        // Only load TF.js fallbacks if both YOLOv11 and Cloud Vision produced nothing
        if (detections.length === 0 && classificationTop5.length === 0) {
            const [coco, mobile] = await Promise.all([
                runCocoSsd(imageBuffer),
                runMobilenet(imageBuffer),
            ]);
            if (coco.length) {
                engines.push('coco-ssd');
                detections.push(...coco);
            }
            if (mobile.length) {
                engines.push('mobilenet');
                classificationTop5.push(...mobile.map(m => ({ class: m.class, confidence: m.confidence })));
            }
        }

        if (colorPalette.length === 0) {
            colorPalette = await extractDominantColorsFallback(imageBuffer);
        }
    } catch (e: any) {
        console.warn('[ProductVision] analysis error:', e?.message);
    } finally {
        await fs.unlink(tmpPath).catch(() => { });
    }

    if (engines.length === 0) {
        return { ...empty, error: 'No vision engine produced a result' };
    }

    // Choose best product identity:
    // 1. Non-"person" YOLOv11 localized object detection
    // 2. Fine-grained YOLOv11-cls label (crucial for apparel/shoes/watches/cosmetics not in COCO-80)
    // 3. Any COCO detection
    const nonPersonBoxes = detections.filter(d => normalizeLabel(d.class) !== 'person');
    const bestBox = nonPersonBoxes[0] || detections[0];
    const bestCls = classificationTop5[0];

    let chosenLabel = '';
    let chosenConf = 0;
    let mapped = null as { category: string; subcategory: string; nic: string; domain: string } | null;

    if (bestBox && normalizeLabel(bestBox.class) !== 'person' && bestBox.confidence >= 0.35) {
        chosenLabel = bestBox.class;
        chosenConf = bestBox.confidence;
        mapped = mapDetection(bestBox.class);
        // Refine generic labels ("bottle", "cup") with higher-specificity classification if it maps cleanly
        if (bestCls && bestCls.confidence >= 0.45 && mapDetection(bestCls.class)) {
            chosenLabel = bestCls.class.split(',')[0].trim();
            chosenConf = Math.max(chosenConf, bestCls.confidence);
            mapped = mapDetection(bestCls.class);
        }
    } else if (bestCls && bestCls.confidence >= 0.25) {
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

    let productName = chosenLabel ? humanize(chosenLabel) : '';
    let category = mapped?.category || 'General';
    let subcategory = mapped?.subcategory || 'General';
    let taxonomyCode = mapped?.nic || CATEGORY_TO_NIC[category]?.nic || 'nic2004:52110';
    let ondcDomain = mapped?.domain || CATEGORY_TO_NIC[category]?.domain || 'ONDC:RET10';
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

    const detectedObjects = [
        ...new Set([
            ...detections.map(d => humanize(d.class)),
            ...classificationTop5.slice(0, 2).filter(c => c.confidence >= 0.25).map(c => humanize(c.class.split(',')[0])),
        ]),
    ].slice(0, 6);

    const attributes: Record<string, any> = {
        type: category,
        subcategory,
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

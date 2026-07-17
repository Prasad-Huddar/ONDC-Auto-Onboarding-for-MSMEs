/**
 * cloudAIService.ts
 *
 * Fully self-contained AI Vision + OCR pipeline running on Node.js.
 * No Python required. Works on Render Free Tier (512 MB RAM).
 *
 * Pipeline:
 *   1. HuggingFace DETR (facebook/detr-resnet-50)   – object detection
 *   2. HuggingFace CLIP (openai/clip-vit-base-patch32) – zero-shot category
 *   3. Tesseract.js                                   – OCR text extraction
 *   4. sharp                                          – dominant color
 */

const HF_API = 'https://router.huggingface.co/hf-inference/models';
const HF_TOKEN = process.env.HF_API_TOKEN || '';
const TIMEOUT_MS = 25000; // 25 seconds per model call

// ─── ONDC taxonomy ────────────────────────────────────────────────────────────
export const ONDC_CATEGORIES: Record<string, string> = {
  'Electronics & Appliances': 'nic2004:26401',
  'Fashion & Lifestyle':      'nic2004:14101',
  'Food & Beverages':         'nic2004:55201',
  'Health & Personal Care':   'nic2004:20221',
  'Home & Garden':            'nic2004:46411',
  'Sports & Fitness':         'nic2004:32301',
  'Books & Media':            'nic2004:58111',
  'Toys & Games':             'nic2004:32401',
  'Automotive':               'nic2004:29301',
  'Pet Supplies':             'nic2004:47990',
  'Office & Business':        'nic2004:52110',
};

// ─── CLIP candidate labels grouped by ONDC category ──────────────────────────
export const CATEGORY_LABELS: Record<string, string[]> = {
  'Electronics & Appliances': [
    'smartphone', 'laptop', 'headphones', 'earbuds', 'television', 'smart watch',
    'digital camera', 'refrigerator', 'washing machine', 'microwave oven',
    'bluetooth speaker', 'computer keyboard', 'computer mouse', 'power bank',
    'tablet', 'air conditioner', 'electric iron', 'blender', 'electric kettle',
    'ceiling fan', 'printer', 'wifi router', 'charger adapter', 'power adapter',
    'usb cable', 'pen drive', 'electric shaver', 'electric toothbrush', 'hair dryer',
    'set top box', 'remote control', 'extension cord',
  ],
  'Fashion & Lifestyle': [
    't-shirt', 'shirt', 'dress', 'jeans', 'trousers', 'sneakers', 'handbag',
    'wristwatch', 'sunglasses', 'necklace', 'jacket', 'saree', 'kurta',
    'backpack', 'wallet', 'sandals', 'belt', 'scarf', 'cap', 'socks',
    'underwear', 'cotton shirt', 'lehenga', 'dupatta', 'shawl',
    'flip flop sandal', 'rubber slipper', 'leather shoe', 'sports shoes',
  ],
  'Food & Beverages': [
    'ice cream', 'chocolate bar', 'chips packet', 'biscuits packet',
    'soft drink bottle', 'coffee packet', 'tea packet', 'tea powder packet',
    'rice bag', 'fruit', 'pizza', 'cake', 'milk bottle', 'cheese',
    'honey jar', 'spices packet', 'instant noodles', 'water bottle',
    'juice bottle', 'basmati rice bag', 'wheat flour bag',
    'coconut oil bottle', 'mustard oil bottle', 'ghee jar', 'pickle jar',
    'namkeen packet', 'chili powder packet', 'turmeric powder packet',
    'garam masala packet', 'energy drink can', 'ripple tea powder packet',
    'cold drink can', 'mango pickle jar', 'protein shake bottle',
  ],
  'Health & Personal Care': [
    'soap bar', 'shampoo bottle', 'skin cream tube', 'lipstick', 'perfume bottle',
    'toothpaste tube', 'face wash bottle', 'sunscreen bottle', 'hair oil bottle',
    'protein powder container', 'medicine strip', 'deodorant spray',
    'body lotion bottle', 'hand sanitizer bottle',
    'syrup bottle', 'medicine bottle', 'cough syrup bottle', 'ointment tube',
    'ayurvedic syrup bottle', 'hand wash bottle', 'face cream jar',
    'sunscreen lotion', 'neem soap', 'toothbrush', 'shaving cream',
    'nail cutter', 'hair comb', 'mosquito repellent', 'incense stick',
    'capsule bottle', 'pill bottle', 'tablet strip blister pack',
  ],
  'Home & Garden': [
    'sofa', 'chair', 'dining table', 'bed', 'table lamp', 'curtain', 'carpet',
    'pressure cooker', 'frying pan', 'mug', 'plate', 'bedsheet', 'pillow',
    'cushion', 'towel', 'bucket', 'broom', 'detergent powder box',
    'plastic bucket', 'steel bucket', 'steel glass', 'tiffin box',
    'non-stick pan', 'candle', 'flower pot', 'water can',
    'wall clock', 'photo frame', 'blanket', 'mattress',
  ],
  'Sports & Fitness': [
    'cricket bat', 'football', 'basketball', 'tennis racket', 'yoga mat',
    'dumbbell', 'skipping rope', 'badminton racket', 'gym bag',
    'cricket ball', 'gym gloves', 'sports bottle', 'cycling helmet',
    'swimming goggles', 'boxing gloves',
  ],
  'Books & Media': [
    'book', 'notebook', 'pen', 'pencil', 'marker', 'diary',
    'geometry box', 'pen set', 'stapler', 'glue stick',
    'highlighter pen', 'sketch pad',
  ],
  'Toys & Games': [
    'toy car', 'doll', 'teddy bear', 'board game', 'puzzle set',
    'building blocks', 'action figure', 'remote control car', 'lego set',
    'baby toy', 'toy train',
  ],
  'Automotive': [
    'car tire', 'motorcycle helmet', 'car battery', 'engine oil',
    'bicycle', 'car seat cover',
  ],
  'Pet Supplies': [
    'dog food bag', 'cat food bag', 'pet collar', 'pet toy', 'aquarium',
  ],
  'Office & Business': [
    'printer paper', 'calculator', 'stapler', 'file folder', 'whiteboard',
    'office chair', 'pen stand', 'rubber stamp',
  ],
};

// Flat list of all labels → category lookup
const ALL_LABELS: string[] = [];
const LABEL_TO_CATEGORY: Record<string, string> = {};

for (const [cat, labels] of Object.entries(CATEGORY_LABELS)) {
  for (const label of labels) {
    ALL_LABELS.push(label);
    LABEL_TO_CATEGORY[label] = cat;
  }
}

// ─── Utility: fetch with timeout ─────────────────────────────────────────────
async function fetchWithTimeout(url: string, options: RequestInit, timeoutMs = TIMEOUT_MS): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

// ─── HuggingFace DETR Object Detection ───────────────────────────────────────
async function runDETR(imageBuffer: Buffer): Promise<{ label: string; score: number }[]> {
  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/octet-stream' };
    if (HF_TOKEN) headers['Authorization'] = `Bearer ${HF_TOKEN}`;

    const res = await fetchWithTimeout(
      `${HF_API}/facebook/detr-resnet-50`,
      { method: 'POST', headers, body: new Uint8Array(imageBuffer) },
      TIMEOUT_MS
    );
    if (!res.ok) return [];
    const data = await res.json() as any[];
    return (Array.isArray(data) ? data : [])
      .filter(d => d.score > 0.4)
      .map(d => ({ label: (d.label || '').toLowerCase(), score: d.score }));
  } catch {
    return [];
  }
}

// ─── HuggingFace CLIP Zero-Shot Classification ────────────────────────────────
async function runCLIP(imageBuffer: Buffer, candidateLabels: string[]): Promise<{ label: string; score: number }[]> {
  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (HF_TOKEN) headers['Authorization'] = `Bearer ${HF_TOKEN}`;

    const base64 = `data:image/jpeg;base64,${imageBuffer.toString('base64')}`;
    const res = await fetchWithTimeout(
      `${HF_API}/openai/clip-vit-base-patch32`,
      {
        method: 'POST',
        headers,
        body: JSON.stringify({ inputs: { image: base64, candidate_labels: candidateLabels } })
      },
      TIMEOUT_MS
    );
    if (!res.ok) return [];
    const data = await res.json() as any;
    const labels: string[] = data.labels || [];
    const scores: number[] = data.scores || [];
    return labels.map((label, i) => ({ label, score: scores[i] || 0 }))
      .sort((a, b) => b.score - a.score);
  } catch {
    return [];
  }
}

// ─── Tesseract.js OCR (Node.js, no Python) ───────────────────────────────────
async function runOCR(imageBuffer: Buffer): Promise<string> {
  try {
    const Tesseract = await import('tesseract.js');
    const worker = await Tesseract.createWorker('eng');
    await worker.setParameters({ tessedit_pageseg_mode: '6' as any });
    const { data: { text } } = await worker.recognize(imageBuffer);
    await worker.terminate();
    return text.trim();
  } catch (err: any) {
    console.warn('[CloudAI] Tesseract OCR failed:', err.message);
    return '';
  }
}

// ─── Sharp: dominant color from image center ──────────────────────────────────
async function extractDominantColor(imageBuffer: Buffer): Promise<string> {
  try {
    const sharp = (await import('sharp')).default;
    const meta = await sharp(imageBuffer).metadata();
    const w = meta.width || 200;
    const h = meta.height || 200;

    // Sample the central 50% to avoid white/transparent backgrounds
    const { data } = await sharp(imageBuffer)
      .extract({
        left: Math.floor(w * 0.25),
        top: Math.floor(h * 0.25),
        width: Math.max(1, Math.floor(w * 0.5)),
        height: Math.max(1, Math.floor(h * 0.5)),
      })
      .resize(1, 1)
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });

    const r = data[0], g = data[1], b = data[2];
    return mapColorToName(r, g, b);
  } catch {
    return 'Unknown';
  }
}

function mapColorToName(r: number, g: number, b: number): string {
  const brightness = (r + g + b) / 3;
  if (brightness > 220) return 'White';
  if (brightness < 35)  return 'Black';

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const saturation = max === 0 ? 0 : (max - min) / max;

  if (saturation < 0.15) {
    if (brightness > 160) return 'Light Grey';
    if (brightness > 90)  return 'Grey';
    return 'Dark Grey';
  }

  // Dominant hue
  if (r > g && r > b) {
    if (g > 100) return 'Orange';
    if (b > 100) return 'Pink';
    return 'Red';
  }
  if (g > r && g > b) {
    if (b > 100) return 'Cyan';
    return 'Green';
  }
  if (b > r && b > g) {
    if (r > 100) return 'Purple';
    return 'Blue';
  }
  if (r > 180 && g > 160 && b < 80) return 'Yellow';
  if (r > 150 && g > 100 && b < 60) return 'Brown';
  return 'Multicolor';
}

// ─── Smart OCR text merger ────────────────────────────────────────────────────
function extractBrandFromOCR(ocrText: string): string {
  if (!ocrText || ocrText.length < 2) return '';

  // Split into lines and words, pick strong title-cased words (brand names)
  const words = ocrText
    .split(/[\n\r\s,.|:;()\[\]]+/)
    .map(w => w.replace(/[^a-zA-Z0-9]/g, '').trim())
    .filter(w => w.length >= 3 && /^[A-Za-z]/.test(w));

  if (words.length === 0) return '';

  // Prefer title-cased / all-caps words (likely brand names)
  const branded = words.filter(w => /^[A-Z]/.test(w));
  const candidates = branded.length > 0 ? branded : words;

  // Return up to 2 meaningful tokens
  return candidates.slice(0, 2).join(' ');
}

// ─── Main Product Analysis Pipeline ──────────────────────────────────────────
export interface ProductAnalysisResult {
  success: boolean;
  productName: string;
  category: string;
  subcategory: string;
  taxonomyCode: string;
  confidence: number;
  color: string;
  ocrText: string;
  brand: string;
  detectedObjects: string[];
  attributes: Record<string, string>;
  error?: string;
}

export async function analyzeProductImage(imageBuffer: Buffer, hint = ''): Promise<ProductAnalysisResult> {
  const defaultResult: ProductAnalysisResult = {
    success: false,
    productName: 'Product',
    category: 'General',
    subcategory: 'General',
    taxonomyCode: 'nic2004:52110',
    confidence: 0,
    color: 'Unknown',
    ocrText: '',
    brand: '',
    detectedObjects: [],
    attributes: {},
  };

  try {
    // ── Run all three in parallel (OCR, DETR, color extraction) ──────────────
    const [ocrText, detrObjects, color] = await Promise.all([
      runOCR(imageBuffer),
      runDETR(imageBuffer),
      extractDominantColor(imageBuffer),
    ]);

    console.log(`[CloudAI] DETR objects: ${detrObjects.map(d => `${d.label}(${(d.score*100).toFixed(0)}%)`).join(', ') || 'none'}`);
    console.log(`[CloudAI] OCR text: "${ocrText.substring(0, 100)}"`);
    console.log(`[CloudAI] Color: ${color}`);

    // ── CLIP zero-shot over all ONDC labels ───────────────────────────────────
    const clipResults = await runCLIP(imageBuffer, ALL_LABELS);
    const topClip = clipResults[0];

    console.log(`[CloudAI] CLIP top: "${topClip?.label}" (${((topClip?.score || 0)*100).toFixed(1)}%)`);

    // ── Determine product category ────────────────────────────────────────────
    let bestCategory = 'General';
    let bestLabel = '';
    let bestScore = 0;

    if (topClip && topClip.score > 0.10) {
      bestLabel = topClip.label;
      bestCategory = LABEL_TO_CATEGORY[topClip.label] || 'General';
      bestScore = topClip.score;
    }

    // Cross-check: if DETR detected something clear, use it as a hint
    if (detrObjects.length > 0) {
      const detrLabel = detrObjects[0].label;
      // Find closest ONDC match from DETR detection
      for (const [ondcLabel, cat] of Object.entries(LABEL_TO_CATEGORY)) {
        if (ondcLabel.includes(detrLabel) || detrLabel.includes(ondcLabel.split(' ')[0])) {
          if (detrObjects[0].score > bestScore * 0.9) {
            bestLabel = ondcLabel;
            bestCategory = cat;
            bestScore = detrObjects[0].score;
          }
          break;
        }
      }
    }

    // ── Determine product name ────────────────────────────────────────────────
    const ocrBrand = extractBrandFromOCR(ocrText);

    // If OCR found a brand name, it becomes the product prefix
    let productName = '';
    if (ocrBrand) {
      productName = bestLabel
        ? `${ocrBrand} ${bestLabel.charAt(0).toUpperCase() + bestLabel.slice(1)}`
        : ocrBrand;
    } else if (bestLabel) {
      productName = bestLabel.charAt(0).toUpperCase() + bestLabel.slice(1);
    } else if (detrObjects.length > 0) {
      productName = detrObjects[0].label.charAt(0).toUpperCase() + detrObjects[0].label.slice(1);
    } else {
      productName = hint || 'Product';
    }

    // Title-case the product name
    productName = productName
      .split(' ')
      .map(w => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ');

    const taxonomyCode = ONDC_CATEGORIES[bestCategory] || 'nic2004:52110';
    const confidence = Math.min(0.97, bestScore > 0 ? 0.70 + bestScore * 0.25 : 0.5);

    return {
      success: true,
      productName,
      category: bestCategory,
      subcategory: bestLabel || bestCategory,
      taxonomyCode,
      confidence,
      color,
      ocrText,
      brand: ocrBrand,
      detectedObjects: detrObjects.map(d => d.label),
      attributes: {
        color,
        brand: ocrBrand,
        detectedBy: 'CLIP + DETR + Tesseract OCR',
      },
    };
  } catch (err: any) {
    console.error('[CloudAI] Pipeline error:', err.message);
    return { ...defaultResult, error: err.message };
  }
}

// ─── Compatibility shim used by products.ts ───────────────────────────────────
// products.ts still calls analyzeProductWithVision() — we map it to analyzeProductImage()
export async function analyzeProductWithVision(imageBuffer: Buffer, hint = ''): Promise<any> {
  const result = await analyzeProductImage(imageBuffer, hint);
  return {
    success: result.success,
    productName: result.productName,
    category: result.category,
    subcategory: result.subcategory,
    taxonomyCode: result.taxonomyCode,
    confidence: result.confidence,
    overallConfidence: result.confidence,
    dominantColors: [result.color],
    detectedObjects: result.detectedObjects,
    attributes: { color: result.color, brand: result.brand, type: result.subcategory },
    ocrText: result.ocrText,
  };
}

// OCR shim so products.ts processDocumentWithEnhancedOCR calls still work
export async function processDocumentWithEnhancedOCR(
  fileBuffer: Buffer,
  mimeType: string,
  docType: string = 'PRODUCT_IMAGE'
): Promise<{ success: boolean; documentId: string; rawText: string; fields: any; confidence: number; ocrMethod: string; documentType: string }> {
  const text = await runOCR(fileBuffer);
  return {
    success: text.length > 0,
    documentId: 'ocr-' + Date.now(),
    rawText: text,
    fields: {},
    confidence: text.length > 10 ? 0.85 : 0.3,
    ocrMethod: 'tesseract.js',
    documentType: docType,
  };
}

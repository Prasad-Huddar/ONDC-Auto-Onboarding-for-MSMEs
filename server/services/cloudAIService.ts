/**
 * cloudAIService.ts
 *
 * Complete AI Vision + OCR pipeline running 100% in Node.js.
 * No Python. Works on Render Free Tier (512 MB RAM).
 *
 * Tiered approach:
 *   Tier 1  – HuggingFace cloud (DETR + CLIP)    → high accuracy, needs internet
 *   Tier 2  – TF.js local (COCO-SSD + MobileNet) → offline fallback
 *   Always  – Tesseract.js OCR + Sharp color
 *
 * NEVER falls back to filenames.
 */

const HF_API = 'https://api-inference.huggingface.co/models';
const HF_TOKEN = process.env.HF_API_TOKEN || '';
const TIMEOUT_MS = 20_000;

// ─── ONDC taxonomy ──────────────────────────────────────────────────────────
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

// ─── CLIP candidate labels grouped by ONDC category ─────────────────────────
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

// Label → Category lookup
const ALL_LABELS: string[] = [];
const LABEL_TO_CATEGORY: Record<string, string> = {};
for (const [cat, labels] of Object.entries(CATEGORY_LABELS)) {
  for (const label of labels) {
    ALL_LABELS.push(label);
    LABEL_TO_CATEGORY[label] = cat;
  }
}

// ─── Fetch with timeout ──────────────────────────────────────────────────────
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

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      console.warn(`[CloudAI] DETR API ${res.status}: ${errText.substring(0, 100)}`);
      return [];
    }

    const data = await res.json() as any[];
    return (Array.isArray(data) ? data : [])
      .filter(d => d.score > 0.4)
      .map(d => ({ label: (d.label || '').toLowerCase(), score: d.score }));
  } catch (err: any) {
    console.warn(`[CloudAI] DETR failed: ${err.message}`);
    return [];
  }
}

// ─── HuggingFace CLIP — BATCHED to avoid free-tier limits ────────────────────
// Sends labels in batches of 10 to stay within free-tier limits,
// then merges all results and picks the best match.
async function runCLIPBatched(imageBuffer: Buffer): Promise<{ label: string; score: number }[]> {
  const BATCH_SIZE = 10;
  const base64 = `data:image/jpeg;base64,${imageBuffer.toString('base64')}`;
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (HF_TOKEN) headers['Authorization'] = `Bearer ${HF_TOKEN}`;

  // Pick the top 3 labels from each category to keep total batches manageable
  const priorityLabels: string[] = [];
  for (const labels of Object.values(CATEGORY_LABELS)) {
    priorityLabels.push(...labels.slice(0, 5));
  }

  const allResults: { label: string; score: number }[] = [];

  // Send batches in parallel (up to 6 concurrent)
  const batches: string[][] = [];
  for (let i = 0; i < priorityLabels.length; i += BATCH_SIZE) {
    batches.push(priorityLabels.slice(i, i + BATCH_SIZE));
  }

  const batchPromises = batches.map(async (batch) => {
    try {
      const res = await fetchWithTimeout(
        `${HF_API}/openai/clip-vit-base-patch32`,
        {
          method: 'POST',
          headers,
          body: JSON.stringify({
            inputs: base64,
            parameters: { candidate_labels: batch },
          }),
        },
        TIMEOUT_MS,
      );
      if (!res.ok) return [];
      const data = await res.json() as any;
      const labels: string[] = data.labels || [];
      const scores: number[] = data.scores || [];
      return labels.map((l: string, i: number) => ({ label: l, score: scores[i] || 0 }));
    } catch {
      return [];
    }
  });

  const batchResults = await Promise.all(batchPromises);
  for (const br of batchResults) allResults.push(...br);

  // Sort by score descending and return top matches
  return allResults.sort((a, b) => b.score - a.score);
}

// ─── Tesseract.js OCR ────────────────────────────────────────────────────────
async function runOCR(imageBuffer: Buffer): Promise<string> {
  try {
    const Tesseract = await import('tesseract.js');
    const worker = await Tesseract.createWorker('eng');
    const { data: { text } } = await worker.recognize(imageBuffer);
    await worker.terminate();
    return text.trim();
  } catch (err: any) {
    console.warn('[CloudAI] Tesseract OCR failed:', err.message);
    return '';
  }
}

// ─── Sharp: dominant color from image center ─────────────────────────────────
async function extractDominantColor(imageBuffer: Buffer): Promise<string> {
  try {
    const sharp = (await import('sharp')).default;
    const meta = await sharp(imageBuffer).metadata();
    const w = meta.width || 200;
    const h = meta.height || 200;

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

  // HSL-based hue detection
  let h = 0;
  const d = max - min;
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
  else if (max === g) h = ((b - r) / d + 2) * 60;
  else h = ((r - g) / d + 4) * 60;

  if (h < 15 || h >= 345) return 'Red';
  if (h < 45) return 'Orange';
  if (h < 70) return 'Yellow';
  if (h < 160) return 'Green';
  if (h < 200) return 'Cyan';
  if (h < 260) return 'Blue';
  if (h < 290) return 'Purple';
  if (h < 345) return 'Pink';
  return 'Multicolor';
}

// ─── Extract brand from OCR text ─────────────────────────────────────────────
function extractBrandFromOCR(ocrText: string): string {
  if (!ocrText || ocrText.length < 2) return '';

  const words = ocrText
    .split(/[\n\r\s,.|:;()\[\]]+/)
    .map(w => w.replace(/[^a-zA-Z0-9]/g, '').trim())
    .filter(w => w.length >= 3 && /^[A-Za-z]/.test(w));

  if (words.length === 0) return '';

  // Prefer title-cased / all-caps words (likely brand names)
  const branded = words.filter(w => /^[A-Z]/.test(w));
  const candidates = branded.length > 0 ? branded : words;

  // Skip common non-brand words
  const skipWords = new Set([
    'the', 'and', 'for', 'with', 'from', 'best', 'new', 'net', 'wt',
    'qty', 'mrp', 'price', 'made', 'india', 'use', 'pack', 'free',
    'size', 'ingredients', 'product', 'weight', 'mfg', 'exp', 'batch',
    'date', 'barcode', 'www', 'com', 'http', 'https',
  ]);

  const filtered = candidates.filter(w => !skipWords.has(w.toLowerCase()));
  if (filtered.length === 0) return '';

  return filtered.slice(0, 2).join(' ');
}

// ─── Public Result Interface ─────────────────────────────────────────────────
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
  analysisMethod: string;
  error?: string;
}

// ─── Main Product Analysis Pipeline ──────────────────────────────────────────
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
    analysisMethod: 'none',
  };

  try {
    // ── STEP 1: Run OCR + Color in parallel (always works) ────────────────────
    const [ocrText, color] = await Promise.all([
      runOCR(imageBuffer),
      extractDominantColor(imageBuffer),
    ]);

    const ocrBrand = extractBrandFromOCR(ocrText);
    console.log(`[CloudAI] OCR text: "${ocrText.substring(0, 80)}"`);
    console.log(`[CloudAI] OCR brand: "${ocrBrand}"`);
    console.log(`[CloudAI] Color: ${color}`);

    // ── STEP 2: Try Cloud AI (Tier 1) ─────────────────────────────────────────
    let bestLabel = '';
    let bestCategory = 'General';
    let bestScore = 0;
    let detectedObjects: string[] = [];
    let analysisMethod = 'none';

    try {
      console.log('[CloudAI] Trying Tier 1: HuggingFace DETR + CLIP...');
      const [detrObjects, clipResults] = await Promise.all([
        runDETR(imageBuffer),
        runCLIPBatched(imageBuffer),
      ]);

      detectedObjects = detrObjects.map(d => d.label);
      console.log(`[CloudAI] DETR: ${detrObjects.map(d => `${d.label}(${(d.score*100).toFixed(0)}%)`).join(', ') || 'none'}`);

      const topClip = clipResults[0];
      console.log(`[CloudAI] CLIP top: "${topClip?.label}" (${((topClip?.score || 0)*100).toFixed(1)}%)`);

      if (topClip && topClip.score > 0.08) {
        bestLabel = topClip.label;
        bestCategory = LABEL_TO_CATEGORY[topClip.label] || 'General';
        bestScore = topClip.score;
        analysisMethod = 'HuggingFace CLIP + DETR';
      }

      // Cross-check with DETR
      if (detrObjects.length > 0 && (!bestLabel || bestScore < 0.15)) {
        const detrLabel = detrObjects[0].label;
        for (const [ondcLabel, cat] of Object.entries(LABEL_TO_CATEGORY)) {
          if (ondcLabel.includes(detrLabel) || detrLabel.includes(ondcLabel.split(' ')[0])) {
            bestLabel = ondcLabel;
            bestCategory = cat;
            bestScore = Math.max(bestScore, detrObjects[0].score);
            analysisMethod = 'HuggingFace DETR';
            break;
          }
        }
      }
    } catch (cloudErr: any) {
      console.warn(`[CloudAI] Tier 1 cloud failed: ${cloudErr.message}`);
    }

    // ── STEP 3: If cloud failed, try Local AI (Tier 2) ────────────────────────
    if (!bestLabel || bestScore < 0.08) {
      try {
        console.log('[CloudAI] Trying Tier 2: Local TF.js (COCO-SSD + MobileNet)...');
        const { classifyImageLocally } = await import('./localAIService.js');
        const localResult = await classifyImageLocally(imageBuffer);

        if (localResult.success && localResult.productName !== 'Product') {
          bestLabel = localResult.productName;
          bestCategory = localResult.category || 'General';
          bestScore = localResult.confidence || 0.6;
          detectedObjects = localResult.detectedObjects || [];
          analysisMethod = 'TensorFlow.js MobileNet + COCO-SSD';
          console.log(`[CloudAI] Tier 2 result: "${bestLabel}" (${bestCategory})`);
        }
      } catch (localErr: any) {
        console.warn(`[CloudAI] Tier 2 local failed: ${localErr.message}`);
      }
    }

    // ── STEP 4: Build product name (NEVER use filename) ───────────────────────
    let productName = '';
    if (ocrBrand && bestLabel) {
      productName = `${ocrBrand} ${titleCase(bestLabel)}`;
    } else if (ocrBrand) {
      productName = ocrBrand;
    } else if (bestLabel) {
      productName = titleCase(bestLabel);
    } else if (detectedObjects.length > 0) {
      productName = titleCase(detectedObjects[0]);
    } else if (hint) {
      productName = hint;
    } else {
      // Absolute last resort: describe what we know from color + OCR
      productName = color !== 'Unknown' ? `${color} Product` : 'Product';
      analysisMethod = 'color-only';
    }

    productName = titleCase(productName);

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
      detectedObjects,
      attributes: { color, brand: ocrBrand, detectedBy: analysisMethod },
      analysisMethod,
    };
  } catch (err: any) {
    console.error('[CloudAI] Pipeline error:', err.message);
    return { ...defaultResult, error: err.message };
  }
}

function titleCase(s: string): string {
  return s.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
}

// ─── Compatibility shim used by products.ts ──────────────────────────────────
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

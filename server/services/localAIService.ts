import sharp from 'sharp';

// Lazy-loaded dependencies
let tf: any = null;
let mobilenetModel: any = null;
let cocoSsdModel: any = null;
let isInitializing = false;

// ONDC Categories Mapping
const CATEGORY_MAP: Record<string, string> = {
  // MobileNet & COCO SSD Labels
  'cell phone': 'Electronics & Appliances',
  'laptop': 'Electronics & Appliances',
  'tv': 'Electronics & Appliances',
  'monitor': 'Electronics & Appliances',
  'mouse': 'Electronics & Appliances',
  'keyboard': 'Electronics & Appliances',
  'microwave': 'Home & Garden',
  'oven': 'Home & Garden',
  'toaster': 'Home & Garden',
  'refrigerator': 'Home & Garden',
  
  'person': 'Fashion & Lifestyle',
  'backpack': 'Fashion & Lifestyle',
  'umbrella': 'Fashion & Lifestyle',
  'handbag': 'Fashion & Lifestyle',
  'tie': 'Fashion & Lifestyle',
  'suitcase': 'Fashion & Lifestyle',
  'clothing': 'Fashion & Lifestyle',
  'shirt': 'Fashion & Lifestyle',
  
  'bicycle': 'Sports & Fitness',
  'sports ball': 'Sports & Fitness',
  'kite': 'Sports & Fitness',
  'baseball bat': 'Sports & Fitness',
  'baseball glove': 'Sports & Fitness',
  'skateboard': 'Sports & Fitness',
  'surfboard': 'Sports & Fitness',
  'tennis racket': 'Sports & Fitness',
  
  'bottle': 'Food & Beverages',
  'wine glass': 'Food & Beverages',
  'cup': 'Food & Beverages',
  'fork': 'Home & Garden',
  'knife': 'Home & Garden',
  'spoon': 'Home & Garden',
  'bowl': 'Home & Garden',
  'banana': 'Food & Beverages',
  'apple': 'Food & Beverages',
  'sandwich': 'Food & Beverages',
  'orange': 'Food & Beverages',
  'broccoli': 'Food & Beverages',
  'carrot': 'Food & Beverages',
  'hot dog': 'Food & Beverages',
  'pizza': 'Food & Beverages',
  'donut': 'Food & Beverages',
  'cake': 'Food & Beverages',
  
  'chair': 'Home & Garden',
  'couch': 'Home & Garden',
  'potted plant': 'Home & Garden',
  'bed': 'Home & Garden',
  'dining table': 'Home & Garden',
  'toilet': 'Home & Garden',
  
  'book': 'Books & Media',
  'clock': 'Home & Garden',
  'vase': 'Home & Garden',
  'scissors': 'Office & Business',
  'teddy bear': 'Toys & Games',
  'hair drier': 'Health & Personal Care',
  'toothbrush': 'Health & Personal Care',
  
  'car': 'Automotive',
  'motorcycle': 'Automotive',
  'bus': 'Automotive',
  'train': 'Automotive',
  'truck': 'Automotive',
  'boat': 'Automotive',

  'cat': 'Pet Supplies',
  'dog': 'Pet Supplies',
  'horse': 'Pet Supplies',
  'sheep': 'Pet Supplies',
  'cow': 'Pet Supplies',
  'elephant': 'Toys & Games',
  'bear': 'Toys & Games',
  'zebra': 'Toys & Games',
  'giraffe': 'Toys & Games',
  'bird': 'Pet Supplies',
};

const DEFAULT_CATEGORY = 'Electronics & Appliances';

const mapLabelsToONDC = (labels: string[]) => {
  for (const label of labels) {
    const l = label.toLowerCase();
    for (const [key, value] of Object.entries(CATEGORY_MAP)) {
      if (l.includes(key)) {
        return { category: value, subcategory: key };
      }
    }
  }
  return { category: DEFAULT_CATEGORY, subcategory: labels[0] || 'Unknown' };
};

const loadDependencies = async () => {
  if (isInitializing) {
    while (isInitializing) {
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    return;
  }
  
  if (tf && mobilenetModel && cocoSsdModel) return;

  isInitializing = true;
  try {
    if (!tf) {
      // Use dynamic import to lazy-load the pure JS tensorflow library
      tf = await import('@tensorflow/tfjs');
      // Set to CPU to avoid WebGL/GPU memory issues on Render free tier
      await tf.setBackend('cpu');
      await tf.ready();
    }
    if (!mobilenetModel) {
      const mobilenet = await import('@tensorflow-models/mobilenet');
      mobilenetModel = await mobilenet.load();
    }
    if (!cocoSsdModel) {
      const cocoSsd = await import('@tensorflow-models/coco-ssd');
      cocoSsdModel = await cocoSsd.load();
    }
  } catch (error) {
    console.error('Error loading AI dependencies:', error);
    throw error;
  } finally {
    isInitializing = false;
  }
};

const decodeImageToTensor = async (imageBuffer: Buffer) => {
  // Decode image using sharp to raw RGB buffer
  const { data, info } = await sharp(imageBuffer)
    .removeAlpha() // Drop alpha channel, TF models expect 3 channels
    .raw()
    .toBuffer({ resolveWithObject: true });

  const numChannels = 3;
  const numPixels = info.width * info.height;
  const values = new Int32Array(numPixels * numChannels);

  for (let i = 0; i < numPixels * numChannels; i++) {
    values[i] = data[i];
  }

  // Manually construct the 3D tensor
  return tf.tensor3d(values, [info.height, info.width, numChannels], 'int32');
};

export interface LocalClassificationResult {
  success: boolean;
  productName?: string;
  category?: string;
  subcategory?: string;
  confidence?: number;
  detectedObjects?: string[];
  attributes?: any[];
  error?: string;
}

export const classifyImageLocally = async (imageBuffer: Buffer): Promise<LocalClassificationResult> => {
  return new Promise(async (resolve) => {
    // 15 second timeout to prevent hanging
    const timeoutId = setTimeout(() => {
      resolve({ success: false, error: 'Local AI classification timed out after 15 seconds' });
    }, 15000);

    let tensor: any = null;
    try {
      await loadDependencies();

      tensor = await decodeImageToTensor(imageBuffer);

      const [mobilenetPredictions, cocoPredictions] = await Promise.all([
        mobilenetModel.classify(tensor),
        cocoSsdModel.detect(tensor),
      ]);

      const detectedLabels = [
        ...cocoPredictions.map((p: any) => p.class),
        ...mobilenetPredictions.map((p: any) => p.className.split(',')[0])
      ];

      const confidences = [
        ...cocoPredictions.map((p: any) => p.score),
        ...mobilenetPredictions.map((p: any) => p.probability)
      ];
      
      const bestConfidence = confidences.length > 0 ? Math.max(...confidences) : 0;
      
      const mapped = mapLabelsToONDC(detectedLabels);
      const productName = detectedLabels[0] 
        ? detectedLabels[0].charAt(0).toUpperCase() + detectedLabels[0].slice(1) 
        : 'Unknown Product';

      clearTimeout(timeoutId);
      resolve({
        success: true,
        productName: productName,
        category: mapped.category,
        subcategory: mapped.subcategory,
        confidence: bestConfidence,
        detectedObjects: detectedLabels,
        attributes: cocoPredictions.map((p: any) => ({
          label: p.class,
          bbox: p.bbox,
          score: p.score
        }))
      });
    } catch (error: any) {
      clearTimeout(timeoutId);
      console.error('Error during local image classification:', error);
      resolve({ success: false, error: error.message });
    } finally {
      // Crucial: dispose the tensor to prevent memory leaks
      if (tensor && tf) {
        tensor.dispose();
      }
    }
  });
};

export const cleanupLocalAI = () => {
  mobilenetModel = null;
  cocoSsdModel = null;
  if (tf) {
    // Clear out any stray variables/tensors
    tf.disposeVariables();
  }
};

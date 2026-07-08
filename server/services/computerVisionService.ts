interface ProductClassification {
  className: string;
  probability: number;
  category: string;
  subcategory: string;
}

interface ImageAnalysisResult {
  classifications: ProductClassification[];
  dominantColors: string[];
  textDetected: boolean;
  confidence: number;
}

class ComputerVisionService {
  private googleVisionApiKey: string | null = null;
  private tfInstance: any = null;

  constructor() {
    this.googleVisionApiKey = process.env.GOOGLE_VISION_API_KEY || null;
  }

  async analyzeProductImage(imageBuffer: Buffer): Promise<ImageAnalysisResult> {
    try {
      // Basic image size check
      const isValidImage = imageBuffer.length > 100;

      if (!isValidImage) {
        return {
          classifications: [],
          dominantColors: [],
          textDetected: false,
          confidence: 0
        };
      }

      // Try Google Vision API first, fallback to basic analysis
      if (this.googleVisionApiKey) {
        try {
          return await this.analyzeWithGoogleVision(imageBuffer);
        } catch (error) {
          console.warn('Google Vision API failed, falling back to basic analysis:', error);
        }
      }

      // Fallback to basic analysis
      return this.basicImageAnalysis(imageBuffer);
    } catch (error) {
      console.error('❌ Image analysis failed:', error);
      return {
        classifications: [],
        dominantColors: [],
        textDetected: false,
        confidence: 0
      };
    }
  }

  private async analyzeWithGoogleVision(imageBuffer: Buffer): Promise<ImageAnalysisResult> {
    const base64Image = imageBuffer.toString('base64');

    const requestBody = {
      requests: [{
        image: {
          content: base64Image
        },
        features: [
          {
            type: 'LABEL_DETECTION',
            maxResults: 10
          },
          {
            type: 'IMAGE_PROPERTIES',
            maxResults: 5
          },
          {
            type: 'TEXT_DETECTION',
            maxResults: 1
          }
        ]
      }]
    };

    const response = await fetch(`https://vision.googleapis.com/v1/images:annotate?key=${this.googleVisionApiKey}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(requestBody)
    });

    if (!response.ok) {
      throw new Error(`Google Vision API error: ${response.status}`);
    }

    const data = await response.json();
    const annotations = data.responses[0];

    // Process label annotations
    const classifications: ProductClassification[] = [];
    if (annotations.labelAnnotations) {
      annotations.labelAnnotations.forEach((label: any) => {
        const categoryInfo = this.mapToProductCategory(label.description);
        classifications.push({
          className: label.description,
          probability: label.score,
          category: categoryInfo.category,
          subcategory: categoryInfo.subcategory
        });
      });
    }

    // Process dominant colors
    const dominantColors: string[] = [];
    if (annotations.imagePropertiesAnnotation?.dominantColors?.colors) {
      annotations.imagePropertiesAnnotation.dominantColors.colors
        .slice(0, 3)
        .forEach((color: any) => {
          const rgb = color.color;
          const hex = this.rgbToHex(rgb.red || 0, rgb.green || 0, rgb.blue || 0);
          dominantColors.push(hex);
        });
    }

    // Check for text detection
    const textDetected = !!(annotations.textAnnotations && annotations.textAnnotations.length > 0);

    // Calculate overall confidence
    const avgConfidence = classifications.length > 0
      ? classifications.reduce((sum, c) => sum + c.probability, 0) / classifications.length
      : 0.5;

    return {
      classifications,
      dominantColors,
      textDetected,
      confidence: avgConfidence
    };
  }

  private mobileNetModel: any = null;
  private cocoSsdModel: any = null;

  private async loadModels() {
    // 1. Initialize TensorFlow Backend (Node or CPU)
    if (!this.tfInstance) {
      try {
        console.log('Attemping to load TensorFlow.js Node backend...');
        this.tfInstance = await import('@tensorflow/tfjs-node');
        await this.tfInstance.ready();
        console.log('✅ TensorFlow.js Node backend loaded');
      } catch (e: any) {
        console.warn('⚠️ Failed to load @tensorflow/tfjs-node, falling back to @tensorflow/tfjs (CPU). Error:', e.message);
        this.tfInstance = await import('@tensorflow/tfjs');
        // Explicitly set CPU backend
        await this.tfInstance.setBackend('cpu');
        await this.tfInstance.ready();
        console.log('✅ TensorFlow.js CPU backend loaded');
      }
    }

    if (!this.mobileNetModel) {
      console.log('Loading MobileNet model...');
      const mobilenet = await import('@tensorflow-models/mobilenet');
      this.mobileNetModel = await mobilenet.load({ version: 2, alpha: 1.0 });
    }
    if (!this.cocoSsdModel) {
      console.log('Loading COCO-SSD model...');
      const cocoSsd = await import('@tensorflow-models/coco-ssd');
      this.cocoSsdModel = await cocoSsd.load();
    }
  }

  private async basicImageAnalysis(imageBuffer: Buffer): Promise<ImageAnalysisResult> {
    try {
      // Load models if not already loaded
      await this.loadModels();

      const tf = this.tfInstance;
      const sharp = await import('sharp');

      // 1. Preprocess image using Sharp to get raw pixel data
      // MobileNet typically expects 224x224, but the library handles resizing.
      // We resize here to optimize performance and ensure consistency.
      const { data, info } = await sharp.default(imageBuffer)
        .resize(224, 224, { fit: 'cover' })
        .removeAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });

      // 2. Create Tensor from pixel data
      const tensor = tf.tensor3d(new Uint8Array(data), [info.height, info.width, 3]);

      // 3. Run Predictions
      // MobileNet for general classification (what kind of thing is this?)
      const mobileNetPredictions = await this.mobileNetModel.classify(tensor);

      // COCO-SSD for object detection (where is the object?)
      const cocoPredictions = await this.cocoSsdModel.detect(tensor);

      // Cleanup tensor to prevent memory leaks
      tensor.dispose();

      console.log('Real AI Predictions:', { mobileNetPredictions, cocoPredictions });

      // 4. Map predictions to our ProductClassification format
      const classifications: ProductClassification[] = [];

      // Process MobileNet results
      if (mobileNetPredictions && mobileNetPredictions.length > 0) {
        mobileNetPredictions.forEach((p: any) => {
          const categoryInfo = this.mapToProductCategory(p.className);
          classifications.push({
            className: p.className,
            probability: p.probability,
            category: categoryInfo.category,
            subcategory: categoryInfo.subcategory
          });
        });
      }

      // Process COCO-SSD results
      if (cocoPredictions && cocoPredictions.length > 0) {
        cocoPredictions.forEach((p: any) => {
          const categoryInfo = this.mapToProductCategory(p.class);
          // Only add if not already present with higher probability
          if (!classifications.find(c => c.className === p.class)) {
            classifications.push({
              className: p.class,
              probability: p.score,
              category: categoryInfo.category,
              subcategory: categoryInfo.subcategory
            });
          }
        });
      }

      // If no predictions found
      if (classifications.length === 0) {
        return {
          classifications: [],
          dominantColors: [], // We could stick to extracting real colors with sharp if needed
          textDetected: false,
          confidence: 0
        };
      }

      // 5. Extract dominant colors using Sharp
      const { dominant } = await sharp.default(imageBuffer).stats();
      const dominantColorHex = this.rgbToHex(dominant.r, dominant.g, dominant.b);

      return {
        classifications,
        dominantColors: [dominantColorHex],
        textDetected: false, // For text we would need OCR which is handled separately
        confidence: classifications[0].probability
      };

    } catch (error) {
      console.error('Real AI analysis failed, falling back to basic metadata:', error);
      // Return empty result to avoid fake data
      return {
        classifications: [],
        dominantColors: [],
        textDetected: false,
        confidence: 0
      };
    }
  }

  private simpleHash(buffer: Buffer): number {
    let hash = 0;
    for (let i = 0; i < Math.min(buffer.length, 100); i++) {
      hash = ((hash << 5) - hash + buffer[i]) & 0xffffffff;
    }
    return hash;
  }

  private hashToColor(hash: number): string {
    const r = (hash & 0xff0000) >> 16;
    const g = (hash & 0x00ff00) >> 8;
    const b = hash & 0x0000ff;
    return this.rgbToHex(r, g, b);
  }

  private rgbToHex(r: number, g: number, b: number): string {
    return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
  }

  private processPredictions(
    mobilenetPreds: any[],
    cocoPreds: any[]
  ): ProductClassification[] {
    const classifications: ProductClassification[] = [];

    // Process MobileNet predictions
    mobilenetPreds.slice(0, 3).forEach(pred => {
      const categoryInfo = this.mapToProductCategory(pred.className);
      classifications.push({
        className: pred.className,
        probability: pred.probability,
        category: categoryInfo.category,
        subcategory: categoryInfo.subcategory
      });
    });

    // Process COCO-SSD predictions for additional context
    cocoPreds.slice(0, 2).forEach(pred => {
      if (pred.score > 0.5) {
        const categoryInfo = this.mapToProductCategory(pred.class);
        classifications.push({
          className: pred.class,
          probability: pred.score,
          category: categoryInfo.category,
          subcategory: categoryInfo.subcategory
        });
      }
    });

    // Remove duplicates and sort by probability
    const unique = classifications.filter((item, index, self) =>
      index === self.findIndex(t => t.className === item.className)
    );

    return unique.sort((a, b) => b.probability - a.probability);
  }

  private mapToProductCategory(className: string): { category: string; subcategory: string } {
    const categoryMap: Record<string, { category: string; subcategory: string }> = {
      // Food & Beverages
      'coffee mug': { category: 'Food & Beverages', subcategory: 'Beverages' },
      'cup': { category: 'Food & Beverages', subcategory: 'Beverages' },
      'bottle': { category: 'Food & Beverages', subcategory: 'Beverages' },
      'wine bottle': { category: 'Food & Beverages', subcategory: 'Beverages' },

      // Fashion & Lifestyle
      'sunglasses': { category: 'Fashion & Lifestyle', subcategory: 'Accessories' },
      'handbag': { category: 'Fashion & Lifestyle', subcategory: 'Bags' },
      'tie': { category: 'Fashion & Lifestyle', subcategory: 'Clothing' },
      'hat': { category: 'Fashion & Lifestyle', subcategory: 'Headwear' },

      // Electronics
      'laptop': { category: 'Electronics & Appliances', subcategory: 'Computers' },
      'mouse': { category: 'Electronics & Appliances', subcategory: 'Computer Accessories' },
      'keyboard': { category: 'Electronics & Appliances', subcategory: 'Computer Accessories' },
      'cell phone': { category: 'Electronics & Appliances', subcategory: 'Mobile Phones' },

      // Home & Garden
      'chair': { category: 'Home & Garden', subcategory: 'Furniture' },
      'couch': { category: 'Home & Garden', subcategory: 'Furniture' },
      'potted plant': { category: 'Home & Garden', subcategory: 'Plants' },
      'vase': { category: 'Home & Garden', subcategory: 'Decor' },

      // Sports & Fitness
      'sports ball': { category: 'Sports & Fitness', subcategory: 'Equipment' },
      'tennis racket': { category: 'Sports & Fitness', subcategory: 'Equipment' },
      'bicycle': { category: 'Sports & Fitness', subcategory: 'Equipment' },

      // Toys & Games
      'teddy bear': { category: 'Toys & Games', subcategory: 'Soft Toys' },
      'toy': { category: 'Toys & Games', subcategory: 'Toys' },
      'stuffed animal': { category: 'Toys & Games', subcategory: 'Soft Toys' },
      'doll': { category: 'Toys & Games', subcategory: 'Dolls' },
      'action figure': { category: 'Toys & Games', subcategory: 'Action Figures' },
      'puzzle': { category: 'Toys & Games', subcategory: 'Puzzles' },
      'board game': { category: 'Toys & Games', subcategory: 'Board Games' },
      'playing card': { category: 'Toys & Games', subcategory: 'Card Games' },

      // Default fallback
      'default': { category: 'General', subcategory: 'Miscellaneous' }
    };

    return categoryMap[className.toLowerCase()] || categoryMap['default'];
  }

  private extractDominantColors(imageData: any): string[] {
    // Simplified color extraction - in production, use proper color quantization
    const colors = ['#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7'];
    return colors.slice(0, 3); // Return top 3 colors
  }

  private detectTextInImage(predictions: any[]): boolean {
    // Check if any detected objects might be text-related
    const textIndicators = ['book', 'paper', 'document', 'letter'];
    return predictions.some((pred: any) =>
      textIndicators.some((indicator: string) => pred.class?.toLowerCase().includes(indicator))
    );
  }

  async classifyProductFromImage(imageBuffer: Buffer): Promise<{
    category: string;
    subcategory: string;
    confidence: number;
    attributes: string[];
  }> {
    const analysis = await this.analyzeProductImage(imageBuffer);

    if (analysis.classifications.length === 0) {
      return {
        category: 'General',
        subcategory: 'Miscellaneous',
        confidence: 0,
        attributes: []
      };
    }

    const topClassification = analysis.classifications[0];
    const attributes = analysis.classifications.slice(1, 4).map(c => c.className);

    return {
      category: topClassification.category,
      subcategory: topClassification.subcategory,
      confidence: topClassification.probability,
      attributes
    };
  }
}

export const computerVisionService = new ComputerVisionService();
import { spawn } from 'child_process';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import { v4 as uuidv4 } from 'uuid';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * CLIP Service - Image-Text Consistency Validation
 * 
 * Uses OpenAI's CLIP model (open-source) to:
 * 1. Classify product images
 * 2. Validate image-text consistency
 * 3. Reject or flag mismatched/low-quality images
 * 
 * CLIP advantages:
 * - Zero-shot image classification
 * - Image-text similarity scoring
 * - Multi-modal understanding
 * - Pre-trained on 400M image-text pairs
 */

interface CLIPClassification {
    label: string;
    score: number;
}

interface CLIPValidationResult {
    isValid: boolean;
    confidence: number;
    similarity: number;
    classifications: CLIPClassification[];
    flags: string[];
    recommendation: 'accept' | 'review' | 'reject';
    reason?: string;
}

interface CLIPAnalysisResult {
    success: boolean;
    productId: string;
    validation?: CLIPValidationResult;
    error?: string;
    processingTime?: number;
}

class CLIPService {
    private pythonPath: string;
    private clipScriptPath: string;
    private tempDir: string;

    constructor() {
        this.pythonPath = process.env.PYTHON_PATH || 'python';
        this.clipScriptPath = path.join(__dirname, '../../python/clip_analysis.py');
        this.tempDir = path.join(__dirname, '../../temp');
        this.ensureTempDir();
    }

    private async ensureTempDir() {
        try {
            await fs.mkdir(this.tempDir, { recursive: true });
        } catch (error) {
            console.error('Failed to create temp directory:', error);
        }
    }

    /**
     * Validate image-text consistency using CLIP
     */
    async validateImageTextConsistency(
        imageBuffer: Buffer,
        textDescription: string,
        candidateLabels?: string[]
    ): Promise<CLIPAnalysisResult> {
        const startTime = Date.now();
        const productId = uuidv4();

        try {
            console.log('🔍 Starting CLIP image-text validation...');

            // Save image to temp file
            const imagePath = path.join(this.tempDir, `${productId}.jpg`);
            await fs.writeFile(imagePath, imageBuffer);

            // Run CLIP analysis
            const validation = await this.runCLIPAnalysis(
                imagePath,
                textDescription,
                candidateLabels
            );

            // Clean up temp file
            await fs.unlink(imagePath).catch(() => { });

            const processingTime = Date.now() - startTime;

            return {
                success: true,
                productId,
                validation,
                processingTime
            };
        } catch (error: any) {
            console.error('❌ CLIP validation failed:', error);
            return {
                success: false,
                productId,
                error: error.message,
                processingTime: Date.now() - startTime
            };
        }
    }

    /**
     * Run CLIP analysis using Python script
     */
    private async runCLIPAnalysis(
        imagePath: string,
        textDescription: string,
        candidateLabels?: string[]
    ): Promise<CLIPValidationResult> {
        return new Promise((resolve, reject) => {
            const args = [
                this.clipScriptPath,
                '--image', imagePath,
                '--text', textDescription
            ];

            if (candidateLabels && candidateLabels.length > 0) {
                args.push('--labels', candidateLabels.join(','));
            }

            let stdout = '';
            let stderr = '';

            const pythonProcess = spawn(this.pythonPath, args);

            pythonProcess.stdout.on('data', (data) => {
                stdout += data.toString();
            });

            pythonProcess.stderr.on('data', (data) => {
                stderr += data.toString();
            });

            pythonProcess.on('close', (code) => {
                if (code !== 0) {
                    console.error('CLIP Python stderr:', stderr);
                    reject(new Error(`CLIP analysis failed with code ${code}: ${stderr}`));
                    return;
                }

                try {
                    const result = JSON.parse(stdout);

                    // Determine validation result
                    const validation: CLIPValidationResult = {
                        isValid: result.similarity >= 0.25, // CLIP similarity threshold
                        confidence: result.confidence || 0,
                        similarity: result.similarity || 0,
                        classifications: result.classifications || [],
                        flags: this.generateFlags(result),
                        recommendation: this.getRecommendation(result),
                        reason: this.getRecommendationReason(result)
                    };

                    resolve(validation);
                } catch (error: any) {
                    reject(new Error(`Failed to parse CLIP output: ${error.message}`));
                }
            });

            pythonProcess.on('error', (error) => {
                reject(new Error(`Failed to start CLIP process: ${error.message}`));
            });
        });
    }

    /**
     * Generate quality flags based on CLIP analysis
     */
    private generateFlags(result: any): string[] {
        const flags: string[] = [];

        if (result.similarity < 0.15) {
            flags.push('low_image_text_similarity');
        }

        if (result.similarity < 0.25) {
            flags.push('potential_mismatch');
        }

        if (result.confidence < 0.3) {
            flags.push('low_confidence');
        }

        if (result.image_quality && result.image_quality < 0.5) {
            flags.push('low_image_quality');
        }

        if (result.is_blurry) {
            flags.push('blurry_image');
        }

        if (result.is_dark) {
            flags.push('dark_image');
        }

        return flags;
    }

    /**
     * Get recommendation based on CLIP analysis
     */
    private getRecommendation(result: any): 'accept' | 'review' | 'reject' {
        const { similarity, confidence } = result;

        // Reject if very low similarity or confidence
        if (similarity < 0.15 || confidence < 0.2) {
            return 'reject';
        }

        // Review if moderate similarity or confidence
        if (similarity < 0.25 || confidence < 0.4) {
            return 'review';
        }

        // Accept if good similarity and confidence
        return 'accept';
    }

    /**
     * Get human-readable recommendation reason
     */
    private getRecommendationReason(result: any): string {
        const { similarity, confidence } = result;

        if (similarity < 0.15) {
            return 'Image and text description do not match. Please provide a relevant image.';
        }

        if (confidence < 0.2) {
            return 'Unable to confidently classify the image. Please provide a clearer image.';
        }

        if (similarity < 0.25) {
            return 'Image-text similarity is low. Please review the description or image.';
        }

        if (confidence < 0.4) {
            return 'Classification confidence is moderate. Please review the product details.';
        }

        return 'Image and text description match well.';
    }

    /**
     * Classify image using CLIP zero-shot classification
     */
    async classifyImage(
        imageBuffer: Buffer,
        candidateLabels: string[]
    ): Promise<CLIPClassification[]> {
        const productId = uuidv4();

        try {
            // Save image to temp file
            const imagePath = path.join(this.tempDir, `${productId}.jpg`);
            await fs.writeFile(imagePath, imageBuffer);

            // Run CLIP classification
            const result = await this.runCLIPAnalysis(
                imagePath,
                '',
                candidateLabels
            );

            // Clean up temp file
            await fs.unlink(imagePath).catch(() => { });

            return result.classifications;
        } catch (error: any) {
            console.error('❌ CLIP classification failed:', error);
            return [];
        }
    }

    /**
     * Batch validate multiple images
     */
    async batchValidate(
        images: Array<{ buffer: Buffer; description: string; id: string }>
    ): Promise<Array<{ id: string; validation: CLIPValidationResult }>> {
        const results = await Promise.all(
            images.map(async (img) => {
                const result = await this.validateImageTextConsistency(
                    img.buffer,
                    img.description
                );
                return {
                    id: img.id,
                    validation: result.validation!
                };
            })
        );

        return results;
    }
}

export const clipService = new CLIPService();
export default clipService;

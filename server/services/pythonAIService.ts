import { spawn } from 'child_process';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import { v4 as uuidv4 } from 'uuid';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Python AI Service
 * 
 * Bridges Node.js backend with advanced Python AI models:
 * - LLaMA-2 / Mistral-7B for text generation
 * - YOLOv8 for object detection
 * - CLIP for image consistency
 * - Sentence-Transformers for taxonomy
 */

interface AIProductAnalysis {
    productName: string;
    category: string;
    description: string;
    attributes: Record<string, any>;
    confidence: number;
    detections?: any[];
    consistency_score?: number;
    generated_by: string;
}

class PythonAIService {
    private pythonPath: string;
    private pythonDir: string;
    private tempDir: string;

    constructor() {
        this.pythonPath = 'python'; // Assumes python is in PATH
        this.pythonDir = path.join(__dirname, '..', '..', 'python');
        this.tempDir = path.join(__dirname, '..', '..', 'temp');
        this.ensureDirs();
    }

    private async ensureDirs() {
        try {
            await fs.mkdir(this.tempDir, { recursive: true });
        } catch (error) {
            console.error('Error creating temp directory:', error);
        }
    }

    /**
     * Analyze image using YOLOv8 + CLIP
     */
    async analyzeImage(imageBuffer: Buffer, contextText?: string): Promise<AIProductAnalysis | null> {
        const imageId = uuidv4();
        const tempImagePath = path.join(this.tempDir, `${imageId}.jpg`);

        try {
            await fs.writeFile(tempImagePath, imageBuffer);

            // Run YOLOv8 detection
            const detections = await this.runPythonScript('yolo_detect.py', [tempImagePath]); // YOLO script prints one JSON per line

            // Clean up output (YOLO script might print multiple lines, we take the one with class/confidence)
            // But wait, the yolo_detect.py prints multiple lines (one per detection). 
            // We need to parse all valid JSON lines.

            const validDetections = detections
                .split('\n')
                .filter(line => line.trim().length > 0)
                .map(line => {
                    try { return JSON.parse(line); } catch (e) { return null; }
                })
                .filter(d => d && d.class && d.confidence); // Filter valid detection objects

            // Clean up temp file
            await fs.unlink(tempImagePath).catch(() => { });

            if (validDetections.length === 0) {
                return null;
            }

            // Get top detection
            const topDetection = validDetections.sort((a, b) => b.confidence - a.confidence)[0];

            return {
                productName: topDetection.class, // Raw class name
                category: 'General', // Will be refined by text AI
                description: '', // Will be generated
                attributes: {},
                confidence: topDetection.confidence,
                detections: validDetections,
                generated_by: 'YOLOv8'
            };

        } catch (error: any) {
            console.error('Python AI Image Analysis failed:', error);
            // Try to cleanup
            await fs.unlink(tempImagePath).catch(() => { });
            return null;
        }
    }

    /**
     * Generate product info using LLaMA-2/Mistral
     */
    async generateProductInfo(rawText: string, context?: any): Promise<AIProductAnalysis | null> {
        try {
            // If we have context (like YOLO detections), append it to text
            let inputText = rawText;
            if (context && context.detections && context.detections.length > 0) {
                const detected = context.detections.map((d: any) => d.class).join(', ');
                inputText += ` detected_objects: ${detected}`;
            }

            // Run LLaMA-2 service
            const output = await this.runPythonScript('llama2_service.py', ['--text', inputText]);

            try {
                const result = JSON.parse(output);

                return {
                    productName: result.title || rawText,
                    category: 'General', // LLaMA service might not return ONDC category directly
                    description: result.description || '',
                    attributes: result.attributes || {},
                    confidence: 0.9,
                    generated_by: result.generated_by || 'LLaMA-2'
                };
            } catch (e) {
                console.error('Failed to parse LLaMA output:', output);
                return null;
            }

        } catch (error: any) {
            console.error('Python AI Text Generation failed:', error);
            return null;
        }
    }

    private async runPythonScript(scriptName: string, args: string[]): Promise<string> {
        return new Promise((resolve, reject) => {
            const scriptPath = path.join(this.pythonDir, scriptName);
            const process = spawn(this.pythonPath, [scriptPath, ...args]);

            let stdout = '';
            let stderr = '';

            process.stdout.on('data', (data) => stdout += data.toString());
            process.stderr.on('data', (data) => stderr += data.toString());

            process.on('close', (code) => {
                if (code !== 0) {
                    // Check if we got useful stdout despite error code (some scripts might misuse exit codes)
                    if (stdout.length > 0) {
                        resolve(stdout.trim());
                    } else {
                        reject(new Error(`Script ${scriptName} failed with code ${code}: ${stderr}`));
                    }
                } else {
                    resolve(stdout.trim());
                }
            });

            process.on('error', (err) => reject(err));
        });
    }
}

export const pythonAIService = new PythonAIService();
export default pythonAIService;

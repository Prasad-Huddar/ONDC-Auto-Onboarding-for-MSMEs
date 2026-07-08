/**
 * OCR Service - Handles document processing with PaddleOCR and Tesseract fallback
 */

type ProgressCallback = (progress: { progress: number; message: string; status: string }) => void;

interface OCRResult {
    success: boolean;
    extractedText: string;
    extractedFields: any[];
    ocrEngine: string;
    accuracy?: number;
    documentId?: string | null;
    validationResult?: any;
    error?: string;
}


const progressCallbacks = new Map<string, ProgressCallback>();

export const ocrService = {
    /**
     * Subscribe to progress updates for a document
     */
    subscribeToProgress(documentId: string, callback: ProgressCallback) {
        progressCallbacks.set(documentId, callback);
        return () => progressCallbacks.delete(documentId);
    },

    /**
     * Emit progress update
     */
    emitProgress(documentId: string, progress: number, message: string, status: string) {
        const callback = progressCallbacks.get(documentId);
        if (callback) {
            callback({ progress, message, status });
        }
    },

    /**
     * Process document with OCR
     * Tries PaddleOCR first, falls back to Tesseract if needed
     */
    async processDocument(file: File, documentType: string, authHeaders: any): Promise<OCRResult> {
        try {
            // Create FormData
            const formData = new FormData();
            formData.append('file', file);
            formData.append('documentType', documentType);

            // Try PaddleOCR first (backend will handle fallback to Tesseract)
            this.emitProgress(file.name, 10, 'Uploading document...', 'uploading');

            const response = await fetch('/api/business-docs/upload', {
                method: 'POST',
                headers: authHeaders,
                body: formData
            });

            this.emitProgress(file.name, 50, 'Processing with OCR...', 'processing');

            if (!response.ok) {
                throw new Error(`Upload failed: ${response.statusText}`);
            }

            const result = await response.json();

            this.emitProgress(file.name, 90, 'Extracting fields...', 'extracting');

            if (result.success) {
                this.emitProgress(file.name, 100, 'Processing complete!', 'completed');
                return {
                    success: true,
                    extractedText: result.extractedText || '',
                    extractedFields: result.extractedFields || [],
                    ocrEngine: result.ocrEngine || 'tesseract',
                    accuracy: result.accuracy || 0.85,
                    documentId: result.documentId || null,
                    validationResult: result.validationResult || null
                };
            } else {
                throw new Error(result.error || 'OCR processing failed');
            }
        } catch (error: any) {
            console.error('OCR processing error:', error);
            this.emitProgress(file.name, 100, 'Processing failed', 'error');
            return {
                success: false,
                error: error.message,
                extractedText: '',
                extractedFields: [],
                ocrEngine: 'none'
            };
        }
    }
};

export default ocrService;

/**
 * OCR Service - Handles document processing with PaddleOCR (PP-OCRv5) + PDF text recovery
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
     * Process document with PaddleOCR (PP-OCRv5) & pypdfium2 recovery
     */
    async processDocument(file: File, documentType: string, authHeaders: any, progressId?: string): Promise<OCRResult> {
        const trackId = progressId || file.name;
        try {
            const formData = new FormData();
            formData.append('file', file);
            formData.append('documentType', documentType);

            this.emitProgress(trackId, 15, 'Uploading document...', 'uploading');

            const response = await fetch('/api/business-docs/upload', {
                method: 'POST',
                headers: authHeaders,
                body: formData
            });

            this.emitProgress(trackId, 60, 'Extracting text with PaddleOCR...', 'processing');

            if (!response.ok) {
                const errJson = await response.json().catch(() => null);
                throw new Error(errJson?.error || `Upload failed: ${response.statusText}`);
            }

            const result = await response.json();

            this.emitProgress(trackId, 90, 'Extracting & validating fields...', 'extracting');

            if (result.success) {
                this.emitProgress(trackId, 100, 'Processing complete!', 'completed');
                return {
                    success: true,
                    extractedText: result.extractedText || '',
                    extractedFields: result.extractedFields || [],
                    ocrEngine: result.ocrEngine || result.metadata?.ocrMethod || 'PaddleOCR',
                    accuracy: result.confidence || result.accuracy || 0.85,
                    documentId: result.documentId || null,
                    validationResult: result.validationResult || null
                };
            } else {
                throw new Error(result.error || 'OCR processing failed');
            }
        } catch (error: any) {
            console.error('OCR processing error:', error);
            this.emitProgress(trackId, 100, error.message || 'Processing failed', 'error');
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

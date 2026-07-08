export const ocrService = {
  async processDocument(file, documentType = 'OTHER', authHeaders = {}) {
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('type', documentType);

      const response = await fetch('/api/documents/process', {
        method: 'POST',
        headers: authHeaders,
        body: formData,
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'OCR processing failed');
      }

      const result = await response.json();
      return {
        success: true,
        documentId: result.documentId, // Return the database document ID
        extractedText: result.extractedText,
        extractedFields: result.extractedFields || [],
        confidence: result.confidence || 0.9,
        processingTime: result.processingTime || 0,
        validationResult: result.validationResult,
      };
    } catch (error) {
      console.error('OCR service error:', error);
      return {
        success: false,
        error: error.message || 'Failed to process document',
        extractedFields: [],
        confidence: 0,
      };
    }
  },

  // Subscribe to real-time progress updates
  subscribeToProgress(documentId, callback) {
    const eventSource = new EventSource(`/api/documents/${documentId}/progress`);
    
    eventSource.onmessage = (event) => {
      const update = JSON.parse(event.data);
      callback(update);
    };
    
    eventSource.onerror = (error) => {
      console.error('Progress stream error:', error);
      eventSource.close();
    };
    
    // Return function to close the connection
    return () => {
      eventSource.close();
    };
  },

  async getDocuments() {
    try {
      const response = await fetch('/api/documents');
      if (!response.ok) {
        throw new Error('Failed to fetch documents');
      }
      return await response.json();
    } catch (error) {
      console.error('Error fetching documents:', error);
      return [];
    }
  },
};

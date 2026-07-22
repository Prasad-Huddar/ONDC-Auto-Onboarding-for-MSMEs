import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Badge } from '../components/ui/badge';
import { Progress } from '../components/ui/progress';
import { Alert, AlertDescription, AlertTitle } from '../components/ui/alert';
import {
  Upload,
  FileText,
  CheckCircle,
  AlertCircle,
  Download,
  RefreshCw,
  Zap,
  ArrowRight,
  Info,
  Lightbulb,
  Edit,
  Sparkles,
  X
} from 'lucide-react';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { useNavigate } from 'react-router-dom';
import { useWorkflow } from '../context/WorkflowContext';
import { useNotifications } from '../context/NotificationContext';
import { ocrService } from '../services/ocrService';
import { useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { useAuth } from '../context/AuthContext';

interface DocumentField {
  key: string;
  value: string;
  confidence: number;
  validationStatus?: 'valid' | 'invalid' | 'warning';
  validationMessage?: string;
  autoCorrected?: boolean;
  originalValue?: string;
  isEdited?: boolean;
  isSaving?: boolean;
}

interface Document {
  id: string;
  name: string;
  type: 'GST' | 'PAN' | 'FSSAI' | 'SHOP_LICENSE' | 'OTHER';
  status: 'processing' | 'completed' | 'error';
  extractedFields: DocumentField[];
  file?: File;
  ocrEngine: 'vision' | 'paddle';
  validationResult?: any;
  progress?: number;
  progressMessage?: string;
  progressStatus?: string;
}

const documentTypes = [
  { value: 'OTHER', label: 'PDF Document', fields: [] },
];

export default function BusinessDocuments() {
  const navigate = useNavigate();
  const { updateStepProgress, completeStep, getStepData, isStepCompleted } = useWorkflow();
  const { addNotification } = useNotifications();
  const { userId } = useAuth();
  const [documents, setDocuments] = useState<Document[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [selectedType, setSelectedType] = useState<string>('OTHER');
  const [ocrEngine, setOcrEngine] = useState<'vision' | 'paddle'>('vision');

  // Field validation function
  const validateField = (fieldKey: string, fieldValue: string): { isValid: boolean; message: string } => {
    const value = fieldValue.trim();

    // Empty value check
    if (!value) {
      return { isValid: false, message: `${fieldKey.replace('_', ' ')} cannot be empty` };
    }

    // GSTIN validation
    if (fieldKey === 'gstin' || fieldKey === 'gst_number') {
      const gstinRegex = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
      if (!gstinRegex.test(value)) {
        return { isValid: false, message: 'Enter valid GSTIN (format: 29ABCDE1234F1Z5)' };
      }
    }

    // PAN validation
    if (fieldKey === 'pan' || fieldKey === 'pan_number' || fieldKey === 'panNumber') {
      const panRegex = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;
      if (!panRegex.test(value)) {
        return { isValid: false, message: 'Enter valid PAN (format: ABCDE1234F)' };
      }
    }

    // IFSC validation
    if (fieldKey === 'ifsc' || fieldKey === 'ifsc_code' || fieldKey === 'ifscCode') {
      const ifscRegex = /^[A-Z]{4}0[A-Z0-9]{6}$/;
      if (!ifscRegex.test(value) || value.length !== 11) {
        return { isValid: false, message: 'Enter valid IFSC code (11 characters, e.g., HDFC0001456)' };
      }
    }

    // Bank Account validation
    if (fieldKey === 'account_number' || fieldKey === 'bank_account_number' || fieldKey === 'bankAccountNumber') {
      if (!/^\d{9,18}$/.test(value)) {
        return { isValid: false, message: 'Enter valid bank account number (9-18 digits)' };
      }
    }

    // Pincode validation
    if (fieldKey === 'pincode' || fieldKey === 'pin_code') {
      if (!/^\d{6}$/.test(value)) {
        return { isValid: false, message: 'Enter valid 6-digit PIN code' };
      }
    }

    // Email validation
    if (fieldKey === 'email') {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(value)) {
        return { isValid: false, message: 'Enter valid email address' };
      }
    }

    // Phone validation
    if (fieldKey === 'phone' || fieldKey === 'mobile') {
      if (!/^\d{10}$/.test(value)) {
        return { isValid: false, message: 'Enter valid 10-digit phone number' };
      }
    }

    return { isValid: true, message: '' };
  };

  // Function to save individual field
  const saveField = async (documentId: string, fieldKey: string, fieldValue: string) => {
    try {
      // VALIDATION BEFORE SAVING
      const validationResult = validateField(fieldKey, fieldValue);

      if (!validationResult.isValid) {
        toast.error(`❌ ${validationResult.message}`);

        // Update field to show validation error
        setDocuments(prev => prev.map(doc =>
          doc.id === documentId
            ? {
              ...doc,
              extractedFields: doc.extractedFields.map(field =>
                field.key === fieldKey
                  ? { ...field, validationStatus: 'invalid', validationMessage: validationResult.message }
                  : field
              )
            }
            : doc
        ));
        return; // Don't save invalid data
      }

      // Update local state to show saving
      setDocuments(prev => prev.map(doc =>
        doc.id === documentId
          ? {
            ...doc,
            extractedFields: doc.extractedFields.map(field =>
              field.key === fieldKey ? { ...field, isSaving: true } : field
            )
          }
          : doc
      ));

      const authHeaders = {
        'X-User-Id': userId || 'anonymous',
        'Content-Type': 'application/json',
      };

      const response = await fetch('/api/documents/update-field', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          documentId,
          fieldKey,
          fieldValue
        })
      });

      const result = await response.json();

      if (result.success) {
        // Update local state with saved field and validation result
        setDocuments(prev => prev.map(doc =>
          doc.id === documentId
            ? {
              ...doc,
              extractedFields: doc.extractedFields.map(field =>
                field.key === fieldKey
                  ? {
                    ...field,
                    value: fieldValue,
                    isEdited: false,
                    isSaving: false,
                    validationStatus: 'valid',
                    validationMessage: ''
                  }
                  : field
              ),
              validationResult: result.validationResult
            }
            : doc
        ));

        toast.success(`✅ ${fieldKey.replace('_', ' ')} saved successfully`);
      } else {
        throw new Error(result.error || 'Failed to save field');
      }
    } catch (error: any) {
      console.error('Save field error:', error);

      // Reset saving state
      setDocuments(prev => prev.map(doc =>
        doc.id === documentId
          ? {
            ...doc,
            extractedFields: doc.extractedFields.map(field =>
              field.key === fieldKey ? { ...field, isSaving: false } : field
            )
          }
          : doc
      ));

      toast.error(`❌ Failed to save ${fieldKey.replace('_', ' ')}: ${error?.message || 'Unknown error'}`);
    }
  };

  // Check if user came from Guided Setup
  const guidedSetupStep = sessionStorage.getItem('guidedSetupStep');
  const guidedSetupTask = sessionStorage.getItem('guidedSetupTask');
  const isFromGuidedSetup = guidedSetupStep !== null;

  // Load documents from database when component mounts
  React.useEffect(() => {
    const loadDocuments = async () => {
      try {
        const authHeaders = {
          'X-User-Id': userId || 'anonymous',
        };

        const response = await fetch('/api/documents', {
          headers: authHeaders,
        });

        if (response.ok) {
          const data = await response.json();
          const docsList = Array.isArray(data) ? data : (data.documents || []);
          if (docsList.length > 0) {
            // Convert database documents to component format
            const loadedDocs: Document[] = docsList.map((dbDoc: any) => ({
              id: dbDoc.id,
              name: dbDoc.file_name || 'Unknown Document',
              type: dbDoc.document_type || 'OTHER',
              status: 'completed' as const,
              extractedFields: dbDoc.extracted_fields || [],
              ocrEngine: 'paddle' as const,
              validationResult: dbDoc.validation_result,
              progress: 100,
              progressMessage: 'Document loaded from database',
              progressStatus: 'completed',
            }));
            setDocuments(loadedDocs);
          }
        }
      } catch (error) {
        console.error('Failed to load documents:', error);
        // Don't show error toast - just start with empty state
      }
    };

    if (userId) {
      loadDocuments();
    }
  }, [userId]);


  // Auto-focus on first error field when validation errors are found
  React.useEffect(() => {
    const firstErrorField = documents
      .flatMap(doc => doc.extractedFields.map(field => ({ doc, field })))
      .find(({ doc, field }) => {
        const fieldValidation = doc.validationResult?.[field.key.replace('_', '').toLowerCase() + 'Number'] ||
          doc.validationResult?.[field.key.replace('_', '').toLowerCase() + 'Name'] ||
          doc.validationResult?.[field.key.replace('_', '').toLowerCase()];
        return fieldValidation && !fieldValidation.isValid;
      });

    if (firstErrorField) {
      // Small delay to ensure DOM is updated
      setTimeout(() => {
        const errorInput = document.querySelector(`input[placeholder*="Enter ${firstErrorField.field.key.replace('_', ' ')}"]`) as HTMLInputElement;
        if (errorInput) {
          errorInput.focus();
          errorInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 100);
    }
  }, [documents]);

  const handleFileUpload = async (files: File[]) => {
    if (!files || files.length === 0) return;

    setIsUploading(true);

    for (const file of files) {
      // Validate file type
      const validTypes = ['image/jpeg', 'image/png', 'image/jpg', 'image/webp', 'application/pdf'];
      if (!validTypes.includes(file.type)) {
        toast.error(`❌ Unsupported file type: ${file.type}. Please upload images or PDFs.`);
        continue;
      }

      // Validate file size (max 10MB)
      const maxSize = 10 * 1024 * 1024; // 10MB
      if (file.size > maxSize) {
        toast.error(`❌ File too large: ${file.name}. Maximum size is 10MB.`);
        continue;
      }

      // STRICT validation for business documents - reject non-business files immediately
      const fileName = file.name.toLowerCase();
      const businessKeywords = ['gst', 'gstin', 'pan', 'udyam', 'fssai', 'license', 'licence', 'certificate', 'registration', 'business', 'shop', 'trade', 'msme', 'enterprise', 'incorporation', 'proprietor', 'partnership', 'company', 'firm', 'establishment'];

      // Reject keywords that indicate non-business documents
      const rejectKeywords = ['research', 'paper', 'thesis', 'dissertation', 'journal', 'article', 'study', 'report', 'assignment', 'project', 'essay', 'publication', 'abstract', 'literature', 'review'];

      const hasRejectKeyword = rejectKeywords.some(keyword => fileName.includes(keyword));
      if (hasRejectKeyword) {
        toast.error(`❌ "${file.name}" appears to be a ${rejectKeywords.find(k => fileName.includes(k))} document, not a business document. Please upload GST, PAN, Udyam, FSSAI, or business license documents only.`);
        continue;
      }

      const hasBusinessKeyword = businessKeywords.some(keyword => fileName.includes(keyword));

      // For PDFs, require business keywords in filename
      if (fileName.endsWith('.pdf') && !hasBusinessKeyword) {
        toast.error(`❌ PDF filename must contain business keywords like: GST, PAN, Udyam, FSSAI, License, Certificate, Registration, Business, etc. Please rename your file or upload a valid business document.`);
        continue;
      }

      // For images, warn but allow with confirmation
      if (!hasBusinessKeyword && !fileName.endsWith('.pdf')) {
        const confirmUpload = window.confirm(
          `⚠️ "${file.name}" doesn't contain business keywords.\n\nBusiness documents must have keywords like:\nGST, PAN, Udyam, FSSAI, License, Certificate, Registration, Business\n\nDo you want to upload it anyway?`
        );
        if (!confirmUpload) {
          toast.info(`⏭️ Skipped: ${file.name}`);
          continue;
        }
      }

      const documentId = `doc-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

      // Add document to list immediately
      const newDocument: Document = {
        id: documentId,
        name: file.name,
        type: selectedType as Document['type'],
        status: 'processing',
        extractedFields: [],
        file,
        ocrEngine: 'paddle',
        progress: 0,
        progressMessage: 'Initializing document processing',
        progressStatus: 'initializing',
      };

      setDocuments(prev => [...prev, newDocument]);

      try {
        toast.info(`📄 Processing ${file.name} with PaddleOCR...`);

        // Simple auth headers for API call
        const authHeaders = {
          'X-User-Id': userId || 'anonymous',
        };

        // Subscribe to real-time progress updates
        const unsubscribeProgress = ocrService.subscribeToProgress(documentId, (progressUpdate) => {
          setDocuments(prev => prev.map(doc =>
            doc.id === documentId
              ? {
                ...doc,
                progress: progressUpdate.progress,
                progressMessage: progressUpdate.message,
                progressStatus: progressUpdate.status
              }
              : doc
          ));
        });

        // Use real OCR service that calls backend API
        const ocrResult = await ocrService.processDocument(file, selectedType as Document['type'], authHeaders);

        // Unsubscribe from progress updates after processing is complete
        unsubscribeProgress();

        if (ocrResult.success) {
          // STRICT content validation - reject non-business documents
          const extractedText = ocrResult.extractedText || '';
          const textLower = extractedText.toLowerCase();

          // Check for non-business content keywords
          const nonBusinessKeywords = ['research', 'paper', 'thesis', 'dissertation', 'journal', 'article', 'abstract', 'literature', 'review', 'study', 'methodology', 'conclusion', 'references', 'bibliography', 'citation', 'author', 'university', 'college', 'department', 'faculty', 'professor', 'student'];
          const hasNonBusinessContent = nonBusinessKeywords.some(keyword => textLower.includes(keyword));

          if (hasNonBusinessContent) {
            const foundKeyword = nonBusinessKeywords.find(k => textLower.includes(k));
            toast.error(`❌ "${file.name}" contains "${foundKeyword}" - this appears to be an academic/research document, not a business document. Please upload GST, PAN, Udyam, FSSAI, or business license documents only.`);

            setDocuments(prev => prev.filter(doc => doc.id !== documentId));

            addNotification({
              title: '❌ Invalid Document Type',
              message: `${file.name} is not a business document. Only GST, PAN, Udyam, FSSAI, and business licenses are accepted.`,
              type: 'error'
            });
            continue;
          }

          // Check for business content keywords
          const businessContentKeywords = ['gstin', 'gst', 'pan', 'udyam', 'fssai', 'license', 'registration', 'certificate', 'business', 'enterprise', 'proprietor', 'company', 'incorporation', 'trade', 'commercial', 'taxpayer', 'tax', 'vat', 'tin'];
          const hasBusinessContent = businessContentKeywords.some(keyword => textLower.includes(keyword));

          // Require at least 3 extracted fields OR business keywords in content
          if (!hasBusinessContent && (ocrResult.extractedFields || []).length < 3) {
            toast.error(`❌ "${file.name}" does not contain business information. Please upload valid business documents (GST Certificate, PAN Card, Udyam Registration, FSSAI License, Business License, etc.).`);

            setDocuments(prev => prev.filter(doc => doc.id !== documentId));

            addNotification({
              title: '❌ No Business Information Found',
              message: `${file.name} does not contain recognizable business data. Please upload a valid business document.`,
              type: 'error'
            });
            continue;
          }

          // Use the database document ID from the OCR result
          const dbDocumentId = ocrResult.documentId || documentId;

          // Update document with results
          const updatedDoc = {
            id: dbDocumentId, // Use database document ID
            name: file.name,
            type: selectedType as Document['type'],
            status: 'completed' as const,
            extractedFields: (ocrResult.extractedFields || []).map(field => ({
              ...field,
              originalValue: field.value, // Store original value for comparison
              isEdited: false,
              isSaving: false
            })),
            file,
            ocrEngine: 'paddle' as const,
            validationResult: ocrResult.validationResult,
            progress: 100, // Set to 100 when completed
            progressMessage: 'Document processing completed',
            progressStatus: 'completed'
          };

          setDocuments(prev => prev.map(doc =>
            doc.id === documentId ? updatedDoc : doc
          ));


          toast.success(`✅ Successfully processed ${file.name}`);

          // Add success notification
          addNotification({
            title: '🔍 Document Processed Successfully',
            message: `${file.name} analyzed with ${(ocrResult.extractedFields || []).length} fields extracted`,
            type: 'success',
            actionUrl: '/business-documents'
          });
        } else {
          // Update document status to error
          setDocuments(prev => prev.map(doc =>
            doc.id === documentId
              ? {
                ...doc,
                status: 'error',
                progressMessage: ocrResult.error || 'Processing failed',
                progressStatus: 'error'
              }
              : doc
          ));

          throw new Error(ocrResult.error || 'OCR processing failed');
        }

        // Update workflow progress
        const updatedDocuments = documents.map(d =>
          d.id === documentId
            ? { ...d, status: 'completed', extractedFields: ocrResult.extractedFields }
            : d
        );
        const completedDocs = updatedDocuments.filter(d => d.status === 'completed').length + 1;
        const progress = Math.min(100, (completedDocs / 1) * 100); // Need at least 1 document for completion

        updateStepProgress('business-documents', progress, { documents: updatedDocuments });

        if (completedDocs >= 1) {
          completeStep('business-documents', { documents: updatedDocuments });
          addNotification({
            title: '✅ Business Documents Complete!',
            message: 'Document processed successfully. Ready to generate product catalog.',
            type: 'success',
            actionUrl: '/product-catalog',
            persistent: true
          });
          setTimeout(() => {
            toast.success('✅ Document completed! Ready for next step: Verify Business Details');
          }, 1000);
        }
      } catch (error: any) {
        console.error('OCR failed:', error);
        setDocuments(prev => prev.map(doc =>
          doc.id === documentId
            ? { ...doc, status: 'error', progressMessage: error?.message || 'Unknown error' }
            : doc
        ));
        toast.error(`❌ Failed to process ${file.name}: ${error?.message || 'Unknown error'}`);

        addNotification({
          title: '❌ Document Processing Failed',
          message: `Failed to process ${file.name}. Please try again or use a different file.`,
          type: 'error'
        });
      }
    }

    setIsUploading(false);
  };

  // Drag and drop functionality
  const onDrop = useCallback((acceptedFiles: File[]) => {
    handleFileUpload(acceptedFiles);
  }, [selectedType]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'image/*': ['.png', '.jpg', '.jpeg', '.webp'],
      'application/pdf': ['.pdf']
    },
    multiple: true,
    disabled: isUploading
  });

  const handleManualUpload = () => {
    document.getElementById('file-input')?.click();
  };

  const onFileInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (files) {
      handleFileUpload(Array.from(files));
    }
  };

  const getStatusIcon = (status: Document['status']) => {
    switch (status) {
      case 'processing':
        return <RefreshCw className="h-4 w-4 animate-spin text-blue-500" />;
      case 'completed':
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      case 'error':
        return <AlertCircle className="h-4 w-4 text-red-500" />;
      default:
        return null;
    }
  };

  const getStatusColor = (status: Document['status']) => {
    switch (status) {
      case 'processing':
        return 'bg-blue-100 text-blue-800';
      case 'completed':
        return 'bg-green-100 text-green-800';
      case 'error':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const completedDocuments = documents.filter(d => d.status === 'completed').length;
  const workflowProgress = Math.min(100, (completedDocuments / 1) * 100);


  return (
    <div className="min-h-screen bg-[#f8fafc] dark:bg-gray-900">
      <div className="container mx-auto py-8">
        {/* Workflow Progress */}
        <div className="mb-8 backdrop-blur-md bg-white/70 dark:bg-gray-800/70 rounded-xl p-6 border border-white/20">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">ONDC Onboarding Progress</h2>
            <span className="text-sm text-gray-600 dark:text-gray-400">Step 1 of 6</span>
          </div>
          <div className="flex items-center gap-4 mb-2">
            <div className="flex-1 bg-gray-200 dark:bg-gray-700 rounded-full h-2">
              <div
                className="bg-[#7c3aed] h-2 rounded-full transition-all duration-500"
                style={{ width: `${workflowProgress}%` }}
              ></div>
            </div>
            <span className="text-sm font-medium text-gray-900 dark:text-white">{workflowProgress}%</span>
          </div>
          <div className="flex justify-between text-xs text-gray-500 dark:text-gray-400">
            <span className="font-medium text-rose-600">Business Docs</span>
            <span>Product Catalog</span>
            <span>Taxonomy Mapping</span>
            <span>Compliance Check</span>
            <span>BPP Config</span>
            <span>API Testing</span>
          </div>
        </div>

        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Business Documents</h1>
          <p className="text-gray-600 dark:text-gray-400 mt-2">
            Upload business documents.
          </p>
        </div>

        {/* Upload Section */}
        <Card className="mb-8">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Upload className="h-5 w-5" />
              Upload Documents
            </CardTitle>
            <CardDescription>
              Select document type and upload your business documents for AI processing
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-2">
              <Label>AI-Powered OCR Engine</Label>
              <div className="flex gap-4">
                <div className="px-3 py-2 bg-blue-50 dark:bg-blue-900/20 rounded-lg flex items-center gap-2">
                  <Zap className="h-4 w-4 text-blue-600" />
                  <span className="text-sm font-medium">OCR Engine: PaddleOCR</span>
                  <Badge variant="secondary" className="text-xs">Active</Badge>
                </div>
              </div>
              <p className="text-xs text-gray-500">Upload PDF documents for AI-powered text extraction</p>
            </div>


            {/* OCR Action Buttons */}
            <div className="flex flex-wrap gap-3 pt-4 border-t border-gray-200 dark:border-gray-700">
              <Button
                onClick={() => {
                  const files = document.getElementById('file-input') as HTMLInputElement;
                  if (files && files.files && files.files.length > 0) {
                    handleFileUpload(Array.from(files.files));
                  } else {
                    toast.info('Please select files first');
                  }
                }}
                disabled={isUploading}
                className="bg-[#2563eb] hover:bg-[#1d4ed8] text-white"
              >
                <Zap className="h-4 w-4 mr-2" />
                Run OCR & Extract Details
              </Button>

              {documents.length > 0 && (
                <Button
                  variant="outline"
                  onClick={() => {
                    // Re-extract data from existing documents
                    const docsToReprocess = documents.filter(d => d.status === 'completed' || d.status === 'error');
                    if (docsToReprocess.length > 0) {
                      docsToReprocess.forEach(doc => {
                        if (doc.file) {
                          handleFileUpload([doc.file]);
                        }
                      });
                      toast.info('Re-processing documents...');
                    } else {
                      toast.info('No documents to re-process');
                    }
                  }}
                  disabled={isUploading}
                >
                  <RefreshCw className="h-4 w-4 mr-2" />
                  Re-Extract Data
                </Button>
              )}

              {documents.length > 0 && (
                <Button
                  variant="destructive"
                  onClick={() => {
                    if (window.confirm('⚠️ Are you sure you want to clear all documents? This action cannot be undone.')) {
                      setDocuments([]);
                      toast.success('✅ All documents cleared');
                    }
                  }}
                  disabled={isUploading}
                >
                  <X className="h-4 w-4 mr-2" />
                  Clear All Documents
                </Button>
              )}

            </div>

            {/* File Input (Hidden) */}
            <input
              {...(getInputProps() as any)}
              id="file-input"
              className="hidden"
            />

            {/* Drag & Drop Zone */}
            <div
              {...(getRootProps() as any)}
              className={`relative border-2 border-dashed rounded-xl p-8 text-center transition-all duration-300 cursor-pointer ${isDragActive
                ? 'border-purple-400 bg-purple-50 dark:bg-purple-900/20 scale-105'
                : 'border-gray-300 hover:border-purple-300 hover:bg-purple-50/30 dark:hover:bg-purple-900/10'
                } ${isUploading ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              {isUploading ? (
                <div className="space-y-4">
                  <div className="flex justify-center">
                    <div className="p-4 bg-blue-100 dark:bg-blue-900/30 rounded-full">
                      <RefreshCw className="h-8 w-8 text-blue-600 animate-spin" />
                    </div>
                  </div>
                  <div>
                    <p className="text-lg font-medium text-gray-900 dark:text-white mb-1">
                      Processing documents...
                    </p>
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                      AI is extracting information from your documents
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-6">
                  <div className="flex justify-center">
                    <div className="p-4 bg-[#ede9fe] dark:bg-purple-900/20 rounded-full">
                      <Upload className="h-8 w-8 text-purple-600 dark:text-purple-400" />
                    </div>
                  </div>
                  <div>
                    <p className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
                      {isDragActive ? 'Drop files here' : 'Drag & drop your documents'}
                    </p>
                    <p className="text-gray-600 dark:text-gray-400 mb-4">
                      or <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleManualUpload();
                        }}
                        className="text-purple-600 hover:text-purple-700 dark:text-purple-400 dark:hover:text-purple-300 font-medium underline"
                      >
                        browse files
                      </button>
                    </p>
                    <div className="flex items-center justify-center gap-6 text-sm text-gray-500 dark:text-gray-400">
                      <div className="flex items-center gap-2">
                        <FileText className="h-4 w-4" />
                        <span>Images</span>
                      </div>
                      <div className="w-1 h-1 bg-gray-400 rounded-full"></div>
                      <div className="flex items-center gap-2">
                        <FileText className="h-4 w-4" />
                        <span>PDF</span>
                      </div>
                      <div className="w-1 h-1 bg-gray-400 rounded-full"></div>
                      <div className="flex items-center gap-2">
                        <Zap className="h-4 w-4" />
                        <span>AI-Powered</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>


        {/* Documents List */}
        <div className="space-y-6">
          {documents.map((doc) => (
            <motion.div
              key={doc.id}
              id={`doc-${doc.id}`}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm hover:shadow-md transition-all duration-300"
            >
              <Card className="border-0 shadow-none">
                <CardHeader className="pb-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className="p-3 bg-gray-100 dark:bg-gray-700 rounded-lg">
                        <FileText className="h-6 w-6 text-gray-600 dark:text-gray-300" />
                      </div>
                      <div>
                        <CardTitle className="text-lg text-gray-900 dark:text-white">{doc.name}</CardTitle>
                        <div className="flex items-center gap-3 mt-2">
                          <Badge variant="outline" className="text-xs">
                            {doc.type.replace('_', ' ')}
                          </Badge>
                          <Badge className={`${getStatusColor(doc.status)} text-xs`}>
                            {getStatusIcon(doc.status)}
                            <span className="ml-1 capitalize">{doc.status}</span>
                          </Badge>
                          {doc.extractedFields.length > 0 && (
                            <span className="text-sm text-gray-500 dark:text-gray-400">
                              {doc.extractedFields.length} fields extracted
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {doc.status === 'completed' && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            const dataStr = JSON.stringify(doc.extractedFields, null, 2);
                            const dataUri = 'data:application/json;charset=utf-8,' + encodeURIComponent(dataStr);
                            const exportFileDefaultName = `${doc.name}-extracted-data.json`;
                            const linkElement = document.createElement('a');
                            linkElement.setAttribute('href', dataUri);
                            linkElement.setAttribute('download', exportFileDefaultName);
                            linkElement.click();
                            toast.success('Extracted data exported successfully');
                          }}
                          className="text-xs"
                        >
                          <Download className="h-3 w-3 mr-1" />
                          Export
                        </Button>
                      )}
                    </div>
                  </div>
                </CardHeader>

                {doc.status === 'processing' && (
                  <CardContent>
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-sm">
                        <span>{doc.progressMessage || 'Processing with PaddleOCR...'}</span>
                        <span>{doc.progress || 0}%</span>
                      </div>
                      <Progress value={doc.progress || 0} className="h-2" />
                    </div>
                  </CardContent>
                )}

                {doc.status === 'completed' && (
                  <CardContent>
                    <div className="space-y-4">


                      {/* Document Summary */}
                      <div className="space-y-3 mb-6">
                        <h4 className="font-semibold text-gray-900 dark:text-white">Document Summary</h4>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                          <div className="text-center p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                            <div className="text-lg font-bold text-blue-600">{doc.extractedFields.length}</div>
                            <div className="text-xs text-blue-700 dark:text-blue-300">Fields Extracted</div>
                          </div>
                          <div className="text-center p-3 bg-green-50 dark:bg-green-900/20 rounded-lg">
                            <div className="text-lg font-bold text-green-600">
                              {doc.extractedFields.filter(f => f.validationStatus === 'valid').length}
                            </div>
                            <div className="text-xs text-green-700 dark:text-green-300">Valid Fields</div>
                          </div>
                          <div className="text-center p-3 bg-yellow-50 dark:bg-yellow-900/20 rounded-lg">
                            <div className="text-lg font-bold text-yellow-600">
                              {doc.extractedFields.filter(f => f.validationStatus === 'invalid').length}
                            </div>
                            <div className="text-xs text-yellow-700 dark:text-yellow-300">Invalid Fields</div>
                          </div>
                          <div className="text-center p-3 bg-purple-50 dark:bg-purple-900/20 rounded-lg">
                            <div className="text-lg font-bold text-purple-600">
                              {doc.extractedFields.filter(f => f.value.trim() !== '').length}
                            </div>
                            <div className="text-xs text-purple-700 dark:text-purple-300">Populated Fields</div>
                          </div>
                        </div>
                      </div>

                      {/* Extracted Information */}
                      <div className="space-y-3">
                        <h4 className="font-semibold text-gray-900 dark:text-white">Extracted Information</h4>
                        {doc.extractedFields.length > 0 ? (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {doc.extractedFields
                              .map((field) => {
                                const validationStatus = field.validationStatus || 'valid';
                                const hasValidationError = validationStatus === 'invalid';
                                const hasValidationWarning = validationStatus === 'warning';
                                const errorMessage = field.validationMessage || '';

                                // Create proper human-readable labels
                                const fieldLabels: Record<string, string> = {
                                  'gstin': 'GSTIN',
                                  'gst_number': 'GSTIN',
                                  'panNumber': 'PAN Number',
                                  'pan_number': 'PAN Number',
                                  'pan': 'PAN Number',
                                  'udyamNumber': 'Udyam Registration No.',
                                  'udyam_number': 'Udyam Registration No.',
                                  'udyam': 'Udyam Registration No.',
                                  'registrationNumber': 'Registration Number',
                                  'fssaiNumber': 'FSSAI License No.',
                                  'fssai_number': 'FSSAI License No.',
                                  'fssai': 'FSSAI License No.',
                                  'pincode': 'PIN Code',
                                  'pin_code': 'PIN Code',
                                  'address': 'Plant/Office Address',
                                  'business_address': 'Plant/Office Address',
                                  'state': 'State',
                                  'ifscCode': 'IFSC Code',
                                  'ifsc_code': 'IFSC Code',
                                  'ifsc': 'IFSC Code',
                                  'bankAccountNumber': 'Bank Account Number',
                                  'bank_account_number': 'Bank Account Number',
                                  'account_number': 'Bank Account Number',
                                  'businessName': 'Name of Enterprise',
                                  'business_name': 'Name of Enterprise',
                                  'name': 'Name of Enterprise',
                                  'enterpriseType': 'Enterprise Type',
                                  'enterprise_type': 'Enterprise Type',
                                  'type': 'Enterprise Type',
                                  'dateOfIncorporation': 'Date of Incorporation',
                                  'date_of_incorporation': 'Date of Incorporation',
                                  'incorporation_date': 'Date of Incorporation',
                                  'email': 'Email Address',
                                  'phone': 'Phone Number',
                                  'mobile': 'Mobile Number',
                                  'ownerName': 'Owner/Proprietor Name',
                                  'owner_name': 'Owner/Proprietor Name',
                                  'proprietor': 'Owner/Proprietor Name',
                                  'city': 'City',
                                  'district': 'District',
                                  'licenseNumber': 'License Number',
                                  'license_number': 'License Number',
                                  'shopName': 'Shop/Business Name',
                                  'shop_name': 'Shop/Business Name'
                                };

                                const displayLabel = fieldLabels[field.key] ||
                                  field.key.split(/[_-]/).map(word =>
                                    word.charAt(0).toUpperCase() + word.slice(1)
                                  ).join(' ');

                                return (
                                  <div key={field.key} className={`space-y-2 p-3 rounded-lg border bg-gray-50/30 dark:bg-gray-800/30 ${hasValidationError ? 'border-red-300 bg-red-50/30 dark:bg-red-900/10' :
                                    hasValidationWarning ? 'border-yellow-300 bg-yellow-50/30 dark:bg-yellow-900/10' :
                                      'border-gray-200'
                                    }`}>
                                    <div className="flex items-center justify-between">
                                      <div className="flex items-center gap-2">
                                        <Label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                                          {displayLabel}
                                        </Label>
                                        {hasValidationError && (
                                          <div
                                            className="w-2 h-2 bg-red-500 rounded-full cursor-help"
                                            title={errorMessage}
                                          ></div>
                                        )}
                                        {hasValidationWarning && (
                                          <div
                                            className="w-2 h-2 bg-yellow-500 rounded-full cursor-help"
                                            title={errorMessage}
                                          ></div>
                                        )}
                                      </div>
                                      <div className="flex items-center gap-2">
                                        {/* Validation status indicator */}
                                        {field.validationStatus === 'valid' && (
                                          <div className="flex items-center gap-1 text-xs text-green-600">
                                            <CheckCircle className="h-3 w-3" />
                                            <span>Valid</span>
                                          </div>
                                        )}
                                        {field.validationStatus === 'invalid' && (
                                          <div className="flex items-center gap-1 text-xs text-red-600">
                                            <AlertCircle className="h-3 w-3" />
                                            <span>Invalid</span>
                                          </div>
                                        )}
                                        {field.validationStatus === 'warning' && (
                                          <div className="flex items-center gap-1 text-xs text-yellow-600">
                                            <AlertCircle className="h-3 w-3" />
                                            <span>Warning</span>
                                          </div>
                                        )}
                                      </div>
                                    </div>

                                    <div className="relative">
                                      <Input
                                        value={field.value}
                                        onChange={(e) => {
                                          const newValue = e.target.value;
                                          const isEdited = newValue !== (field.originalValue || field.value);
                                          setDocuments(prev => prev.map(d =>
                                            d.id === doc.id
                                              ? {
                                                ...d,
                                                extractedFields: d.extractedFields.map(f =>
                                                  f.key === field.key ? {
                                                    ...f,
                                                    value: newValue,
                                                    isEdited,
                                                    // Keep existing validation status until manually saved
                                                    validationStatus: f.validationStatus,
                                                    validationMessage: f.validationMessage
                                                  } : f
                                                )
                                              }
                                              : d
                                          ));
                                        }}
                                        className={`font-mono text-sm pr-20 ${hasValidationError ? 'border-red-300 focus:border-red-500' :
                                          hasValidationWarning ? 'border-yellow-300 focus:border-yellow-500' :
                                            field.isEdited ? 'border-blue-300 focus:border-blue-500' : ''
                                          }`}
                                        placeholder={`Enter ${displayLabel}...`}
                                      />
                                      <div className="absolute right-1 top-1 flex gap-1">
                                        {field.isEdited && (
                                          <Button
                                            size="sm"
                                            variant="ghost"
                                            className="h-6 w-6 p-0 hover:bg-green-100"
                                            onClick={() => saveField(doc.id, field.key, field.value)}
                                            disabled={field.isSaving}
                                            title="Save changes"
                                          >
                                            {field.isSaving ? (
                                              <RefreshCw className="h-3 w-3 text-blue-500 animate-spin" />
                                            ) : (
                                              <CheckCircle className="h-3 w-3 text-green-500" />
                                            )}
                                          </Button>
                                        )}
                                        <Button
                                          size="sm"
                                          variant="ghost"
                                          className="h-6 w-6 p-0 hover:bg-gray-100"
                                          onClick={() => {
                                            const input = document.querySelector(`input[placeholder*="${displayLabel}"]`) as HTMLInputElement;
                                            if (input) {
                                              input.focus();
                                              input.select();
                                            }
                                          }}
                                          title="Edit field value"
                                        >
                                          <Edit className="h-3 w-3 text-gray-500" />
                                        </Button>
                                      </div>
                                    </div>

                                    {/* Validation message */}
                                    {errorMessage && (
                                      <div className={`text-xs p-2 rounded ${hasValidationError ? 'bg-red-50 text-red-700 border border-red-200' :
                                        'bg-yellow-50 text-yellow-700 border border-yellow-200'
                                        }`}>
                                        {errorMessage}
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                          </div>
                        ) : (
                          <div className="text-center py-4 text-gray-500">
                            <p>Document processed successfully, but no specific fields were extracted.</p>
                            <p className="text-sm mt-1">The document text has been saved for further processing.</p>
                          </div>
                        )}

                      </div>

                      {/* Continue Button at bottom of extracted information */}
                      {documents.filter(d => d.status === 'completed').length >= 1 && (
                        <div className="mt-6 pt-4 border-t border-gray-200 dark:border-gray-700">
                          <div className="flex justify-end">
                            <Button
                              onClick={() => {
                                addNotification({
                                  title: 'Proceeding to Product Catalog',
                                  message: 'Starting AI-powered product catalog generation.',
                                  type: 'info'
                                });
                                toast.success('Proceeding to Product Catalog!');
                                navigate('/product-catalog');
                              }}
                              className="bg-[#059669] hover:bg-[#047857] text-white"
                            >
                              <ArrowRight className="h-4 w-4 mr-2" />
                              Continue to Product Catalog
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  </CardContent>
                )}

                {doc.status === 'error' && (
                  <CardContent>
                    <Alert className="border-red-200 bg-red-50">
                      <AlertCircle className="h-4 w-4 text-red-600" />
                      <AlertTitle className="text-red-800">Processing Failed</AlertTitle>
                      <AlertDescription className="text-red-700 font-medium">
                        {doc.progressMessage && doc.progressMessage !== 'Processing failed' 
                          ? doc.progressMessage 
                          : 'Unable to extract information from this document. Please try re-uploading or use a different OCR engine.'}
                      </AlertDescription>
                    </Alert>
                  </CardContent>
                )}
              </Card>
            </motion.div>
          ))}
        </div>

        {documents.length === 0 && (
          <div className="text-center py-16">
            <div className="mx-auto w-24 h-24 bg-gray-100 dark:bg-gray-800 rounded-full flex items-center justify-center mb-6">
              <FileText className="h-12 w-12 text-gray-400" />
            </div>
            <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-3">No documents uploaded yet</h3>
            <p className="text-gray-600 dark:text-gray-400 max-w-md mx-auto">
              Get started by uploading your business documents above. Our AI will automatically extract important information for your ONDC onboarding.
            </p>
          </div>
        )}


      </div>
    </div>
  );
}

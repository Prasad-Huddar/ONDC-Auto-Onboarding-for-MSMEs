"""
AI Services API Views
Endpoints for OCR, Object Detection, Taxonomy Mapping, and more
"""

import os
import logging
import base64
from pathlib import Path
from django.conf import settings
from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.response import Response
from PIL import Image
import io

logger = logging.getLogger(__name__)


# Lazy model loading
_yolo_model = None
_ocr_engine = None
_classifier_model = None


def get_yolo_model():
    """Lazy load YOLO model"""
    global _yolo_model
    if _yolo_model is None:
        try:
            from ultralytics import YOLO
            model_path = getattr(settings, 'YOLO_MODEL_PATH', None)
            if model_path and os.path.exists(model_path):
                _yolo_model = YOLO(model_path)
            else:
                logger.warning("YOLO model not found, using mock")
                _yolo_model = None
        except Exception as e:
            logger.error(f"Failed to load YOLO model: {e}")
            _yolo_model = None
    return _yolo_model


def get_ocr_engine():
    """Lazy load OCR engine (PaddleOCR)"""
    global _ocr_engine
    if _ocr_engine is None:
        try:
            from paddleocr import PaddleOCR
            import os
            os.environ['PADDLE_PDX_DISABLE_MODEL_SOURCE_CHECK'] = 'True'
            _ocr_engine = PaddleOCR(use_angle_cls=True, lang='en')
            logger.info("PaddleOCR loaded successfully")
        except Exception as e:
            logger.error(f"Failed to load PaddleOCR: {e}")
            _ocr_engine = None
    return _ocr_engine


def get_classifier_model():
    """Lazy load taxonomy classifier"""
    global _classifier_model
    if _classifier_model is None:
        try:
            from sentence_transformers import SentenceTransformer
            _classifier_model = SentenceTransformer('all-MiniLM-L6-v2')
        except Exception as e:
            logger.error(f"Failed to load classifier: {e}")
            _classifier_model = None
    return _classifier_model


@api_view(['POST'])
def detect_objects(request):
    """
    Detect objects in images using YOLO
    
    POST /api/ai/detect-objects
    Body: { "image": "base64_encoded_image" }
    """
    try:
        image_data = request.data.get('image')
        if not image_data:
            return Response({'error': 'No image provided'}, status=status.HTTP_400_BAD_REQUEST)
        
        # Decode image
        if ',' in image_data:
            image_data = image_data.split(',')[1]
        image_bytes = base64.b64decode(image_data)
        image = Image.open(io.BytesIO(image_bytes))
        
        # Run YOLO detection
        model = get_yolo_model()
        if model:
            results = model(image)
            detections = []
            for r in results:
                boxes = r.boxes
                for box in boxes:
                    detections.append({
                        'class': model.names[int(box.cls[0])],
                        'confidence': float(box.conf[0]),
                        'bbox': box.xyxy[0].tolist()
                    })
            return Response({
                'success': True,
                'detections': detections,
                'count': len(detections)
            })
        else:
            return Response({
                'success': True,
                'detections': [],
                'message': 'YOLO model not available'
            })
            
    except Exception as e:
        logger.error(f"Object detection error: {e}")
        return Response({'error': str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['POST'])
def extract_text(request):
    """
    Extract text from images using OCR
    
    POST /api/ai/extract-text
    Body: { "image": "base64_encoded_image" }
    """
    try:
        image_data = request.data.get('image')
        if not image_data:
            return Response({'error': 'No image provided'}, status=status.HTTP_400_BAD_REQUEST)
        
        # Decode image
        if ',' in image_data:
            image_data = image_data.split(',')[1]
        image_bytes = base64.b64decode(image_data)
        
        # Run OCR
        ocr = get_ocr_engine()
        if ocr:
            # PaddleOCR returns list of results
            result = ocr.ocr(image_bytes, cls=True)
            texts = []
            if result and result[0]:
                for line in result[0]:
                    bbox, (text, confidence) = line
                    texts.append({
                        'text': text,
                        'confidence': float(confidence),
                        'bbox': bbox
                    })
            return Response({
                'success': True,
                'texts': texts,
                'full_text': ' '.join([t['text'] for t in texts])
            })
        else:
            return Response({
                'success': True,
                'texts': [],
                'message': 'OCR engine not available'
            })
            
    except Exception as e:
        logger.error(f"OCR error: {e}")
        return Response({'error': str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['POST'])
def classify_taxonomy(request):
    """
    Classify products into ONDC taxonomy categories
    
    POST /api/ai/classify-taxonomy
    Body: { "products": [{ "name": "...", "description": "..." }] }
    """
    try:
        products = request.data.get('products', [])
        if not products:
            return Response({'error': 'No products provided'}, status=status.HTTP_400_BAD_REQUEST)
        
        # ONDC Taxonomy categories
        taxonomy_categories = [
            "Food & Beverages", "Fashion", "Electronics", "Home & Garden",
            "Beauty & Personal Care", "Sports & Fitness", "Books & Media",
            "Toys & Games", "Health & Wellness", "Automotive"
        ]
        
        # Use sentence transformer for classification
        model = get_classifier_model()
        results = []
        
        for product in products:
            name = product.get('name', '')
            description = product.get('description', '')
            text = f"{name} {description}"
            
            if model:
                # Embed the text
                embedding = model.encode([text])
                # Simple keyword-based classification (can be improved)
                category = "General"
                confidence = 0.5
                
                # Simple matching
                text_lower = text.lower()
                if any(w in text_lower for w in ['food', 'eat', 'drink', 'snack', 'coffee', 'tea']):
                    category = "Food & Beverages"
                    confidence = 0.85
                elif any(w in text_lower for w in ['shirt', 'dress', 'pant', 'shoe', 'fashion', 'wear']):
                    category = "Fashion"
                    confidence = 0.85
                elif any(w in text_lower for w in ['phone', 'laptop', 'computer', 'electronic', 'tv']):
                    category = "Electronics"
                    confidence = 0.85
                elif any(w in text_lower for w in ['cosmetic', 'cream', 'lotion', 'beauty', 'skincare']):
                    category = "Beauty & Personal Care"
                    confidence = 0.85
                elif any(w in text_lower for w in ['book', 'magazine', 'music', 'video']):
                    category = "Books & Media"
                    confidence = 0.85
                elif any(w in text_lower for w in ['fitness', 'gym', 'sport', 'exercise']):
                    category = "Sports & Fitness"
                    confidence = 0.85
                
                taxonomy_code = f"nic2004:{category[:3].upper()[:3]}01"
            else:
                category = "General"
                confidence = 0.3
                taxonomy_code = "nic2004:00101"
            
            results.append({
                'product_name': name,
                'category': category,
                'taxonomy_code': taxonomy_code,
                'confidence': confidence
            })
        
        return Response({
            'success': True,
            'classifications': results
        })
        
    except Exception as e:
        logger.error(f"Taxonomy classification error: {e}")
        return Response({'error': str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['POST'])
def analyze_document(request):
    """
    Analyze business documents (GST, PAN, Udyam, etc.)
    
    POST /api/ai/analyze-document
    Body: { "document_type": "gst|pan|udyam", "image": "base64_encoded_image" }
    """
    try:
        document_type = request.data.get('document_type', 'gst')
        image_data = request.data.get('image')
        
        if not image_data:
            return Response({'error': 'No image provided'}, status=status.HTTP_400_BAD_REQUEST)
        
        # Extract text using OCR
        ocr_result = extract_text(request)
        
        if ocr_result.status_code == 200:
            texts = ocr_result.data.get('texts', [])
            full_text = ' '.join([t['text'] for t in texts])
            
            # Parse based on document type
            extracted_data = {}
            
            if document_type == 'gst':
                # Extract GSTIN
                import re
                gstin_match = re.search(r'\d{2}[A-Z]{5}\d{4}[A-Z]{1}[A-Z\d]{1}[Z]{1}[A-Z\d]*', full_text)
                if gstin_match:
                    extracted_data['gstin'] = gstin_match.group(0)
                    
            elif document_type == 'pan':
                # Extract PAN
                import re
                pan_match = re.search(r'[A-Z]{5}\d{4}[A-Z]', full_text)
                if pan_match:
                    extracted_data['pan'] = pan_match.group(0)
                    
            elif document_type == 'udyam':
                # Extract Udyam Number
                import re
                udyam_match = re.search(r'UDYAM-[A-Z]{2}-\d+-\d+', full_text)
                if udyam_match:
                    extracted_data['udyam_number'] = udyam_match.group(0)
                
                # Extract Enterprise Name
                if 'Name of Enterprise' in full_text:
                    parts = full_text.split('Name of Enterprise')
                    if len(parts) > 1:
                        name_parts = parts[1].split('\n')
                        if name_parts:
                            extracted_data['enterprise_name'] = name_parts[0].strip()
            
            return Response({
                'success': True,
                'document_type': document_type,
                'extracted_fields': extracted_data,
                'raw_text': full_text
            })
        else:
            return ocr_result
            
    except Exception as e:
        logger.error(f"Document analysis error: {e}")
        return Response({'error': str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['GET'])
def health_check(request):
    """Health check endpoint"""
    return Response({
        'status': 'ok',
        'service': 'ONDC AI Service',
        'models': {
            'yolo': get_yolo_model() is not None,
            'ocr': get_ocr_engine() is not None,
            'classifier': get_classifier_model() is not None
        }
    })

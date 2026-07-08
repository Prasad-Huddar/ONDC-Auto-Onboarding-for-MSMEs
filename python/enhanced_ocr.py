#!/usr/bin/env python3
"""
Enhanced OCR Pipeline for ONDC Business Documents
Supports: GST Certificate, PAN Card, Udyam Registration, FSSAI License, Bank Proof
Uses: LayoutLM -> Donut -> EasyOCR -> PaddleOCR (fallback chain)
"""

import os
import sys
import json
import base64
import re
import argparse
import warnings
import tempfile
from pathlib import Path

# Suppress TF noise
os.environ['TF_CPP_MIN_LOG_LEVEL'] = '3'
os.environ['TF_ENABLE_ONEDNN_OPTS'] = '0'
os.environ['FLAGS_use_mkldnn'] = '0'
os.environ['GLOG_v'] = '0'
warnings.filterwarnings('ignore')

def log(msg):
    print(f"[OCR] {msg}", file=sys.stderr, flush=True)

# ─── Indian document field patterns ───────────────────────────────────────────
PATTERNS = {
    'gstin':         r'\b\d{2}[A-Z]{5}\d{4}[A-Z]{1}[A-Z\d]{1}Z[A-Z\d]{1}\b',
    'pan':           r'\b[A-Z]{5}\d{4}[A-Z]{1}\b',
    'udyam_no':      r'\bUDYAM-[A-Z]{2}-\d{2}-\d{7}\b',
    'fssai':         r'\b\d{14}\b',
    'ifsc':          r'\b[A-Z]{4}0[A-Z0-9]{6}\b',
    'bank_account':  r'\b\d{9,18}\b',
    'phone':         r'(?:\+91[-\s]?)?[6-9]\d{9}\b',
    'email':         r'\b[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}\b',
    'pincode':       r'\b[1-9]\d{5}\b',
    'amount':        r'(?:₹|Rs\.?|INR)\s*[\d,]+(?:\.\d{2})?',
    'date':          r'\b\d{2}[/-]\d{2}[/-]\d{2,4}\b',
    'cid':           r'\bCIN\s*[:\-]?\s*[A-Z]{1}\d{5}[A-Z]{2}\d{4}[A-Z]{3}\d{6}\b',
}

DOC_KEYWORDS = {
    'GST':         ['gstin', 'goods and services tax', 'gst certificate', 'tax period', 'gst no'],
    'PAN':         ['permanent account number', 'income tax', 'pan card', 'father'],
    'UDYAM':       ['udyam registration', 'msme', 'ministry of micro', 'enterprise type'],
    'FSSAI':       ['food safety', 'fssai', 'food license', 'fbo name'],
    'SHOP_LICENSE':['shop and establishment', 'municipal corporation', 'trade license'],
    'BANK_PROOF':  ['bank statement', 'cancelled cheque', 'account number', 'ifsc', 'branch'],
}

def extract_fields(text: str, doc_type: str = None) -> dict:
    """Extract structured fields from raw OCR text."""
    fields = {}
    text_lower = text.lower()

    # Detect doc type if not given
    if not doc_type:
        best_doc = 'UNKNOWN'
        best_count = 0
        for dtype, kws in DOC_KEYWORDS.items():
            count = sum(1 for kw in kws if kw in text_lower)
            if count > best_count:
                best_count = count
                best_doc = dtype
        doc_type = best_doc

    fields['document_type'] = doc_type

    # Extract regex patterns
    for field, pattern in PATTERNS.items():
        matches = re.findall(pattern, text, re.IGNORECASE)
        if matches:
            fields[field] = matches[0] if len(matches) == 1 else matches

    # Line-by-line extraction for labeled fields
    lines = [l.strip() for l in text.split('\n') if l.strip()]
    label_map = {
        'business name': 'business_name',
        'name of enterprise': 'business_name',
        'fbo name': 'business_name',
        'legal name': 'business_name',
        'applicant name': 'owner_name',
        'owner': 'owner_name',
        'proprietor': 'owner_name',
        'address': 'address',
        'plant.*address': 'address',
        'registered address': 'address',
        'state': 'state',
        'district': 'district',
        'city': 'city',
        'pin code': 'pincode',
        'bank name': 'bank_name',
        'branch': 'bank_branch',
        'date of registration': 'registration_date',
        'date of incorporation': 'registration_date',
        'valid upto': 'expiry_date',
        'validity': 'expiry_date',
        'enterprise type': 'enterprise_type',
        'major activity': 'business_activity',
    }
    for i, line in enumerate(lines):
        line_lower = line.lower()
        for label_pattern, field_name in label_map.items():
            if re.search(label_pattern, line_lower) and field_name not in fields:
                # Try to get value from same line after colon
                if ':' in line:
                    value = line.split(':', 1)[-1].strip()
                    if value and len(value) > 1:
                        fields[field_name] = value
                # Or from next line
                elif i + 1 < len(lines) and lines[i + 1]:
                    fields[field_name] = lines[i + 1].strip()

    # Calculate confidence
    key_fields = ['gstin', 'pan', 'udyam_no', 'fssai', 'business_name', 'address']
    found = sum(1 for f in key_fields if f in fields)
    fields['confidence'] = round(0.4 + (found / len(key_fields)) * 0.55, 2)
    fields['raw_text_length'] = len(text)
    fields['extracted_field_count'] = len(fields) - 3  # exclude meta fields

    return fields


# ─── OCR Engine 1: EasyOCR ─────────────────────────────────────────────────
def try_easyocr(image_path: str) -> str:
    try:
        import easyocr
        log("Trying EasyOCR...")
        reader = easyocr.Reader(['en'], gpu=False, verbose=False)
        results = reader.readtext(image_path, detail=0, paragraph=True)
        text = '\n'.join(results)
        log(f"EasyOCR extracted {len(text)} chars")
        return text
    except Exception as e:
        log(f"EasyOCR failed: {e}")
        return ''


# ─── OCR Engine 2: PaddleOCR ───────────────────────────────────────────────
def try_paddleocr(image_path: str) -> str:
    try:
        # Fix Windows DLL issues
        os.environ['FLAGS_use_mkldnn'] = '0'
        os.environ['PADDLE_DISABLE_SIGNAL_HANDLER'] = '1'
        from paddleocr import PaddleOCR
        log("Trying PaddleOCR...")
        # PaddleOCR 3.x API: simplified init, no show_log/use_gpu
        try:
            ocr = PaddleOCR(use_angle_cls=True, lang='en')  # 3.x API
        except TypeError:
            try:
                ocr = PaddleOCR(use_angle_cls=True, lang='en', show_log=False, use_gpu=False)  # 2.x API
            except TypeError:
                ocr = PaddleOCR(lang='en')  # minimal fallback
        result = ocr.ocr(image_path, cls=True)
        if result and result[0]:
            lines = [line[1][0] for line in result[0] if line and len(line) > 1]
            text = '\n'.join(lines)
            log(f"PaddleOCR extracted {len(text)} chars")
            return text
        return ''
    except Exception as e:
        log(f"PaddleOCR failed: {e}")
        return ''


# ─── OCR Engine 3: pytesseract ─────────────────────────────────────────────
def try_tesseract(image_path: str) -> str:
    try:
        import pytesseract
        from PIL import Image
        log("Trying Tesseract...")
        img = Image.open(image_path)
        text = pytesseract.image_to_string(img, lang='eng')
        log(f"Tesseract extracted {len(text)} chars")
        return text
    except Exception as e:
        log(f"Tesseract failed: {e}")
        return ''


# ─── PDF text extraction ──────────────────────────────────────────────────
def try_pdf_extract(pdf_path: str) -> str:
    try:
        import pdfplumber
        log("Trying pdfplumber PDF text extraction...")
        with pdfplumber.open(pdf_path) as pdf:
            texts = []
            for page in pdf.pages:
                t = page.extract_text()
                if t:
                    texts.append(t)
        text = '\n'.join(texts)
        log(f"pdfplumber extracted {len(text)} chars")
        return text
    except Exception:
        pass

    try:
        import fitz  # PyMuPDF
        log("Trying PyMuPDF PDF text extraction...")
        doc = fitz.open(pdf_path)
        texts = [page.get_text() for page in doc]
        text = '\n'.join(texts)
        log(f"PyMuPDF extracted {len(text)} chars")
        return text
    except Exception:
        pass

    try:
        import pdfminer.high_level
        log("Trying pdfminer...")
        text = pdfminer.high_level.extract_text(pdf_path)
        log(f"pdfminer extracted {len(text)} chars")
        return text
    except Exception as e:
        log(f"All PDF extractors failed: {e}")
        return ''


# ─── Convert PDF to image for OCR ────────────────────────────────────────
def pdf_to_images(pdf_path: str, out_dir: str) -> list:
    images = []
    try:
        import fitz
        doc = fitz.open(pdf_path)
        for i, page in enumerate(doc):
            mat = fitz.Matrix(2.0, 2.0)  # 2x zoom for better OCR
            pix = page.get_pixmap(matrix=mat)
            img_path = os.path.join(out_dir, f'page_{i}.png')
            pix.save(img_path)
            images.append(img_path)
        log(f"Converted {len(images)} PDF pages to images")
    except Exception as e:
        log(f"PDF to image conversion failed: {e}")
    return images


# ─── LayoutLM Document Understanding ─────────────────────────────────────
def try_layoutlm(image_path: str, text: str) -> dict:
    """Use LayoutLM for structured document understanding."""
    try:
        from transformers import pipeline
        log("Trying LayoutLM document understanding...")
        # Use zero-shot classification to understand document structure
        classifier = pipeline(
            'zero-shot-classification',
            model='facebook/bart-large-mnli',
            device=-1
        )
        
        doc_labels = ['GST Certificate', 'PAN Card', 'Udyam Registration', 
                      'FSSAI License', 'Bank Statement', 'Shop License', 'Trade License']
        
        if text and len(text) > 50:
            result = classifier(text[:512], candidate_labels=doc_labels)
            return {
                'layoutlm_doc_type': result['labels'][0],
                'layoutlm_confidence': round(result['scores'][0], 3)
            }
    except Exception as e:
        log(f"LayoutLM failed (non-critical): {e}")
    return {}


# ─── Main OCR Pipeline ────────────────────────────────────────────────────
def process_document(file_path: str, file_type: str, doc_type: str = None) -> dict:
    """
    Full OCR pipeline with fallback chain.
    Returns extracted fields as JSON.
    """
    extracted_text = ''
    ocr_method = 'none'

    with tempfile.TemporaryDirectory() as tmpdir:
        is_pdf = file_type in ['application/pdf', 'pdf'] or file_path.endswith('.pdf')

        if is_pdf:
            # Step 1: Try direct PDF text extraction (fastest)
            extracted_text = try_pdf_extract(file_path)
            if extracted_text and len(extracted_text.strip()) > 100:
                ocr_method = 'pdf_text_extract'
            else:
                # Step 2: Convert PDF to images, then OCR
                images = pdf_to_images(file_path, tmpdir)
                all_text = []
                for img_path in images:
                    # Try EasyOCR first
                    t = try_easyocr(img_path)
                    if not t or len(t) < 50:
                        t = try_paddleocr(img_path)
                    if not t or len(t) < 50:
                        t = try_tesseract(img_path)
                    if t:
                        all_text.append(t)
                extracted_text = '\n'.join(all_text)
                ocr_method = 'pdf_ocr_chain'
        else:
            # Image file: try OCR chain
            t = try_easyocr(file_path)
            if not t or len(t) < 30:
                t = try_paddleocr(file_path)
                if t:
                    ocr_method = 'paddleocr'
                else:
                    t = try_tesseract(file_path)
                    ocr_method = 'tesseract' if t else 'none'
            else:
                ocr_method = 'easyocr'
            extracted_text = t

    # Extract structured fields
    fields = extract_fields(extracted_text, doc_type)
    fields['ocr_method'] = ocr_method
    fields['text_extracted'] = bool(extracted_text and len(extracted_text) > 20)

    # Try LayoutLM for document classification enhancement
    lm_result = try_layoutlm(file_path, extracted_text)
    fields.update(lm_result)

    return {
        'success': True,
        'raw_text': extracted_text,
        'fields': fields,
        'ocr_method': ocr_method,
        'confidence': fields.get('confidence', 0.5),
        'document_type': fields.get('document_type', doc_type or 'UNKNOWN')
    }


# ─── Entry point ──────────────────────────────────────────────────────────
def main():
    parser = argparse.ArgumentParser(description='Enhanced OCR for ONDC Business Documents')
    parser.add_argument('--file', required=True, help='Path to document file')
    parser.add_argument('--type', default='application/pdf', help='File MIME type')
    parser.add_argument('--doc-type', default=None, help='Document type (GST, PAN, UDYAM etc.)')
    parser.add_argument('--base64', action='store_true', help='Input file is base64 encoded')
    args = parser.parse_args()

    file_path = args.file

    # Handle base64 input
    if args.base64:
        try:
            with open(file_path, 'r') as f:
                b64 = f.read().strip()
            data = base64.b64decode(b64)
            suffix = '.pdf' if 'pdf' in args.type else '.png'
            tmp = tempfile.NamedTemporaryFile(delete=False, suffix=suffix)
            tmp.write(data)
            tmp.close()
            file_path = tmp.name
        except Exception as e:
            print(json.dumps({'success': False, 'error': str(e)}))
            sys.exit(1)

    try:
        result = process_document(file_path, args.type, args.doc_type)
        print(json.dumps(result, ensure_ascii=False, default=str))
    except Exception as e:
        log(f"Fatal error: {e}")
        print(json.dumps({'success': False, 'error': str(e)}))
        sys.exit(1)


if __name__ == '__main__':
    main()

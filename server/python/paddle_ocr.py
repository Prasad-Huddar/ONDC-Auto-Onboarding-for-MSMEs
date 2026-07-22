import sys
import json
import logging
import traceback
import argparse

# Suppress debug logs from paddle
logging.getLogger('ppocr').setLevel(logging.ERROR)

def process_image(image_path, doc_type):
    try:
        from paddleocr import PaddleOCR
        
        # Initialize OCR - use english by default
        ocr = PaddleOCR(use_angle_cls=True, lang='en', show_log=False)
        
        # Check if PDF
        is_pdf = str(image_path).lower().endswith('.pdf')
        
        # Run OCR
        if is_pdf:
            result = ocr.ocr(image_path, cls=True, page_num=1)
        else:
            result = ocr.ocr(image_path, cls=True)
        
        if not result or not result[0]:
            return {
                "success": True,
                "extractedText": "",
                "rawOCRResults": []
            }
            
        raw_results = []
        full_text = []
        
        for line in result[0]:
            bbox, (text, confidence) = line
            
            raw_results.append({
                "text": text,
                "confidence": float(confidence),
                "bbox": bbox
            })
            full_text.append(text)
            
        return {
            "success": True,
            "extractedText": "\n".join(full_text),
            "rawOCRResults": raw_results
        }
        
    except Exception as e:
        return {
            "success": False,
            "error": str(e),
            "traceback": traceback.format_exc()
        }

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("image_path")
    parser.add_argument("--type", default="OTHER")
    args = parser.parse_args()
    
    result = process_image(args.image_path, args.type)
    
    # Only print the JSON result to stdout so Node.js can parse it cleanly
    print(json.dumps(result))

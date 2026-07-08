import os
import sys

# -----------------------------------------------------------------------------
# CRITICAL STABILITY CONFIGURATION
# -----------------------------------------------------------------------------
# Set these BEFORE importing any paddle modules to prevent DLL crashes on Windows
os.environ['KMP_DUPLICATE_LIB_OK'] = 'True'
os.environ['FLAGS_use_onednn'] = '0'
os.environ['FLAGS_enable_pir_api'] = '0'
os.environ['FLAGS_pir_api'] = '0'
os.environ['FLAGS_enable_executor_unidir'] = '0'
os.environ['FLAGS_new_executor_serial_run'] = '1'
os.environ['TF_ENABLE_ONEDNN_OPTS'] = '0'
os.environ['FLAGS_download_model_from_hub'] = '1'

# Clean sys.path to prevent module shadowing
try:
    script_dir = os.path.dirname(os.path.abspath(__file__))
    sys.path = [p for p in sys.path if p and os.path.abspath(p) != script_dir]
except:
    pass

import json
import warnings
import logging

# Suppress warnings
warnings.filterwarnings("ignore")
logging.disable(logging.CRITICAL)

try:
    from paddleocr import PaddleOCR
except Exception as e:
    # Print minimal JSON error for Node.js
    print(json.dumps({"success": False, "error": str(e)}))
    sys.exit(1)

def main():
    import argparse
    parser = argparse.ArgumentParser()
    parser.add_argument('input_file')
    parser.add_argument('--type', default='OTHER')
    args = parser.parse_args()

    try:
        # Initialize with bare minimum
        ocr = PaddleOCR(lang='en', use_angle_cls=True)
        
        # Check if input is PDF
        if args.input_file.lower().endswith('.pdf'):
            try:
                import fitz
                from PIL import Image
                import numpy as np
                
                doc = fitz.open(args.input_file)
                all_text = []
                
                for i in range(len(doc)):
                    page = doc.load_page(i)
                    pix = page.get_pixmap(matrix=fitz.Matrix(2, 2))
                    img = Image.frombytes("RGB", [pix.width, pix.height], pix.samples)
                    img_np = np.array(img)
                    
                    # Process image
                    # Note: ocr.ocr() takes numpy array or path
                    result = ocr.ocr(img_np, cls=True)
                    
                    if result and result[0]:
                        page_text = "\n".join([line[1][0] for line in result[0] if line])
                        all_text.append(page_text)
                        
                text = "\n".join(all_text)
                print(json.dumps({
                    "success": True, 
                    "extractedText": text,
                    "extractedFields": [] 
                }))
                return

            except Exception as e:
                # If manual PDF processing fails, report it
                print(json.dumps({"success": False, "error": f"PDF processing failed: {str(e)}"}))
                return

        # Process Image
        result = ocr.ocr(args.input_file, cls=True)
        
        text = ""
        if result and result[0]:
            text = "\n".join([line[1][0] for line in result[0] if line])
            
        print(json.dumps({
            "success": True, 
            "extractedText": text,
            "extractedFields": [] 
        }))
        
    except Exception as e:
        # Try again without cls=True if it failed
        try:
             # Process Image without cls
            result = ocr.ocr(args.input_file)
            
            text = ""
            if result and result[0]:
                text = "\n".join([line[1][0] for line in result[0] if line])
                
            print(json.dumps({
                "success": True, 
                "extractedText": text,
                "extractedFields": [] 
            }))
        except Exception as e2:
            print(json.dumps({"success": False, "error": f"OCR failed: {str(e)} | Retry failed: {str(e2)}"}))
            sys.exit(1)

if __name__ == "__main__":
    main()

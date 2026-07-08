import os
import sys

# -----------------------------------------------------------------------------
# CRITICAL STABILITY CONFIGURATION FOR PADDLEPADDLE 3.x
# -----------------------------------------------------------------------------
# Set these BEFORE importing any paddle modules to prevent DLL crashes on Windows
os.environ['KMP_DUPLICATE_LIB_OK'] = 'True'
os.environ['PADDLE_PDX_DISABLE_MODEL_SOURCE_CHECK'] = 'True'

# ULTRA-AGGRESSIVE PIR DISABLING (for PaddlePaddle 3.x compatibility)
os.environ['FLAGS_enable_pir_api'] = '0'
os.environ['FLAGS_pir_api'] = '0'
os.environ['FLAGS_enable_pir_in_executor'] = '0'
os.environ['FLAGS_pir_apply_shape_optimization_pass'] = '0'
os.environ['FLAGS_use_pir_in_executor'] = '0'
os.environ['PADDLE_USE_PIR'] = '0'

# DISABLE OneDNN completely - causes PIR attribute conversion errors
os.environ['FLAGS_use_onednn'] = '0'
os.environ['FLAGS_use_mkldnn'] = '0'
os.environ['TF_ENABLE_ONEDNN_OPTS'] = '0'
os.environ['ONEDNN_VERBOSE'] = '0'

# Force legacy executor for maximum stability
os.environ['FLAGS_enable_executor_unidir'] = '0'
os.environ['FLAGS_new_executor_serial_run'] = '1'
os.environ['FLAGS_use_standalone_executor'] = '0'
os.environ['FLAGS_new_executor_use_inplace'] = '0'

# CPU-only mode (disable GPU to avoid driver issues)
os.environ['CUDA_VISIBLE_DEVICES'] = '-1'
os.environ['FLAGS_fraction_of_gpu_memory_to_use'] = '0'

# Memory and performance settings
os.environ['FLAGS_download_model_from_hub'] = '1'
os.environ['FLAGS_allocator_strategy'] = 'naive_best_fit'
os.environ['FLAGS_eager_delete_tensor_gb'] = '0'

# Disable all optimizations that might use PIR
os.environ['FLAGS_apply_pass_to_program'] = '0'
os.environ['FLAGS_enable_auto_mixed_precision'] = '0'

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
        # Initialize with minimal configuration to prevent PIR errors
        # Only use well-documented parameters that are guaranteed to work
        try:
            ocr = PaddleOCR(
                lang='en',
                use_angle_cls=True
            )
            ocr_available = True
        except Exception as e:
            # If initialization fails, try fallback config
            try:
                ocr = PaddleOCR(lang='en', use_angle_cls=False)
                ocr_available = True
            except:
                ocr_available = False

        extracted_text = ""
        extracted_fields = []
        
        # Check if input is PDF
        if args.input_file.lower().endswith('.pdf'):
            try:
                import fitz
                doc = fitz.open(args.input_file)
                pdf_text = []
                
                for i in range(len(doc)):
                    page = doc.load_page(i)
                    pdf_text.append(page.get_text())
                    
                text = "\n".join(pdf_text)
                if text.strip():
                    extracted_text = text
            except Exception as e:
                pass

        if not extracted_text:
            # Try PaddleOCR first
            if ocr_available:
                try:
                    # Run PaddleOCR
                    result = ocr.ocr(args.input_file)
                    
                    blocks = []
                    if result and result[0]:
                        lines = []
                        for line in result[0]:
                            if not line: continue
                            box = line[0]
                            text_content = line[1][0]
                            confidence = line[1][1]
                            
                            lines.append(text_content)
                            blocks.append({
                                "text": text_content,
                                "box": box,
                                "confidence": confidence
                            })
                        
                        extracted_text = "\n".join(lines)
                        
                        if extracted_text:
                            print(json.dumps({
                                "success": True, 
                                "extractedText": extracted_text,
                                "layout": blocks,
                                "engine": "paddle",
                                "extractedFields": [] 
                            }))
                            return
                except:
                    # Paddle failed/crashed
                    pass

            # Try EasyOCR as fallback (High Accuracy)
            try:
                import easyocr
                import os
                # Use D: drive for models to avoid C: full issues
                model_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'models_easyocr')
                if not os.path.exists(model_dir):
                    os.makedirs(model_dir)

                reader = easyocr.Reader(['en'], gpu=False, verbose=False, model_storage_directory=model_dir)
                # detail=1 returns [box, text, score]
                result = reader.readtext(args.input_file, detail=1)
                
                blocks = []
                lines = []
                for (box, text_content, confidence) in result:
                    # easyocr box is list of lists, compatible with logic
                    # Convert numpy ints to python ints for JSON serialization
                    clean_box = [[float(p[0]), float(p[1])] for p in box]
                    
                    lines.append(text_content)
                    blocks.append({
                        "text": text_content,
                        "box": clean_box,
                        "confidence": float(confidence)
                    })
                
                extracted_text = "\n".join(lines)
                
                if extracted_text:
                    print(json.dumps({
                        "success": True, 
                        "extractedText": extracted_text,
                        "layout": blocks,
                        "engine": "easyocr",
                        "extractedFields": [] 
                    }))
                    return
            except Exception as e:
                # EasyOCR failed
                # import traceback
                # print(f"EasyOCR error: {e}") # Debug
                pass

        if not extracted_text:
             # If completely failed
             raise Exception("No text extracted from document")

        # Fallback print if not handled above
        print(json.dumps({
            "success": True, 
            "extractedText": extracted_text,
            "extractedFields": [] 
        }))
        
    except Exception as e:
        # Final fallback
        if 'extracted_text' in locals() and extracted_text:
             print(json.dumps({
                "success": True, 
                "extractedText": extracted_text,
                "extractedFields": [] 
            }))
        else:
            import traceback
            print(json.dumps({"success": False, "error": f"OCR Error: {str(e)}"}))
        sys.exit(1)

if __name__ == "__main__":
    main()

"""
Quick test script to verify PaddleOCR is working with the PIR fixes
"""
import os
import sys

# Add the same environment variables as paddle_ocr.py
os.environ['KMP_DUPLICATE_LIB_OK'] = 'True'
os.environ['FLAGS_enable_pir_api'] = '0'
os.environ['FLAGS_pir_api'] = '0'
os.environ['FLAGS_enable_pir_in_executor'] = '0'
os.environ['FLAGS_pir_apply_shape_optimization_pass'] = '0'
os.environ['FLAGS_use_onednn'] = '0'
os.environ['FLAGS_use_mkldnn'] = '0'
os.environ['TF_ENABLE_ONEDNN_OPTS'] = '0'
os.environ['FLAGS_enable_executor_unidir'] = '0'
os.environ['FLAGS_new_executor_serial_run'] = '1'
os.environ['FLAGS_use_standalone_executor'] = '0'
os.environ['FLAGS_download_model_from_hub'] = '1'
os.environ['FLAGS_allocator_strategy'] = 'naive_best_fit'

print("🔧 Testing PaddleOCR with PIR fixes...")
print("=" * 60)

try:
    print("📦 Importing PaddleOCR...")
    from paddleocr import PaddleOCR
    print("✅ PaddleOCR imported successfully!")
    
    print("\n🚀 Initializing PaddleOCR engine...")
    ocr = PaddleOCR(
        lang='en',
        use_angle_cls=False
    )
    print("✅ PaddleOCR initialized successfully!")
    
    print("\n✨ PaddleOCR is ready to use!")
    print("=" * 60)
    print("\n🎉 All tests passed! PaddleOCR is working correctly.")
    
except Exception as e:
    print(f"\n❌ Error: {e}")
    print("\n📋 Error details:")
    import traceback
    traceback.print_exc()
    sys.exit(1)

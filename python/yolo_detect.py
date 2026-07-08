#!/usr/bin/env python3
"""
YOLOv8 Object Detection Script for Product Catalog
State-of-the-art object detection for e-commerce products
"""

import sys
import json
import argparse
from pathlib import Path

try:
    from ultralytics import YOLO
    import cv2
    import numpy as np
    import torch
    from transformers import CLIPProcessor, CLIPModel
    from PIL import Image
except ImportError as e:
    print(json.dumps({"error": f"Missing dependency: {str(e)}"}), file=sys.stderr)
    sys.exit(1)


class ProductDetector:
    def __init__(self, model_path='yolov8n.pt', conf_threshold=0.25, iou_threshold=0.45):
        """
        Initialize YOLOv8 detector and CLIP validator
        """
        self.device = "cuda" if torch.cuda.is_available() else "cpu"
        try:
            self.model = YOLO(model_path)
            # Load CLIP for consistency validation using Transformers
            print(f"DEBUG: Loading CLIP (openai/clip-vit-base-patch32)...", file=sys.stderr)
            self.clip_model = CLIPModel.from_pretrained("openai/clip-vit-base-patch32").to(self.device)
            self.clip_processor = CLIPProcessor.from_pretrained("openai/clip-vit-base-patch32")
            
            self.conf_threshold = conf_threshold
            self.iou_threshold = iou_threshold
        except Exception as e:
            print(f"Warning: Model initialization issue: {e}", file=sys.stderr)
            self.model = YOLO('yolov8n.pt')
            self.conf_threshold = conf_threshold
            self.iou_threshold = iou_threshold

    def validate_consistency(self, image_path, text_description):
        """
        Use CLIP to validate image-text consistency
        """
        try:
            image = Image.open(image_path)
            inputs = self.clip_processor(text=[text_description], images=image, return_tensors="pt", padding=True)
            inputs = {k: v.to(self.device) for k, v in inputs.items()}

            with torch.no_grad():
                outputs = self.clip_model(**inputs)
                # logits_per_image is the similarity score
                logits_per_image = outputs.logits_per_image 
                probs = logits_per_image.softmax(dim=1) 
                
                # We want the raw similarity or probability. 
                # CLIP logits are scaled, often we just use the raw score or normalized.
                # Here let's use the logit value directly or probability if comparing classes.
                # Since we have only 1 text, softmax is always 1.0. 
                # So we use the raw logit divided by 100 as a rough score 0-1, or rely on cosine sim manually.
                
                # Let's calculate cosine similarity manually for better control
                image_embeds = outputs.image_embeds
                text_embeds = outputs.text_embeds
                
                # Normalize
                image_embeds = image_embeds / image_embeds.norm(p=2, dim=-1, keepdim=True)
                text_embeds = text_embeds / text_embeds.norm(p=2, dim=-1, keepdim=True)
                
                # Cosine similarity
                similarity = (image_embeds @ text_embeds.t()).item()
                
            return {
                "consistency_score": round(similarity, 4),
                "is_consistent": similarity > 0.22, 
                "status": "match" if similarity > 0.22 else "mismatch"
            }
        except Exception as e:
            return {"error": f"CLIP validation failed: {str(e)}"}
    
    def detect_products(self, image_path, max_det=50):
        """
        Detect products in image
        
        Returns:
            List of detections with class, confidence, and bbox
        """
        try:
            # Run inference
            results = self.model.predict(
                source=image_path,
                conf=self.conf_threshold,
                iou=self.iou_threshold,
                max_det=max_det,
                verbose=False
            )
            
            detections = []
            
            # Process results
            for result in results:
                boxes = result.boxes
                
                for box in boxes:
                    # Get box coordinates
                    x1, y1, x2, y2 = box.xyxy[0].tolist()
                    
                    # Get class and confidence
                    cls = int(box.cls[0])
                    conf = float(box.conf[0])
                    
                    # Get class name
                    class_name = self.model.names[cls]
                    
                    detections.append({
                        "class": class_name,
                        "confidence": conf,
                        "bbox": [
                            float(x1),
                            float(y1),
                            float(x2 - x1),  # width
                            float(y2 - y1)   # height
                        ]
                    })
            
            return detections
            
        except Exception as e:
            raise Exception(f"Detection failed: {str(e)}")
    
    def detect_with_segmentation(self, image_path):
        """
        Detect products with instance segmentation
        (Requires YOLOv8-seg model)
        """
        # This would use YOLOv8-seg for pixel-level segmentation
        # Useful for extracting product masks
        return self.detect_products(image_path)
    
    def track_products(self, video_path):
        """
        Track products across video frames
        (Useful for product demonstrations)
        """
        # This would use YOLOv8 tracking capabilities
        pass


class CustomProductDetector(ProductDetector):
    """
    Custom detector for specific product categories
    Can be trained on custom datasets
    """
    
    def __init__(self, custom_model_path, conf_threshold=0.25, iou_threshold=0.45):
        """
        Initialize with custom-trained model
        """
        super().__init__(custom_model_path, conf_threshold, iou_threshold)
    
    def detect_specific_products(self, image_path, product_categories):
        """
        Detect only specific product categories
        """
        all_detections = self.detect_products(image_path)
        
        # Filter by categories
        filtered = [
            det for det in all_detections 
            if det['class'] in product_categories
        ]
        
        return filtered


def main():
    parser = argparse.ArgumentParser(description='YOLOv8 Product Detection')
    parser.add_argument('image_path', help='Path to image file')
    parser.add_argument('--model', default='yolov8n.pt', help='Path to YOLOv8 model')
    parser.add_argument('--conf', type=float, default=0.25, help='Confidence threshold')
    parser.add_argument('--iou', type=float, default=0.45, help='IoU threshold')
    parser.add_argument('--max-det', type=int, default=50, help='Maximum detections')
    parser.add_argument('--save-viz', action='store_true', help='Save visualization')
    
    args = parser.parse_args()
    
    try:
        # Initialize detector
        detector = ProductDetector(
            model_path=args.model,
            conf_threshold=args.conf,
            iou_threshold=args.iou
        )
        
        # Detect products
        detections = detector.detect_products(args.image_path, max_det=args.max_det)
        
        # Output results as JSON (one per line)
        for detection in detections:
            print(json.dumps(detection))
        
        # Optionally save visualization
        if args.save_viz:
            results = detector.model.predict(
                source=args.image_path,
                conf=args.conf,
                iou=args.iou,
                save=True
            )
            print(f"Visualization saved to: runs/detect/predict", file=sys.stderr)
        
        return 0
        
    except Exception as e:
        print(json.dumps({"error": str(e)}), file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())

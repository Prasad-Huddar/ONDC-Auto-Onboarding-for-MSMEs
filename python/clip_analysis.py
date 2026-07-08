#!/usr/bin/env python3
"""
Fast Image Analysis - Optimized for Speed
Uses CLIP with caching and optimized inference
"""

import sys
import json
import argparse
import warnings
from pathlib import Path

warnings.filterwarnings("ignore")

# Global model cache
_CLIP_MODEL = None
_CLIP_PROCESSOR = None

def get_clip_model():
    """Get or create cached CLIP model"""
    global _CLIP_MODEL, _CLIP_PROCESSOR
    
    if _CLIP_MODEL is None:
        try:
            from PIL import Image
            import torch
            from transformers import CLIPProcessor, CLIPModel
            
            model_name = "openai/clip-vit-base-patch32"
            
            print(f"Loading CLIP model...", file=sys.stderr)
            
            device = "cuda" if torch.cuda.is_available() else "cpu"
            
            _CLIP_MODEL = CLIPModel.from_pretrained(model_name).to(device)
            _CLIP_PROCESSOR = CLIPProcessor.from_pretrained(model_name)
            
            # Set to eval mode for faster inference
            _CLIP_MODEL.eval()
            
            print(f"CLIP ready on {device}!", file=sys.stderr)
            
        except Exception as e:
            print(f"CLIP loading failed: {e}", file=sys.stderr)
            return None, None
    
    return _CLIP_MODEL, _CLIP_PROCESSOR

def analyze_image_fast(image_path, text_description, candidate_labels=None):
    """Fast image-text analysis"""
    
    try:
        from PIL import Image
        import torch
        
        model, processor = get_clip_model()
        
        if model is None:
            return {
                "error": "CLIP model not available",
                "similarity": 0.5,
                "confidence": 0.5,
                "classifications": []
            }
        
        # Load image
        image = Image.open(image_path).convert("RGB")
        
        # Resize for speed
        max_size = 512
        if image.width > max_size or image.height > max_size:
            image.thumbnail((max_size, max_size), Image.Resampling.LANCZOS)
        
        device = "cuda" if torch.cuda.is_available() else "cpu"
        
        # Calculate similarity
        inputs = processor(
            text=[text_description],
            images=image,
            return_tensors="pt",
            padding=True
        ).to(device)
        
        with torch.no_grad():
            outputs = model(**inputs)
            
            image_features = outputs.image_embeds
            text_features = outputs.text_embeds
            
            # Normalize
            image_features = image_features / image_features.norm(dim=-1, keepdim=True)
            text_features = text_features / text_features.norm(dim=-1, keepdim=True)
            
            # Similarity
            similarity = (image_features @ text_features.T).item()
        
        # Classifications
        classifications = []
        if candidate_labels:
            text_prompts = [f"a photo of {label}" for label in candidate_labels[:10]]  # Limit for speed
            
            inputs = processor(
                text=text_prompts,
                images=image,
                return_tensors="pt",
                padding=True
            ).to(device)
            
            with torch.no_grad():
                outputs = model(**inputs)
                logits = outputs.logits_per_image
                probs = logits.softmax(dim=1).cpu().numpy()[0]
            
            classifications = [
                {"label": label, "score": float(prob)}
                for label, prob in zip(candidate_labels[:10], probs)
            ]
            classifications.sort(key=lambda x: x["score"], reverse=True)
        
        return {
            "similarity": float(similarity),
            "confidence": float(similarity),
            "classifications": classifications,
            "image_quality": 0.8,
            "width": image.width,
            "height": image.height
        }
        
    except Exception as e:
        return {
            "error": str(e),
            "similarity": 0.5,
            "confidence": 0.5,
            "classifications": []
        }

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--image", required=True)
    parser.add_argument("--text", required=True)
    parser.add_argument("--labels", help="Comma-separated labels")
    
    args = parser.parse_args()
    
    labels = None
    if args.labels:
        labels = [l.strip() for l in args.labels.split(",")]
    
    result = analyze_image_fast(args.image, args.text, labels)
    print(json.dumps(result, indent=2))

if __name__ == "__main__":
    try:
        main()
    except Exception as e:
        print(json.dumps({"error": str(e)}), file=sys.stderr)
        sys.exit(1)

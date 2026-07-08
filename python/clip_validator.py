#!/usr/bin/env python3
"""
CLIP Image Validator Service
Validates image-text consistency and image quality using OpenAI CLIP
"""

import sys
import json
import argparse
from pathlib import Path
from typing import Dict, List, Tuple, Optional

try:
    import torch
    import clip
    from PIL import Image
    import cv2
    import numpy as np
except ImportError as e:
    print(json.dumps({"error": f"Missing dependency: {str(e)}"}), file=sys.stderr)
    sys.exit(1)


class CLIPValidator:
    """
    CLIP-based image validation and consistency checking
    """
    
    def __init__(self, model_name="ViT-B/32", device=None):
        """
        Initialize CLIP model
        
        Args:
            model_name: CLIP model variant (ViT-B/32, ViT-B/16, ViT-L/14)
            device: Device to use (cuda/cpu)
        """
        self.device = device or ("cuda" if torch.cuda.is_available() else "cpu")
        
        try:
            print(f"Loading CLIP model: {model_name}...", file=sys.stderr)
            self.model, self.preprocess = clip.load(model_name, device=self.device)
            self.model_name = model_name
            print(f"CLIP model loaded on {self.device}", file=sys.stderr)
        except Exception as e:
            print(f"Error loading CLIP: {e}", file=sys.stderr)
            raise
        
        # Quality thresholds
        self.consistency_threshold = 0.22  # Empirical threshold for CLIP ViT-B/32
        self.quality_threshold = 0.5
        self.min_resolution = (300, 300)
        self.blur_threshold = 100  # Laplacian variance threshold
    
    def validate_image_text_consistency(self, image_path: str, text_description: str) -> Dict:
        """
        Validate consistency between image and text description
        
        Args:
            image_path: Path to image file
            text_description: Product description text
        
        Returns:
            Dictionary with consistency score and validation result
        """
        try:
            # Load and preprocess image
            image = Image.open(image_path).convert('RGB')
            image_input = self.preprocess(image).unsqueeze(0).to(self.device)
            
            # Tokenize text (CLIP has 77 token limit)
            text_input = clip.tokenize([text_description[:77]]).to(self.device)
            
            # Compute features
            with torch.no_grad():
                image_features = self.model.encode_image(image_input)
                text_features = self.model.encode_text(text_input)
                
                # Normalize features
                image_features /= image_features.norm(dim=-1, keepdim=True)
                text_features /= text_features.norm(dim=-1, keepdim=True)
                
                # Calculate cosine similarity
                similarity = (image_features @ text_features.T).item()
            
            is_consistent = similarity > self.consistency_threshold
            
            return {
                "consistency_score": round(similarity, 4),
                "is_consistent": is_consistent,
                "status": "match" if is_consistent else "mismatch",
                "threshold": self.consistency_threshold,
                "message": self._get_consistency_message(similarity)
            }
            
        except Exception as e:
            return {
                "error": f"Consistency validation failed: {str(e)}",
                "is_consistent": False,
                "status": "error"
            }
    
    def check_image_quality(self, image_path: str) -> Dict:
        """
        Check image quality (resolution, blur, etc.)
        
        Args:
            image_path: Path to image file
        
        Returns:
            Dictionary with quality metrics
        """
        try:
            # Load image
            image = cv2.imread(str(image_path))
            if image is None:
                return {
                    "error": "Failed to load image",
                    "is_high_quality": False,
                    "status": "error"
                }
            
            # Check resolution
            height, width = image.shape[:2]
            resolution_ok = width >= self.min_resolution[0] and height >= self.min_resolution[1]
            
            # Check blur (using Laplacian variance)
            gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
            laplacian_var = cv2.Laplacian(gray, cv2.CV_64F).var()
            blur_ok = laplacian_var > self.blur_threshold
            
            # Check brightness
            brightness = np.mean(gray)
            brightness_ok = 30 < brightness < 225  # Not too dark or too bright
            
            # Check contrast
            contrast = np.std(gray)
            contrast_ok = contrast > 20  # Sufficient contrast
            
            # Overall quality score (0-1)
            quality_score = (
                (0.3 if resolution_ok else 0) +
                (0.3 if blur_ok else 0) +
                (0.2 if brightness_ok else 0) +
                (0.2 if contrast_ok else 0)
            )
            
            is_high_quality = quality_score > self.quality_threshold
            
            issues = []
            if not resolution_ok:
                issues.append(f"Low resolution ({width}x{height}, minimum {self.min_resolution[0]}x{self.min_resolution[1]})")
            if not blur_ok:
                issues.append(f"Image is blurry (variance: {laplacian_var:.2f})")
            if not brightness_ok:
                issues.append(f"Poor brightness (value: {brightness:.2f})")
            if not contrast_ok:
                issues.append(f"Low contrast (value: {contrast:.2f})")
            
            return {
                "quality_score": round(quality_score, 4),
                "is_high_quality": is_high_quality,
                "resolution": {"width": width, "height": height},
                "blur_score": round(float(laplacian_var), 2),
                "brightness": round(float(brightness), 2),
                "contrast": round(float(contrast), 2),
                "checks": {
                    "resolution": resolution_ok,
                    "blur": blur_ok,
                    "brightness": brightness_ok,
                    "contrast": contrast_ok
                },
                "issues": issues,
                "status": "approved" if is_high_quality else "rejected"
            }
            
        except Exception as e:
            return {
                "error": f"Quality check failed: {str(e)}",
                "is_high_quality": False,
                "status": "error"
            }
    
    def classify_product(self, image_path: str, candidate_labels: List[str]) -> Dict:
        """
        Classify product image using zero-shot classification
        
        Args:
            image_path: Path to image file
            candidate_labels: List of possible product categories
        
        Returns:
            Dictionary with classification results
        """
        try:
            # Load and preprocess image
            image = Image.open(image_path).convert('RGB')
            image_input = self.preprocess(image).unsqueeze(0).to(self.device)
            
            # Tokenize labels
            text_inputs = clip.tokenize(candidate_labels).to(self.device)
            
            # Compute features
            with torch.no_grad():
                image_features = self.model.encode_image(image_input)
                text_features = self.model.encode_text(text_inputs)
                
                # Normalize
                image_features /= image_features.norm(dim=-1, keepdim=True)
                text_features /= text_features.norm(dim=-1, keepdim=True)
                
                # Calculate similarities
                similarities = (image_features @ text_features.T).squeeze(0)
                
                # Convert to probabilities
                probs = similarities.softmax(dim=0)
            
            # Get results
            results = []
            for i, label in enumerate(candidate_labels):
                results.append({
                    "label": label,
                    "score": round(float(probs[i]), 4),
                    "similarity": round(float(similarities[i]), 4)
                })
            
            # Sort by score
            results.sort(key=lambda x: x['score'], reverse=True)
            
            return {
                "predictions": results,
                "top_prediction": results[0],
                "status": "success"
            }
            
        except Exception as e:
            return {
                "error": f"Classification failed: {str(e)}",
                "status": "error"
            }
    
    def validate_product_image(self, image_path: str, text_description: str, 
                               candidate_labels: Optional[List[str]] = None) -> Dict:
        """
        Complete validation: quality + consistency + classification
        
        Args:
            image_path: Path to image file
            text_description: Product description
            candidate_labels: Optional list of categories for classification
        
        Returns:
            Complete validation result
        """
        # Check quality
        quality_result = self.check_image_quality(image_path)
        
        # Check consistency
        consistency_result = self.validate_image_text_consistency(image_path, text_description)
        
        # Classify if labels provided
        classification_result = None
        if candidate_labels:
            classification_result = self.classify_product(image_path, candidate_labels)
        
        # Determine overall status
        is_approved = (
            quality_result.get('is_high_quality', False) and
            consistency_result.get('is_consistent', False)
        )
        
        flags = []
        if not quality_result.get('is_high_quality', False):
            flags.append("low_quality")
        if not consistency_result.get('is_consistent', False):
            flags.append("inconsistent")
        
        return {
            "image_path": image_path,
            "text_description": text_description,
            "quality": quality_result,
            "consistency": consistency_result,
            "classification": classification_result,
            "is_approved": is_approved,
            "flags": flags,
            "status": "approved" if is_approved else "rejected",
            "rejection_reasons": quality_result.get('issues', []) + 
                                ([consistency_result.get('message', '')] if not consistency_result.get('is_consistent', False) else [])
        }
    
    def batch_validate(self, image_paths: List[str], text_descriptions: List[str],
                       candidate_labels: Optional[List[str]] = None) -> List[Dict]:
        """
        Validate multiple images
        
        Args:
            image_paths: List of image paths
            text_descriptions: List of text descriptions (same length as image_paths)
            candidate_labels: Optional list of categories
        
        Returns:
            List of validation results
        """
        results = []
        
        for i, (image_path, text_desc) in enumerate(zip(image_paths, text_descriptions)):
            print(f"Validating image {i+1}/{len(image_paths)}...", file=sys.stderr)
            result = self.validate_product_image(image_path, text_desc, candidate_labels)
            results.append(result)
        
        return results
    
    def _get_consistency_message(self, score: float) -> str:
        """Get human-readable message for consistency score"""
        if score > 0.35:
            return "Excellent match between image and description"
        elif score > 0.25:
            return "Good match between image and description"
        elif score > 0.22:
            return "Acceptable match between image and description"
        else:
            return "Image does not match description - possible mismatch"


def main():
    parser = argparse.ArgumentParser(description='CLIP Image Validator')
    parser.add_argument('--image', help='Path to image file')
    parser.add_argument('--text', help='Product description text')
    parser.add_argument('--input-file', help='JSON file with validation data')
    parser.add_argument('--model', default='ViT-B/32', help='CLIP model variant')
    parser.add_argument('--labels', nargs='+', help='Candidate labels for classification')
    parser.add_argument('--test', action='store_true', help='Run test')
    
    args = parser.parse_args()
    
    try:
        # Initialize validator
        validator = CLIPValidator(model_name=args.model)
        
        if args.test:
            print("CLIP validator test mode - skipping actual validation", file=sys.stderr)
            print(json.dumps({
                "status": "test_mode",
                "message": "CLIP validator initialized successfully",
                "model": args.model
            }))
            return 0
        
        if args.image and args.text:
            # Validate single image
            result = validator.validate_product_image(
                args.image,
                args.text,
                candidate_labels=args.labels
            )
            print(json.dumps(result, indent=2))
            return 0
        
        if args.input_file:
            # Batch validation
            with open(args.input_file, 'r') as f:
                data = json.load(f)
            
            image_paths = data.get('images', [])
            text_descriptions = data.get('descriptions', [])
            labels = data.get('labels', args.labels)
            
            results = validator.batch_validate(image_paths, text_descriptions, labels)
            print(json.dumps(results, indent=2))
            return 0
        
        print("Error: Please provide --image and --text, --input-file, or --test", file=sys.stderr)
        return 1
        
    except Exception as e:
        print(json.dumps({"error": str(e)}), file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())

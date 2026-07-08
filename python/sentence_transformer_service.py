#!/usr/bin/env python3
"""
Sentence-Transformers Taxonomy Mapping Service
Maps products to ONDC-compliant taxonomy categories using semantic similarity
"""

import sys
import json
import argparse
from pathlib import Path
from typing import Dict, List, Tuple, Optional

try:
    from sentence_transformers import SentenceTransformer, util
    import numpy as np
    import torch
except ImportError as e:
    print(json.dumps({"error": f"Missing dependency: {str(e)}"}), file=sys.stderr)
    sys.exit(1)


# ONDC Taxonomy Categories with descriptions
ONDC_TAXONOMY = {
    "Electronics & Appliances": {
        "code": "nic2004:26401",
        "description": "Electronic devices, computers, laptops, phones, tablets, cameras, TVs, appliances, gadgets",
        "keywords": ["laptop", "computer", "phone", "mobile", "tablet", "camera", "tv", "electronics", "appliance", "gadget", "device", "charger", "headphones", "speaker"]
    },
    "Fashion & Lifestyle": {
        "code": "nic2004:14101",
        "description": "Clothing, apparel, shoes, accessories, watches, bags, fashion items, lifestyle products",
        "keywords": ["shirt", "pants", "dress", "shoes", "watch", "bag", "clothes", "fashion", "apparel", "wear", "accessory", "jewelry", "belt", "wallet"]
    },
    "Food & Beverages": {
        "code": "nic2004:55201",
        "description": "Food items, snacks, beverages, drinks, groceries, packaged food, fresh food",
        "keywords": ["food", "burger", "pizza", "snack", "drink", "beverage", "grocery", "meal", "rice", "bread", "milk", "juice", "coffee", "tea"]
    },
    "Health & Personal Care": {
        "code": "nic2004:20221",
        "description": "Healthcare products, medicines, supplements, personal care, beauty, hygiene products",
        "keywords": ["medicine", "health", "care", "beauty", "cream", "lotion", "shampoo", "soap", "vitamin", "supplement", "hygiene", "sanitizer"]
    },
    "Home & Garden": {
        "code": "nic2004:46411",
        "description": "Furniture, home decor, kitchen items, garden tools, household products",
        "keywords": ["furniture", "table", "chair", "lamp", "decor", "home", "kitchen", "garden", "utensil", "pot", "pan", "plate", "curtain"]
    },
    "Sports & Fitness": {
        "code": "nic2004:32301",
        "description": "Sports equipment, fitness gear, athletic products, gym equipment, outdoor sports",
        "keywords": ["bat", "ball", "sports", "fitness", "gym", "cricket", "football", "tennis", "badminton", "exercise", "yoga", "running"]
    },
    "Automotive": {
        "code": "nic2004:29301",
        "description": "Vehicle parts, automotive accessories, car care products, bike accessories",
        "keywords": ["car", "bike", "vehicle", "automotive", "tire", "oil", "battery", "helmet", "motorcycle", "scooter"]
    },
    "Books & Media": {
        "code": "nic2004:58111",
        "description": "Books, magazines, educational materials, media content, stationery",
        "keywords": ["book", "novel", "magazine", "media", "stationery", "pen", "pencil", "notebook", "paper", "reading"]
    },
    "Toys & Games": {
        "code": "nic2004:32401",
        "description": "Toys, games, puzzles, children's products, entertainment items",
        "keywords": ["toy", "game", "puzzle", "doll", "lego", "play", "kid", "child", "entertainment"]
    },
    "Office & Business": {
        "code": "nic2004:52110",
        "description": "Office supplies, business equipment, stationery, professional products",
        "keywords": ["office", "business", "file", "folder", "desk", "printer", "scanner", "professional"]
    },
    "Pet Supplies": {
        "code": "nic2004:47990",
        "description": "Pet food, pet care products, pet accessories, animal supplies",
        "keywords": ["pet", "dog", "cat", "animal", "food", "toy", "leash", "collar"]
    },
    "General": {
        "code": "nic2004:52110",
        "description": "General retail products, miscellaneous items, other categories",
        "keywords": ["general", "retail", "product", "item", "miscellaneous", "other"]
    }
}


class TaxonomyMapper:
    """
    Maps products to ONDC taxonomy categories using Sentence-Transformers
    """
    
    def __init__(self, model_name='all-MiniLM-L6-v2', use_gpu=True):
        """
        Initialize Sentence-Transformer model
        
        Args:
            model_name: HuggingFace model name for sentence embeddings
            use_gpu: Use GPU if available
        """
        self.device = "cuda" if (use_gpu and torch.cuda.is_available()) else "cpu"
        
        try:
            print(f"Loading Sentence-Transformer: {model_name}...", file=sys.stderr)
            self.model = SentenceTransformer(model_name, device=self.device)
            print(f"Model loaded on {self.device}", file=sys.stderr)
        except Exception as e:
            print(f"Error loading model: {e}", file=sys.stderr)
            raise
        
        # Pre-compute category embeddings
        self._precompute_category_embeddings()
    
    def _precompute_category_embeddings(self):
        """Pre-compute embeddings for all taxonomy categories"""
        self.categories = list(ONDC_TAXONOMY.keys())
        self.category_texts = []
        
        for category, info in ONDC_TAXONOMY.items():
            # Combine category name, description, and keywords for better matching
            text = f"{category}. {info['description']}. {' '.join(info['keywords'])}"
            self.category_texts.append(text)
        
        print("Computing category embeddings...", file=sys.stderr)
        self.category_embeddings = self.model.encode(
            self.category_texts,
            convert_to_tensor=True,
            show_progress_bar=False
        )
        print(f"Computed embeddings for {len(self.categories)} categories", file=sys.stderr)
    
    def map_product(self, product_text: str, top_k: int = 3) -> Dict:
        """
        Map a product to ONDC taxonomy category
        
        Args:
            product_text: Product name/description
            top_k: Number of top categories to return
        
        Returns:
            Dictionary with primary category and alternatives
        """
        # Encode product text
        product_embedding = self.model.encode(
            product_text,
            convert_to_tensor=True,
            show_progress_bar=False
        )
        
        # Compute cosine similarities
        similarities = util.cos_sim(product_embedding, self.category_embeddings)[0]
        
        # Get top-k categories
        top_indices = torch.topk(similarities, k=min(top_k, len(self.categories))).indices
        
        results = []
        for idx in top_indices:
            category = self.categories[idx]
            confidence = float(similarities[idx])
            
            results.append({
                "category": category,
                "taxonomy_code": ONDC_TAXONOMY[category]["code"],
                "confidence": round(confidence, 4)
            })
        
        # Primary category is the top match
        primary = results[0]
        alternatives = results[1:] if len(results) > 1 else []
        
        return {
            "product": product_text,
            "primary_category": primary["category"],
            "taxonomy_code": primary["taxonomy_code"],
            "confidence": primary["confidence"],
            "alternatives": alternatives,
            "status": "high_confidence" if primary["confidence"] > 0.5 else "low_confidence"
        }
    
    def batch_map(self, products: List[str], top_k: int = 3) -> List[Dict]:
        """
        Map multiple products to taxonomy categories
        
        Args:
            products: List of product texts
            top_k: Number of top categories per product
        
        Returns:
            List of mapping results
        """
        # Encode all products at once (more efficient)
        print(f"Encoding {len(products)} products...", file=sys.stderr)
        product_embeddings = self.model.encode(
            products,
            convert_to_tensor=True,
            show_progress_bar=True
        )
        
        # Compute similarities for all products
        similarities = util.cos_sim(product_embeddings, self.category_embeddings)
        
        results = []
        for i, product_text in enumerate(products):
            product_similarities = similarities[i]
            
            # Get top-k categories
            top_indices = torch.topk(product_similarities, k=min(top_k, len(self.categories))).indices
            
            product_results = []
            for idx in top_indices:
                category = self.categories[idx]
                confidence = float(product_similarities[idx])
                
                product_results.append({
                    "category": category,
                    "taxonomy_code": ONDC_TAXONOMY[category]["code"],
                    "confidence": round(confidence, 4)
                })
            
            # Primary category is the top match
            primary = product_results[0]
            alternatives = product_results[1:] if len(product_results) > 1 else []
            
            results.append({
                "product": product_text,
                "primary_category": primary["category"],
                "taxonomy_code": primary["taxonomy_code"],
                "confidence": primary["confidence"],
                "alternatives": alternatives,
                "status": "high_confidence" if primary["confidence"] > 0.5 else "low_confidence"
            })
        
        return results
    
    def get_category_info(self, category_name: str) -> Optional[Dict]:
        """Get detailed information about a category"""
        if category_name in ONDC_TAXONOMY:
            return {
                "category": category_name,
                **ONDC_TAXONOMY[category_name]
            }
        return None
    
    def search_similar_categories(self, query: str, top_k: int = 5) -> List[Dict]:
        """
        Search for categories similar to a query
        
        Args:
            query: Search query
            top_k: Number of results
        
        Returns:
            List of similar categories with scores
        """
        query_embedding = self.model.encode(query, convert_to_tensor=True)
        similarities = util.cos_sim(query_embedding, self.category_embeddings)[0]
        
        top_indices = torch.topk(similarities, k=min(top_k, len(self.categories))).indices
        
        results = []
        for idx in top_indices:
            category = self.categories[idx]
            results.append({
                "category": category,
                "taxonomy_code": ONDC_TAXONOMY[category]["code"],
                "similarity": round(float(similarities[idx]), 4),
                "description": ONDC_TAXONOMY[category]["description"]
            })
        
        return results


def main():
    parser = argparse.ArgumentParser(description='Sentence-Transformers Taxonomy Mapper')
    parser.add_argument('--product', help='Product text to map')
    parser.add_argument('--input-file', help='JSON file with products')
    parser.add_argument('--model', default='all-MiniLM-L6-v2', help='Sentence-Transformer model')
    parser.add_argument('--top-k', type=int, default=3, help='Number of top categories')
    parser.add_argument('--test', action='store_true', help='Run test')
    
    args = parser.parse_args()
    
    try:
        # Initialize mapper
        mapper = TaxonomyMapper(model_name=args.model)
        
        if args.test:
            # Run test
            test_products = [
                "HP Silver Laptop - High Performance",
                "Cricket Bat DSC Professional",
                "Veg Paneer Burger",
                "Nike Running Shoes - Black",
                "Samsung Galaxy Phone",
                "Yoga Mat - Premium Quality"
            ]
            
            print("Running test mapping...", file=sys.stderr)
            results = mapper.batch_map(test_products, top_k=args.top_k)
            print(json.dumps(results, indent=2))
            return 0
        
        if args.product:
            # Map single product
            result = mapper.map_product(args.product, top_k=args.top_k)
            print(json.dumps(result, indent=2))
            return 0
        
        if args.input_file:
            # Batch mapping
            with open(args.input_file, 'r') as f:
                data = json.load(f)
            
            products = data.get('products', [])
            results = mapper.batch_map(products, top_k=args.top_k)
            print(json.dumps(results, indent=2))
            return 0
        
        print("Error: Please provide --product, --input-file, or --test", file=sys.stderr)
        return 1
        
    except Exception as e:
        print(json.dumps({"error": str(e)}), file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())

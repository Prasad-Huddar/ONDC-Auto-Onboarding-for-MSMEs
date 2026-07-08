"""
Sentence-Transformers Taxonomy Mapping
Uses Sentence-Transformers for semantic similarity-based product categorization
"""

import argparse
import json
import sys

try:
    from sentence_transformers import SentenceTransformer
    import numpy as np
except ImportError as e:
    print(json.dumps({
        "error": f"Missing required package: {str(e)}",
        "install_command": "pip install sentence-transformers"
    }))
    sys.exit(1)


class TaxonomyMapper:
    def __init__(self, model_name="all-MiniLM-L6-v2"):
        """
        Initialize Sentence-Transformer model
        
        Args:
            model_name: Name of the sentence-transformers model
        """
        print(f"Loading Sentence-Transformer model: {model_name}...", file=sys.stderr)
        self.model = SentenceTransformer(model_name)
        print(f"Model loaded successfully", file=sys.stderr)

    def map_to_taxonomy(self, product_text, category_descriptions, top_k=3):
        """
        Map product to taxonomy categories using semantic similarity
        
        Args:
            product_text: Product description text
            category_descriptions: List of category descriptions with metadata
            top_k: Number of top matches to return
            
        Returns:
            Dictionary with top category matches and scores
        """
        try:
            # Encode product text
            product_embedding = self.model.encode(product_text, convert_to_tensor=False)
            
            # Encode category descriptions
            category_texts = [cat["description"] for cat in category_descriptions]
            category_embeddings = self.model.encode(category_texts, convert_to_tensor=False)
            
            # Calculate cosine similarities
            similarities = self._cosine_similarity(product_embedding, category_embeddings)
            
            # Get top-k matches
            top_indices = np.argsort(similarities)[::-1][:top_k]
            
            matches = []
            for idx in top_indices:
                cat = category_descriptions[idx]
                matches.append({
                    "category": cat["category"],
                    "code": cat["code"],
                    "score": float(similarities[idx]),
                    "subcategories": cat.get("subcategories", [])
                })
            
            return {
                "matches": matches,
                "product_text": product_text[:200]  # Truncate for output
            }
            
        except Exception as e:
            return {
                "error": str(e),
                "matches": []
            }

    def _cosine_similarity(self, vec1, vec2_matrix):
        """
        Calculate cosine similarity between a vector and a matrix of vectors
        
        Args:
            vec1: Single embedding vector
            vec2_matrix: Matrix of embedding vectors
            
        Returns:
            Array of similarity scores
        """
        # Normalize vectors
        vec1_norm = vec1 / np.linalg.norm(vec1)
        vec2_norms = vec2_matrix / np.linalg.norm(vec2_matrix, axis=1, keepdims=True)
        
        # Calculate dot product
        similarities = np.dot(vec2_norms, vec1_norm)
        
        return similarities

    def batch_map(self, products, category_descriptions, top_k=3):
        """
        Map multiple products to taxonomy categories
        
        Args:
            products: List of product texts
            category_descriptions: List of category descriptions
            top_k: Number of top matches per product
            
        Returns:
            List of mapping results
        """
        results = []
        
        for product_text in products:
            result = self.map_to_taxonomy(product_text, category_descriptions, top_k)
            results.append(result)
        
        return results

    def find_best_subcategory(self, product_text, subcategories):
        """
        Find best matching subcategory
        
        Args:
            product_text: Product description
            subcategories: List of subcategory names
            
        Returns:
            Best matching subcategory with score
        """
        if not subcategories:
            return {"subcategory": "Miscellaneous", "score": 0.0}
        
        try:
            # Encode product text
            product_embedding = self.model.encode(product_text, convert_to_tensor=False)
            
            # Encode subcategories
            subcategory_embeddings = self.model.encode(subcategories, convert_to_tensor=False)
            
            # Calculate similarities
            similarities = self._cosine_similarity(product_embedding, subcategory_embeddings)
            
            # Get best match
            best_idx = np.argmax(similarities)
            
            return {
                "subcategory": subcategories[best_idx],
                "score": float(similarities[best_idx])
            }
            
        except Exception as e:
            return {
                "subcategory": subcategories[0] if subcategories else "Miscellaneous",
                "score": 0.0,
                "error": str(e)
            }


def main():
    parser = argparse.ArgumentParser(description="Sentence-Transformers Taxonomy Mapping")
    parser.add_argument("--text", required=True, help="Product text to map")
    parser.add_argument("--categories", required=True, help="JSON string of category descriptions")
    parser.add_argument("--model", default="all-MiniLM-L6-v2", help="Sentence-Transformer model name")
    parser.add_argument("--top-k", type=int, default=3, help="Number of top matches to return")
    
    args = parser.parse_args()
    
    # Parse categories
    try:
        category_descriptions = json.loads(args.categories)
    except json.JSONDecodeError as e:
        print(json.dumps({"error": f"Invalid categories JSON: {str(e)}"}))
        sys.exit(1)
    
    # Initialize mapper
    mapper = TaxonomyMapper(model_name=args.model)
    
    # Map to taxonomy
    result = mapper.map_to_taxonomy(
        args.text,
        category_descriptions,
        top_k=args.top_k
    )
    
    # Output result as JSON
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    try:
        main()
    except Exception as e:
        print(json.dumps({"error": str(e)}), file=sys.stderr)
        sys.exit(1)

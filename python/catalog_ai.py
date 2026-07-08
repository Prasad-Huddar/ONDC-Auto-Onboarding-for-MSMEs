#!/usr/bin/env python3
"""
ONDC Catalog AI Script
- Content Generation (LLaMA-2 / Mistral-7B)
- Taxonomy Mapping (Sentence-Transformers)
"""

import sys
import json
import argparse
import warnings
from pathlib import Path

# Suppress warnings
warnings.filterwarnings("ignore")

try:
    import torch
    from transformers import pipeline, AutoTokenizer
    from sentence_transformers import SentenceTransformer, util
except ImportError as e:
    print(json.dumps({"success": False, "error": f"Missing dependency: {str(e)}"}), file=sys.stderr)
    sys.exit(1)

class ONDCCatalogAI:
    def __init__(self, use_gpu=True):
        self.device = 0 if (use_gpu and torch.cuda.is_available()) else -1
        self.generation_pipeline = None
        self.mapping_model = None
        
        # Load ONDC Taxonomy (Subset for demo, in production this would be full JSON)
        self.taxonomy = [
            {"id": "ret-10", "name": "Grocery", "code": "grocery"},
            {"id": "ret-12", "name": "Fashion", "code": "fashion"},
            {"id": "ret-14", "name": "Electronics", "code": "electronics"},
            {"id": "ret-11", "name": "F&B", "code": "f&b"},
            {"id": "ret-15", "name": "Home & Decor", "code": "home_decor"},
            {"id": "ret-16", "name": "Beauty & Personal Care", "code": "beauty_care"}
        ]

    def load_generation_model(self, model_id="mistralai/Mistral-7B-Instruct-v0.2"):
        """
        Load LLM for content generation
        Note: Using Instruct versions for better attribute extraction
        """
        if self.generation_pipeline is None:
            print(f"DEBUG: Loading generation model {model_id}...", file=sys.stderr)
            try:
                self.generation_pipeline = pipeline(
                    "text-generation",
                    model=model_id,
                    device=self.device,
                    torch_dtype=torch.float16 if self.device != -1 else torch.float32,
                    trust_remote_code=True
                )
            except Exception as e:
                # Fallback to a smaller model if local memory is limited
                print(f"DEBUG: Failed to load {model_id}, falling back to TinyLlama...", file=sys.stderr)
                self.generation_pipeline = pipeline(
                    "text-generation",
                    model="TinyLlama/TinyLlama-1.1B-Chat-v1.0",
                    device=self.device
                )

    def generate_product_content(self, raw_input):
        """
        Generate TITLE, DESCRIPTION, and ATTRIBUTES from raw input
        """
        if self.generation_pipeline is None:
            self.load_generation_model()
            
        prompt = f"""
        [INST] You are an expert ONDC catalog manager. 
        Transform the following raw product data into professional e-commerce details.
        Raw Data: {raw_input}
        
        Output MUST be in JSON format with exactly these keys:
        - title: Catchy SEO-optimized product name
        - description: Professional description (max 200 words)
        - attributes: Key-value pairs of technical specifications
        [/INST]
        """
        
        outputs = self.generation_pipeline(
            prompt, 
            max_new_tokens=400, 
            do_sample=True, 
            temperature=0.7, 
            top_p=0.9
        )
        
        # Extract JSON from response
        resp_text = outputs[0]["generated_text"]
        # Basic JSON extraction
        try:
            json_str = resp_text.split("[/INST]")[-1].strip()
            # Find the first { and last }
            start = json_str.find("{")
            end = json_str.rfind("}") + 1
            return json.loads(json_str[start:end])
        except Exception as e:
            return {"error": "Failed to parse AI output", "raw": resp_text}

    def map_to_taxonomy(self, product_title, description=""):
        """
        Use Sentence-Transformers to map product to ONDC category
        """
        if self.mapping_model is None:
            # Use a robust multi-lingual model for Indian context
            self.mapping_model = SentenceTransformer('paraphrase-multilingual-MiniLM-L12-v2')

        product_text = f"{product_title} {description}"
        category_names = [c["name"] for c in self.taxonomy]
        
        # Calculate embeddings
        product_emb = self.mapping_model.encode(product_text, convert_to_tensor=True)
        category_embs = self.mapping_model.encode(category_names, convert_to_tensor=True)
        
        # Compute cosine similarity
        cosine_scores = util.cos_sim(product_emb, category_embs)[0]
        
        # Find best match
        best_idx = torch.argmax(cosine_scores).item()
        confidence = cosine_scores[best_idx].item()
        
        return {
            "mapped_category": self.taxonomy[best_idx],
            "confidence": round(confidence, 4),
            "match_score": f"{round(confidence * 100, 2)}%"
        }

def main():
    parser = argparse.ArgumentParser(description='ONDC Catalog AI')
    parser.add_argument('--task', required=True, choices=['generate', 'map', 'full'])
    parser.add_argument('--input', required=True, help='Raw product text or title')
    parser.add_argument('--desc', help='Product description (for mapping)')
    
    args = parser.parse_args()
    ai = ONDCCatalogAI()
    
    results = {"success": True}
    
    if args.task in ['generate', 'full']:
        content = ai.generate_product_content(args.input)
        results["content"] = content
        
    if args.task in ['map', 'full']:
        title = results.get("content", {}).get("title", args.input)
        desc = results.get("content", {}).get("description", args.desc or "")
        mapping = ai.map_to_taxonomy(title, desc)
        results["taxonomy_mapping"] = mapping
        
    print(json.dumps(results))

if __name__ == "__main__":
    main()

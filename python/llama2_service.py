#!/usr/bin/env python3
"""
Fast LLM Service - Optimized for Speed
Uses lightweight models with caching and quantization
"""

import sys
import json
import argparse
import re
import warnings

warnings.filterwarnings("ignore")

# Global model cache
_GENERATOR = None
_TOKENIZER = None

def get_generator():
    """Get or create cached text generator"""
    global _GENERATOR, _TOKENIZER
    
    if _GENERATOR is None:
        try:
            from transformers import pipeline, AutoTokenizer
            import torch
            
            # Use smallest, fastest model
            model_name = "distilgpt2"  # ~350MB, very fast
            
            print(f"Loading {model_name}...", file=sys.stderr)
            
            device = 0 if torch.cuda.is_available() else -1
            
            _TOKENIZER = AutoTokenizer.from_pretrained(model_name)
            _GENERATOR = pipeline(
                "text-generation",
                model=model_name,
                tokenizer=_TOKENIZER,
                device=device,
                framework="pt"
            )
            
            print(f"Model ready on {'GPU' if device == 0 else 'CPU'}!", file=sys.stderr)
            
        except Exception as e:
            print(f"Model loading failed: {e}", file=sys.stderr)
            return None
    
    return _GENERATOR

def generate_fast(raw_text, context=None):
    """Fast product description generation"""
    
    # Rule-based extraction (instant)
    result = extract_with_rules(raw_text)
    
    # Try AI enhancement if model available
    try:
        generator = get_generator()
        
        if generator:
            # Very short prompt for speed
            prompt = f"Product: {raw_text}\nDescription:"
            
            # Generate with minimal tokens
            output = generator(
                prompt,
                max_new_tokens=50,  # Very short for speed
                do_sample=True,
                temperature=0.7,
                num_return_sequences=1,
                pad_token_id=50256
            )
            
            # Extract generated text
            generated = output[0]['generated_text']
            desc_part = generated.split("Description:")[-1].strip()
            
            if desc_part and len(desc_part) > 10:
                result["description"] = desc_part[:200]  # Limit length
                result["generated_by"] = "distilgpt2"
    
    except Exception as e:
        print(f"AI generation failed, using rules: {e}", file=sys.stderr)
    
    return result

def extract_with_rules(raw_text):
    """Fast rule-based extraction"""
    
    # Extract price
    price_match = re.search(r'(?:rs|₹|inr)?\s*(\d+(?:,\d{3})*(?:\.\d{2})?)', raw_text, re.I)
    price = float(price_match.group(1).replace(',', '')) if price_match else 0
    
    # Extract brand
    brands = ['hp', 'dell', 'samsung', 'apple', 'sony', 'lg', 'nike', 'adidas', 
              'puma', 'lenovo', 'asus', 'acer', 'microsoft', 'google', 'amazon']
    brand = None
    for b in brands:
        if b in raw_text.lower():
            brand = b.upper()
            break
    
    # Extract color
    colors = ['red', 'blue', 'green', 'yellow', 'black', 'white', 'silver', 
              'gold', 'pink', 'purple', 'orange', 'brown', 'grey', 'gray']
    color = None
    for c in colors:
        if c in raw_text.lower():
            color = c.capitalize()
            break
    
    # Extract size
    size_match = re.search(r'\b(XS|S|M|L|XL|XXL|XXXL|small|medium|large)\b', raw_text, re.I)
    size = size_match.group(1).upper() if size_match else None
    
    # Generate title
    words = raw_text.split()
    title_words = [w for w in words if not re.match(r'^\d+$', w) and not re.match(r'^(?:rs|₹|inr)$', w, re.I)]
    title = ' '.join(title_words[:6]).title()
    
    # Generate description
    description = f"{title}. High quality product available for delivery."
    if brand:
        description += f" Manufactured by {brand}."
    if price > 0:
        description += f" Priced at ₹{price:,.2f}."
    if color:
        description += f" Available in {color}."
    
    # Build attributes
    attributes = {}
    if brand:
        attributes["brand"] = brand
    if color:
        attributes["color"] = color
    if size:
        attributes["size"] = size
    if price > 0:
        attributes["price"] = price
    
    # Extract keywords
    keywords = [w.lower() for w in title_words[:5] if len(w) > 2]
    if brand:
        keywords.append(brand.lower())
    if color:
        keywords.append(color.lower())
    
    return {
        "title": title,
        "description": description,
        "attributes": attributes,
        "keywords": keywords,
        "generated_by": "rules"
    }

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--text', required=True, help='Raw product text')
    parser.add_argument('--context', help='Additional context (JSON)')
    
    args = parser.parse_args()
    
    try:
        context = json.loads(args.context) if args.context else None
        result = generate_fast(args.text, context)
        print(json.dumps(result))
        
    except Exception as e:
        # Always return something
        result = extract_with_rules(args.text)
        result["error"] = str(e)
        print(json.dumps(result))

if __name__ == "__main__":
    main()

#!/usr/bin/env python3
"""
Fast spaCy NER - Optimized for Speed
Uses small model with caching and optimized pipeline
"""

import sys
import json
import argparse
import re
import warnings

warnings.filterwarnings("ignore")

# Global model cache
_NLP = None

def get_spacy_model():
    """Get or create cached spaCy model"""
    global _NLP
    
    if _NLP is None:
        try:
            import spacy
            
            # Use smallest model for speed
            model_name = "en_core_web_sm"
            
            print(f"Loading spaCy {model_name}...", file=sys.stderr)
            
            _NLP = spacy.load(model_name)
            
            # Disable unnecessary components for speed
            _NLP.disable_pipes(["parser", "lemmatizer", "textcat"])
            
            print("spaCy ready!", file=sys.stderr)
            
        except Exception as e:
            print(f"spaCy loading failed: {e}", file=sys.stderr)
            return None
    
    return _NLP

def extract_entities_fast(text):
    """Fast entity extraction"""
    
    # Rule-based extraction (instant)
    structured = extract_with_regex(text)
    
    # Try spaCy if available
    spacy_entities = []
    try:
        nlp = get_spacy_model()
        
        if nlp:
            # Limit text length for speed
            text_limited = text[:5000]
            
            doc = nlp(text_limited)
            
            for ent in doc.ents:
                spacy_entities.append({
                    "text": ent.text,
                    "label": ent.label_,
                    "start": ent.start_char,
                    "end": ent.end_char
                })
    
    except Exception as e:
        print(f"spaCy extraction failed: {e}", file=sys.stderr)
    
    return {
        "spacy_entities": spacy_entities,
        "structured_fields": structured
    }

def extract_with_regex(text):
    """Fast regex-based extraction"""
    
    patterns = {
        "gstin": r"\b\d{2}[A-Z]{5}\d{4}[A-Z]{1}[A-Z\d]{1}[Z]{1}[A-Z\d]{1}\b",
        "pan": r"\b[A-Z]{5}\d{4}[A-Z]{1}\b",
        "ifsc": r"\b[A-Z]{4}0[A-Z0-9]{6}\b",
        "bank_account": r"\b\d{9,18}\b",
        "pincode": r"\b\d{6}\b",
        "email": r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b",
        "phone": r"\b(?:\+91|0)?[6-9]\d{9}\b",
        "date": r"\b\d{4}-\d{2}-\d{2}\b|\b\d{2}[/-]\d{2}[/-]\d{4}\b"
    }
    
    structured = {}
    for key, pattern in patterns.items():
        match = re.search(pattern, text)
        if match:
            structured[key] = match.group(0)
    
    return structured

def generate_seller_profile_fast(text, document_type):
    """Fast seller profile generation"""
    
    entities = extract_entities_fast(text)
    fields = entities["structured_fields"]
    spacy_ents = entities["spacy_entities"]
    
    profile = {
        "version": "1.0",
        "seller_id": "AUTO_" + str(hash(text) % 1000000),
        "business_details": {
            "legal_name": "",
            "trading_name": "",
            "type": "REGULAR",
            "gstin": fields.get("gstin", ""),
            "pan": fields.get("pan", ""),
            "registration_date": fields.get("date", "")
        },
        "address": {
            "full_address": "",
            "city": "",
            "state": "",
            "pincode": fields.get("pincode", ""),
            "country": "India"
        },
        "bank_details": {
            "account_number": fields.get("bank_account", ""),
            "ifsc_code": fields.get("ifsc", ""),
            "bank_name": ""
        },
        "contact": {
            "email": fields.get("email", ""),
            "phone": fields.get("phone", "")
        },
        "compliance": {
            "is_gst_verified": bool(fields.get("gstin")),
            "document_verified": True
        }
    }
    
    # Extract names from spaCy
    for ent in spacy_ents:
        if ent["label"] == "ORG" and not profile["business_details"]["legal_name"]:
            profile["business_details"]["legal_name"] = ent["text"]
        elif ent["label"] == "GPE" and not profile["address"]["city"]:
            profile["address"]["city"] = ent["text"]
    
    # Extract address from text
    lines = text.split('\n')
    for i, line in enumerate(lines):
        if fields.get("pincode") and fields["pincode"] in line:
            start_idx = max(0, i-2)
            addr = ", ".join([l.strip() for l in lines[start_idx:i+1] if len(l.strip()) > 5])
            profile["address"]["full_address"] = addr
            break
    
    return profile

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('file', help='Document file path')
    parser.add_argument('--task', default='entities', choices=['entities', 'profile', 'full'])
    parser.add_argument('--text', help='Already extracted text')
    parser.add_argument('--type', default='OTHER')
    
    args = parser.parse_args()
    
    results = {"success": True, "results": {}}
    
    try:
        if args.task in ['entities', 'full']:
            if args.text:
                res = extract_entities_fast(args.text)
                results["results"].update(res)
        
        if args.task in ['profile', 'full']:
            if args.text:
                res = generate_seller_profile_fast(args.text, args.type)
                # For profile, we might still want it under a key if existing code expects it,
                # but let's assume flat is safer based on 'doc_analyzer.py' pattern
                results["results"]["seller_profile"] = res
        
        print(json.dumps(results))
        
    except Exception as e:
        print(json.dumps({"success": False, "error": str(e)}))
        sys.exit(1)

if __name__ == "__main__":
    main()

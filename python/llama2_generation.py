"""
LLaMA-2 Product Description Generation
Uses Meta's LLaMA-2 model for generating product titles, descriptions, and attributes
"""

import argparse
import json
import sys
import re

try:
    from transformers import AutoTokenizer, AutoModelForCausalLM
    import torch
except ImportError as e:
    print(json.dumps({
        "error": f"Missing required package: {str(e)}",
        "install_command": "pip install transformers torch accelerate"
    }))
    sys.exit(1)


class LLaMA2Generator:
    def __init__(self, model_name="meta-llama/Llama-2-7b-chat-hf"):
        """Initialize LLaMA-2 model and tokenizer"""
        print(f"Loading LLaMA-2 model: {model_name}...", file=sys.stderr)
        
        self.device = "cuda" if torch.cuda.is_available() else "cpu"
        
        try:
            self.tokenizer = AutoTokenizer.from_pretrained(model_name)
            self.model = AutoModelForCausalLM.from_pretrained(
                model_name,
                torch_dtype=torch.float16 if torch.cuda.is_available() else torch.float32,
                device_map="auto" if torch.cuda.is_available() else None,
                low_cpu_mem_usage=True
            )
            
            if not torch.cuda.is_available():
                self.model = self.model.to(self.device)
                
            print(f"LLaMA-2 model loaded on {self.device}", file=sys.stderr)
            
        except Exception as e:
            print(f"Failed to load LLaMA-2 model: {str(e)}", file=sys.stderr)
            print("Falling back to rule-based generation...", file=sys.stderr)
            self.model = None
            self.tokenizer = None

    def generate_product_metadata(self, prompt, max_tokens=1000, temperature=0.7):
        """
        Generate product metadata from prompt
        
        Args:
            prompt: Input prompt describing the product
            max_tokens: Maximum tokens to generate
            temperature: Sampling temperature (0.0 to 1.0)
            
        Returns:
            Dictionary with product metadata
        """
        if self.model is None or self.tokenizer is None:
            # Fallback to rule-based generation
            return self._rule_based_generation(prompt)
        
        try:
            # Format prompt for LLaMA-2 chat
            formatted_prompt = self._format_chat_prompt(prompt)
            
            # Tokenize input
            inputs = self.tokenizer(formatted_prompt, return_tensors="pt").to(self.device)
            
            # Generate response
            with torch.no_grad():
                outputs = self.model.generate(
                    **inputs,
                    max_new_tokens=max_tokens,
                    temperature=temperature,
                    do_sample=True,
                    top_p=0.9,
                    top_k=50,
                    repetition_penalty=1.2
                )
            
            # Decode response
            response = self.tokenizer.decode(outputs[0], skip_special_tokens=True)
            
            # Extract generated text (remove prompt)
            generated_text = response[len(formatted_prompt):].strip()
            
            # Parse JSON response
            metadata = self._parse_response(generated_text)
            
            return metadata
            
        except Exception as e:
            print(f"LLaMA-2 generation failed: {str(e)}", file=sys.stderr)
            return self._rule_based_generation(prompt)

    def _format_chat_prompt(self, user_prompt):
        """Format prompt for LLaMA-2 chat model"""
        system_prompt = """You are a professional e-commerce product listing expert. Generate high-quality product metadata in JSON format."""
        
        prompt = f"""<s>[INST] <<SYS>>
{system_prompt}
<</SYS>>

{user_prompt}

Please respond with a JSON object containing:
- title: Product title (max 100 characters)
- description: Detailed product description (150-300 words)
- attributes: Object with key product attributes (brand, color, size, material, etc.)
- features: Array of key product features
- keywords: Array of SEO keywords
- specifications: Object with technical specifications
- confidence: Confidence score (0.0 to 1.0)

Respond only with the JSON object, no additional text. [/INST]"""
        
        return prompt

    def _parse_response(self, response_text):
        """Parse LLaMA-2 response to extract JSON"""
        try:
            # Try to find JSON in response
            json_match = re.search(r'\{.*\}', response_text, re.DOTALL)
            if json_match:
                json_str = json_match.group(0)
                metadata = json.loads(json_str)
                return metadata
            else:
                # If no JSON found, use rule-based parsing
                return self._rule_based_generation(response_text)
                
        except json.JSONDecodeError:
            # Fallback to rule-based generation
            return self._rule_based_generation(response_text)

    def _rule_based_generation(self, text):
        """Fallback rule-based metadata generation"""
        print("Using rule-based generation...", file=sys.stderr)
        
        lines = [line.strip() for line in text.split('\n') if line.strip()]
        
        # Extract title (first line or first 100 chars)
        title = lines[0] if lines else "Product"
        if len(title) > 100:
            title = title[:97] + "..."
        
        # Generate description
        description = text[:500] if len(text) > 500 else text
        
        # Extract attributes using regex
        attributes = {}
        
        # Price
        price_match = re.search(r'(?:₹|Rs\.?|INR|price:?)\s*(\d+(?:,\d+)*(?:\.\d{2})?)', text, re.IGNORECASE)
        if price_match:
            attributes["price"] = price_match.group(1).replace(',', '')
        
        # Brand
        brand_match = re.search(r'(?:brand|manufacturer):?\s*([^\n,]+)', text, re.IGNORECASE)
        if brand_match:
            attributes["brand"] = brand_match.group(1).strip()
        
        # Color
        color_match = re.search(r'(?:color|colour):?\s*([^\n,]+)', text, re.IGNORECASE)
        if color_match:
            attributes["color"] = color_match.group(1).strip()
        
        # Size
        size_match = re.search(r'(?:size):?\s*([^\n,]+)', text, re.IGNORECASE)
        if size_match:
            attributes["size"] = size_match.group(1).strip()
        
        # Material
        material_match = re.search(r'(?:material):?\s*([^\n,]+)', text, re.IGNORECASE)
        if material_match:
            attributes["material"] = material_match.group(1).strip()
        
        # Weight
        weight_match = re.search(r'(?:weight):?\s*(\d+(?:\.\d+)?)\s*(kg|g|grams?|kilograms?)', text, re.IGNORECASE)
        if weight_match:
            attributes["weight"] = f"{weight_match.group(1)} {weight_match.group(2)}"
        
        # Generate features
        features = []
        if attributes.get("brand"):
            features.append(f"Brand: {attributes['brand']}")
        if attributes.get("color"):
            features.append(f"Color: {attributes['color']}")
        if attributes.get("material"):
            features.append(f"Material: {attributes['material']}")
        
        # Add generic features
        features.extend([
            "High quality product",
            "Durable and long-lasting",
            "Value for money"
        ])
        
        # Generate keywords
        keywords = []
        title_words = re.findall(r'\b\w{4,}\b', title.lower())
        keywords.extend(title_words[:10])
        
        if attributes.get("brand"):
            keywords.append(attributes["brand"].lower())
        if attributes.get("color"):
            keywords.append(attributes["color"].lower())
        
        # Remove duplicates
        keywords = list(set(keywords))
        
        return {
            "title": title,
            "description": description,
            "attributes": attributes,
            "features": features[:10],
            "keywords": keywords[:15],
            "specifications": attributes.copy(),
            "confidence": 0.6
        }


def main():
    parser = argparse.ArgumentParser(description="LLaMA-2 Product Metadata Generation")
    parser.add_argument("--prompt", required=True, help="Input prompt")
    parser.add_argument("--model", default="meta-llama/Llama-2-7b-chat-hf", help="LLaMA-2 model name")
    parser.add_argument("--max-tokens", type=int, default=1000, help="Maximum tokens to generate")
    parser.add_argument("--temperature", type=float, default=0.7, help="Sampling temperature")
    
    args = parser.parse_args()
    
    # Initialize generator
    generator = LLaMA2Generator(model_name=args.model)
    
    # Generate metadata
    metadata = generator.generate_product_metadata(
        args.prompt,
        max_tokens=args.max_tokens,
        temperature=args.temperature
    )
    
    # Output result as JSON
    print(json.dumps(metadata, indent=2))


if __name__ == "__main__":
    try:
        main()
    except Exception as e:
        print(json.dumps({"error": str(e)}), file=sys.stderr)
        sys.exit(1)

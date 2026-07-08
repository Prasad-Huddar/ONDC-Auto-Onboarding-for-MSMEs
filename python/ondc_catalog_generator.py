#!/usr/bin/env python3
"""
ONDC Catalog Generator Service
Generates ONDC-compliant product catalog JSON from AI-processed data
"""

import sys
import json
import argparse
from pathlib import Path
from typing import Dict, List, Optional
from datetime import datetime
import uuid


class ONDCCatalogGenerator:
    """
    Generates ONDC-compliant product catalogs
    """
    
    def __init__(self, provider_info: Optional[Dict] = None):
        """
        Initialize catalog generator
        
        Args:
            provider_info: Provider/seller information
        """
        self.provider_info = provider_info or {}
        self.ondc_version = "1.2.0"
    
    def generate_product_item(self, product_data: Dict) -> Dict:
        """
        Generate ONDC-compliant product item
        
        Args:
            product_data: Product information from AI processing
        
        Returns:
            ONDC product item structure
        """
        product_id = product_data.get('id', str(uuid.uuid4()))
        
        # Extract product details
        name = product_data.get('name', product_data.get('title', 'Product'))
        description = product_data.get('description', '')
        short_desc = description[:100] + '...' if len(description) > 100 else description
        
        # Price information
        price = product_data.get('price', 0)
        mrp = product_data.get('mrp', price * 1.2)
        currency = product_data.get('currency', 'INR')
        
        # Category and taxonomy
        category = product_data.get('category', 'General')
        taxonomy_code = product_data.get('taxonomy_code', 'nic2004:52110')
        
        # Images
        images = product_data.get('images', [])
        image_urls = []
        for img in images:
            if isinstance(img, str):
                # Assume it's a URL or filename
                image_urls.append(img)
            elif isinstance(img, dict):
                image_urls.append(img.get('url', ''))
        
        # Attributes
        attributes = product_data.get('attributes', {})
        
        # Build ONDC item structure
        item = {
            "id": product_id,
            "descriptor": {
                "name": name,
                "short_desc": short_desc,
                "long_desc": description,
                "images": image_urls
            },
            "price": {
                "currency": currency,
                "value": str(price),
                "maximum_value": str(mrp)
            },
            "category_id": category,
            "fulfillment_id": "1",
            "location_id": "1",
            "quantity": {
                "available": {
                    "count": str(product_data.get('stock_quantity', 10))
                },
                "maximum": {
                    "count": str(product_data.get('max_quantity', 99))
                }
            },
            "tags": [
                {
                    "code": "taxonomy",
                    "list": [
                        {
                            "code": "type",
                            "value": taxonomy_code
                        }
                    ]
                }
            ]
        }
        
        # Add attributes as tags
        if attributes:
            attribute_tags = {
                "code": "attributes",
                "list": []
            }
            
            for key, value in attributes.items():
                if value:
                    attribute_tags["list"].append({
                        "code": key,
                        "value": str(value)
                    })
            
            if attribute_tags["list"]:
                item["tags"].append(attribute_tags)
        
        # Add HSN code if available
        if 'hsn' in product_data:
            item["tags"].append({
                "code": "hsn",
                "list": [
                    {
                        "code": "hsn_code",
                        "value": product_data['hsn']
                    }
                ]
            })
        
        return item
    
    def generate_catalog(self, products: List[Dict], provider_info: Optional[Dict] = None) -> Dict:
        """
        Generate complete ONDC catalog
        
        Args:
            products: List of product data
            provider_info: Provider/seller information
        
        Returns:
            Complete ONDC catalog structure
        """
        provider = provider_info or self.provider_info
        
        # Generate product items
        items = []
        for product in products:
            item = self.generate_product_item(product)
            items.append(item)
        
        # Build catalog structure
        catalog = {
            "context": {
                "domain": "retail",
                "country": "IND",
                "city": "*",
                "action": "on_search",
                "core_version": self.ondc_version,
                "bap_id": provider.get('bap_id', 'buyer-app.ondc.org'),
                "bap_uri": provider.get('bap_uri', 'https://buyer-app.ondc.org'),
                "bpp_id": provider.get('bpp_id', 'seller-app.ondc.org'),
                "bpp_uri": provider.get('bpp_uri', 'https://seller-app.ondc.org'),
                "transaction_id": str(uuid.uuid4()),
                "message_id": str(uuid.uuid4()),
                "timestamp": datetime.utcnow().isoformat() + "Z"
            },
            "message": {
                "catalog": {
                    "bpp/descriptor": {
                        "name": provider.get('name', 'Your Store'),
                        "short_desc": provider.get('short_desc', 'Online Store'),
                        "long_desc": provider.get('long_desc', 'Quality products delivered to your doorstep'),
                        "images": provider.get('images', [])
                    },
                    "bpp/providers": [
                        {
                            "id": provider.get('provider_id', 'provider-1'),
                            "descriptor": {
                                "name": provider.get('name', 'Your Store'),
                                "short_desc": provider.get('short_desc', 'Online Store'),
                                "long_desc": provider.get('long_desc', 'Quality products'),
                                "images": provider.get('images', [])
                            },
                            "locations": [
                                {
                                    "id": "1",
                                    "gps": provider.get('gps', '12.9716,77.5946'),
                                    "address": {
                                        "street": provider.get('street', ''),
                                        "locality": provider.get('locality', ''),
                                        "city": provider.get('city', ''),
                                        "state": provider.get('state', ''),
                                        "country": provider.get('country', 'IND'),
                                        "area_code": provider.get('pincode', '')
                                    }
                                }
                            ],
                            "fulfillments": [
                                {
                                    "id": "1",
                                    "type": "Delivery"
                                }
                            ],
                            "items": items
                        }
                    ]
                }
            }
        }
        
        return catalog
    
    def validate_catalog(self, catalog: Dict) -> Dict:
        """
        Validate ONDC catalog structure
        
        Args:
            catalog: ONDC catalog to validate
        
        Returns:
            Validation result
        """
        errors = []
        warnings = []
        
        # Check required fields
        if 'context' not in catalog:
            errors.append("Missing 'context' field")
        else:
            context = catalog['context']
            required_context_fields = ['domain', 'country', 'action', 'core_version', 'bpp_id', 'bpp_uri']
            for field in required_context_fields:
                if field not in context:
                    errors.append(f"Missing required context field: {field}")
        
        if 'message' not in catalog:
            errors.append("Missing 'message' field")
        else:
            message = catalog['message']
            if 'catalog' not in message:
                errors.append("Missing 'catalog' in message")
            else:
                cat = message['catalog']
                if 'bpp/providers' not in cat:
                    errors.append("Missing 'bpp/providers' in catalog")
                else:
                    providers = cat['bpp/providers']
                    if not providers:
                        warnings.append("No providers in catalog")
                    else:
                        for i, provider in enumerate(providers):
                            if 'items' not in provider:
                                errors.append(f"Provider {i} missing 'items'")
                            elif not provider['items']:
                                warnings.append(f"Provider {i} has no items")
        
        is_valid = len(errors) == 0
        
        return {
            "is_valid": is_valid,
            "errors": errors,
            "warnings": warnings,
            "status": "valid" if is_valid else "invalid"
        }
    
    def export_catalog(self, catalog: Dict, output_path: str, validate: bool = True) -> Dict:
        """
        Export catalog to JSON file
        
        Args:
            catalog: ONDC catalog
            output_path: Output file path
            validate: Whether to validate before export
        
        Returns:
            Export result
        """
        if validate:
            validation = self.validate_catalog(catalog)
            if not validation['is_valid']:
                return {
                    "success": False,
                    "error": "Catalog validation failed",
                    "validation": validation
                }
        
        try:
            with open(output_path, 'w', encoding='utf-8') as f:
                json.dump(catalog, f, indent=2, ensure_ascii=False)
            
            return {
                "success": True,
                "output_path": output_path,
                "message": f"Catalog exported successfully to {output_path}"
            }
        except Exception as e:
            return {
                "success": False,
                "error": f"Export failed: {str(e)}"
            }


def main():
    parser = argparse.ArgumentParser(description='ONDC Catalog Generator')
    parser.add_argument('--input-file', required=True, help='JSON file with product data')
    parser.add_argument('--provider-file', help='JSON file with provider information')
    parser.add_argument('--output', help='Output catalog file path')
    parser.add_argument('--validate', action='store_true', help='Validate catalog')
    parser.add_argument('--test', action='store_true', help='Run test')
    
    args = parser.parse_args()
    
    try:
        # Load provider info if provided
        provider_info = {}
        if args.provider_file:
            with open(args.provider_file, 'r') as f:
                provider_info = json.load(f)
        
        # Initialize generator
        generator = ONDCCatalogGenerator(provider_info)
        
        if args.test:
            # Run test with sample data
            test_products = [
                {
                    "id": "prod-1",
                    "name": "HP Premium Silver Laptop",
                    "description": "High performance laptop with modern specifications",
                    "price": 74000,
                    "mrp": 88800,
                    "category": "Electronics & Appliances",
                    "taxonomy_code": "nic2004:26401",
                    "stock_quantity": 15,
                    "images": ["https://example.com/laptop.jpg"],
                    "attributes": {
                        "brand": "HP",
                        "color": "Silver"
                    }
                }
            ]
            
            catalog = generator.generate_catalog(test_products)
            validation = generator.validate_catalog(catalog)
            
            print(json.dumps({
                "catalog": catalog,
                "validation": validation
            }, indent=2))
            return 0
        
        # Load product data
        with open(args.input_file, 'r') as f:
            data = json.load(f)
        
        products = data.get('products', [])
        if not products:
            print(json.dumps({"error": "No products found in input file"}), file=sys.stderr)
            return 1
        
        # Generate catalog
        catalog = generator.generate_catalog(products, provider_info)
        
        # Validate if requested
        if args.validate:
            validation = generator.validate_catalog(catalog)
            if not validation['is_valid']:
                print(json.dumps({
                    "error": "Catalog validation failed",
                    "validation": validation
                }), file=sys.stderr)
                return 1
        
        # Export if output path provided
        if args.output:
            result = generator.export_catalog(catalog, args.output, validate=args.validate)
            print(json.dumps(result, indent=2))
        else:
            # Print to stdout
            print(json.dumps(catalog, indent=2))
        
        return 0
        
    except Exception as e:
        print(json.dumps({"error": str(e)}), file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())

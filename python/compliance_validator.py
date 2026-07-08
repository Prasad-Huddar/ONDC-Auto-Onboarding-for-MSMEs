"""
ONDC Compliance Validation Service
Uses JSON Schema validation for ONDC compliance

Features:
- JSON Schema validation for all ONDC payloads
- Rule-based compliance checks
- Risk prediction based on business profile completeness
- Automatic fix suggestions for non-compliant fields
"""

import sys
import io
import json
import jsonschema
from jsonschema import validate, ValidationError
from typing import Dict, List, Any, Tuple
from pathlib import Path

# Set UTF-8 encoding for stdout/stderr to handle all characters
if sys.platform == 'win32':
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')
    sys.stderr = io.TextIOWrapper(sys.stderr.buffer, encoding='utf-8')

# LightGBM causes memory issues on Python 3.13, using rule-based validation instead
ML_AVAILABLE = False

class ONDCComplianceValidator:
    def __init__(self):
        self.schemas_path = Path(__file__).parent / "ondc_schemas"
        # Using rule-based validation instead of ML model
    
    def load_schema(self, schema_name: str) -> Dict[str, Any]:
        """Load ONDC JSON schema"""
        schema_file = self.schemas_path / f"{schema_name}.json"
        if schema_file.exists():
            with open(schema_file, 'r') as f:
                return json.load(f)
        
        # Return basic schema if file doesn't exist
        return self.get_default_schema(schema_name)
    
    def get_default_schema(self, schema_name: str) -> Dict[str, Any]:
        """Get default ONDC schema"""
        schemas = {
            "search": {
                "type": "object",
                "required": ["context", "message"],
                "properties": {
                    "context": {
                        "type": "object",
                        "required": ["domain", "action", "bap_id", "bap_uri", "transaction_id", "message_id", "timestamp"],
                        "properties": {
                            "domain": {"type": "string"},
                            "action": {"type": "string", "enum": ["search"]},
                            "bap_id": {"type": "string"},
                            "bap_uri": {"type": "string", "format": "uri"},
                            "transaction_id": {"type": "string"},
                            "message_id": {"type": "string"},
                            "timestamp": {"type": "string", "format": "date-time"}
                        }
                    },
                    "message": {
                        "type": "object",
                        "required": ["intent"],
                        "properties": {
                            "intent": {"type": "object"}
                        }
                    }
                }
            },
            "catalog": {
                "type": "object",
                "required": ["bpp/providers"],
                "properties": {
                    "bpp/providers": {
                        "type": "array",
                        "items": {
                            "type": "object",
                            "properties": {
                                "id": {"type": "string"},
                                "descriptor": {
                                    "type": "object",
                                    "properties": {
                                        "name": {"type": "string"},
                                        "short_desc": {"type": "string"},
                                        "long_desc": {"type": "string"},
                                        "images": {"type": "array"}
                                    }
                                },
                                "items": {
                                    "type": "array",
                                    "items": {
                                        "type": "object",
                                        "properties": {
                                            "id": {"type": "string"},
                                            "descriptor": {
                                                "type": "object",
                                                "properties": {
                                                    "name": {"type": "string"},
                                                    "short_desc": {"type": "string"},
                                                    "long_desc": {"type": "string"},
                                                    "images": {"type": "array"}
                                                }
                                            },
                                            "price": {
                                                "type": "object",
                                                "properties": {
                                                    "currency": {"type": "string"},
                                                    "value": {"type": "string"}
                                                }
                                            },
                                            "category_id": {"type": "string"}
                                        }
                                    }
                                },
                                "categories": {
                                    "type": "array",
                                    "items": {
                                        "type": "object",
                                        "properties": {
                                            "id": {"type": "string"},
                                            "descriptor": {
                                                "type": "object",
                                                "properties": {
                                                    "name": {"type": "string"}
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
        return schemas.get(schema_name, {})
    
    def validate_schema(self, data: Dict[str, Any], schema_name: str) -> Tuple[bool, List[str]]:
        """Validate data against ONDC schema"""
        schema = self.load_schema(schema_name)
        errors = []
        
        try:
            validate(instance=data, schema=schema)
            return True, []
        except ValidationError as e:
            errors.append(f"Schema validation error: {e.message} at {'.'.join(str(p) for p in e.path)}")
            return False, errors
    
    def check_mandatory_fields(self, data: Dict[str, Any], field_type: str) -> Tuple[bool, List[str]]:
        """Check mandatory ONDC fields"""
        errors = []
        
        mandatory_fields = {
            "business_profile": [
                "business_name", "gstin", "pan", "email", "phone",
                "registered_address", "bank_account_number", "bank_ifsc"
            ],
            "product": [
                "id", "descriptor.name", "price.currency", "price.value", "category_id"
            ],
            "catalog": [
                "bpp/providers"
            ],
            "bpp_config": [
                "bpp_id", "bpp_uri", "domain", "provider.id", "provider.descriptor.name"
            ]
        }
        
        fields = mandatory_fields.get(field_type, [])
        
        for field in fields:
            if '.' in field:
                # Nested field
                parts = field.split('.')
                current = data
                for part in parts:
                    if '[' in part and ']' in part:
                        # Array access
                        key = part.split('[')[0]
                        index = int(part.split('[')[1].split(']')[0])
                        if key not in current or not isinstance(current[key], list) or len(current[key]) <= index:
                            errors.append(f"Missing mandatory field: {field}")
                            break
                        current = current[key][index]
                    else:
                        if part not in current:
                            errors.append(f"Missing mandatory field: {field}")
                            break
                        current = current[part]
            else:
                if field not in data:
                    errors.append(f"Missing mandatory field: {field}")
        
        return len(errors) == 0, errors
    
    def validate_format(self, data: Dict[str, Any], field_type: str) -> Tuple[bool, List[str]]:
        """Validate field formats"""
        errors = []
        
        # GSTIN validation
        if field_type == "business_profile" and "gstin" in data:
            gstin = data["gstin"]
            if not (len(gstin) == 15 and gstin[:2].isdigit() and gstin[2:12].isalnum()):
                errors.append("Invalid GSTIN format. Should be 15 characters (2 digits + 10 alphanumeric + 3 characters)")
        
        # PAN validation
        if field_type == "business_profile" and "pan" in data:
            pan = data["pan"]
            if not (len(pan) == 10 and pan[:5].isalpha() and pan[5:9].isdigit() and pan[9].isalpha()):
                errors.append("Invalid PAN format. Should be 10 characters (5 letters + 4 digits + 1 letter)")
        
        # IFSC validation
        if field_type == "business_profile" and "bank_ifsc" in data:
            ifsc = data["bank_ifsc"]
            if not (len(ifsc) == 11 and ifsc[:4].isalpha() and ifsc[4] == '0' and ifsc[5:].isalnum()):
                errors.append("Invalid IFSC format. Should be 11 characters (4 letters + 0 + 6 alphanumeric)")
        
        # Email validation
        if "email" in data:
            email = data["email"]
            if '@' not in email or '.' not in email.split('@')[1]:
                errors.append("Invalid email format")
        
        # Phone validation
        if "phone" in data:
            phone = data["phone"].replace('+', '').replace('-', '').replace(' ', '')
            if not (phone.isdigit() and len(phone) >= 10):
                errors.append("Invalid phone format. Should be at least 10 digits")
        
        # Price validation
        if field_type == "product" and "price" in data:
            try:
                price_value = float(data["price"].get("value", "0"))
                if price_value <= 0:
                    errors.append("Price must be greater than 0")
            except ValueError:
                errors.append("Price value must be a valid number")
        
        return len(errors) == 0, errors
    
    def suggest_fixes(self, errors: List[str]) -> List[Dict[str, str]]:
        """Suggest fixes for validation errors"""
        suggestions = []
        
        for error in errors:
            suggestion = {"error": error, "fix": ""}
            
            if "Missing mandatory field" in error:
                field = error.split(": ")[1]
                suggestion["fix"] = f"Add the required field '{field}' to your data"
            
            elif "Invalid GSTIN" in error:
                suggestion["fix"] = "GSTIN should be 15 characters: 2 state code digits + 10 PAN characters + 1 entity code + 1 Z + 1 checksum. Example: 29ABCDE1234F1Z5"
            
            elif "Invalid PAN" in error:
                suggestion["fix"] = "PAN should be 10 characters: 5 letters + 4 digits + 1 letter. Example: ABCDE1234F"
            
            elif "Invalid IFSC" in error:
                suggestion["fix"] = "IFSC should be 11 characters: 4 bank code letters + 0 + 6 branch code. Example: SBIN0001234"
            
            elif "Invalid email" in error:
                suggestion["fix"] = "Email should be in format: name@domain.com"
            
            elif "Invalid phone" in error:
                suggestion["fix"] = "Phone should be at least 10 digits. Example: +91-9876543210"
            
            elif "Price must be greater than 0" in error:
                suggestion["fix"] = "Set a valid price greater than 0"
            
            elif "Schema validation error" in error:
                suggestion["fix"] = "Ensure all required fields are present and in correct format"
            
            else:
                suggestion["fix"] = "Please review and correct the field"
            
            suggestions.append(suggestion)
        
        return suggestions
    
    def predict_approval_risk(self, business_data: Dict[str, Any]) -> Dict[str, Any]:
        """Predict onboarding approval risk using rule-based scoring"""
        # Extract features
        features = self.extract_risk_features(business_data)
        
        # Calculate risk score (0-1, where 0 is low risk, 1 is high risk)
        # Risk is inverse of completeness - more complete = lower risk
        completeness_score = sum(features) / len(features)
        risk_score = 1.0 - completeness_score
        
        # Determine risk level
        if risk_score < 0.3:
            risk_level = "low"
        elif risk_score < 0.7:
            risk_level = "medium"
        else:
            risk_level = "high"
        
        # Identify risk factors
        risk_factors = self.identify_risk_factors(business_data, features)
        
        return {
            "risk_score": float(risk_score),
            "risk_level": risk_level,
            "confidence": 0.95,  # Rule-based has high confidence
            "factors": risk_factors
        }
    
    def extract_risk_features(self, business_data: Dict[str, Any]) -> List[float]:
        """Extract features for risk prediction"""
        features = []
        
        # Feature 1: Has GSTIN (1 if yes, 0 if no)
        features.append(1.0 if business_data.get("gstin") else 0.0)
        
        # Feature 2: Has PAN (1 if yes, 0 if no)
        features.append(1.0 if business_data.get("pan") else 0.0)
        
        # Feature 3: Has bank details (1 if yes, 0 if no)
        features.append(1.0 if business_data.get("bank_account_number") and business_data.get("bank_ifsc") else 0.0)
        
        # Feature 4: Has address (1 if yes, 0 if no)
        features.append(1.0 if business_data.get("registered_address") else 0.0)
        
        # Feature 5: Has contact (1 if yes, 0 if no)
        features.append(1.0 if business_data.get("email") and business_data.get("phone") else 0.0)
        
        # Feature 6: Extraction confidence
        features.append(business_data.get("extraction_confidence", 0.5))
        
        # Feature 7: Number of products
        features.append(min(business_data.get("product_count", 0) / 100.0, 1.0))
        
        # Feature 8: Has business license
        features.append(1.0 if business_data.get("shop_license") or business_data.get("fssai_license") else 0.0)
        
        return features
    
    def identify_risk_factors(self, business_data: Dict[str, Any], features: List[float]) -> List[str]:
        """Identify risk factors"""
        factors = []
        
        if features[0] == 0:
            factors.append("Missing GSTIN")
        if features[1] == 0:
            factors.append("Missing PAN")
        if features[2] == 0:
            factors.append("Missing bank details")
        if features[3] == 0:
            factors.append("Missing registered address")
        if features[4] == 0:
            factors.append("Missing contact information")
        if features[5] < 0.7:
            factors.append("Low extraction confidence")
        if features[6] < 0.1:
            factors.append("Insufficient product catalog")
        if features[7] == 0:
            factors.append("Missing business licenses")
        
        if not factors:
            factors.append("All checks passed")
        
        return factors
    
    def perform_full_compliance_check(self, data: Dict[str, Any], data_type: str) -> Dict[str, Any]:
        """Perform comprehensive compliance check"""
        results = {
            "compliant": True,
            "score": 100,
            "errors": [],
            "warnings": [],
            "suggestions": [],
            "risk_assessment": None
        }
        
        # Schema validation
        schema_valid, schema_errors = self.validate_schema(data, data_type)
        if not schema_valid:
            results["compliant"] = False
            results["errors"].extend(schema_errors)
            results["score"] -= 20
        
        # Mandatory fields check
        fields_valid, field_errors = self.check_mandatory_fields(data, data_type)
        if not fields_valid:
            results["compliant"] = False
            results["errors"].extend(field_errors)
            results["score"] -= 30
        
        # Format validation
        format_valid, format_errors = self.validate_format(data, data_type)
        if not format_valid:
            results["warnings"].extend(format_errors)
            results["score"] -= 10
        
        # Bonus points for catalog quality
        if data_type == "catalog":
            providers = data.get("bpp/providers", [])
            if providers and len(providers) > 0:
                provider = providers[0]
                items = provider.get("items", [])
                categories = provider.get("categories", [])
                
                # Bonus for having items
                if items and len(items) > 0:
                    results["score"] = min(100, results["score"] + 10)
                    
                # Bonus for having categories
                if categories and len(categories) > 0:
                    results["score"] = min(100, results["score"] + 5)
                    
                # Bonus for proper item structure
                if items:
                    well_formed_items = sum(1 for item in items 
                        if item.get("id") and 
                           item.get("descriptor", {}).get("name") and
                           item.get("price", {}).get("value") and
                           item.get("category_id"))
                    
                    if well_formed_items == len(items):
                        results["score"] = min(100, results["score"] + 10)
        
        # Generate fix suggestions
        all_errors = results["errors"] + results["warnings"]
        results["suggestions"] = self.suggest_fixes(all_errors)
        
        # Risk assessment for business profiles
        if data_type == "business_profile":
            results["risk_assessment"] = self.predict_approval_risk(data)
            
            # Adjust score based on risk
            if results["risk_assessment"]["risk_level"] == "high":
                results["score"] -= 20
            elif results["risk_assessment"]["risk_level"] == "medium":
                results["score"] -= 10
        
        # Ensure score doesn't go below 0
        results["score"] = max(0, results["score"])
        
        # Update compliant status based on final score
        if results["score"] >= 80 and len(results["errors"]) == 0:
            results["compliant"] = True
        
        return results

# Create validator instance
validator = ONDCComplianceValidator()

def validate_ondc_payload(data: Dict[str, Any], data_type: str) -> Dict[str, Any]:
    """Main validation function"""
    return validator.perform_full_compliance_check(data, data_type)

if __name__ == "__main__":
    # Check if input is provided via stdin (from Node.js)
    if not sys.stdin.isatty():
        try:
            # Read JSON input from stdin
            input_data = sys.stdin.read()
            request = json.loads(input_data)
            
            data = request.get('data', {})
            data_type = request.get('data_type', 'business_profile')
            
            # Perform validation
            result = validate_ondc_payload(data, data_type)
            
            # Output result as JSON
            print(json.dumps(result, indent=2, ensure_ascii=False))
            sys.exit(0)
        except Exception as e:
            error_result = {
                "compliant": False,
                "score": 0,
                "errors": [f"Validation error: {str(e)}"],
                "warnings": [],
                "suggestions": [],
                "risk_assessment": None
            }
            print(json.dumps(error_result, indent=2, ensure_ascii=False))
            sys.exit(1)
    else:
        # Test validation (when run directly)
        test_business = {
            "business_name": "Test Store",
            "gstin": "29ABCDE1234F1Z5",
            "pan": "ABCDE1234F",
            "email": "test@example.com",
            "phone": "+91-9876543210",
            "registered_address": "123 Main St, City",
            "bank_account_number": "1234567890",
            "bank_ifsc": "SBIN0001234",
            "extraction_confidence": 0.85,
            "product_count": 50
        }
        
        result = validate_ondc_payload(test_business, "business_profile")
        print(json.dumps(result, indent=2, ensure_ascii=False))

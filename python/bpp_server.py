"""
ONDC Seller App (BPP) Backend
FastAPI-based implementation of ONDC BPP APIs

Implements all mandatory ONDC BPP endpoints:
- /search - Product search
- /select - Item selection
- /init - Order initialization
- /confirm - Order confirmation
- /status - Order status
- /track - Order tracking
- /cancel - Order cancellation
- /update - Order updates
- /rating - Product/service rating
- /support - Customer support
"""

from fastapi import FastAPI, HTTPException, Request, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field, validator
from typing import List, Optional, Dict, Any
from datetime import datetime
import uuid
import json
import os
from pathlib import Path

# Initialize FastAPI app
app = FastAPI(
    title="ONDC Seller App (BPP)",
    description="ONDC-compliant Buyer Platform Provider API",
    version="1.0.0",
    docs_url="/api/docs",
    redoc_url="/api/redoc"
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Load configuration
CONFIG_PATH = Path(__file__).parent.parent / "bpp_config.json"
CATALOG_PATH = Path(__file__).parent.parent / "bpp_catalog.json"

def load_config():
    """Load BPP configuration"""
    if CONFIG_PATH.exists():
        with open(CONFIG_PATH, 'r') as f:
            return json.load(f)
    return {
        "bpp_id": "example-bpp.com",
        "bpp_uri": "https://example-bpp.com",
        "domain": "ONDC:RET10",
        "country": "IND",
        "city": "*",
        "provider": {
            "id": "P1",
            "descriptor": {
                "name": "Example Store",
                "short_desc": "Quality products",
                "long_desc": "Your trusted marketplace for quality products",
                "images": []
            }
        }
    }

def load_catalog():
    """Load product catalog"""
    if CATALOG_PATH.exists():
        with open(CATALOG_PATH, 'r') as f:
            return json.load(f)
    return {"items": []}

config = load_config()
catalog = load_catalog()

# Pydantic Models for ONDC Schema

class Context(BaseModel):
    """ONDC Context"""
    domain: str
    country: str = "IND"
    city: str = "*"
    action: str
    core_version: str = "1.2.0"
    bap_id: str
    bap_uri: str
    bpp_id: Optional[str] = None
    bpp_uri: Optional[str] = None
    transaction_id: str
    message_id: str
    timestamp: str
    ttl: Optional[str] = "PT30S"

class Descriptor(BaseModel):
    """Product/Service Descriptor"""
    name: str
    code: Optional[str] = None
    short_desc: Optional[str] = None
    long_desc: Optional[str] = None
    images: Optional[List[str]] = []
    audio: Optional[str] = None
    video: Optional[str] = None

class Price(BaseModel):
    """Price Information"""
    currency: str = "INR"
    value: str
    offered_value: Optional[str] = None
    maximum_value: Optional[str] = None

class Category(BaseModel):
    """Product Category"""
    id: str
    descriptor: Optional[Descriptor] = None

class Item(BaseModel):
    """Product Item"""
    id: str
    descriptor: Descriptor
    price: Price
    category_id: str
    fulfillment_id: Optional[str] = None
    location_id: Optional[str] = None
    quantity: Optional[Dict[str, Any]] = None
    matched: Optional[bool] = True
    related: Optional[bool] = False
    recommended: Optional[bool] = False
    tags: Optional[Dict[str, Any]] = None

class Provider(BaseModel):
    """Service Provider"""
    id: str
    descriptor: Descriptor
    categories: Optional[List[Category]] = []
    items: Optional[List[Item]] = []
    fulfillments: Optional[List[Dict[str, Any]]] = []
    locations: Optional[List[Dict[str, Any]]] = []

class Intent(BaseModel):
    """Search Intent"""
    item: Optional[Dict[str, Any]] = None
    category: Optional[Dict[str, Any]] = None
    provider: Optional[Dict[str, Any]] = None
    fulfillment: Optional[Dict[str, Any]] = None
    payment: Optional[Dict[str, Any]] = None

class SearchMessage(BaseModel):
    """Search Request Message"""
    intent: Intent

class SearchRequest(BaseModel):
    """ONDC Search Request"""
    context: Context
    message: SearchMessage

class SelectMessage(BaseModel):
    """Select Request Message"""
    order: Dict[str, Any]

class SelectRequest(BaseModel):
    """ONDC Select Request"""
    context: Context
    message: SelectMessage

class InitMessage(BaseModel):
    """Init Request Message"""
    order: Dict[str, Any]

class InitRequest(BaseModel):
    """ONDC Init Request"""
    context: Context
    message: InitMessage

class ConfirmMessage(BaseModel):
    """Confirm Request Message"""
    order: Dict[str, Any]

class ConfirmRequest(BaseModel):
    """ONDC Confirm Request"""
    context: Context
    message: ConfirmMessage

class StatusMessage(BaseModel):
    """Status Request Message"""
    order_id: str

class StatusRequest(BaseModel):
    """ONDC Status Request"""
    context: Context
    message: StatusMessage

# Helper Functions

def create_context(action: str, bap_id: str, bap_uri: str, transaction_id: str = None, message_id: str = None) -> Dict[str, Any]:
    """Create ONDC context"""
    return {
        "domain": config["domain"],
        "country": config["country"],
        "city": config["city"],
        "action": action,
        "core_version": "1.2.0",
        "bap_id": bap_id,
        "bap_uri": bap_uri,
        "bpp_id": config["bpp_id"],
        "bpp_uri": config["bpp_uri"],
        "transaction_id": transaction_id or str(uuid.uuid4()),
        "message_id": message_id or str(uuid.uuid4()),
        "timestamp": datetime.utcnow().isoformat() + "Z",
        "ttl": "PT30S"
    }

def filter_catalog(intent: Intent) -> List[Item]:
    """Filter catalog based on search intent"""
    items = catalog.get("items", [])
    
    if not intent:
        return items[:10]  # Return first 10 items
    
    filtered = []
    
    # Filter by item name/descriptor
    if intent.item and intent.item.get("descriptor"):
        search_term = intent.item["descriptor"].get("name", "").lower()
        filtered = [item for item in items if search_term in item.get("descriptor", {}).get("name", "").lower()]
    
    # Filter by category
    elif intent.category:
        category_id = intent.category.get("id")
        filtered = [item for item in items if item.get("category_id") == category_id]
    
    # Filter by provider
    elif intent.provider:
        provider_id = intent.provider.get("id")
        filtered = items  # All items belong to this provider
    
    else:
        filtered = items[:10]
    
    return filtered[:10]  # Limit to 10 results

def calculate_quote(items: List[Dict[str, Any]]) -> Dict[str, Any]:
    """Calculate order quote"""
    subtotal = 0.0
    
    for item in items:
        quantity = item.get("quantity", {}).get("count", 1)
        price = float(item.get("price", {}).get("value", "0"))
        subtotal += price * quantity
    
    # Calculate breakup
    delivery_charges = 50.0 if subtotal < 500 else 0.0
    tax = subtotal * 0.18  # 18% GST
    total = subtotal + delivery_charges + tax
    
    return {
        "price": {
            "currency": "INR",
            "value": str(round(total, 2))
        },
        "breakup": [
            {
                "title": "Base Price",
                "price": {"currency": "INR", "value": str(round(subtotal, 2))}
            },
            {
                "title": "Delivery Charges",
                "price": {"currency": "INR", "value": str(round(delivery_charges, 2))}
            },
            {
                "title": "Tax (GST 18%)",
                "price": {"currency": "INR", "value": str(round(tax, 2))}
            }
        ],
        "ttl": "P1D"
    }

# API Endpoints

@app.get("/")
async def root():
    """Health check endpoint"""
    return {
        "status": "active",
        "bpp_id": config["bpp_id"],
        "bpp_uri": config["bpp_uri"],
        "version": "1.0.0",
        "timestamp": datetime.utcnow().isoformat()
    }

@app.post("/search")
async def search(request: SearchRequest):
    """
    ONDC Search API
    Returns catalog based on search intent
    """
    try:
        # Filter catalog based on intent
        items = filter_catalog(request.message.intent)
        
        # Build response
        response_context = create_context(
            action="on_search",
            bap_id=request.context.bap_id,
            bap_uri=request.context.bap_uri,
            transaction_id=request.context.transaction_id,
            message_id=str(uuid.uuid4())
        )
        
        # Build catalog
        catalog_response = {
            "bpp/descriptor": config["provider"]["descriptor"],
            "bpp/providers": [
                {
                    "id": config["provider"]["id"],
                    "descriptor": config["provider"]["descriptor"],
                    "categories": catalog.get("categories", []),
                    "items": items,
                    "fulfillments": [
                        {
                            "id": "F1",
                            "type": "Delivery"
                        }
                    ],
                    "locations": [
                        {
                            "id": "L1",
                            "gps": "12.9716,77.5946",
                            "address": {
                                "street": "123 Main Street",
                                "city": "Bangalore",
                                "state": "Karnataka",
                                "country": "IND",
                                "area_code": "560001"
                            }
                        }
                    ]
                }
            ]
        }
        
        return {
            "context": response_context,
            "message": {
                "catalog": catalog_response
            }
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/select")
async def select(request: SelectRequest):
    """
    ONDC Select API
    Returns quote for selected items
    """
    try:
        order = request.message.order
        items = order.get("items", [])
        
        # Calculate quote
        quote = calculate_quote(items)
        
        # Build response
        response_context = create_context(
            action="on_select",
            bap_id=request.context.bap_id,
            bap_uri=request.context.bap_uri,
            transaction_id=request.context.transaction_id,
            message_id=str(uuid.uuid4())
        )
        
        return {
            "context": response_context,
            "message": {
                "order": {
                    "provider": {
                        "id": config["provider"]["id"],
                        "descriptor": config["provider"]["descriptor"]
                    },
                    "items": items,
                    "quote": quote,
                    "fulfillments": [
                        {
                            "id": "F1",
                            "type": "Delivery",
                            "state": {
                                "descriptor": {
                                    "code": "Serviceable"
                                }
                            },
                            "tracking": False
                        }
                    ]
                }
            }
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/init")
async def init(request: InitRequest):
    """
    ONDC Init API
    Initialize order with billing and fulfillment details
    """
    try:
        order = request.message.order
        items = order.get("items", [])
        
        # Calculate quote
        quote = calculate_quote(items)
        
        # Build response
        response_context = create_context(
            action="on_init",
            bap_id=request.context.bap_id,
            bap_uri=request.context.bap_uri,
            transaction_id=request.context.transaction_id,
            message_id=str(uuid.uuid4())
        )
        
        return {
            "context": response_context,
            "message": {
                "order": {
                    "provider": {
                        "id": config["provider"]["id"],
                        "descriptor": config["provider"]["descriptor"]
                    },
                    "items": items,
                    "billing": order.get("billing"),
                    "fulfillments": order.get("fulfillments"),
                    "quote": quote,
                    "payment": {
                        "type": "ON-ORDER",
                        "collected_by": "BAP",
                        "status": "NOT-PAID"
                    },
                    "tags": [
                        {
                            "code": "bpp_terms",
                            "list": [
                                {
                                    "code": "tax_number",
                                    "value": "GSTIN1234567890"
                                },
                                {
                                    "code": "provider_tax_number",
                                    "value": "GSTIN0987654321"
                                }
                            ]
                        }
                    ]
                }
            }
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/confirm")
async def confirm(request: ConfirmRequest):
    """
    ONDC Confirm API
    Confirm order and return order ID
    """
    try:
        order = request.message.order
        items = order.get("items", [])
        
        # Generate order ID
        order_id = f"ORD-{uuid.uuid4().hex[:12].upper()}"
        
        # Calculate quote
        quote = calculate_quote(items)
        
        # Build response
        response_context = create_context(
            action="on_confirm",
            bap_id=request.context.bap_id,
            bap_uri=request.context.bap_uri,
            transaction_id=request.context.transaction_id,
            message_id=str(uuid.uuid4())
        )
        
        return {
            "context": response_context,
            "message": {
                "order": {
                    "id": order_id,
                    "state": "Created",
                    "provider": {
                        "id": config["provider"]["id"],
                        "descriptor": config["provider"]["descriptor"]
                    },
                    "items": items,
                    "billing": order.get("billing"),
                    "fulfillments": [
                        {
                            "id": "F1",
                            "type": "Delivery",
                            "state": {
                                "descriptor": {
                                    "code": "Pending"
                                }
                            },
                            "tracking": False,
                            "start": {
                                "time": {
                                    "range": {
                                        "start": datetime.utcnow().isoformat() + "Z",
                                        "end": datetime.utcnow().isoformat() + "Z"
                                    }
                                }
                            },
                            "end": {
                                "location": order.get("fulfillments", [{}])[0].get("end", {}).get("location"),
                                "time": {
                                    "range": {
                                        "start": datetime.utcnow().isoformat() + "Z",
                                        "end": datetime.utcnow().isoformat() + "Z"
                                    }
                                }
                            }
                        }
                    ],
                    "quote": quote,
                    "payment": order.get("payment"),
                    "created_at": datetime.utcnow().isoformat() + "Z",
                    "updated_at": datetime.utcnow().isoformat() + "Z"
                }
            }
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/status")
async def status(request: StatusRequest):
    """
    ONDC Status API
    Return order status
    """
    try:
        order_id = request.message.order_id
        
        # Build response
        response_context = create_context(
            action="on_status",
            bap_id=request.context.bap_id,
            bap_uri=request.context.bap_uri,
            transaction_id=request.context.transaction_id,
            message_id=str(uuid.uuid4())
        )
        
        return {
            "context": response_context,
            "message": {
                "order": {
                    "id": order_id,
                    "state": "In-progress",
                    "provider": {
                        "id": config["provider"]["id"],
                        "descriptor": config["provider"]["descriptor"]
                    },
                    "fulfillments": [
                        {
                            "id": "F1",
                            "type": "Delivery",
                            "state": {
                                "descriptor": {
                                    "code": "Out-for-delivery"
                                }
                            },
                            "tracking": True,
                            "tracking_url": f"https://track.example.com/{order_id}"
                        }
                    ],
                    "updated_at": datetime.utcnow().isoformat() + "Z"
                }
            }
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/track")
async def track(request: Request):
    """
    ONDC Track API
    Return tracking information
    """
    try:
        data = await request.json()
        order_id = data.get("message", {}).get("order_id")
        
        # Build response
        response_context = create_context(
            action="on_track",
            bap_id=data["context"]["bap_id"],
            bap_uri=data["context"]["bap_uri"],
            transaction_id=data["context"]["transaction_id"],
            message_id=str(uuid.uuid4())
        )
        
        return {
            "context": response_context,
            "message": {
                "tracking": {
                    "url": f"https://track.example.com/{order_id}",
                    "status": "active"
                }
            }
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/cancel")
async def cancel(request: Request):
    """
    ONDC Cancel API
    Cancel order
    """
    try:
        data = await request.json()
        order_id = data.get("message", {}).get("order_id")
        cancellation_reason = data.get("message", {}).get("cancellation_reason_id")
        
        # Build response
        response_context = create_context(
            action="on_cancel",
            bap_id=data["context"]["bap_id"],
            bap_uri=data["context"]["bap_uri"],
            transaction_id=data["context"]["transaction_id"],
            message_id=str(uuid.uuid4())
        )
        
        return {
            "context": response_context,
            "message": {
                "order": {
                    "id": order_id,
                    "state": "Cancelled",
                    "cancellation": {
                        "cancelled_by": "BUYER",
                        "reason": {
                            "id": cancellation_reason
                        }
                    },
                    "updated_at": datetime.utcnow().isoformat() + "Z"
                }
            }
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/update")
async def update(request: Request):
    """
    ONDC Update API
    Update order
    """
    try:
        data = await request.json()
        
        # Build response
        response_context = create_context(
            action="on_update",
            bap_id=data["context"]["bap_id"],
            bap_uri=data["context"]["bap_uri"],
            transaction_id=data["context"]["transaction_id"],
            message_id=str(uuid.uuid4())
        )
        
        return {
            "context": response_context,
            "message": {
                "order": data.get("message", {}).get("order", {})
            }
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/rating")
async def rating(request: Request):
    """
    ONDC Rating API
    Submit rating
    """
    try:
        data = await request.json()
        
        # Build response
        response_context = create_context(
            action="on_rating",
            bap_id=data["context"]["bap_id"],
            bap_uri=data["context"]["bap_uri"],
            transaction_id=data["context"]["transaction_id"],
            message_id=str(uuid.uuid4())
        )
        
        return {
            "context": response_context,
            "message": {
                "feedback_ack": True
            }
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/support")
async def support(request: Request):
    """
    ONDC Support API
    Get support information
    """
    try:
        data = await request.json()
        
        # Build response
        response_context = create_context(
            action="on_support",
            bap_id=data["context"]["bap_id"],
            bap_uri=data["context"]["bap_uri"],
            transaction_id=data["context"]["transaction_id"],
            message_id=str(uuid.uuid4())
        )
        
        return {
            "context": response_context,
            "message": {
                "support": {
                    "phone": "+91-9876543210",
                    "email": "support@example.com",
                    "url": "https://support.example.com"
                }
            }
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=5555)

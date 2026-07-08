# ONDC Reference BPP Microservice

A complete Reference BPP (Buyer Provider Platform) microservice implementation for ONDC protocol testing and development.

## Features

- ✅ **Complete ONDC Beckn Protocol v1.2.0** - All standard actions implemented
- ✅ **Multi-Domain Support** - Retail, F&B, Personal Care, Electronics, Food Logistics, Mobility, Agriculture, Fashion
- ✅ **Callback Integration** - Automatic responses to main application
- ✅ **Signature Headers** - ONDC-compliant request signing
- ✅ **Timestamp Generation** - Protocol-compliant timestamps
- ✅ **Domain Selector** - Dynamic domain switching
- ✅ **Internal Catalog** - Pre-configured demo products
- ✅ **Payload Generators** - Automated response generation

## Quick Start

### 1. Install Dependencies

```bash
cd retail-bpp
npm install
```

### 2. Configure Environment

Copy the `.env` file from your main project or create one:

```bash
# BPP Configuration
BPP_ID=ondc.example.bpp
BPP_URI=http://localhost:5050
DOMAIN=nic2004:52110
CITY=std:080
CALLBACK_URL=http://localhost:8080/api/ondc/callback

# Optional: Security keys (demo keys used by default)
SIGNING_PUBLIC_KEY=demo-public-key
SIGNING_PRIVATE_KEY=demo-private-key
```

### 3. Start the BPP Service

```bash
npm start
```

The service will start on `http://localhost:5050` and display:
```
🚀 ONDC BPP Service running on port 5050
📋 BPP ID: ondc.example.bpp
🌐 BPP URI: http://localhost:5050
🏙️ City: std:080
🌍 Domain: nic2004:52110
📦 Supported Domains: 8
🔗 Callback URL: http://localhost:8080/api/ondc/callback
```

## API Endpoints

### ONDC Protocol Endpoints

All endpoints accept POST requests with ONDC-compliant JSON payloads:

- `POST /search` - Search for products/services
- `POST /on_search` - Receive search results (callback)
- `POST /select` - Select items for purchase
- `POST /on_select` - Receive selection confirmation (callback)
- `POST /init` - Initialize order
- `POST /on_init` - Receive order initialization (callback)
- `POST /confirm` - Confirm order
- `POST /on_confirm` - Receive order confirmation (callback)
- `POST /status` - Check order status
- `POST /on_status` - Receive status update (callback)
- `POST /track` - Track order
- `POST /on_track` - Receive tracking information (callback)
- `POST /cancel` - Cancel order
- `POST /on_cancel` - Receive cancellation confirmation (callback)
- `POST /support` - Request support
- `POST /on_support` - Receive support information (callback)
- `POST /rating` - Submit rating
- `POST /on_rating` - Receive rating confirmation (callback)
- `POST /update` - Update order
- `POST /on_update` - Receive update confirmation (callback)

### Configuration Endpoints

- `GET /health` - Health check
- `GET /api/config` - Get current BPP configuration
- `POST /api/config` - Update BPP configuration
- `GET /api/catalog` - Get catalog for current domain
- `GET /api/catalog?domain=nic2004:55201` - Get catalog for specific domain

## Supported Domains

| Domain Code | Category | Sample Products |
|-------------|----------|-----------------|
| `nic2004:52110` | Retail | Wireless headphones, cotton t-shirts |
| `nic2004:55201` | F&B | Butter chicken, gulab jamun |
| `nic2004:60212` | Food Logistics | Standard delivery services |
| `nic2004:60221` | Mobility | City cab rides |
| `nic2004:01111` | Agriculture | Organic tomatoes |
| `nic2004:14101` | Fashion | Designer silk sarees |
| `nic2004:26401` | Electronics | Smartphone X Pro |
| `nic2004:20221` | Personal Care | Hydrating face cream |

## Testing

### Automated Tests

Run the complete test suite:

```bash
npm test
```

This will test all endpoints and verify callback functionality.

### Manual Testing with cURL

#### Search Request
```bash
curl -X POST http://localhost:5050/search \
  -H "Content-Type: application/json" \
  -d '{
    "context": {
      "domain": "nic2004:52110",
      "action": "search",
      "version": "1.2.0",
      "bap_id": "ondc.example.bap",
      "bap_uri": "http://localhost:8081",
      "transaction_id": "txn-123456",
      "message_id": "msg-123456",
      "timestamp": "'$(date -u +%Y-%m-%dT%H:%M:%S.%3NZ)'",
      "ttl": "PT30S"
    },
    "message": {
      "intent": {
        "item": {
          "descriptor": {
            "name": "headphones"
          }
        }
      }
    }
  }'
```

#### Select Request
```bash
curl -X POST http://localhost:5050/select \
  -H "Content-Type: application/json" \
  -d '{
    "context": {
      "domain": "nic2004:52110",
      "action": "select",
      "version": "1.2.0",
      "bap_id": "ondc.example.bap",
      "bap_uri": "http://localhost:8081",
      "bpp_id": "ondc.example.bpp",
      "bpp_uri": "http://localhost:5050",
      "transaction_id": "txn-123456",
      "message_id": "msg-select-123456",
      "timestamp": "'$(date -u +%Y-%m-%dT%H:%M:%S.%3NZ)'",
      "ttl": "PT30S"
    },
    "message": {
      "order": {
        "items": [
          {
            "id": "item-001",
            "quantity": {
              "count": 1
            }
          }
        ]
      }
    }
  }'
```

#### Init Request
```bash
curl -X POST http://localhost:5050/init \
  -H "Content-Type: application/json" \
  -d '{
    "context": {
      "domain": "nic2004:52110",
      "action": "init",
      "version": "1.2.0",
      "bap_id": "ondc.example.bap",
      "bap_uri": "http://localhost:8081",
      "bpp_id": "ondc.example.bpp",
      "bpp_uri": "http://localhost:5050",
      "transaction_id": "txn-123456",
      "message_id": "msg-init-123456",
      "timestamp": "'$(date -u +%Y-%m-%dT%H:%M:%S.%3NZ)'",
      "ttl": "PT30S"
    },
    "message": {
      "order": {
        "provider": {
          "id": "demo-provider-1"
        },
        "items": [
          {
            "id": "item-001",
            "quantity": {
              "count": 1
            }
          }
        ],
        "billing": {
          "name": "John Doe",
          "address": {
            "door": "123",
            "building": "Test Building",
            "street": "Test Street",
            "locality": "Test Locality",
            "city": "Bangalore",
            "state": "Karnataka",
            "country": "India",
            "area_code": "560001"
          },
          "email": "john@example.com",
          "phone": "+91-9999999999"
        },
        "fulfillment": {
          "type": "Delivery",
          "end": {
            "location": {
              "gps": "12.9716,77.5946",
              "address": {
                "door": "456",
                "building": "Delivery Building",
                "street": "Delivery Street",
                "locality": "Delivery Locality",
                "city": "Bangalore",
                "state": "Karnataka",
                "country": "India",
                "area_code": "560001"
              }
            },
            "contact": {
              "phone": "+91-8888888888",
              "email": "delivery@example.com"
            }
          }
        }
      }
    }
  }'
```

## Integration with Main App

The BPP service automatically sends callback responses to your main application at:
`http://localhost:8080/api/ondc/callback`

### Callback Flow:
1. **BAP Request** → BPP receives request
2. **BPP Processing** → Generates ONDC-compliant response
3. **Callback Sent** → Response sent to main app callback URL
4. **Main App Logs** → Callbacks appear in BPP Response Viewer

## Configuration

### Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `5050` | Server port |
| `BPP_ID` | `ondc.example.bpp` | BPP identifier |
| `BPP_URI` | `http://localhost:5050` | BPP endpoint URL |
| `DOMAIN` | `nic2004:52110` | Default domain |
| `CITY` | `std:080` | City code |
| `CALLBACK_URL` | `http://localhost:8080/api/ondc/callback` | Main app callback URL |

### Dynamic Configuration

Update BPP settings at runtime:

```bash
curl -X POST http://localhost:5050/api/config \
  -H "Content-Type: application/json" \
  -d '{
    "domain": "nic2004:55201",
    "city": "std:044"
  }'
```

## Architecture

```
retail-bpp/
├── index.js              # Main server with all ONDC endpoints
├── utils/
│   ├── signature.js      # Cryptographic signing utilities
│   ├── callback.js       # Callback sending to main app
│   └── payloadGenerator.js # Response payload generators
├── catalog/
│   └── index.js          # Multi-domain product catalogs
├── config/
│   └── index.js          # BPP configuration management
├── test-scripts/
│   └── test-search.js    # Automated testing suite
├── package.json          # Dependencies
├── README.md            # This documentation
└── .env                 # Environment configuration
```

## Development

### Adding New Domains

1. Add domain catalog to `catalog/index.js`
2. Update supported domains in `config/index.js`
3. Test with domain-specific requests

### Custom Payloads

Modify response generators in `utils/payloadGenerator.js` to customize:
- Product catalogs
- Pricing information
- Provider details
- Fulfillment options

## Troubleshooting

### Common Issues

1. **Port already in use**: Change PORT in environment or kill existing process
2. **Callback failures**: Check main app is running on port 8080
3. **Domain not supported**: Verify domain code is in supported list
4. **Signature errors**: Use demo keys for testing

### Debug Mode

Enable detailed logging:
```bash
DEBUG=* npm start
```

## License

MIT License - Use for ONDC protocol testing and development.
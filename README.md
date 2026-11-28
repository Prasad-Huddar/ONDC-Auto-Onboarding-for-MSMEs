# ONDC Auto-OnBoarder for MSMEs

An AI-powered platform that automates **ONDC (Open Network for Digital Commerce)** seller onboarding for Micro, Small, and Medium Enterprises (MSMEs) — cutting technical onboarding from weeks to hours across **Document KYC OCR**, **Multi-Tier Visual Catalog Generation**, **NIC-2004 Taxonomy Mapping**, **Compliance Auto-Fix**, **One-Click BPP Seller App Generation**, and **Live Beckn v1.2.0 API Testing**.

- **Frontend (Vercel)**: `https://ondcformsme.vercel.app`
- **Backend API & BPP (Render)**: `https://ondc-auto-onboarding-for-msmes.onrender.com`
- **Database (Supabase PostgreSQL)**: `https://sbepdjqhtjbupgqajrud.supabase.co`
- **GitHub Repository**: `https://github.com/Prasad-Huddar/ONDC-Auto-Onboarding-for-MSMEs.git`

---

## Expectations, KPIs & Deliverables (SoW)

| Area | Implemented Capability | Key Files |
|---|---|---|
| **Automated Onboarding (OCR/NLP)** | **PaddleOCR (`PP-OCRv5`) + `pypdfium2`** local extraction with **`pdf-parse`** and **Gemini 3.5 Flash-Lite / OpenAI Vision** cloud fallback for PDFs & images; extracts & validates GSTIN, PAN, Udyam, IFSC (11-char RBI), Bank A/c, Legal Name, Address into `business_profiles` | [paddle_ocr.py](python/paddle_ocr.py), [paddleOCRService.ts](server/services/paddleOCRService.ts), [realAIService.ts](server/services/realAIService.ts), [documentValidationService.ts](server/services/documentValidationService.ts) |
| **Computer Vision Catalog** | 4-tier hybrid pipeline: **YOLOv11 (`yolo11s.pt` + `yolo11s-cls.pt`)** -> **Cloud Vision (Gemini 3.5 Flash-Lite / GPT-4o-mini)** -> **Open-Vocabulary SigLIP (`Xenova/siglip-base-patch16-224` ONNX, 109+ Indian retail classes + `sharp` foreground bbox)** -> **TensorFlow.js (`coco-ssd` + `MobileNetV2` GCS CDN)** + **K-Means / Sharp perceptual color extraction** | [product_detect.py](python/product_detect.py), [productVisionService.ts](server/services/productVisionService.ts), [retailSiglipEmbeddings.json](server/data/retailSiglipEmbeddings.json), [products.ts](server/routes/products.ts), [ProductCatalog.tsx](client/pages/ProductCatalog.tsx) |
| **Taxonomy & Compliance-by-Default** | Multi-signal **NIC-2004 / ONDC v1.2.0 (`ONDC:RET10`–`RET18`)** matcher with HSN & GST rates, 4-section Compliance Engine, and one-click AI Auto-Fix for descriptions, HSN codes, currency & taxonomy | [ondcTaxonomy.ts](shared/ondcTaxonomy.ts), [taxonomyMappingService.ts](server/services/taxonomyMappingService.ts), [compliance.ts](server/routes/compliance.ts), [ComplianceCheck.tsx](client/pages/ComplianceCheck.tsx) |
| **One-Click Seller App & API Specs** | Synthesizes **Ed25519 / X25519** keys, `bpp-config.json`, `ondc-catalog.json`, Beckn payload templates & **OpenAPI 3.0.3 Spec** (`/api/bpp/openapi.json`) + reference backend (`retail-bpp/`) | [bppAutoGenerationService.ts](server/services/bppAutoGenerationService.ts), [bpp.ts](server/routes/bpp.ts), [server/bpp/index.ts](server/bpp/index.ts), [retail-bpp/index.js](retail-bpp/index.js) |
| **AI-Automated API Testing** | Auto-fills buyer, provider, item & order parameters via `/api/ondc/auto-fill`, tracks live KPI readiness scorecard, executes 6-step Beckn flow (`search` -> `select` -> `init` -> `confirm` -> `status` -> `track`), logs real quotes & callbacks | [ondc-api-testing.ts](server/routes/ondc-api-testing.ts), [APITesting.tsx](client/pages/APITesting.tsx), [OrderManagement.tsx](client/pages/OrderManagement.tsx) |
| **Video & Voice Flow Walkthrough** | Chaptered **HD walkthrough video (`mp4`) + synchronized Windows SAPI voice narration (`wav`)** and interactive pipeline explorer at `/how-it-works` | [HowItWorks.tsx](client/pages/HowItWorks.tsx), [public/media/walkthrough](public/media/walkthrough) |

---

## System Architecture & End-to-End Module Mapping

![ONDC Auto-OnBoarder Color System Architecture](public/architecture.svg)

### Color-Coded Interactive Architecture Diagram

```mermaid
flowchart TB
    classDef feNode fill:#312e81,stroke:#818cf8,stroke-width:2px,color:#eef2ff
    classDef proxyNode fill:#0c4a6e,stroke:#38bdf8,stroke-width:2px,color:#e0f2fe
    classDef beNode fill:#064e3b,stroke:#34d399,stroke-width:2px,color:#ecfdf5
    classDef aiOcr fill:#78350f,stroke:#fbbf24,stroke-width:2px,color:#fef3c7
    classDef aiVis fill:#881337,stroke:#fb7185,stroke-width:2px,color:#ffe4e6
    classDef dbNode fill:#14532d,stroke:#4ade80,stroke-width:2px,color:#dcfce7

    subgraph FE["1. Frontend Layer — Vercel React 18 SPA (ondcformsme.vercel.app)"]
        direction LR
        UI_AUTH["Clerk Auth & App Shell<br/>AppLayout.tsx + HowItWorks.tsx"]:::feNode
        UI_DOCS["Business KYC Upload<br/>BusinessDocuments.tsx"]:::feNode
        UI_CAT["YOLOv11 Catalog UI<br/>ProductCatalog.tsx"]:::feNode
        UI_TAX["Taxonomy & Compliance<br/>TaxonomyMapping + ComplianceCheck"]:::feNode
        UI_BPP["1-Click BPP & AI Testing<br/>BPPConfiguration + APITesting.tsx"]:::feNode
    end

    subgraph PROXY["2. Vercel Edge Proxy (vercel.json)"]
        V_REWRITE["/api/* & /uploads/* -> ondc-auto-onboarding-for-msmes.onrender.com<br/>/* -> /index.html SPA Router"]:::proxyNode
    end

    subgraph BE["3. Backend & Beckn BPP Server — Render Node Express 5 (server/)"]
        direction LR
        API_DOCS["KYC & Docs API<br/>business-docs.ts, documents.ts"]:::beNode
        API_PROD["Product Catalog API<br/>routes/products.ts"]:::beNode
        API_COMP["Taxonomy & Compliance API<br/>routes/compliance.ts"]:::beNode
        API_BPP["One-Click BPP & OpenAPI<br/>routes/bpp.ts, deployment.ts"]:::beNode
        BPP_BECKN["Live Beckn v1.2.0 BPP Engine<br/>server/bpp/index.ts + ondc-api-testing.ts"]:::beNode
    end

    subgraph AI["4. AI / Computer Vision / ONDC Intelligence Layer"]
        direction LR
        AI_OCR["PaddleOCR PP-OCRv5 + pypdfium2 + pdf-parse<br/>Cloud Fallback: Gemini 3.5 Flash-Lite / GPT-4o-mini<br/>realAIService.ts + documentValidationService.ts"]:::aiOcr
        AI_YOLO["YOLOv11s/cls -> Gemini/OpenAI Cloud Vision<br/>-> SigLIP ONNX (109+ Retail Classes) + Sharp BBox<br/>-> TensorFlow.js (COCO-SSD + MobileNetV2) + Color AI"]:::aiVis
        AI_TAX["ONDC NIC-2004 & HSN/GST Matcher<br/>ONDC:RET10 - RET18 Engine<br/>shared/ondcTaxonomy.ts"]:::aiOcr
        AI_GEN["Ed25519 / X25519 Keygen & Specs<br/>bpp-config, ondc-catalog, OpenAPI 3.0.3<br/>bppAutoGenerationService.ts"]:::aiVis
    end

    subgraph DB["5. Database Layer — Supabase PostgreSQL TLS (28 Verified Tables)"]
        direction LR
        TBL_KYC[("Identity & KYC<br/>users, documents,<br/>business_profiles")]:::dbNode
        TBL_CAT[("Catalog & Taxonomy<br/>products, product_analysis,<br/>taxonomy_mappings")]:::dbNode
        TBL_COMP[("Compliance Reports<br/>compliance_checks,<br/>compliance_reports, issues")]:::dbNode
        TBL_BPP[("BPP & Orders<br/>bpp_configurations, orders,<br/>api_logs, callback_logs")]:::dbNode
    end

    style FE fill:#1e1b4b,stroke:#6366f1,stroke-width:2px,color:#e0e7ff
    style PROXY fill:#082f49,stroke:#0ea5e9,stroke-width:2px,color:#bae6fd
    style BE fill:#022c22,stroke:#10b981,stroke-width:2px,color:#d1fae5
    style AI fill:#2e1018,stroke:#f59e0b,stroke-width:2px,color:#fef3c7
    style DB fill:#052e16,stroke:#22c55e,stroke-width:2px,color:#dcfce7

    FE --> PROXY --> BE
    API_DOCS --> AI_OCR --> TBL_KYC
    API_PROD --> AI_YOLO --> TBL_CAT
    API_COMP --> AI_TAX --> TBL_CAT
    API_COMP --> TBL_COMP
    API_BPP --> AI_GEN --> TBL_BPP
    BPP_BECKN --> TBL_BPP
```

### End-to-End MSME Onboarding & Beckn Protocol Sequence

```mermaid
sequenceDiagram
    autonumber
    actor Seller as MSME Seller (Browser)
    participant UI as Vercel SPA (React 18)
    participant API as Render API + BPP (Express 5)
    participant AI as AI Engines (PaddleOCR / YOLOv11 / SigLIP / TF.js / Cloud Vision)
    participant DB as Supabase PostgreSQL

    Seller->>UI: Upload GST / PAN / Udyam / Bank PDF or Image
    UI->>API: POST /api/business-docs/upload
    API->>AI: PaddleOCR PP-OCRv5 -> pdf-parse/pypdfium2 -> Gemini 3.5/OpenAI
    AI-->>API: Validated GSTIN, PAN, Udyam, IFSC, Legal Name, Address
    API->>DB: Upsert documents & business_profiles
    API-->>UI: Populated Seller KYC Profile

    Seller->>UI: Upload Product Images + Base Prices
    UI->>API: POST /api/products/analyze-batch
    API->>AI: YOLOv11 -> Cloud Vision -> SigLIP (ONNX) -> TF.js (COCO-SSD + MobileNetV2)
    AI-->>API: Subject BBoxes, Retail Names, Hex Colors, NIC-2004 Category
    API->>DB: Store products, product_analysis & taxonomy_mappings
    API-->>UI: Catalog Cards with SVG BBox Overlays & Swatches

    Seller->>UI: Run Compliance Check & Auto-Fix
    UI->>API: GET /api/compliance/run + POST /api/compliance/schema/auto-fix
    API->>DB: Update descriptions, HSN, INR & compliance_reports

    Seller->>UI: One-Click Generate BPP Seller App
    UI->>API: POST /api/bpp/generate
    API-->>DB: Save Ed25519/X25519 keys, Catalog, Templates & OpenAPI 3.0.3 Spec

    Seller->>UI: Open API Testing (Auto-Filled) & Run AI Full Lifecycle
    UI->>API: GET /api/ondc/auto-fill & POST /api/ondc/run-flow
    API->>API: Live /search -> /select -> /init -> /confirm -> /status -> /track
    API->>DB: Persist real quote, order & async on_* callback_logs
    API-->>UI: 100% KPI Scorecard & Live Order Confirmation
```

---

## Project Folder Structure

```text
c:\ONDC V1
├── client/                         # React 18 + Vite + Tailwind + Radix UI frontend
│   ├── components/                 # Shared UI primitives, AppLayout, Logo, Sidebar
│   ├── context/                    # Auth, Workflow, Notifications, Settings, Persistence
│   ├── lib/                        # Validation & Vitest unit specs
│   └── pages/                      # Core onboarding modules + /how-it-works Video & Voice player
├── server/                         # Express 5 TypeScript backend & ONDC BPP engine
│   ├── bpp/index.ts                # Live Beckn /search, /select, /init, /confirm, /status, /track, /cancel
│   ├── data/                       # Precomputed SigLIP retail embeddings (109+ ONDC classes)
│   ├── routes/                     # REST endpoints (documents, products, compliance, bpp, deployment, ondc-api-testing)
│   ├── services/                   # PaddleOCR, YOLOv11, SigLIP ONNX, TensorFlow.js (COCO-SSD/MobileNetV2), Taxonomy & BPP
│   ├── validators/ondcValidator.ts # ONDC v1.2.0 schema & profile validator
│   ├── db.ts                       # Supabase TLS PostgreSQL pool & schema bootstrap
│   └── index.ts                    # Server bootstrap, static uploads & route registry
├── shared/ondcTaxonomy.ts          # NIC-2004 & ONDC:RET10-RET18 domains, HSN, GST & matcher
├── python/                         # Local AI microservices
│   ├── paddle_ocr.py               # PP-OCRv5 detection/recognition + pypdfium2 PDF extraction
│   └── product_detect.py           # YOLOv11s detection + YOLO11s-cls + K-Means perceptual colors
├── database/supabase_setup.sql     # Complete canonical PostgreSQL DDL for Supabase
├── scripts/                        # DB bootstrap & walkthrough video/voice generation scripts
├── retail-bpp/                     # Standalone ONDC Reference BPP Seller App & payload/catalog sync
├── public/media/walkthrough/       # 6 narrated HD chapter MP4s, WAV voiceovers, posters & manifest
├── vercel.json                     # Vercel API + Uploads proxy rewrites & SPA routing
├── render.yaml                     # Render Node Web Service blueprint
└── Dockerfile                      # Optional all-in-one Node 20 + Python 3.11 container
```

---

## Deployment Setup (Vercel + Render + Supabase)

### 1. Database — Supabase PostgreSQL
1. Open your Supabase project (`https://sbepdjqhtjbupgqajrud.supabase.co`).
2. Either run the canonical DDL in [database/supabase_setup.sql](database/supabase_setup.sql) inside the Supabase SQL Editor, or push automatically from CLI:
   ```bash
   pnpm db:setup
   ```
   *(Uses SSL automatically whenever `DATABASE_URL` points to `supabase.co` or `DB_SSL=true` is set.)*

### 2. Backend — Render (`Web Service` -> Node)
Connect `https://github.com/Prasad-Huddar/ONDC-Auto-Onboarding-for-MSMEs.git` (`master` branch) using [render.yaml](render.yaml):
- **Build Command**: `npm install -g pnpm && pnpm install --no-frozen-lockfile && pnpm build`
- **Start Command**: `pnpm start`
- **Health Check Path**: `/api/ping`
- **Required Environment Variables on Render**:
  - `NODE_ENV=production`
  - `DB_SSL=true`
  - `DATABASE_URL=postgresql://postgres:<DB_PASSWORD>@db.sbepdjqhtjbupgqajrud.supabase.co:5432/postgres`
  - `SUPABASE_URL=https://sbepdjqhtjbupgqajrud.supabase.co`
  - `SUPABASE_PUBLISHABLE_KEY=sb_publishable_xoYtQnEq6lLarJ1LUYztVg_tyu3-2Hg`
  - `GEMINI_API_KEY=<your-gemini-key>` *(powers cloud OCR for scanned PDFs/images & product vision when Render runs without local Python weights)*
  - `OPENAI_API_KEY=<your-openai-key>` *(secondary cloud Vision/OCR fallback)*
  - `CLERK_SECRET_KEY=<your-clerk-secret>`

*(For an all-in-one container running native Python **PaddleOCR PP-OCRv5 + YOLOv11** on cloud hosts with >=2 GB RAM, deploy with [Dockerfile](Dockerfile).)*

### 3. Frontend — Vercel
Connect the same `master` branch in Vercel:
- **Framework Preset**: Vite
- **Build Command**: `pnpm build:client`
- **Output Directory**: `dist/spa`
- **Environment Variables on Vercel**:
  - `VITE_CLERK_PUBLISHABLE_KEY=<your-clerk-publishable-key>`
  - `VITE_SUPABASE_URL=https://sbepdjqhtjbupgqajrud.supabase.co`
  - `VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_xoYtQnEq6lLarJ1LUYztVg_tyu3-2Hg`
- [vercel.json](vercel.json) automatically proxies `/api/*` and `/uploads/*` to `https://ondc-auto-onboarding-for-msmes.onrender.com` and handles client-side SPA routes cleanly.

---

## Local Development

```bash
pnpm install
pnpm db:setup
pnpm dev
```

Verify types, unit tests, and production builds:

```bash
pnpm typecheck
pnpm test
pnpm build
```

---

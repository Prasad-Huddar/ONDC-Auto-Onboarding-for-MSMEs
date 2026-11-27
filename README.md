# ONDC Auto-OnBoarder for MSMEs

An AI-powered platform that automates **ONDC (Open Network for Digital Commerce)** seller onboarding for Micro, Small, and Medium Enterprises (MSMEs) — cutting technical onboarding from weeks to hours across **Document KYC OCR**, **YOLOv11 Visual Catalog Generation**, **NIC-2004 Taxonomy Mapping**, **Compliance Auto-Fix**, **One-Click BPP Seller App Generation**, and **Live Beckn v1.2.0 API Testing**.

- **Frontend (Vercel)**: `https://ondcformsme.vercel.app`
- **Backend API & BPP (Render)**: `https://ondc-auto-onboarding-for-msmes.onrender.com`
- **Database (Supabase PostgreSQL)**: `https://sbepdjqhtjbupgqajrud.supabase.co`
- **GitHub Repository**: `https://github.com/Prasad-Huddar/ONDC-Auto-Onboarding-for-MSMEs.git`

---

## Expectations, KPIs & Deliverables (SoW)

| Area | Implemented Capability | Key Files |
|---|---|---|
| **Automated Onboarding (OCR/NLP)** | **PaddleOCR (`PP-OCRv5`) + `pypdfium2`** local extraction with **Gemini 2.0 Flash / OpenAI Vision** cloud fallback for PDFs & images; extracts & validates GSTIN, PAN, Udyam, IFSC (11-char RBI), Bank A/c, Legal Name, Address into `business_profiles` | [paddle_ocr.py](python/paddle_ocr.py), [paddleOCRService.ts](server/services/paddleOCRService.ts), [realAIService.ts](server/services/realAIService.ts), [documentValidationService.ts](server/services/documentValidationService.ts) |
| **Computer Vision Catalog** | **YOLOv11 (`yolo11s.pt` + `yolo11s-cls.pt`)** object detection & fine classification + bounding-box inset **OpenCV K-Means perceptual color extraction** (with Cloud Vision + `sharp` fallback for Render Free tier) | [product_detect.py](python/product_detect.py), [productVisionService.ts](server/services/productVisionService.ts), [products.ts](server/routes/products.ts), [ProductCatalog.tsx](client/pages/ProductCatalog.tsx) |
| **Taxonomy & Compliance-by-Default** | Multi-signal **NIC-2004 / ONDC v1.2.0 (`ONDC:RET10`–`RET18`)** matcher with HSN & GST rates, 4-section Compliance Engine, and one-click AI Auto-Fix for descriptions, HSN codes, currency & taxonomy | [ondcTaxonomy.ts](shared/ondcTaxonomy.ts), [taxonomyMappingService.ts](server/services/taxonomyMappingService.ts), [compliance.ts](server/routes/compliance.ts), [ComplianceCheck.tsx](client/pages/ComplianceCheck.tsx) |
| **One-Click Seller App & API Specs** | Synthesizes **Ed25519 / X25519** keys, `bpp-config.json`, `ondc-catalog.json`, Beckn payload templates & **OpenAPI 3.0.3 Spec** (`/api/bpp/openapi.json`) + reference backend (`retail-bpp/`) | [bppAutoGenerationService.ts](server/services/bppAutoGenerationService.ts), [bpp.ts](server/routes/bpp.ts), [server/bpp/index.ts](server/bpp/index.ts), [retail-bpp/index.js](retail-bpp/index.js) |
| **AI-Automated API Testing** | Auto-fills buyer, provider, item & order parameters via `/api/ondc/auto-fill`, tracks live KPI readiness scorecard, executes 6-step Beckn flow (`search` -> `select` -> `init` -> `confirm` -> `status` -> `track`), logs real quotes & callbacks | [ondc-api-testing.ts](server/routes/ondc-api-testing.ts), [APITesting.tsx](client/pages/APITesting.tsx), [OrderManagement.tsx](client/pages/OrderManagement.tsx) |
| **Video & Voice Flow Walkthrough** | Chaptered **HD walkthrough video (`mp4`) + synchronized Windows SAPI voice narration (`wav`)** and interactive pipeline explorer at `/how-it-works` | [HowItWorks.tsx](client/pages/HowItWorks.tsx), [public/media/walkthrough](public/media/walkthrough) |

---

## System Architecture & End-to-End Module Mapping

```mermaid
flowchart TB
    subgraph FE["1. Frontend Layer — Vercel SPA (client/)"]
        UI_AUTH["Clerk Auth & AppLayout<br/>client/components/layout/AppLayout.tsx"]
        UI_DOCS["Business KYC Docs<br/>client/pages/BusinessDocuments.tsx"]
        UI_CAT["YOLOv11 Product Catalog<br/>client/pages/ProductCatalog.tsx"]
        UI_TAX["ONDC Taxonomy Mapping<br/>client/pages/TaxonomyMapping.tsx"]
        UI_COMP["Compliance Check & Auto-Fix<br/>client/pages/ComplianceCheck.tsx"]
        UI_BPP["One-Click BPP Config<br/>client/pages/BPPConfiguration.tsx"]
        UI_TEST["AI API Testing & Lifecycle<br/>client/pages/APITesting.tsx"]
        UI_DEMO["Video & Voice Walkthrough<br/>client/pages/HowItWorks.tsx"]
    end

    subgraph PROXY["Vercel Edge Rewrites (vercel.json)"]
        V_REWRITE["/api/* & /uploads/* -> Render<br/>/* -> /index.html SPA"]
    end

    subgraph BE["2. Backend & BPP Engine — Render Node + Express 5 (server/)"]
        API_DOCS["/api/business-docs/* & /api/documents/*<br/>routes/business-docs.ts, documents.ts"]
        API_PROD["/api/products/*<br/>routes/products.ts"]
        API_COMP["/api/compliance/* & /api/taxonomy/*<br/>routes/compliance.ts"]
        API_BPP["/api/bpp/generate, /config, /openapi.json<br/>routes/bpp.ts, bpp-configuration.ts"]
        BPP_BECKN["Live Beckn Seller Endpoints<br/>/search, /select, /init, /confirm, /status, /track, /cancel<br/>server/bpp/index.ts"]
        API_TEST["/api/ondc/auto-fill, /run-flow, /callbacks<br/>routes/ondc-api-testing.ts"]
    end

    subgraph AI["3. AI & Computer Vision Services (Local Python + Cloud Fallback)"]
        AI_OCR["PaddleOCR PP-OCRv5 + pypdfium2<br/>python/paddle_ocr.py -> realAIService.ts<br/>Cloud fallback: Gemini 2.0 Flash / OpenAI Vision"]
        AI_YOLO["YOLOv11s + YOLO11s-cls + K-Means Color<br/>python/product_detect.py -> productVisionService.ts<br/>Cloud fallback: Gemini/OpenAI Vision + Sharp Colors"]
        AI_TAX["Multi-Signal NIC-2004 / HSN / GST Engine<br/>shared/ondcTaxonomy.ts -> taxonomyMappingService.ts"]
        AI_GEN["Ed25519 / X25519 Keygen & Validator<br/>bppAutoGenerationService.ts"]
    end

    subgraph DB["4. Database Layer — Supabase PostgreSQL (TLS)"]
        TBL_KYC[("users, documents,<br/>business_profiles")]
        TBL_CAT[("products, product_analysis,<br/>taxonomy_mappings")]
        TBL_COMP[("compliance_checks, compliance_reports,<br/>compliance_section_scores, compliance_issues")]
        TBL_BPP[("bpp_configurations, ondc_applications,<br/>orders, api_logs, callback_logs")]
    end

    FE --> PROXY --> BE
    API_DOCS --> AI_OCR --> TBL_KYC
    API_PROD --> AI_YOLO --> TBL_CAT
    API_COMP --> AI_TAX --> TBL_COMP
    API_COMP --> TBL_CAT
    API_BPP --> AI_GEN --> TBL_BPP
    API_TEST --> BPP_BECKN --> TBL_BPP
    UI_DEMO -. Plays .-> UI_AUTH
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
│   ├── routes/                     # REST endpoints (documents, products, compliance, bpp, deployment, ondc-api-testing)
│   ├── services/                   # PaddleOCR, YOLOv11 Vision, Taxonomy, Compliance, BPP Generator + __tests__/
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

## Team & Mentorship (KLE Technological University)
- **Industry PoC**: `shuvam.roy01@infosys.com`
- **KLE Mentor**: Soundarya H (`soundarya.hadimani@kletech.ac.in`)
- **Contributors**: Prasad V Huddar, Md Waseem R Naikar, Manish V G, Abhishek Sonnahalli

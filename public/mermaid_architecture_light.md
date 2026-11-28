# ONDC Auto-Onboarding — Light Architecture Flowchart

Below is the Mermaid flowchart forced to a light theme. This will render properly on any platform supporting Mermaid (like GitHub, GitLab, Notion).

```mermaid
%%{
  init: {
    'theme': 'base',
    'themeVariables': {
      'primaryColor': '#ffffff',
      'edgeLabelBackground': '#ffffff',
      'lineColor': '#333333',
      'fontFamily': 'arial',
      'clusterBkg': '#f8fafc',
      'clusterBorder': '#cbd5e1'
    }
  }
}%%
graph TD
    %% Define Styles for Light Theme
    classDef merchant fill:#F8FAFC,stroke:#475569,stroke-width:2px,color:#0F172A;
    classDef auth fill:#F3E8FF,stroke:#7E22CE,stroke-width:2px,color:#4C1D95;
    classDef doc fill:#EFF6FF,stroke:#2563EB,stroke-width:2px,color:#1E3A8A;
    classDef ai fill:#F0FDF4,stroke:#16A34A,stroke-width:2px,color:#14532D;
    classDef tax fill:#ECFCCB,stroke:#65A30D,stroke-width:2px,color:#365314;
    classDef comp fill:#FFF7ED,stroke:#EA580C,stroke-width:2px,color:#9A3412;
    classDef bpp fill:#EEF2FF,stroke:#4F46E5,stroke-width:2px,color:#312E81;
    classDef test fill:#FDF2F8,stroke:#DB2777,stroke-width:2px,color:#831843;
    classDef deploy fill:#FEF2F2,stroke:#DC2626,stroke-width:2px,color:#7F1D1D;
    classDef db fill:#F1F5F9,stroke:#64748B,stroke-width:2px,color:#0F172A;

    %% Node Definitions
    A[MSME Merchant] -->|1. Sign Up or Login| B(Clerk Auth Service)
    
    B -->|Session Created| C[Upload Business Documents<br><small>GST, PAN, FSSAI, Shop License</small>]
    
    C -->|PaddleOCR + pdf-parse + Gemini| DB[(PostgreSQL Database)]
    
    C -->|2. Create Product Catalog| D[Upload Product Images + Descriptions]
    D -->|YOLOv11 + SigLIP ONNX + TF.js + Cloud Vision| E[AI Catalog Generator]
    
    E -->|3. Taxonomy Mapping Engine| F[Maps products to ONDC Categories<br><small>BART-Large-MNLI + Sentence-Transformers</small>]
    F -->|Stores mapped catalog| DB
    
    F -->|4. Cross-Validation| G[ONDC Compliance Engine]
    DB -.->|Retrieves 3 sources| G
    
    G -->|Result: Fail| H[Fix & Retry]
    H --> G
    
    G -->|Result: Pass| I[5. BPP Config Generator]
    I -->|Stores BPP Config| DB
    
    I -->|6. Test Integration| J[API Testing / Sandbox<br><small>on_search, on_select, on_init, on_confirm</small>]
    
    J -->|7. Go Live| K[ONDC Network Registry<br>Production Deployment]

    %% Apply Styles
    class A merchant;
    class B auth;
    class C doc;
    class D,E ai;
    class F tax;
    class G,H comp;
    class I bpp;
    class J test;
    class K deploy;
    class DB db;
```

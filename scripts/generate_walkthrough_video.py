import json
import os
import wave
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = os.getcwd()
MEDIA_DIR = os.path.join(ROOT, "public", "media", "walkthrough")
os.makedirs(MEDIA_DIR, exist_ok=True)

W, H = 1280, 720
FPS = 12

CHAPTERS = [
    {
        "id": 1,
        "wav": "chapter-1.wav",
        "video": "chapter-1.mp4",
        "poster": "chapter-1.png",
        "fallbackSec": 18.0,
        "badge": "ARCHITECTURE & INDUSTRY KPIs",
        "title": "ONDC Auto-OnBoarder for MSMEs",
        "subtitle": "Reducing Seller Onboarding Time from Weeks to Hours",
        "transcript": "Welcome to ONDC Auto-OnBoarder for MSMEs. Small sellers face high technical complexity when joining the Open Network for Digital Commerce. Our AI-powered platform reduces onboarding time from weeks to hours and satisfies every industry KPI: automated KYC document extraction, AI catalog creation, compliance-by-default verification, and one-click BPP Seller App generation backed by Supabase PostgreSQL.",
        "color": (124, 58, 237),
        "accent": (16, 185, 129),
        "nodes": [
            ("MSME Docs", "GST / PAN / Udyam / Bank"),
            ("Product Photos", "YOLOv11 + Color AI"),
            ("Compliance & NIC", "ONDC v1.2.0 Auto-Fix"),
            ("One-Click BPP", "Live Seller App + API"),
        ],
        "highlights": [
            "Automated Onboarding: PaddleOCR PP-OCRv5 + YOLOv11 + NIC-2004 NLP",
            "Compliance-by-Default: 4-Section Audit + Automated Remediation",
            "One-Click Seller App: Ed25519/X25519 Keys, Configs & OpenAPI 3.0.3 Spec",
            "Database Persistence: Live Supabase PostgreSQL (28 Verified Tables)",
        ],
    },
    {
        "id": 2,
        "wav": "chapter-2.wav",
        "video": "chapter-2.mp4",
        "poster": "chapter-2.png",
        "fallbackSec": 18.0,
        "badge": "STAGE 1 — DOCUMENT EXTRACTION",
        "title": "PaddleOCR PP-OCRv5 KYC Pipeline",
        "subtitle": "Offline Model Resolution + pypdfium2 + Spatial Field Pairing",
        "transcript": "Step one: Automated Business Document Extraction. Sellers upload GST certificates, PAN cards, Udyam registrations, FSSAI licenses, or bank proofs as PDFs or images. Our server runs PaddleOCR PP-OCRv5 along with pypdfium2 recovery and spatial bounding-box pairing to extract GSTIN, PAN, IFSC, bank account, legal name, and address, validating every field and storing the verified merchant profile directly into Supabase.",
        "color": (37, 99, 235),
        "accent": (56, 189, 248),
        "nodes": [
            ("PDF / Image", "EXIF + CLAHE Prep"),
            ("PaddleOCR v5", "Det + Rec BBoxes"),
            ("Field Repair", "GSTIN / PAN / IFSC"),
            ("Supabase DB", "business_profiles"),
        ],
        "highlights": [
            "Models Staged Locally: PP-OCRv5_mobile_det & en_PP-OCRv5_mobile_rec",
            "Extracts GSTIN, PAN (derived automatically if needed), Udyam, IFSC, Bank A/c",
            "Validates RBI IFSC (11-char), GST entity codes & PAN structure cleanly",
            "Auto-populates business_profiles in Supabase with array extracted_fields",
        ],
    },
    {
        "id": 3,
        "wav": "chapter-3.wav",
        "video": "chapter-3.mp4",
        "poster": "chapter-3.png",
        "fallbackSec": 18.0,
        "badge": "STAGE 2 — COMPUTER VISION CATALOG",
        "title": "YOLOv11 Detection & Perceptual Color AI",
        "subtitle": "yolo11s.pt + yolo11s-cls.pt + OpenCV K-Means Swatches",
        "transcript": "Step two: Computer Vision Product Catalog Creation using YOLOv11. Sellers upload product photos and set prices or stock quantities. Our Python vision pipeline runs YOLOv11 object detection alongside YOLO11s classification and OpenCV K-Means clustering inside each bounding box crop. It identifies retail products, detects perceptual colors with hex codes, draws bounding-box overlays in the UI, and saves ONDC-ready SKUs.",
        "color": (219, 39, 119),
        "accent": (244, 114, 182),
        "nodes": [
            ("Product Image", "1 to 50 Uploads"),
            ("yolo11s.pt", "Object Bounding Boxes"),
            ("yolo11s-cls", "Fine Retail Labels"),
            ("Color K-Means", "Name + Hex + %"),
        ],
        "highlights": [
            "YOLOv11 detection + 1000-class retail classification (zero legacy YOLOv8)",
            "Crops inside detected bounding boxes for accurate perceptual color extraction",
            "Serves saved images via /uploads/products with SVG bounding-box overlays in UI",
            "Maps visual cues + retail category directly to ONDC RET10-RET18 domains",
        ],
    },
    {
        "id": 4,
        "wav": "chapter-4.wav",
        "video": "chapter-4.mp4",
        "poster": "chapter-4.png",
        "fallbackSec": 18.0,
        "badge": "STAGE 3 — TAXONOMY & COMPLIANCE",
        "title": "ONDC NIC-2004 Taxonomy & Auto-Fix Engine",
        "subtitle": "Multi-Signal Domain Matching (RET10-RET18) & 100% Schema Score",
        "transcript": "Step three: Realistic ONDC Taxonomy Mapping and Compliance Auto-Fix. Every product is mapped across ONDC Retail domains RET10 through RET18 with official NIC-2004 taxonomy codes, HSN codes, and GST rates. The Compliance Engine audits business KYC, catalog completeness, and schema rules across four weighted sections, providing one-click AI auto-fixes for missing descriptions, HSN codes, currency, and taxonomy.",
        "color": (5, 150, 105),
        "accent": (52, 211, 153),
        "nodes": [
            ("Item Metadata", "Name + Vision Tags"),
            ("NIC Matcher", "nic2004 + HSN + GST"),
            ("4-Way Audit", "Docs/Cat/Tax/Schema"),
            ("Auto-Fix API", "Descriptions & HSN"),
        ],
        "highlights": [
            "Categorizes SKUs into RET10-RET18 with confidence scoring & alternatives",
            "Audits Business KYC, Product Catalog, Taxonomy Completeness & Schema",
            "One-click AI Auto-Fix enhances short descriptions & populates missing HSN/INR",
            "Persists audit scores to compliance_checks & compliance_reports in Supabase",
        ],
    },
    {
        "id": 5,
        "wav": "chapter-5.wav",
        "video": "chapter-5.mp4",
        "poster": "chapter-5.png",
        "fallbackSec": 18.0,
        "badge": "STAGE 4 — ONE-CLICK SELLER APP",
        "title": "Automated BPP Seller App & OpenAPI Spec",
        "subtitle": "Ed25519 / X25519 Keys + ONDC v1.2.0 Catalog + Reference Backend",
        "transcript": "Step four: One-Click ONDC BPP Seller App Generation. With a single click, the platform synthesizes fresh Ed25519 signing and X25519 encryption keypairs, builds complete bpp-config dot json and ONDC version 1.2.0 catalog files, generates Beckn request payload templates, and publishes an OpenAPI 3.0.3 API specification persisted inside Supabase and retail-bpp.",
        "color": (147, 51, 234),
        "accent": (192, 132, 252),
        "nodes": [
            ("Seller Profile", "KYC + Bank + Address"),
            ("Crypto Engine", "Ed25519 + X25519"),
            ("Beckn Pack", "Config + Catalog JSON"),
            ("API Spec", "OpenAPI 3.0.3 Live"),
        ],
        "highlights": [
            "Zero manual setup: pulls live Supabase business_profiles & mapped products",
            "Generates bpp-config.json, ondc-catalog.json, and payload-templates.json",
            "Validates seller app readiness purely in TypeScript against ONDC v1.2.0",
            "Exposes live OpenAPI 3.0.3 specification at /api/bpp/openapi.json",
        ],
    },
    {
        "id": 6,
        "wav": "chapter-6.wav",
        "video": "chapter-6.mp4",
        "poster": "chapter-6.png",
        "fallbackSec": 18.0,
        "badge": "STAGE 5 — AI API TESTING & ORDERS",
        "title": "Beckn Search-to-Confirm Live Lifecycle",
        "subtitle": "Auto-Filled Payloads + Real DB Quotes + Asynchronous Callbacks",
        "transcript": "Step five: AI-Automated ONDC API Testing and Order Lifecycle. All Beckn test parameters auto-fill from the seller profile, catalog, and BPP config. Running the AI Full Lifecycle executes Search, Select, Init, Confirm, Status, and Track end-to-end against live BPP endpoints, calculating real quotes from database prices, recording asynchronous on-action callbacks in callback logs, and creating real orders.",
        "color": (234, 88, 12),
        "accent": (251, 146, 60),
        "nodes": [
            ("Auto-Fill API", "Profile + SKU Prefill"),
            ("Search/Select", "Live Catalog Quote"),
            ("Init/Confirm", "Real Order Created"),
            ("Status/Track", "Callback Logs Saved"),
        ],
        "highlights": [
            "/api/ondc/auto-fill pre-populates buyer, provider, item IDs & KPI scorecard",
            "6-step AI Full Lifecycle executes search -> select -> init -> confirm -> status -> track",
            "BPP /select & /confirm compute real prices from Supabase products & GST",
            "Records all on_* async callbacks in callback_logs & persists real orders",
        ],
    },
]


def load_font(size, bold=False):
    candidates = (
        ["C:/Windows/Fonts/arialbd.ttf", "C:/Windows/Fonts/seguisb.ttf"]
        if bold
        else ["C:/Windows/Fonts/arial.ttf", "C:/Windows/Fonts/segoeui.ttf"]
    )
    for fp in candidates:
        if os.path.exists(fp):
            return ImageFont.truetype(fp, size)
    return ImageFont.load_default()


FONT_BADGE = load_font(17, bold=False)
FONT_TITLE = load_font(40, bold=False)
FONT_SUB = load_font(21, bold=False)
FONT_NODE_T = load_font(21, bold=False)
FONT_NODE_S = load_font(15, bold=False)
FONT_BULLET = load_font(20, bold=False)
FONT_FOOTER = load_font(15, bold=False)


def wav_duration(path, fallback):
    if not os.path.exists(path):
        return fallback
    try:
        with wave.open(path, "rb") as w:
            return w.getnframes() / float(w.getframerate())
    except Exception:
        return fallback


def render_pil_frame(ch, progress):
    img = Image.new("RGB", (W, H), (11, 15, 29))
    draw = ImageDraw.Draw(img)

    for y in range(0, H, 40):
        draw.line([(0, y), (W, y)], fill=(20, 26, 46), width=1)
    for x in range(0, W, 40):
        draw.line([(x, 0), (x, H)], fill=(20, 26, 46), width=1)

    c_main = ch["color"]
    c_acc = ch["accent"]

    draw.rectangle([0, 0, W, 8], fill=c_main)
    draw.rounded_rectangle([56, 36, 440, 72], radius=18, fill=c_main)
    draw.text((74, 43), ch["badge"], fill=(255, 255, 255), font=FONT_BADGE)
    draw.text((W - 220, 44), f"CHAPTER {ch['id']} OF 6", fill=(160, 174, 192), font=FONT_BADGE)

    draw.text((56, 94), ch["title"], fill=(248, 250, 252), font=FONT_TITLE)
    draw.text((56, 150), ch["subtitle"], fill=(148, 163, 184), font=FONT_SUB)

    active_node = min(3, int(progress * 4))
    box_w, box_h = 250, 112
    start_x, gap_x, box_y = 56, 56, 215
    for idx, (ntitle, nsub) in enumerate(ch["nodes"]):
        bx = start_x + idx * (box_w + gap_x)
        is_active = idx <= active_node
        fill_col = (24, 34, 61) if is_active else (17, 23, 41)
        border_col = c_acc if idx == active_node else (c_main if is_active else (51, 65, 85))
        draw.rounded_rectangle([bx, box_y, bx + box_w, box_y + box_h], radius=16, fill=fill_col, outline=border_col, width=3)
        dot_col = c_acc if is_active else (71, 85, 105)
        draw.ellipse([bx + 18, box_y + 18, bx + 34, box_y + 34], fill=dot_col)
        draw.text((bx + 44, box_y + 16), f"0{idx + 1}", fill=dot_col, font=FONT_NODE_S)
        draw.text((bx + 18, box_y + 44), ntitle, fill=(255, 255, 255), font=FONT_NODE_T)
        draw.text((bx + 18, box_y + 76), nsub, fill=(186, 200, 220), font=FONT_NODE_S)

        if idx < 3:
            ax1 = bx + box_w + 8
            ax2 = bx + box_w + gap_x - 8
            ay = box_y + box_h // 2
            line_col = c_acc if idx < active_node else (71, 85, 105)
            draw.line([(ax1, ay), (ax2, ay)], fill=line_col, width=4)
            draw.polygon([(ax2, ay), (ax2 - 12, ay - 7), (ax2 - 12, ay + 7)], fill=line_col)

    draw.rounded_rectangle([56, 365, W - 56, 635], radius=18, fill=(18, 25, 45), outline=(45, 58, 92), width=2)
    draw.text((84, 386), "VERIFIED PIPELINE EXECUTION & OUTPUTS", fill=c_acc, font=FONT_BADGE)

    visible_bullets = max(1, min(4, int(progress * 4.4) + 1))
    for i, bullet in enumerate(ch["highlights"][:visible_bullets]):
        by = 432 + i * 48
        draw.rounded_rectangle([84, by + 4, 102, by + 22], radius=5, fill=c_main)
        draw.text((118, by), bullet, fill=(226, 232, 240), font=FONT_BULLET)

    draw.rectangle([56, H - 46, W - 56, H - 36], fill=(30, 41, 59))
    prog_w = int((W - 112) * max(0.02, min(1.0, progress)))
    draw.rectangle([56, H - 46, 56 + prog_w, H - 36], fill=c_acc)
    draw.text((56, H - 28), "ONDC Auto-OnBoarder for MSMEs - KLE Tech - End-to-End Flow", fill=(148, 163, 184), font=FONT_FOOTER)
    return img


def main():
    fourcc = cv2.VideoWriter_fourcc(*"mp4v")
    full_path = os.path.join(MEDIA_DIR, "ondc-full-walkthrough.mp4")
    full_writer = cv2.VideoWriter(full_path, fourcc, FPS, (W, H))

    manifest = []
    for ch in CHAPTERS:
        wav_path = os.path.join(MEDIA_DIR, ch["wav"])
        has_wav = os.path.exists(wav_path)
        dur = wav_duration(wav_path, ch["fallbackSec"])
        n_frames = max(12, int(round(dur * FPS)))

        clip_path = os.path.join(MEDIA_DIR, ch["video"])
        clip_writer = cv2.VideoWriter(clip_path, fourcc, FPS, (W, H))

        for f in range(n_frames):
            prog = f / float(max(1, n_frames - 1))
            pil_img = render_pil_frame(ch, prog)
            bgr = cv2.cvtColor(np.array(pil_img), cv2.COLOR_RGB2BGR)
            clip_writer.write(bgr)
            full_writer.write(bgr)
            if f == n_frames - 1:
                pil_img.save(os.path.join(MEDIA_DIR, ch["poster"]))

        clip_writer.release()
        manifest.append({
            "id": ch["id"],
            "title": ch["title"],
            "subtitle": ch["subtitle"],
            "badge": ch["badge"],
            "transcript": ch["transcript"],
            "durationSec": round(dur, 2),
            "videoUrl": f"/media/walkthrough/{ch['video']}",
            "posterUrl": f"/media/walkthrough/{ch['poster']}",
            "audioUrl": f"/media/walkthrough/{ch['wav']}" if has_wav else None,
            "nodes": ch["nodes"],
            "highlights": ch["highlights"],
        })
        print(f"Rendered {ch['video']} + {ch['poster']} ({n_frames} frames, {dur:.2f}s, audio={has_wav})")

    full_writer.release()
    with open(os.path.join(MEDIA_DIR, "manifest.json"), "w") as mf:
        json.dump(manifest, mf, indent=2)
    print("Generated walkthrough manifest & videos successfully!")


if __name__ == "__main__":
    main()

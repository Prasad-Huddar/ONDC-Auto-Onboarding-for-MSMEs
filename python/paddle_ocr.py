#!/usr/bin/env python
"""
Hybrid PaddleOCR + pypdfium2 worker for ONDC business documents and product packaging.

Accepts an image or a PDF path and emits a single JSON object on stdout prefixed with @@.
Never raises: on any failure it prints {"success": false, "error": "..."} so the Node
caller can fall back to Tesseract.js.

Features:
* Uses local workspace models under models/paddlex/official_models when available
  (eliminating network checks and permission errors in sandboxed/deployed environments).
* Automatic EXIF orientation handling, resolution normalization, and CLAHE contrast
  enhancement for blurry/low-light smartphone photos of documents.
* Hybrid PDF extraction: combines PaddleOCR (with bounding boxes & scores) and
  pypdfium2 embedded text layer recovery so both digital and scanned PDFs succeed.

Usage:
  python paddle_ocr.py --input <path> [--min-score 0.35] [--max-pages 8] [--quality balanced|high]
"""

import argparse
import json
import os
import shutil
import sys
import tempfile
import time

# Must precede any paddle import.
os.environ.setdefault("FLAGS_enable_pir_api", "0")
os.environ.setdefault("FLAGS_use_onednn", "0")
os.environ.setdefault("PADDLE_PDX_MODEL_SOURCE", "BOS")
os.environ.setdefault("PADDLE_PDX_DISABLE_MODEL_SOURCE_CHECK", "True")
os.environ.setdefault("GLOG_minloglevel", "3")

import logging  # noqa: E402
import types  # noqa: E402
import warnings  # noqa: E402

warnings.filterwarnings("ignore")
logging.disable(logging.CRITICAL)

# Keep torch out of the Paddle process (Windows shm.dll clash).
sys.modules.setdefault("modelscope", types.ModuleType("modelscope"))

PROJECT_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
LOCAL_MODELS_ROOT = os.path.join(PROJECT_ROOT, "models", "paddlex", "official_models")
if os.path.isdir(os.path.join(PROJECT_ROOT, "models", "paddlex")):
    os.environ.setdefault("PADDLE_PDX_CACHE_HOME", os.path.join(PROJECT_ROOT, "models", "paddlex"))

DET_MODEL = os.environ.get("PADDLE_DET_MODEL", "PP-OCRv5_mobile_det")
REC_MODEL = os.environ.get("PADDLE_REC_MODEL", "en_PP-OCRv5_mobile_rec")
MAX_SIDE = int(os.environ.get("PADDLE_MAX_SIDE", "2600"))
RENDER_SCALE = float(os.environ.get("PADDLE_RENDER_SCALE", "3.0"))

_ocr = None


def _fail(msg, t0=None):
    payload = {"success": False, "error": msg, "engine": "paddleocr"}
    if t0 is not None:
        payload["elapsed"] = round(time.time() - t0, 2)
    print("@@" + json.dumps(payload))
    sys.exit(0)


def _resolve_model_dir(model_name):
    local_dir = os.path.join(LOCAL_MODELS_ROOT, model_name)
    if os.path.isdir(local_dir) and os.path.isfile(os.path.join(local_dir, "inference.yml")):
        return local_dir
    user_dir = os.path.join(os.path.expanduser("~"), ".paddlex", "official_models", model_name)
    if os.path.isdir(user_dir) and os.path.isfile(os.path.join(user_dir, "inference.yml")):
        return user_dir
    return None


def get_ocr(quality="balanced"):
    """Load the PaddleOCR pipeline once per invocation, preferring local models."""
    global _ocr
    if _ocr is not None:
        return _ocr

    from paddleocr import PaddleOCR

    det_name = "PP-OCRv5_server_det" if quality == "high" else DET_MODEL
    rec_name = REC_MODEL

    det_dir = _resolve_model_dir(det_name) or _resolve_model_dir(DET_MODEL)
    rec_dir = _resolve_model_dir(rec_name) or _resolve_model_dir(REC_MODEL)
    textline_dir = _resolve_model_dir("PP-LCNet_x1_0_textline_ori")

    kwargs = {
        "text_detection_model_name": det_name if det_dir or quality != "high" else DET_MODEL,
        "text_recognition_model_name": rec_name,
        "use_doc_orientation_classify": False,
        "use_doc_unwarping": False,
        "use_textline_orientation": bool(textline_dir),
        "lang": "en",
        "device": "cpu",
        "enable_mkldnn": False,
    }
    if det_dir:
        kwargs["text_detection_model_dir"] = det_dir
    if rec_dir:
        kwargs["text_recognition_model_dir"] = rec_dir
    if textline_dir:
        kwargs["textline_orientation_model_dir"] = textline_dir
        kwargs["textline_orientation_model_name"] = "PP-LCNet_x1_0_textline_ori"

    _ocr = PaddleOCR(**kwargs)
    return _ocr


def looks_like_pdf(path):
    """Uploaded documents may arrive with no file extension, so sniff the header."""
    try:
        with open(path, "rb") as fh:
            return fh.read(5) == b"%PDF-"
    except OSError:
        return False


def preprocess_image(src_path, out_path):
    """Normalize orientation, upscale tiny images, and enhance low-contrast scans."""
    from PIL import Image, ImageOps
    import cv2
    import numpy as np

    with Image.open(src_path) as im:
        im = ImageOps.exif_transpose(im)
        if im.mode != "RGB":
            im = im.convert("RGB")
        w, h = im.size
        longest = max(w, h)
        # Upscale small document photos so DB text detector catches small fonts.
        if longest < 1100:
            scale = min(2.2, 1400.0 / max(1, longest))
            im = im.resize((int(w * scale), int(h * scale)), Image.Resampling.LANCZOS)
        elif longest > MAX_SIDE:
            scale = MAX_SIDE / float(longest)
            im = im.resize((int(w * scale), int(h * scale)), Image.Resampling.LANCZOS)

        arr = np.array(im)

    # Apply mild CLAHE on luminance channel only when image is low-contrast.
    lab = cv2.cvtColor(arr, cv2.COLOR_RGB2LAB)
    l_chan, a_chan, b_chan = cv2.split(lab)
    if float(l_chan.std()) < 42.0:
        clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
        l_chan = clahe.apply(l_chan)
        lab = cv2.merge((l_chan, a_chan, b_chan))
        arr = cv2.cvtColor(lab, cv2.COLOR_LAB2RGB)

    cv2.imwrite(out_path, cv2.cvtColor(arr, cv2.COLOR_RGB2BGR))
    return out_path


def extract_pdf_text_and_render(path, out_dir, max_pages):
    """Extract embedded text layer and rasterise pages with pypdfium2."""
    import pypdfium2 as pdfium

    doc = pdfium.PdfDocument(path)
    pages = []
    embedded_pages = []

    for index, page in enumerate(doc):
        if index >= max_pages:
            break
        try:
            textpage = page.get_textpage()
            txt = (textpage.get_text_range() or "").strip()
        except Exception:
            txt = ""
        embedded_pages.append(txt)

        image = page.render(scale=RENDER_SCALE).to_pil()
        if image.mode != "RGB":
            image = image.convert("RGB")
        longest = max(image.size)
        if longest > MAX_SIDE:
            ratio = MAX_SIDE / float(longest)
            image = image.resize((int(image.width * ratio), int(image.height * ratio)))
        target = os.path.join(out_dir, f"page-{index + 1}.png")
        image.save(target)
        pages.append(target)

    return pages, embedded_pages


def ocr_image(path, min_score, quality="balanced"):
    ocr = get_ocr(quality=quality)
    results = ocr.predict(path)

    lines = []
    for res in results:
        data = res.json["res"]
        texts = data.get("rec_texts", []) or []
        scores = data.get("rec_scores", []) or []
        polys = data.get("dt_polys", []) or []

        for i, text in enumerate(texts):
            score = float(scores[i]) if i < len(scores) else 0.0
            text = (text or "").strip()
            if not text or score < min_score:
                continue

            bbox = None
            if i < len(polys):
                poly = polys[i]
                xs = [float(p[0]) for p in poly]
                ys = [float(p[1]) for p in poly]
                bbox = {
                    "x1": round(min(xs), 1),
                    "y1": round(min(ys), 1),
                    "x2": round(max(xs), 1),
                    "y2": round(max(ys), 1),
                }

            lines.append({"text": text, "score": round(score, 4), "bbox": bbox})

    # Reading order: top-to-bottom (12px row bucket), then left-to-right.
    lines.sort(
        key=lambda l: (
            round((l["bbox"]["y1"] if l["bbox"] else 0) / 12),
            (l["bbox"]["x1"] if l["bbox"] else 0),
        )
    )

    return lines


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--input", required=True)
    ap.add_argument("--min-score", type=float, default=0.35)
    ap.add_argument("--max-pages", type=int, default=8)
    ap.add_argument("--quality", choices=["balanced", "high"], default=os.environ.get("PADDLE_OCR_QUALITY", "balanced"))
    args = ap.parse_args()

    t0 = time.time()
    work_dir = tempfile.mkdtemp(prefix="ondc-paddle-")

    try:
        is_pdf = looks_like_pdf(args.input)
        embedded_pages = []
        if is_pdf:
            try:
                sources, embedded_pages = extract_pdf_text_and_render(args.input, work_dir, args.max_pages)
            except Exception as exc:
                _fail(f"pdf render failed: {type(exc).__name__}: {exc}", t0)
                return
        else:
            prep_path = os.path.join(work_dir, "preprocessed.png")
            try:
                sources = [preprocess_image(args.input, prep_path)]
            except Exception:
                sources = [args.input]

        if not sources:
            _fail("no pages to OCR", t0)
            return

        all_lines = []
        page_errors = []
        for page_no, src in enumerate(sources, start=1):
            try:
                page_lines = ocr_image(src, args.min_score, quality=args.quality)
                for line in page_lines:
                    line["page"] = page_no
                    all_lines.append(line)
            except Exception as exc:
                page_errors.append(f"page {page_no}: {type(exc).__name__}: {exc}")

        embedded_text = "\n".join(t for t in embedded_pages if t).strip()

        # If PaddleOCR failed or missed text on a digital PDF, recover lines from embedded text.
        if not all_lines and embedded_text:
            for page_no, page_txt in enumerate(embedded_pages, start=1):
                for raw_line in page_txt.splitlines():
                    cleaned = raw_line.strip()
                    if cleaned:
                        all_lines.append({"text": cleaned, "score": 0.98, "bbox": None, "page": page_no})
            engine_used = "pypdfium2-text"
        elif all_lines:
            engine_used = "paddleocr"
        else:
            if page_errors:
                _fail("; ".join(page_errors[:3]), t0)
                return
            engine_used = "paddleocr"

        ocr_text = "\n".join(l["text"] for l in all_lines)
        # Prefer the richer text when digital PDF embedded text contains longer structured content
        combined_text = ocr_text
        if embedded_text and len(embedded_text) > len(ocr_text) * 1.15:
            combined_text = embedded_text

        print(
            "@@"
            + json.dumps(
                {
                    "success": True,
                    "engine": engine_used,
                    "model": f"{DET_MODEL} + {REC_MODEL}",
                    "pages": len(sources),
                    "lineCount": len(all_lines),
                    "lines": all_lines,
                    "text": combined_text,
                    "ocrText": ocr_text,
                    "embeddedText": embedded_text,
                    "meanScore": round(sum(l["score"] for l in all_lines) / len(all_lines), 4) if all_lines else 0.0,
                    "elapsed": round(time.time() - t0, 2),
                }
            )
        )
    except Exception as exc:
        _fail(f"{type(exc).__name__}: {exc}", t0)
    finally:
        shutil.rmtree(work_dir, ignore_errors=True)


if __name__ == "__main__":
    main()

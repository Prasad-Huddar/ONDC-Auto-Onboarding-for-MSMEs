#!/usr/bin/env python
"""
YOLOv11 object detection, fine-grained classification, and perceptual color
extraction for the ONDC product catalog.

Uses Ultralytics YOLOv11 (yolo11s.pt + yolo11s-cls.pt) stored in models/.
Emits a single @@-prefixed JSON object on stdout. Never raises.

Usage:
  python product_detect.py --image <path> [--model models/yolo11s.pt] [--conf 0.20]
"""

import argparse
import json
import os
import sys
import time

PROJECT_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
LOCAL_CONFIG_DIR = os.path.join(PROJECT_ROOT, "temp", "ultralytics")
os.makedirs(LOCAL_CONFIG_DIR, exist_ok=True)
os.environ.setdefault("YOLO_CONFIG_DIR", LOCAL_CONFIG_DIR)

# Standard retail/perceptual color palette in RGB for nearest-neighbor naming
COLOR_PALETTE = [
    ("Jet Black", (18, 18, 22)),
    ("Charcoal", (54, 58, 66)),
    ("Dark Grey", (96, 102, 112)),
    ("Silver Grey", (168, 174, 184)),
    ("Off White", (236, 234, 226)),
    ("Pure White", (250, 250, 250)),
    ("Cream", (245, 236, 208)),
    ("Beige", (214, 196, 168)),
    ("Tan", (196, 154, 108)),
    ("Brown", (124, 78, 46)),
    ("Dark Brown", (72, 42, 26)),
    ("Maroon", (122, 24, 38)),
    ("Crimson Red", (198, 34, 46)),
    ("Red", (224, 56, 56)),
    ("Coral", (240, 112, 92)),
    ("Orange", (238, 126, 34)),
    ("Burnt Orange", (196, 86, 24)),
    ("Golden Yellow", (236, 188, 36)),
    ("Yellow", (244, 222, 58)),
    ("Mustard", (202, 162, 38)),
    ("Lime Green", (142, 202, 54)),
    ("Mint Green", (134, 212, 172)),
    ("Green", (46, 158, 78)),
    ("Forest Green", (26, 98, 52)),
    ("Olive Green", (102, 116, 48)),
    ("Teal", (24, 138, 142)),
    ("Turquoise", (46, 194, 196)),
    ("Sky Blue", (104, 178, 236)),
    ("Blue", (38, 108, 214)),
    ("Royal Blue", (34, 68, 176)),
    ("Navy Blue", (24, 42, 98)),
    ("Indigo", (68, 52, 156)),
    ("Purple", (126, 64, 184)),
    ("Lavender", (184, 154, 222)),
    ("Magenta", (196, 46, 138)),
    ("Pink", (238, 134, 172)),
    ("Rose Gold", (208, 148, 136)),
    ("Gold", (212, 175, 55)),
    ("Copper", (184, 115, 51)),
]


def _resolve_model(preferred_name, fallback_names):
    candidates = [preferred_name]
    if not os.path.isabs(preferred_name):
        candidates.append(os.path.join(PROJECT_ROOT, "models", os.path.basename(preferred_name)))
        candidates.append(os.path.join(PROJECT_ROOT, os.path.basename(preferred_name)))
    for fb in fallback_names:
        candidates.append(os.path.join(PROJECT_ROOT, "models", fb))
        candidates.append(os.path.join(PROJECT_ROOT, fb))
    for path in candidates:
        if path and os.path.isfile(path):
            return path
    return preferred_name


def _closest_color_name(rgb):
    import numpy as np

    r, g, b = [int(v) for v in rgb]
    # Check achromatic saturation first so desaturated pixels map cleanly
    max_c, min_c = max(r, g, b), min(r, g, b)
    sat = (max_c - min_c) / max(1, max_c)
    lum = (r + g + b) / 3.0

    if sat < 0.12:
        if lum > 240:
            return "Pure White"
        if lum > 215:
            return "Off White"
        if lum > 155:
            return "Silver Grey"
        if lum > 85:
            return "Dark Grey"
        if lum > 42:
            return "Charcoal"
        return "Jet Black"

    target = np.array([r, g, b], dtype=np.float32)
    best_name = "Multicolor"
    best_dist = float("inf")
    for name, ref in COLOR_PALETTE:
        ref_arr = np.array(ref, dtype=np.float32)
        # Weighted RGB perceptual distance
        rmean = (target[0] + ref_arr[0]) / 2.0
        dr, dg, db = target - ref_arr
        dist = ((2.0 + rmean / 256.0) * dr * dr) + (4.0 * dg * dg) + ((2.0 + (255.0 - rmean) / 256.0) * db * db)
        if dist < best_dist:
            best_dist = dist
            best_name = name
    return best_name


def extract_colors_from_crop(image_rgb, bbox=None, max_colors=4):
    """Extract dominant product colors from a bounding box (or center region)."""
    import cv2
    import numpy as np

    h, w = image_rgb.shape[:2]
    if bbox is not None:
        x1, y1, x2, y2 = [int(round(v)) for v in bbox]
        bw, bh = max(1, x2 - x1), max(1, y2 - y1)
        # Inset by 10% so background corners around the object are excluded
        pad_x = int(bw * 0.10)
        pad_y = int(bh * 0.10)
        cx1 = max(0, min(w - 2, x1 + pad_x))
        cy1 = max(0, min(h - 2, y1 + pad_y))
        cx2 = max(cx1 + 1, min(w, x2 - pad_x))
        cy2 = max(cy1 + 1, min(h, y2 - pad_y))
        crop = image_rgb[cy1:cy2, cx1:cx2]
    else:
        # Center 65% focus region avoids studio white/backdrop borders
        cx1, cy1 = int(w * 0.175), int(h * 0.175)
        cx2, cy2 = int(w * 0.825), int(h * 0.825)
        crop = image_rgb[cy1:cy2, cx1:cx2] if (cx2 > cx1 and cy2 > cy1) else image_rgb

    if crop.size == 0:
        crop = image_rgb

    resized = cv2.resize(crop, (64, 64), interpolation=cv2.INTER_AREA)
    pixels = resized.reshape(-1, 3).astype(np.float32)

    # Filter extreme studio-white borders only if enough foreground pixels remain
    max_ch = pixels.max(axis=1)
    min_ch = pixels.min(axis=1)
    non_bg = pixels[~((max_ch > 242) & ((max_ch - min_ch) < 14))]
    sample = non_bg if len(non_bg) >= max(40, int(len(pixels) * 0.08)) else pixels

    k = min(max_colors + 1, max(1, len(np.unique(sample.astype(np.int32), axis=0))))
    if k <= 1:
        mean_rgb = sample.mean(axis=0).astype(int)
        hx = "#{:02x}{:02x}{:02x}".format(mean_rgb[0], mean_rgb[1], mean_rgb[2])
        return [{"name": _closest_color_name(mean_rgb), "hex": hx, "percentage": 100.0}]

    criteria = (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 25, 1.0)
    _, labels, centers = cv2.kmeans(sample, k, None, criteria, 3, cv2.KMEANS_PP_CENTERS)

    counts = np.bincount(labels.flatten(), minlength=k)
    total = float(counts.sum()) or 1.0
    order = np.argsort(-counts)

    palette = []
    seen_names = set()
    for idx in order:
        pct = round((float(counts[idx]) / total) * 100.0, 1)
        if pct < 4.0 and palette:
            continue
        rgb = np.clip(np.round(centers[idx]), 0, 255).astype(int)
        name = _closest_color_name(rgb)
        hx = "#{:02x}{:02x}{:02x}".format(int(rgb[0]), int(rgb[1]), int(rgb[2]))
        if name in seen_names and len(palette) > 0:
            # Merge percentage into existing color bucket with same perceptual name
            for item in palette:
                if item["name"] == name:
                    item["percentage"] = round(item["percentage"] + pct, 1)
                    break
            continue
        seen_names.add(name)
        palette.append({"name": name, "hex": hx, "percentage": pct})
        if len(palette) >= max_colors:
            break

    return palette


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--image", required=True)
    ap.add_argument("--model", default=os.environ.get("YOLO_MODEL", "yolo11s.pt"))
    ap.add_argument("--cls-model", default=os.environ.get("YOLO_CLS_MODEL", "yolo11s-cls.pt"))
    ap.add_argument("--conf", type=float, default=float(os.environ.get("YOLO_CONF", "0.20")))
    ap.add_argument("--iou", type=float, default=0.45)
    ap.add_argument("--imgsz", type=int, default=int(os.environ.get("YOLO_IMGSZ", "640")))
    ap.add_argument("--max-det", type=int, default=25)
    args = ap.parse_args()

    t0 = time.time()
    try:
        import cv2
        import torch
        from PIL import Image, ImageOps
        import numpy as np
        from ultralytics import YOLO
    except Exception as exc:
        print("@@" + json.dumps({"success": False, "error": f"import failed: {exc}"}))
        return

    try:
        threads = max(1, (os.cpu_count() or 2) - 1)
        torch.set_num_threads(threads)
    except Exception:
        pass

    det_model_path = _resolve_model(args.model, ["yolo11s.pt", "yolo11n.pt", "yolov8n.pt"])
    cls_model_path = _resolve_model(args.cls_model, ["yolo11s-cls.pt", "yolo11n-cls.pt"])

    try:
        with Image.open(args.image) as im:
            im = ImageOps.exif_transpose(im).convert("RGB")
            img_rgb = np.array(im)
    except Exception as exc:
        print("@@" + json.dumps({"success": False, "error": f"image read failed: {exc}"}))
        return

    img_h, img_w = img_rgb.shape[:2]
    img_bgr = cv2.cvtColor(img_rgb, cv2.COLOR_RGB2BGR)

    boxes = []
    try:
        det_model = YOLO(det_model_path)
        results = det_model.predict(
            source=img_bgr,
            conf=args.conf,
            iou=args.iou,
            imgsz=args.imgsz,
            max_det=args.max_det,
            verbose=False,
        )
        result = results[0]
        names = result.names
        raw = getattr(result, "boxes", None)
        if raw is not None and len(raw) > 0:
            for b in raw:
                cls_idx = int(b.cls.item()) if hasattr(b.cls, "item") else int(b.cls)
                conf = float(b.conf.item()) if hasattr(b.conf, "item") else float(b.conf)
                xyxy = b.xyxy[0].tolist() if hasattr(b.xyxy[0], "tolist") else list(b.xyxy[0])
                x1, y1, x2, y2 = [float(v) for v in xyxy[:4]]
                obj_colors = extract_colors_from_crop(img_rgb, (x1, y1, x2, y2), max_colors=3)
                boxes.append(
                    {
                        "class": str(names.get(cls_idx, cls_idx)),
                        "classId": cls_idx,
                        "confidence": round(conf, 4),
                        "bbox": {
                            "x1": round(x1, 2),
                            "y1": round(y1, 2),
                            "x2": round(x2, 2),
                            "y2": round(y2, 2),
                            "width": round(x2 - x1, 2),
                            "height": round(y2 - y1, 2),
                        },
                        "color": obj_colors[0]["name"] if obj_colors else None,
                        "colorHex": obj_colors[0]["hex"] if obj_colors else None,
                        "colors": obj_colors,
                    }
                )
    except Exception as exc:
        print(f"YOLOv11 detect warning: {exc}", file=sys.stderr)

    # Rank detections by confidence * slight area preference (prioritizes main subject over background)
    img_area = float(max(1, img_w * img_h))
    boxes.sort(
        key=lambda d: d["confidence"] * (1.0 + 0.35 * ((d["bbox"]["width"] * d["bbox"]["height"]) / img_area)),
        reverse=True,
    )

    # Extract primary product colors from the top non-person box (or top box / center crop)
    primary_box = None
    for b in boxes:
        if b["class"].lower() != "person":
            primary_box = b
            break
    if primary_box is None and boxes:
        primary_box = boxes[0]

    if primary_box is not None:
        bb = primary_box["bbox"]
        primary_colors = extract_colors_from_crop(img_rgb, (bb["x1"], bb["y1"], bb["x2"], bb["y2"]), max_colors=4)
    else:
        primary_colors = extract_colors_from_crop(img_rgb, None, max_colors=4)

    # Fine-grained YOLOv11 classification (covers 1000 ImageNet retail product classes)
    cls_predictions = []
    if os.path.isfile(cls_model_path):
        try:
            cls_model = YOLO(cls_model_path)
            cls_source = img_bgr
            if primary_box is not None and primary_box["class"].lower() != "person":
                bb = primary_box["bbox"]
                x1, y1 = max(0, int(bb["x1"])), max(0, int(bb["y1"]))
                x2, y2 = min(img_w, int(bb["x2"])), min(img_h, int(bb["y2"]))
                if (x2 - x1) >= 32 and (y2 - y1) >= 32:
                    cls_source = img_bgr[y1:y2, x1:x2]

            cls_res = cls_model.predict(source=cls_source, imgsz=224, verbose=False)[0]
            probs = getattr(cls_res, "probs", None)
            if probs is not None:
                top5 = probs.top5
                top5conf = probs.top5conf.tolist() if hasattr(probs.top5conf, "tolist") else list(probs.top5conf)
                for idx, conf in zip(top5, top5conf):
                    label = str(cls_res.names.get(int(idx), idx)).replace("_", " ")
                    cls_predictions.append({"class": label, "confidence": round(float(conf), 4)})
        except Exception as exc:
            print(f"YOLOv11 classify warning: {exc}", file=sys.stderr)

    payload = {
        "success": True,
        "model": f"{os.path.basename(det_model_path)} + {os.path.basename(cls_model_path)}"
        if os.path.isfile(cls_model_path)
        else os.path.basename(det_model_path),
        "engine": "yolov11",
        "imageSize": {"width": int(img_w), "height": int(img_h)},
        "detections": boxes,
        "classification": cls_predictions,
        "colors": primary_colors,
        "primaryColor": primary_colors[0] if primary_colors else None,
        "processingTime": round(time.time() - t0, 3),
    }
    print("@@" + json.dumps(payload))


if __name__ == "__main__":
    main()

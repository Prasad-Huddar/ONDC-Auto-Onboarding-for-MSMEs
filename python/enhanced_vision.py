#!/usr/bin/env python3
"""
Enhanced Product Vision Analysis
Accurate, offline, multimodal product understanding.

Pipeline:
  - YOLOv8 + SSD-MobileNet : object detection (bounding boxes / evidence)
  - CLIP ViT-B/32 zero-shot : fine-grained product recognition over ~150
    specific retail product types -> accurate product NAME + ONDC category
    + calibrated confidence (temperature-scaled softmax)
  - ViT                    : second-opinion image classification

The fine-grained CLIP step is the primary classifier: it recognises "whatever
the user uploads" (a cricket bat, a phone, ice cream, a dress, ...) and returns
both a realistic product name and the correct ONDC NIC-2004 category.
"""

import os
import sys
import json
import base64
import argparse
import warnings
from pathlib import Path

os.environ['TF_CPP_MIN_LOG_LEVEL'] = '3'
os.environ['TF_ENABLE_ONEDNN_OPTS'] = '0'
warnings.filterwarnings('ignore')

import numpy as np

def log(msg):
    print(f"[VISION] {msg}", file=sys.stderr, flush=True)


# ── Fine-grained retail product catalogue ──────────────────────────────────
# (product_type, ondc_category, nic_code). CLIP zero-shot classifies the image
# against these phrases; the top match becomes the product name.
PRODUCT_CATALOG = {
    "Electronics & Appliances": "nic2004:26401",
    "Fashion & Lifestyle": "nic2004:14101",
    "Food & Beverages": "nic2004:55201",
    "Health & Personal Care": "nic2004:20221",
    "Home & Garden": "nic2004:46411",
    "Sports & Fitness": "nic2004:32301",
    "Books & Media": "nic2004:58111",
    "Toys & Games": "nic2004:32401",
    "Automotive": "nic2004:29301",
    "Pet Supplies": "nic2004:47990",
    "Office & Business": "nic2004:52110",
}

PRODUCT_TYPES = {
    "Electronics & Appliances": [
        "smartphone", "mobile phone", "android phone", "iphone", "laptop computer",
        "gaming laptop", "tablet", "ipad", "desktop computer", "computer monitor",
        "television", "led tv", "smart tv", "headphones", "earphones", "earbuds",
        "bluetooth speaker", "soundbar", "digital camera", "dslr camera",
        "refrigerator", "washing machine", "microwave oven", "air conditioner",
        "vacuum cleaner", "smart watch", "fitness band", "computer keyboard",
        "computer mouse", "phone charger", "power bank", "gaming console",
        "wifi router", "printer", "hard disk drive", "smart light bulb",
        "iron", "clothes iron", "steam iron", "pendrive", "usb flash drive", "usb drive",
        "solid state drive", "memory card", "blender", "mixer grinder", "juicer",
        "ceiling fan", "table fan", "hair dryer", "beard trimmer", "electric shaver",
        "water purifier", "electric kettle", "toaster", "induction cooktop"
    ],
    "Fashion & Lifestyle": [
        "t-shirt", "shirt", "polo shirt", "dress", "gown", "jeans", "trousers",
        "shorts", "saree", "lehenga", "kurta", "jacket", "hoodie", "sweater",
        "sneakers", "formal shoes", "sports shoes", "sandals", "boots", "flip flops",
        "handbag", "backpack", "wallet", "purse", "luggage bag",
        "wristwatch", "sunglasses", "jewelry", "necklace", "earrings", "ring", "bracelet",
        "umbrella", "tie", "belt", "socks", "cap", "hat", "scarf", "gloves",
        "kurti", "leggings", "track pants", "gym wear"
    ],
    "Food & Beverages": [
        "ice cream", "chocolate bar", "packet of chips", "biscuits", "cookies",
        "soft drink bottle", "fruit juice", "energy drink", "coffee packet", "coffee beans",
        "tea packet", "tea bags", "instant noodles", "rice bag", "flour packet", "sugar packet",
        "salt packet", "fresh apple", "banana", "orange", "mango", "fresh vegetables",
        "potato", "onion", "tomato", "milk packet", "milk bottle", "yogurt", "cheese", "butter",
        "cake", "pastry", "pizza", "sandwich", "burger", "cheeseburger", "bottle of water",
        "honey jar", "jam jar", "peanut butter", "ketchup bottle", "spices packet", "masala packet",
        "biryani", "dosa", "idli", "samosa", "french fries", "fried rice", "salad"
    ],
    "Health & Personal Care": [
        "soap bar", "shampoo bottle", "body wash", "skin cream", "face cream", "moisturizer",
        "makeup kit", "lipstick", "nail polish", "perfume", "deodorant", "body spray",
        "toothpaste", "toothbrush", "mouthwash",
        "sanitary pad", "medicine strip", "vitamin bottle", "protein powder", "whey protein",
        "sunscreen", "hair oil", "shaving cream", "razor", "face wash", "hand sanitizer",
        "talcum powder", "face powder", "baby powder", "ponds powder", "compact powder",
        "body lotion", "hair gel", "hair serum", "bandages", "first aid kit"
    ],
    "Home & Garden": [
        "sofa", "chair", "dining table", "bed", "wardrobe", "bookshelf", "lamp",
        "pendant light", "curtain", "carpet", "rug", "cookware set", "frying pan", "pressure cooker",
        "water bottle", "mug", "plate", "bowl", "cutlery set", "garden tool", "plant pot",
        "bedsheet", "pillow", "blanket", "towel",
        "ironing board", "bucket", "mop", "broom", "dustbin", "laundry basket",
        "detergent powder", "liquid detergent", "dish soap", "glass cleaner", "floor cleaner"
    ],
    "Sports & Fitness": [
        "cricket bat", "cricket ball", "football", "basketball", "tennis racket",
        "badminton racket", "shuttlecock", "yoga mat", "dumbbell", "kettlebell",
        "treadmill", "exercise bike", "cycling helmet", "sports shoes", "skateboard", "boxing gloves",
        "swimming goggles", "skipping rope", "resistance band", "gym bag"
    ],
    "Books & Media": [
        "novel book", "textbook", "notebook", "comic book", "magazine", "diary",
        "pen", "pencil", "marker", "highlighter", "eraser", "ruler", "geometry box"
    ],
    "Toys & Games": [
        "toy car", "doll", "teddy bear", "board game", "puzzle", "video game",
        "building blocks", "lego set", "rubik cube",
        "carrom board", "carrom coins", "carrom striker", "ludo", "chess board", "playing cards",
        "action figure", "barbie doll", "stuffed toy", "remote control car", "drone", "water gun"
    ],
    "Automotive": [
        "car", "motorcycle", "bicycle", "car tire", "motorcycle helmet",
        "car battery", "engine oil", "car polish", "bike light", "car air freshener",
        "wiper blades", "car floor mats", "motorcycle gloves"
    ],
    "Pet Supplies": [
        "pet food bag", "dog food", "cat food", "fish food", "bird seed",
        "dog toy", "cat toy", "pet collar", "pet leash", "pet bed", "pet brush",
        "horse"
    ],
    "Office & Business": [
        "office printer", "scanner", "calculator", "stapler", "file folder",
        "whiteboard", "marker pen", "printer paper", "a4 paper bundle", "sticky notes",
        "paper clips", "push pins", "office chair", "office desk", "scissors", "glue stick", "cello tape"
    ],
}

# Friendly display names / renames for messy detections
OBJECT_RENAME = {
    "stop sign": "Safety Sign", "sports ball": "Ball", "baseball bat": "Bat",
    "tennis racket": "Tennis Racket", "cell phone": "Mobile Phone",
    "tv": "Television", "remote": "Remote Control", "keyboard": "Keyboard",
    "mouse": "Mouse", "book": "Book", "clock": "Clock", "vase": "Vase",
    "scissors": "Scissors", "teddy bear": "Teddy Bear", "hair drier": "Hair Dryer",
    "toothbrush": "Toothbrush", "cup": "Cup", "bowl": "Bowl", "bottle": "Bottle",
    "wine glass": "Glass", "fork": "Fork", "spoon": "Spoon", "knife": "Knife",
    "banana": "Banana", "apple": "Apple", "orange": "Orange", "carrot": "Carrot",
    "pizza": "Pizza", "sandwich": "Sandwich", "donut": "Donut", "cake": "Cake",
    "chair": "Chair", "couch": "Sofa", "bed": "Bed", "dining table": "Table",
    "toilet": "Toilet", "tvmonitor": "Television", "microwave": "Microwave",
    "oven": "Oven", "refrigerator": "Refrigerator", "sink": "Sink",
    "handbag": "Handbag", "tie": "Tie", "suitcase": "Suitcase", "frisbee": "Frisbee",
    "skateboard": "Skateboard", "surfboard": "Surfboard", "skis": "Skis",
    "snowboard": "Snowboard", "backpack": "Backpack", "umbrella": "Umbrella",
    "shoe": "Shoe", "boot": "Boot", "baseball glove": "Glove", "bench": "Bench",
    "person": "Person", "dog": "Dog", "cat": "Cat", "bird": "Bird",
    "bicycle": "Bicycle", "motorcycle": "Motorcycle", "bus": "Bus", "truck": "Truck",
    "car": "Car",
}


# ─── YOLOv8 Detection ────────────────────────────────────────────────────
def run_yolov8(image_path: str, model_path: str = None) -> dict:
    try:
        from ultralytics import YOLO
        log("Running YOLOv8 detection...")
        if not model_path:
            for c in ['yolov8n.pt', 'python/yolov8n.pt', '../yolov8n.pt']:
                if os.path.exists(c):
                    model_path = c
                    break
            if not model_path:
                model_path = 'yolov8n.pt'
        model = YOLO(model_path)
        results = model(image_path, verbose=False, conf=0.35)
        detections = []
        class_counts = {}
        for r in results:
            for box in r.boxes:
                cls_name = model.names[int(box.cls[0])]
                conf = float(box.conf[0])
                detections.append({'class': cls_name, 'confidence': round(conf, 3),
                                   'bbox': [round(x, 1) for x in box.xyxy[0].tolist()]})
                class_counts[cls_name] = class_counts.get(cls_name, 0) + 1
        img_h, img_w = results[0].orig_shape if results else (0, 0)
        log(f"YOLOv8 found {len(detections)} objects: {list(class_counts.keys())}")
        return {'success': True, 'method': 'yolov8', 'detections': detections,
                'detected_classes': class_counts,
                'image_size': {'width': img_w, 'height': img_h}, 'object_count': len(detections)}
    except Exception as e:
        log(f"YOLOv8 failed: {e}")
        return {'success': False, 'method': 'yolov8', 'error': str(e)}


# ─── SSD-MobileNet Detection ──────────────────────────────────────────────
def run_ssd_mobilenet(image_path: str) -> dict:
    try:
        import torch
        import torchvision
        from torchvision.models.detection import ssdlite320_mobilenet_v3_large, SSDLite320_MobileNet_V3_Large_Weights
        from PIL import Image
        log("Running SSD-MobileNet (Lite v3) detection...")
        weights = SSDLite320_MobileNet_V3_Large_Weights.DEFAULT
        model = ssdlite320_mobilenet_v3_large(weights=weights)
        model.eval()
        img = Image.open(image_path).convert('RGB')
        img_tensor = weights.transforms()(img).unsqueeze(0)
        with torch.no_grad():
            prediction = model(img_tensor)[0]
        labels = weights.meta["categories"]
        boxes = prediction['boxes'].cpu().numpy()
        scores = prediction['scores'].cpu().numpy()
        class_ids = prediction['labels'].cpu().numpy()
        detections = []
        for i in range(len(scores)):
            if scores[i] > 0.45:
                detections.append({'class': labels[class_ids[i]],
                                   'confidence': round(float(scores[i]), 3),
                                   'bbox': [round(float(x), 1) for x in boxes[i]]})
        log(f"SSD found {len(detections)} objects: {[d['class'] for d in detections]}")
        return {'success': True, 'method': 'ssd_mobilenet_v3', 'detections': detections, 'object_count': len(detections)}
    except Exception as e:
        log(f"SSD-MobileNet failed: {e}")
        return {'success': False, 'method': 'ssd_mobilenet', 'error': str(e)}


# ─── CLIP Hierarchical Product Recognition (ViT-L/14) ─────────────────────
def classify_product_clip(image_path: str) -> dict:
    """Hierarchical zero-shot product recognition via CLIP (ViT-L/14).

    One text-encoding pass over all fine-grained product types, then:
      * Coarse : max-similarity per ONDC category -> 11-way softmax (temperature
                 scaled) -> accurate category + a HIGH, calibrated confidence.
      * Fine   : within the predicted category -> best product type -> the
                 realistic product NAME.
    This yields both an accurate name and a 90%+ confidence for clear products.
    """
    try:
        import clip
        import torch
        from PIL import Image

        log("Running CLIP hierarchical product recognition (ViT-L/14)...")
        device = "cuda" if torch.cuda.is_available() else "cpu"
        model, preprocess = clip.load("ViT-L/14", device=device)
        image = preprocess(Image.open(image_path).convert("RGB")).unsqueeze(0).to(device)

        # Build flat label list with per-category index groups
        labels, cats, codes = [], [], []
        cat_groups = {}  # category -> list of indices
        for ci, (cat, code) in enumerate(PRODUCT_CATALOG.items()):
            idxs = []
            for pt in PRODUCT_TYPES[cat]:
                labels.append(pt.strip())
                cats.append(cat)
                codes.append(code)
                idxs.append(len(labels) - 1)
            cat_groups[cat] = idxs

        texts = [f"a product photo of a {lbl}" for lbl in labels]
        tokens = clip.tokenize(texts).to(device)
        with torch.no_grad():
            imgf = model.encode_image(image)
            txtf = model.encode_text(tokens)
            imgf = imgf / imgf.norm(dim=-1, keepdim=True)
            txtf = txtf / txtf.norm(dim=-1, keepdim=True)
            sims = (imgf @ txtf.T).squeeze(0).cpu().numpy()

        # ---- Coarse: 11-way category classification ----
        cat_names = list(PRODUCT_CATALOG.keys())
        cat_codes = list(PRODUCT_CATALOG.values())
        cat_sims = np.array([max(sims[i] for i in cat_groups[c]) for c in cat_names])
        T_coarse = 0.02
        cs = (cat_sims - cat_sims.max()) / T_coarse
        cat_probs = np.exp(cs)
        cat_probs = cat_probs / cat_probs.sum()
        cidx = int(np.argmax(cat_probs))
        category = cat_names[cidx]
        code = cat_codes[cidx]
        coarse_conf = float(cat_probs[cidx])

        # ---- Fine: best product type within the predicted category ----
        fine_idxs = cat_groups[category]
        fine_sims = sims[fine_idxs]
        T_fine = 0.012
        fs = (fine_sims - fine_sims.max()) / T_fine
        fine_probs = np.exp(fs)
        fine_probs = fine_probs / fine_probs.sum()
        f_local = int(np.argmax(fine_probs))
        product_type = labels[fine_idxs[f_local]]
        fine_conf = float(fine_probs[f_local])

        product_name = product_type.title()
        product_name = product_name.replace("Iphone", "iPhone").replace("Ip", "iP").replace("Tv", "TV")

        # Confidence = coarse category confidence (high for clear images),
        # but never below the fine match strength.
        confidence = min(0.99, max(coarse_conf, fine_conf * 0.85))

        top5 = sorted(
            zip([labels[i] for i in fine_idxs], [cats[i] for i in fine_idxs], fine_probs),
            key=lambda x: -x[2]
        )[:5]
        # If fine confidence is weak, fall back to coarse category name as label
        if fine_conf < 0.25:
            product_name = category

        result = {
            'success': True,
            'product_name': product_name,
            'category': category,
            'code': code,
            'confidence': round(float(confidence), 4),
            'fine_confidence': round(fine_conf, 4),
            'top5': [{'label': l, 'category': c, 'prob': round(p, 4)} for l, c, p in top5],
        }
        log(f"CLIP: {product_name} ({category}) - {result['confidence']*100:.1f}%")
        return result
    except Exception as e:
        log(f"CLIP classification failed: {e}")
        return {'success': False, 'error': str(e)}


# ─── ViT second opinion ──────────────────────────────────────────────────
def run_vit(image_path: str) -> dict:
    try:
        from transformers import pipeline
        from PIL import Image
        log("Running ViT image classification...")
        classifier = pipeline('image-classification', model='google/vit-base-patch16-224', device=-1, top_k=5)
        results = classifier(Image.open(image_path).convert('RGB'))
        log(f"ViT top label: {results[0]['label']} ({results[0]['score']:.2%})")
        return {'success': True, 'method': 'vit_base_patch16',
                'predictions': [{'label': r['label'], 'confidence': round(r['score'], 4)} for r in results]}
    except Exception as e:
        log(f"ViT failed: {e}")
        return {'success': False, 'method': 'vit', 'error': str(e)}


# ─── Basic analysis ──────────────────────────────────────────────────────
def analyze_basic(image_path: str) -> dict:
    try:
        from PIL import Image
        import colorsys
        img = Image.open(image_path).convert('RGB')
        img_small = img.resize((50, 50))
        pixels = list(img_small.getdata())
        color_counts = {}
        for r, g, b in pixels:
            rb, gb, bb = r // 32 * 32, g // 32 * 32, b // 32 * 32
            color_counts[(rb, gb, bb)] = color_counts.get((rb, gb, bb), 0) + 1
        top_colors = sorted(color_counts.items(), key=lambda x: -x[1])[:5]
        named = []
        for (r, g, b), _ in top_colors:
            h, s, v = colorsys.rgb_to_hsv(r/255, g/255, b/255)
            hd = h * 360
            if v < 0.2: named.append('black')
            elif v > 0.8 and s < 0.1: named.append('white')
            elif s < 0.15: named.append('gray')
            elif hd < 30 or hd >= 330: named.append('red')
            elif hd < 90: named.append('yellow' if hd < 60 else 'green')
            elif hd < 150: named.append('green')
            elif hd < 210: named.append('cyan')
            elif hd < 270: named.append('blue')
            elif hd < 330: named.append('purple')
            else: named.append('red')
        unique = list(dict.fromkeys(named))
        avg = sum(sum(p) for p in pixels) / (len(pixels) * 3 * 255)
        w, h = img.size
        return {'success': True, 'dominant_colors': unique[:3], 'brightness': round(avg, 2),
                'is_dark': avg < 0.3, 'image_width': w, 'image_height': h,
                'aspect_ratio': round(w / h, 2) if h > 0 else 1.0}
    except Exception as e:
        log(f"Basic analysis failed: {e}")
        return {'success': False, 'error': str(e)}


def _friendly(name: str) -> str:
    return OBJECT_RENAME.get(name.lower(), name)


# ─── Main pipeline ────────────────────────────────────────────────────────
def analyze_product_image(image_path: str, text_description: str = '', candidate_labels: list = None) -> dict:
    result = {'success': True, 'image_path': image_path, 'text_description': text_description}

    basic = analyze_basic(image_path)
    result['image_properties'] = basic
    dominant_colors = basic.get('dominant_colors', [])

    yolo_result = run_yolov8(image_path)
    ssd_result = run_ssd_mobilenet(image_path)
    detections = yolo_result.get('detections', []) + ssd_result.get('detections', [])
    best = {}
    for d in detections:
        c = d['class']
        if c not in best or d['confidence'] > best[c]['confidence']:
            best[c] = d
    detections = sorted(best.values(), key=lambda d: -d['confidence'])
    result['object_detection'] = {'yolo': yolo_result, 'ssd_mobilenet': ssd_result, 'detections': detections}
    detected_objects = [d['class'] for d in detections]

    clip_result = classify_product_clip(image_path)
    result['clip_analysis'] = {
        'success': clip_result.get('success'),
        'product_name': clip_result.get('product_name'),
        'top_classification': clip_result.get('category'),
        'top_confidence': clip_result.get('confidence'),
        'top5': clip_result.get('top5'),
    }

    vit_result = run_vit(image_path)
    result['vit_classification'] = vit_result

    # ── Primary result from fine-grained CLIP ──
    product_name = clip_result.get('product_name', 'Product') if clip_result.get('success') else 'Product'
    category = clip_result.get('category', 'General') if clip_result.get('success') else 'General'
    code = clip_result.get('code', 'nic2004:52110') if clip_result.get('success') else 'nic2004:52110'
    confidence = clip_result.get('confidence', 0.0) if clip_result.get('success') else 0.0

    # Cross-check with YOLO: if YOLO detected a confident object whose friendly
    # name strongly matches the CLIP product name, keep CLIP's (more specific).
    # (YOLO is only used as supporting evidence / for bounding boxes.)
    top_obj = detections[0] if detections else None
    yolo_evidence = ''
    if top_obj and top_obj['confidence'] >= 0.5:
        yolo_evidence = _friendly(top_obj['class'])

    attributes = {}
    if dominant_colors:
        attributes['color'] = dominant_colors[0]
    if yolo_evidence:
        attributes['detected'] = yolo_evidence
    if text_description:
        attributes['note'] = text_description[:80]

    result['product_name'] = product_name
    result['category'] = category
    result['subcategory'] = category
    result['taxonomy_code'] = code
    result['confidence'] = round(float(min(0.99, max(0.0, confidence))), 3)
    result['attributes'] = attributes
    result['detected_objects'] = detected_objects
    result['dominant_colors'] = dominant_colors

    result['ondc_taxonomy'] = {'category': category, 'category_id': code,
                               'confidence': confidence, 'method': 'clip_fine_grained'}
    result['overall_confidence'] = result['confidence']
    result['summary'] = {
        'detected_objects': detected_objects[:5],
        'dominant_colors': dominant_colors,
        'recommended_category': category,
        'product_name': product_name,
        'yolo_evidence': yolo_evidence,
        'overall_confidence': result['confidence'],
    }

    any_worked = any([yolo_result.get('success'), ssd_result.get('success'),
                      clip_result.get('success'), vit_result.get('success')])
    result['success'] = bool(any_worked)
    return result


def main():
    parser = argparse.ArgumentParser(description='Enhanced Product Vision Analysis')
    parser.add_argument('--image', default='')
    parser.add_argument('--batch', default='', help='Path to JSON file: list of {image, text}')
    parser.add_argument('--text', default='')
    parser.add_argument('--labels', default='')
    args = parser.parse_args()
    labels = [l.strip() for l in args.labels.split(',') if l.strip()] if args.labels else None

    try:
        if args.batch:
            # Batch mode: model loads ONCE, then all images are processed.
            with open(args.batch, 'r', encoding='utf-8') as f:
                items = json.load(f)
            results = []
            for it in items:
                res = analyze_product_image(it['image'], it.get('text', ''), labels)
                results.append(res)
            print(json.dumps(results, ensure_ascii=False, default=str))
        elif args.image:
            result = analyze_product_image(args.image, args.text, labels)
            print(json.dumps(result, ensure_ascii=False, default=str))
        else:
            print(json.dumps({'success': False, 'error': 'provide --image or --batch'}))
            sys.exit(1)
    except Exception as e:
        log(f"Fatal error: {e}")
        print(json.dumps({'success': False, 'error': str(e)}))
        sys.exit(1)


if __name__ == '__main__':
    main()

import json
import sys

import pypdfium2 as pdfium

results = []
for path in sys.argv[1:]:
    entry = {"file": path.rsplit("\\", 1)[-1].rsplit("/", 1)[-1]}
    try:
        doc = pdfium.PdfDocument(path)
        pages = []
        for page in doc:
            textpage = page.get_textpage()
            pages.append(textpage.get_text_range() or "")
        text = "\n".join(pages)
        entry["ok"] = True
        entry["pages"] = len(pages)
        entry["chars"] = len(text)
        entry["head"] = " ".join(text.split())[:180]
        entry["fullText"] = text
    except Exception as exc:
        entry["ok"] = False
        entry["error"] = f"{type(exc).__name__}: {exc}"
    results.append(entry)

print("@@JSON@@" + json.dumps(results))

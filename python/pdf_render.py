import sys

import pypdfium2 as pdfium

src, out_prefix = sys.argv[1], sys.argv[2]

doc = pdfium.PdfDocument(src)
for i, page in enumerate(doc):
    bitmap = page.render(scale=2.5)
    img = bitmap.to_pil()
    path = f"{out_prefix}-{i + 1}.png"
    img.save(path)
    print(f"{path} {img.size}")

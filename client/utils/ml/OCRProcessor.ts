export type ExtractedField = {
  key: string;
  value: string;
  confidence: number; // 0..1
};

export async function extractFieldsFromText(text: string): Promise<ExtractedField[]> {
  const fields: ExtractedField[] = [];
  const norms = text.replace(/\r/g, "");

  const pairs: [string, RegExp, (m: RegExpMatchArray) => string][] = [
    ["Business Name", /(legal\s*name|business\s*name|company)\s*[:\-]?\s*(.+)/i, (m) => m[2].trim()],
    ["GSTIN", /(gstin|gst)\s*[:\-]?\s*([0-9A-Z]{15})/i, (m) => m[2]],
    ["PAN", /(pan)\s*[:\-]?\s*([A-Z]{5}[0-9]{4}[A-Z]{1})/i, (m) => m[2]],
    ["Email", /(email|e-mail)\s*[:\-]?\s*([\w.+-]+@[\w.-]+\.[A-Za-z]{2,})/i, (m) => m[2]],
    ["Phone", /(phone|mobile|contact)\s*[:\-]?\s*([+0-9][0-9\s-]{7,})/i, (m) => m[2].replace(/\s+/g, " ").trim()],
    ["Address", /(address)\s*[:\-]?\s*([\s\S]{10,})/i, (m) => m[2].split(/\n|,\s*\n?/).slice(0,3).join(", ")],
  ];

  for (const [key, re, pick] of pairs) {
    const m = norms.match(re);
    if (m) {
      fields.push({ key, value: pick(m), confidence: key === "Address" ? 0.7 : 0.92 });
    }
  }

  if (!fields.find((f) => f.key === "Business Name")) {
    const title = norms.split(/\n/)[0]?.trim();
    if (title && /[A-Za-z]/.test(title)) fields.push({ key: "Business Name", value: title, confidence: 0.6 });
  }

  return fields;
}

export async function simpleImageTextHeuristic(file: File): Promise<string> {
  // Stub for OCR on image: read bytes and return a pseudo-random summary based on size
  const bytes = await file.arrayBuffer();
  const size = bytes.byteLength;
  const hint = size % 2 === 0 ? "Retail Product Catalog" : "Food & Beverages";
  return `Auto-detected category: ${hint}. Image size: ${Math.round(size/1024)} KB`;
}

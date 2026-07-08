import { extractFieldsFromText } from "@/utils/ml/OCRProcessor";
import { extractTextFromImage } from "@/utils/ml/TesseractOCR";
import { generateCatalogFromInputs } from "@/features/catalog/CatalogGenerator";
import { checkONDCCompliance, ComplianceReport } from "./ComplianceChecker";

export async function parseBusinessFromDocument(file: File) {
  const text = await file.text().catch(async () => {
    const b = await file.arrayBuffer();
    const t = new TextDecoder().decode(new Uint8Array(b).slice(0, 4096));
    return t;
  });
  const fields = await extractFieldsFromText(text);
  const obj: Record<string, string> = {};
  for (const f of fields) obj[f.key] = f.value;
  return obj;
}

export async function parseBusinessFromImage(file: File) {
  const text = await extractTextFromImage(file);
  const fields = await extractFieldsFromText(text);
  const obj: Record<string, string> = {};
  for (const f of fields) obj[f.key] = f.value;
  if (!obj["Extracted Text"]) obj["Extracted Text"] = text.slice(0, 400);
  return obj;
}

export async function autoGenerateCatalog(params: { description: string; images: File[]; count: number }) {
  return generateCatalogFromInputs({ descriptionText: params.description, images: params.images, count: params.count });
}

export function validateCompliance(payload: Record<string, any>): ComplianceReport {
  return checkONDCCompliance(payload);
}

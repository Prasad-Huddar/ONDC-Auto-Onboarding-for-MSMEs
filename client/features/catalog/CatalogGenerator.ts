import { CatalogItem, nlpGenerateCatalogFromText } from "@/utils/ml/NLPCatalog";
import { classifyProductFromFilename } from "@/utils/ml/CVClassifier";

export async function generateCatalogFromInputs(opts: {
  descriptionText?: string;
  images?: File[];
  count?: number;
}): Promise<CatalogItem[]> {
  const baseText = opts.descriptionText || "High quality assorted products";
  const count = Math.min(Math.max(opts.count ?? 10, 1), 1000);
  const initial = nlpGenerateCatalogFromText(baseText, Math.min(count, 50));

  // Enrich with image-based hints
  const imgs = opts.images || [];
  if (imgs.length) {
    const hint = classifyProductFromFilename(imgs[0].name);
    for (const item of initial) {
      item.category = item.category === "General" ? hint.label : item.category;
      item.attributes["cv_label"] = hint.label;
      item.attributes["cv_score"] = Math.round(hint.score * 100) / 100;
    }
  }

  // Expand to requested count by cycling
  const out: CatalogItem[] = [];
  for (let i = 0; i < count; i++) out.push({ ...initial[i % initial.length] });
  return out;
}

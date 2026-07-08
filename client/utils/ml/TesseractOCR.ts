import Tesseract from "tesseract.js";

export async function extractTextFromImage(file: File): Promise<string> {
  const { data } = await Tesseract.recognize(file, "eng", {
    logger: () => {},
    langPath: "https://tessdata.projectnaptha.com/4.0.0",
  });
  return data.text || "";
}

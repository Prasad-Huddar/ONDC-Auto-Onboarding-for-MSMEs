export async function ocrWithGoogleVision(file: File): Promise<string> {
  const base64 = await fileToBase64(file);
  const res = await fetch("/api/ocr/google", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ imageBase64: base64 }),
  });
  if (!res.ok) {
    const msg = await res.text();
    throw new Error(msg || "Google Vision OCR failed");
  }
  const data = (await res.json()) as { text: string };
  return data.text || "";
}

async function fileToBase64(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  const bytes = new Uint8Array(buf);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

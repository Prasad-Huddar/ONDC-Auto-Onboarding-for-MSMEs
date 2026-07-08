export type ApiTestResult = { ok: boolean; status: number; elapsedMs: number; bodyPreview: string };

export async function pingLocalApi(): Promise<ApiTestResult> {
  const start = performance.now();
  const res = await fetch("/api/ping");
  const elapsedMs = Math.round(performance.now() - start);
  let bodyPreview = "";
  try {
    const text = await res.text();
    bodyPreview = text.slice(0, 200);
  } catch {
    bodyPreview = "<non-text response>";
  }
  return { ok: res.ok, status: res.status, elapsedMs, bodyPreview };
}

export async function testSandboxGet(url: string): Promise<ApiTestResult> {
  const start = performance.now();
  try {
    const res = await fetch(url, { method: "GET" });
    const elapsedMs = Math.round(performance.now() - start);
    const text = await res.text();
    return { ok: res.ok, status: res.status, elapsedMs, bodyPreview: text.slice(0, 200) };
  } catch (e) {
    const elapsedMs = Math.round(performance.now() - start);
    return { ok: false, status: 0, elapsedMs, bodyPreview: String(e) };
  }
}

import { useMemo, useState } from "react";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { validateCompliance, autoGenerateCatalog } from "@/features/onboard/OnboardAI";
import { toast } from "sonner";
import { useUser } from "@clerk/clerk-react";
import { useNavigate } from "react-router-dom";

export default function Onboard() {
  const { user } = useUser();
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [form, setForm] = useState({
    name: "",
    gstin: "",
    pan: "",
    callbackUrl: "",
    supportEmail: "",
    description: "",
  });
  const [files, setFiles] = useState<File[]>([]);
  const [engine, setEngine] = useState<"tesseract" | "vision">("vision");
  const [ocrText, setOcrText] = useState("");
  const [busy, setBusy] = useState(false);
  const [completing, setCompleting] = useState(false);
  const progress = (step / 5) * 100;

  const compliance = useMemo(() => validateCompliance(form), [form]);

  const handleCompleteOnboarding = async () => {
    if (!user) return;

    setCompleting(true);
    try {
      // Update user metadata to mark onboarding as completed
      await user.update({
        unsafeMetadata: {
          ...user.unsafeMetadata,
          onboardingCompleted: true,
          businessName: form.name,
          gstin: form.gstin,
          pan: form.pan,
          onboardedAt: new Date().toISOString()
        }
      });

      toast.success("Onboarding completed successfully! Welcome to ONDC.");

      // Navigate to admin dashboard
      navigate('/admin');
    } catch (error) {
      console.error('Failed to complete onboarding:', error);
      toast.error("Failed to complete onboarding. Please try again.");
    } finally {
      setCompleting(false);
    }
  };

  return (
    <div className="container mx-auto py-10">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight">Start Onboarding</h1>
        <p className="text-muted-foreground">Upload your documents, extract details, configure APIs, and generate your ONDC catalog.</p>
        <div className="mt-4">
          <Progress value={progress} />
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {step === 1 && (
            <Card>
              <CardHeader>
                <CardTitle>Documents & OCR</CardTitle>
                <CardDescription>Upload images/PDFs. Choose OCR engine.</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-4">
                <input type="file" accept="image/*,.pdf" multiple onChange={(e) => setFiles(Array.from(e.target.files ?? []))} />
                <div className="flex items-center gap-4 text-sm">
                  <label className="flex items-center gap-2"><input type="radio" name="engine" checked={engine === 'vision'} onChange={() => setEngine('vision')} /> Google Vision</label>
                  <label className="flex items-center gap-2"><input type="radio" name="engine" checked={engine === 'tesseract'} onChange={() => setEngine('tesseract')} /> On-device (Tesseract)</label>
                </div>
                <div className="flex gap-3">
                  <Button disabled={!files.length || busy} onClick={async () => {
                    setBusy(true);
                    try {
                      let text = "";
                      try {
                        if (engine === 'vision') {
                          const { ocrWithGoogleVision } = await import("@/features/onboard/OCRService");
                          text = await ocrWithGoogleVision(files[0]);
                          toast.success("Google Vision OCR succeeded");
                        } else {
                          const { extractTextFromImage } = await import("@/utils/ml/TesseractOCR");
                          text = await extractTextFromImage(files[0]);
                          toast.success("On-device OCR succeeded");
                        }
                      } catch (e: any) {
                        toast.error("Vision failed, using on-device OCR");
                        const { extractTextFromImage } = await import("@/utils/ml/TesseractOCR");
                        text = await extractTextFromImage(files[0]);
                      }
                      setOcrText(text);
                      const { extractFieldsFromText } = await import("@/utils/ml/OCRProcessor");
                      const fields = await extractFieldsFromText(text);
                      const obj: any = { ...form };
                      for (const f of fields) {
                        if (/name/i.test(f.key)) obj.name = obj.name || f.value;
                        if (/gstin/i.test(f.key)) obj.gstin = obj.gstin || f.value;
                        if (/pan/i.test(f.key)) obj.pan = obj.pan || f.value;
                        if (/email/i.test(f.key)) obj.supportEmail = obj.supportEmail || f.value;
                      }
                      if (!obj.description) obj.description = text.slice(0, 400);
                      setForm(obj);
                    } finally { setBusy(false); }
                  }}>{busy ? 'Scanning…' : 'Scan & extract'}</Button>
                </div>
                {ocrText && (
                  <Textarea value={ocrText} onChange={(e) => setOcrText(e.target.value)} rows={6} className="font-mono text-xs" />
                )}
              </CardContent>
              <CardFooter className="justify-between">
                <div />
                <Button onClick={() => setStep(2)} disabled={!ocrText && !form.name}>Next</Button>
              </CardFooter>
            </Card>
          )}

          {step === 2 && (
            <Card>
              <CardHeader>
                <CardTitle>Business profile</CardTitle>
                <CardDescription>Core information used across documents and APIs.</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-4">
                <Labeled label="Business name"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Labeled>
                <div className="grid md:grid-cols-2 gap-4">
                  <Labeled label="GSTIN"><Input value={form.gstin} onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })} /></Labeled>
                  <Labeled label="PAN"><Input value={form.pan} onChange={(e) => setForm({ ...form, pan: e.target.value.toUpperCase() })} /></Labeled>
                </div>
                <Labeled label="About"><Textarea rows={4} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Labeled>
              </CardContent>
              <CardFooter className="justify-between">
                <Button variant="secondary" onClick={() => setStep(1)}>Back</Button>
                <Button onClick={() => setStep(3)}>Next</Button>
              </CardFooter>
            </Card>
          )}

          {step === 3 && (
            <Card>
              <CardHeader>
                <CardTitle>API configuration</CardTitle>
                <CardDescription>Public callback endpoint and support details.</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-4">
                <Labeled label="Callback URL"><Input value={form.callbackUrl} onChange={(e) => setForm({ ...form, callbackUrl: e.target.value })} /></Labeled>
                <Labeled label="Support email"><Input value={form.supportEmail} onChange={(e) => setForm({ ...form, supportEmail: e.target.value })} /></Labeled>
              </CardContent>
              <CardFooter className="justify-between">
                <Button variant="secondary" onClick={() => setStep(2)}>Back</Button>
                <Button onClick={() => setStep(4)}>Next</Button>
              </CardFooter>
            </Card>
          )}

          {step === 4 && (
            <Card>
              <CardHeader>
                <CardTitle>Catalog generation</CardTitle>
                <CardDescription>Automate 1000+ items from your description and images.</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-4">
                <Labeled label="Catalog seed description"><Textarea rows={4} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Labeled>
                <div className="grid gap-2">
                  <label className="text-sm text-muted-foreground">Optional: product images (influence categories)</label>
                  <input type="file" accept="image/*" multiple onChange={(e) => {/* store first for generator */ (window as any).__catalog_imgs = Array.from(e.target.files ?? []); }} />
                </div>
                <div className="flex gap-3">
                  <Button variant="secondary" onClick={async () => {
                    const imgs = ((window as any).__catalog_imgs || []) as File[];
                    const items = await autoGenerateCatalog({ description: form.description || ocrText, images: imgs, count: 1000 });
                    localStorage.setItem("catalog.generated", JSON.stringify(items));
                    toast.success(`Generated ${items.length} products`);
                  }}>Generate 1000 products</Button>
                </div>
                <p className="text-sm text-muted-foreground">Generation runs locally now; for production connect Neon + Prisma for persistence.</p>
              </CardContent>
              <CardFooter className="justify-between">
                <Button variant="secondary" onClick={() => setStep(3)}>Back</Button>
                <Button onClick={() => setStep(5)}>Next</Button>
              </CardFooter>
            </Card>
          )}

          {step === 5 && (
            <Card>
              <CardHeader>
                <CardTitle>Review & export</CardTitle>
                <CardDescription>Compliance report and final submission.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="rounded-md border p-3">
                  <div className="text-sm text-muted-foreground">Compliance status</div>
                  <div className="mt-1 font-semibold">{compliance.pass ? "PASS" : "Needs attention"}</div>
                </div>
                <div className="max-h-48 overflow-auto grid gap-2">
                  {compliance.issues.map((i) => (
                    <div key={i.code} className="rounded-md border p-2 text-sm">
                      <div className="flex items-center justify-between">
                        <span className="font-medium">{i.code}</span>
                        <span className={i.severity === 'error' ? 'text-red-600' : 'text-amber-600'}>{i.severity.toUpperCase()}</span>
                      </div>
                      <div className="text-muted-foreground">{i.message}</div>
                    </div>
                  ))}
                </div>
              </CardContent>
              <CardFooter className="justify-between">
                <Button variant="secondary" onClick={() => setStep(4)}>Back</Button>
                <Button
                  disabled={!compliance.pass || completing}
                  onClick={handleCompleteOnboarding}
                  className="bg-[#dc2626] hover:bg-[#b91c1c]"
                >
                  {completing ? "Completing..." : "Complete Onboarding"}
                </Button>
              </CardFooter>
            </Card>
          )}
        </div>

        <aside className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Checklist</CardTitle>
              <CardDescription>Key milestones</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <StepItem done={step > 1} label="Documents & OCR" />
              <StepItem done={step > 2} label="Business profile" />
              <StepItem done={step > 3} label="API configuration" />
              <StepItem done={step > 4} label="Catalog" />
              <StepItem done={step > 5} label="Compliance review" />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Targets</CardTitle>
              <CardDescription>KPIs for success</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-3 text-sm">
              <K v="80%" l="Automation" />
              <K v=">90%" l="Doc accuracy" />
              <K v="1000+" l="Products" />
              <K v="↓70%" l="Time" />
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}

function Labeled({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="grid gap-1">
      <span className="text-sm text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}

function StepItem({ done, label }: { done: boolean; label: string }) {
  return (
    <div className="flex items-center gap-2">
      <span aria-hidden className={`${done ? 'bg-emerald-600' : 'bg-muted'} inline-block h-2.5 w-2.5 rounded-full`} />
      <span className={done ? 'text-foreground' : 'text-muted-foreground'}>{label}</span>
    </div>
  );
}

function K({ v, l }: { v: string; l: string }) {
  return (
    <div className="rounded-md border p-3">
      <div className="text-xl font-bold">{v}</div>
      <div className="text-xs text-muted-foreground">{l}</div>
    </div>
  );
}

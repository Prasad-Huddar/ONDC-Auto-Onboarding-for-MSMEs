Add-Type -AssemblyName System.Speech
$outDir = Join-Path (Get-Location) "public\media\walkthrough"
New-Item -ItemType Directory -Path $outDir -Force | Out-Null

$chapters = @(
  @{
    file = "chapter-1.wav"
    text = "Welcome to ONDC Auto-OnBoarder for MSMEs. Small sellers face high technical complexity when joining the Open Network for Digital Commerce. Our AI-powered platform reduces onboarding time from weeks to hours and satisfies every industry KPI: automated KYC document extraction, AI catalog creation, compliance-by-default verification, and one-click BPP Seller App generation backed by Supabase PostgreSQL."
  },
  @{
    file = "chapter-2.wav"
    text = "Step one: Automated Business Document Extraction. Sellers upload GST certificates, PAN cards, Udyam registrations, FSSAI licenses, or bank proofs as PDFs or images. Our server runs PaddleOCR PP-OCRv5 along with pypdfium2 recovery and spatial bounding-box pairing to extract GSTIN, PAN, IFSC, bank account, legal name, and address, validating every field and storing the verified merchant profile directly into Supabase."
  },
  @{
    file = "chapter-3.wav"
    text = "Step two: Computer Vision Product Catalog Creation using YOLOv11. Sellers upload product photos and set prices or stock quantities. Our Python vision pipeline runs YOLOv11 object detection alongside YOLO11s classification and OpenCV K-Means clustering inside each bounding box crop. It identifies retail products, detects perceptual colors with hex codes, draws bounding-box overlays in the UI, and saves ONDC-ready SKUs."
  },
  @{
    file = "chapter-4.wav"
    text = "Step three: Realistic ONDC Taxonomy Mapping and Compliance Auto-Fix. Every product is mapped across ONDC Retail domains RET10 through RET18 with official NIC-2004 taxonomy codes, HSN codes, and GST rates. The Compliance Engine audits business KYC, catalog completeness, and schema rules across four weighted sections, providing one-click AI auto-fixes for missing descriptions, HSN codes, currency, and taxonomy."
  },
  @{
    file = "chapter-5.wav"
    text = "Step four: One-Click ONDC BPP Seller App Generation. With a single click, the platform synthesizes fresh Ed25519 signing and X25519 encryption keypairs, builds complete bpp-config dot json and ONDC version 1.2.0 catalog files, generates Beckn request payload templates, and publishes an OpenAPI 3.0.3 API specification persisted inside Supabase and retail-bpp."
  },
  @{
    file = "chapter-6.wav"
    text = "Step five: AI-Automated ONDC API Testing and Order Lifecycle. All Beckn test parameters auto-fill from the seller profile, catalog, and BPP config. Running the AI Full Lifecycle executes Search, Select, Init, Confirm, Status, and Track end-to-end against live BPP endpoints, calculating real quotes from database prices, recording asynchronous on-action callbacks in callback logs, and creating real orders."
  }
)

$synth = New-Object System.Speech.Synthesis.SpeechSynthesizer
$synth.Rate = 0
$synth.Volume = 100
$voices = $synth.GetInstalledVoices() | Where-Object { $_.Enabled }
$preferred = $voices | Where-Object { $_.VoiceInfo.Name -match "Zira|David|Mark" } | Select-Object -First 1
if ($preferred) {
  $synth.SelectVoice($preferred.VoiceInfo.Name)
  Write-Host ("Selected voice: " + $preferred.VoiceInfo.Name)
}

foreach ($ch in $chapters) {
  $wavPath = Join-Path $outDir $ch.file
  $synth.SetOutputToWaveFile($wavPath)
  $synth.Speak($ch.text)
  $synth.SetOutputToNull()
  $size = (Get-Item $wavPath).Length
  Write-Host ("Generated " + $ch.file + " (" + $size + " bytes)")
}
$synth.Dispose()

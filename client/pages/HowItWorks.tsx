import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  PlayCircle,
  PauseCircle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  Download,
  FileText,
  Search,
  Image as ImageIcon,
  Network,
  Shield,
  Settings,
  Zap,
  ShoppingBag,
  LayoutDashboard,
  Cpu,
  Database,
  CheckCircle2,
  ArrowRight,
  Video,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { useLanguage } from "../context/LanguageContext";
import { Button } from "../components/ui/button";
import { Badge } from "../components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../components/ui/card";

interface WalkthroughChapter {
  id: number;
  title: string;
  subtitle: string;
  badge: string;
  transcript: string;
  durationSec: number;
  videoUrl: string;
  posterUrl: string;
  audioUrl: string | null;
  nodes: [string, string][];
  highlights: string[];
}

const FALLBACK_CHAPTERS: WalkthroughChapter[] = [
  {
    id: 1,
    title: "ONDC Auto-OnBoarder for MSMEs",
    subtitle: "Reducing Seller Onboarding Time from Weeks to Hours",
    badge: "ARCHITECTURE & INDUSTRY KPIs",
    transcript:
      "Welcome to ONDC Auto-OnBoarder for MSMEs. Small sellers face high technical complexity when joining the Open Network for Digital Commerce. Our AI-powered platform reduces onboarding time from weeks to hours and satisfies every industry KPI: automated KYC document extraction, AI catalog creation, compliance-by-default verification, and one-click BPP Seller App generation backed by Supabase PostgreSQL.",
    durationSec: 21,
    videoUrl: "/media/walkthrough/chapter-1.mp4",
    posterUrl: "/media/walkthrough/chapter-1.png",
    audioUrl: "/media/walkthrough/chapter-1.wav",
    nodes: [
      ["MSME Docs", "GST / PAN / Udyam / Bank"],
      ["Product Photos", "YOLOv11 + Color AI"],
      ["Compliance & NIC", "ONDC v1.2.0 Auto-Fix"],
      ["One-Click BPP", "Live Seller App + API"],
    ],
    highlights: [
      "Automated Onboarding: PaddleOCR PP-OCRv5 + YOLOv11 + NIC-2004 NLP",
      "Compliance-by-Default: 4-Section Audit + Automated Remediation",
      "One-Click Seller App: Ed25519/X25519 Keys, Configs & OpenAPI 3.0.3 Spec",
      "Database Persistence: Live Supabase PostgreSQL (28 Verified Tables)",
    ],
  },
];

export default function HowItWorks() {
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [chapters, setChapters] = useState<WalkthroughChapter[]>(FALLBACK_CHAPTERS);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [progress, setProgress] = useState(0);
  const [currentTimeSec, setCurrentTimeSec] = useState(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fallbackTimerRef = useRef<number | null>(null);

  useEffect(() => {
    fetch("/media/walkthrough/manifest.json")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          setChapters(data);
        }
      })
      .catch(() => {});
  }, []);

  const currentChapter = chapters[activeIndex] || chapters[0];
  const activeNodeIdx = Math.min(3, Math.floor(progress * 4));
  const visibleHighlightCount = Math.max(1, Math.min(4, Math.floor(progress * 4.2) + 1));

  const stopSpeechFallback = () => {
    if (fallbackTimerRef.current) {
      window.clearInterval(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  };

  useEffect(() => {
    return () => {
      stopSpeechFallback();
      audioRef.current?.pause();
    };
  }, []);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.muted = isMuted;
    audio.playbackRate = playbackRate;
  }, [isMuted, playbackRate]);

  const startChapter = (idx: number, autoPlay: boolean) => {
    stopSpeechFallback();
    setActiveIndex(idx);
    setProgress(0);
    setCurrentTimeSec(0);
    setIsPlaying(autoPlay);

    const ch = chapters[idx];
    const audio = audioRef.current;
    if (!audio || !ch) return;

    audio.pause();
    if (ch.audioUrl) {
      audio.src = ch.audioUrl;
      audio.playbackRate = playbackRate;
      audio.muted = isMuted;
      if (autoPlay) {
        audio.play().catch(() => {
          // Fallback to Web Speech API if browser blocks WAV autoplay
          if (typeof window !== "undefined" && "speechSynthesis" in window && !isMuted) {
            const utter = new SpeechSynthesisUtterance(ch.transcript);
            utter.rate = playbackRate;
            window.speechSynthesis.speak(utter);
          }
          const startTs = Date.now();
          const durMs = (ch.durationSec || 18) * 1000;
          fallbackTimerRef.current = window.setInterval(() => {
            const pct = Math.min(1, (Date.now() - startTs) / durMs);
            setProgress(pct);
            setCurrentTimeSec(Math.round((pct * durMs) / 1000));
            if (pct >= 1) {
              stopSpeechFallback();
              if (idx + 1 < chapters.length) startChapter(idx + 1, true);
              else setIsPlaying(false);
            }
          }, 200);
        });
      }
    }
  };

  const togglePlay = () => {
    const audio = audioRef.current;
    if (isPlaying) {
      audio?.pause();
      stopSpeechFallback();
      setIsPlaying(false);
      return;
    }

    if (audio && audio.src && audio.currentTime > 0 && !audio.ended) {
      audio.play().catch(() => {});
      setIsPlaying(true);
    } else {
      startChapter(activeIndex, true);
    }
  };

  const pipelineModules = [
    {
      stage: "Stage 1",
      title: "Business KYC OCR",
      engine: "PaddleOCR PP-OCRv5 + pypdfium2",
      desc: "Extracts GSTIN, PAN, Udyam, IFSC & Bank Account and auto-populates Supabase business_profiles.",
      route: "/business-documents",
      icon: FileText,
    },
    {
      stage: "Stage 2",
      title: "Catalog Vision AI",
      engine: "YOLOv11s + YOLO11s-cls + K-Means",
      desc: "Detects products with bounding boxes, extracts perceptual color hex swatches, and generates ONDC SKUs.",
      route: "/product-catalog",
      icon: Cpu,
    },
    {
      stage: "Stage 3",
      title: "Taxonomy & Compliance",
      engine: "NIC-2004 (RET10-18) + Auto-Fix",
      desc: "Maps categories/HSN/GST codes and runs 4-section ONDC compliance audit with one-click AI fixes.",
      route: "/taxonomy-mapping",
      icon: Shield,
    },
    {
      stage: "Stage 4",
      title: "One-Click BPP Seller App",
      engine: "Ed25519/X25519 + OpenAPI 3.0.3",
      desc: "Synthesizes bpp-config.json, ondc-catalog.json, payload templates & OpenAPI spec in Supabase.",
      route: "/bpp-config",
      icon: Settings,
    },
    {
      stage: "Stage 5",
      title: "AI API Testing & Deploy",
      engine: "Auto-Fill Beckn v1.2.0 Flow",
      desc: "Pre-fills seller/catalog payloads and executes Search -> Select -> Init -> Confirm -> Status -> Track.",
      route: "/api-testing",
      icon: Zap,
    },
  ];

  const steps = [
    { icon: PlayCircle, title: t("manual.step1.title"), desc: t("manual.step1.desc"), color: "blue" },
    { icon: FileText, title: t("manual.step2.title"), desc: t("manual.step2.desc"), color: "purple" },
    { icon: Search, title: t("manual.step3.title"), desc: t("manual.step3.desc"), color: "indigo" },
    { icon: ImageIcon, title: t("manual.step4.title"), desc: t("manual.step4.desc"), color: "pink" },
    { icon: FileText, title: t("manual.step5.title"), desc: t("manual.step5.desc"), color: "orange" },
    { icon: Download, title: t("manual.step6.title"), desc: t("manual.step6.desc"), color: "green" },
    { icon: Network, title: t("manual.step7.title"), desc: t("manual.step7.desc"), color: "teal" },
    { icon: Shield, title: t("manual.step8.title"), desc: t("manual.step8.desc"), color: "red" },
    { icon: Settings, title: t("manual.step9.title"), desc: t("manual.step9.desc"), color: "slate" },
    { icon: Zap, title: t("manual.step10.title"), desc: t("manual.step10.desc"), color: "yellow" },
    { icon: ShoppingBag, title: t("manual.step11.title"), desc: t("manual.step11.desc"), color: "sky" },
    { icon: LayoutDashboard, title: t("manual.step12.title"), desc: t("manual.step12.desc"), color: "violet" },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 via-white to-violet-50 dark:from-gray-950 dark:via-gray-900 dark:to-gray-950 p-6 transition-colors duration-500">
      <div className="max-w-7xl mx-auto pt-8">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-purple-600 dark:text-purple-400 hover:underline mb-6 group transition-all"
        >
          <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
          {t("how.backToHome")}
        </Link>

        <div className="text-center mb-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300 text-xs font-semibold mb-3">
            <Video className="h-3.5 w-3.5" />
            INTERACTIVE VIDEO & VOICE WALKTHROUGH
          </div>
          <motion.h1
            initial={{ opacity: 0, y: -15 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-3xl md:text-4xl font-semibold mb-4 text-transparent bg-clip-text bg-gradient-to-r from-purple-700 to-indigo-600 dark:from-purple-400 dark:to-indigo-300"
          >
            Working Video & Architecture Flow (with Voice)
          </motion.h1>
          <p className="text-base md:text-lg text-gray-600 dark:text-gray-400 max-w-3xl mx-auto">
            Watch the guided voice-narrated walkthrough of the complete ONDC Auto-OnBoarder pipeline — from PaddleOCR
            KYC extraction and YOLOv11 visual cataloging to Supabase persistence, One-Click BPP generation, and Beckn API
            execution.
          </p>
        </div>

        {/* Interactive Video + Voice Theater */}
        <Card className="mb-12 overflow-hidden border-2 border-purple-200/70 dark:border-purple-900/60 shadow-2xl">
          <div className="bg-slate-950 text-white p-6 md:p-8">
            <audio
              ref={audioRef}
              onTimeUpdate={() => {
                const audio = audioRef.current;
                if (!audio || !audio.duration) return;
                setProgress(audio.currentTime / audio.duration);
                setCurrentTimeSec(Math.floor(audio.currentTime));
              }}
              onEnded={() => {
                if (activeIndex + 1 < chapters.length) {
                  startChapter(activeIndex + 1, true);
                } else {
                  setIsPlaying(false);
                  setProgress(1);
                }
              }}
            />

            {/* Top Chapter Status Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
              <div className="flex items-center gap-3">
                <Badge className="bg-purple-600 text-white border-0">{currentChapter.badge}</Badge>
                <span className="text-xs text-slate-400">
                  Chapter {activeIndex + 1} of {chapters.length}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  className="bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800"
                  onClick={() => window.open("/media/walkthrough/ondc-full-walkthrough.mp4", "_blank")}
                >
                  <Download className="h-3.5 w-3.5 mr-1.5" />
                  Download Full MP4 Video
                </Button>
                {currentChapter.audioUrl && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800"
                    onClick={() => window.open(currentChapter.audioUrl!, "_blank")}
                  >
                    <Volume2 className="h-3.5 w-3.5 mr-1.5" />
                    Chapter Audio (.wav)
                  </Button>
                )}
              </div>
            </div>

            {/* Animated Stage Screen */}
            <div className="rounded-2xl bg-gradient-to-br from-slate-900 via-[#0e152b] to-slate-900 border border-slate-800 p-6 md:p-8">
              <div className="mb-6">
                <h2 className="text-xl md:text-2xl font-semibold text-white leading-snug">{currentChapter.title}</h2>
                <p className="text-slate-400 mt-1 text-sm font-normal">{currentChapter.subtitle}</p>
              </div>

              {/* 4-Node Animated Pipeline */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                {currentChapter.nodes.map(([nodeTitle, nodeSub], nIdx) => {
                  const isActive = nIdx <= activeNodeIdx;
                  const isCurrent = nIdx === activeNodeIdx && isPlaying;
                  return (
                    <div
                      key={nIdx}
                      className={`relative rounded-xl p-4 border-2 transition-all duration-300 ${
                        isCurrent
                          ? "border-emerald-400 bg-emerald-950/30 shadow-lg shadow-emerald-500/20 scale-[1.02]"
                          : isActive
                          ? "border-purple-500/70 bg-slate-800/80"
                          : "border-slate-800 bg-slate-900/50 opacity-75"
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <span
                          className={`text-xs font-mono font-bold ${
                            isCurrent ? "text-emerald-400" : isActive ? "text-purple-400" : "text-slate-500"
                          }`}
                        >
                          STEP 0{nIdx + 1}
                        </span>
                        {nIdx < currentChapter.nodes.length - 1 && (
                          <ArrowRight className="hidden lg:block h-4 w-4 text-slate-500" />
                        )}
                      </div>
                      <div className="font-medium text-white text-sm leading-snug">{nodeTitle}</div>
                      <div className="text-xs text-slate-400 mt-0.5 font-normal">{nodeSub}</div>
                    </div>
                  );
                })}
              </div>

              {/* Synced Execution Highlights */}
              <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-4 mb-5">
                <div className="text-xs font-semibold text-emerald-400 uppercase tracking-wider mb-3">
                  Verified Pipeline Flow & Outputs
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {currentChapter.highlights.map((hl, idx) => {
                    const shown = !isPlaying || idx < visibleHighlightCount;
                    return (
                      <div
                        key={idx}
                        className={`flex items-start gap-2 text-sm transition-opacity duration-300 ${
                          shown ? "opacity-100 text-slate-200" : "opacity-35 text-slate-500"
                        }`}
                      >
                        <CheckCircle2 className="h-4 w-4 text-emerald-400 mt-0.5 flex-shrink-0" />
                        <span>{hl}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Spoken Voice Script / Live Captions */}
              <div className="rounded-lg bg-purple-950/40 border border-purple-800/40 px-4 py-3 text-sm text-purple-100">
                <span className="font-semibold text-purple-300 mr-2">Voice Narration:</span>
                {currentChapter.transcript}
              </div>
            </div>

            {/* Video Playback Controls */}
            <div className="mt-5 space-y-3">
              <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-purple-500 to-emerald-400 transition-all duration-200"
                  style={{ width: `${Math.round(progress * 100)}%` }}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => startChapter(Math.max(0, activeIndex - 1), isPlaying)}
                    disabled={activeIndex === 0}
                  >
                    <SkipBack className="h-4 w-4" />
                  </Button>
                  <Button
                    size="sm"
                    onClick={togglePlay}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white px-4"
                  >
                    {isPlaying ? (
                      <>
                        <PauseCircle className="h-4 w-4 mr-1.5" />
                        Pause Walkthrough
                      </>
                    ) : (
                      <>
                        <PlayCircle className="h-4 w-4 mr-1.5" />
                        Play Video with Voice
                      </>
                    )}
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => startChapter(Math.min(chapters.length - 1, activeIndex + 1), isPlaying)}
                    disabled={activeIndex >= chapters.length - 1}
                  >
                    <SkipForward className="h-4 w-4" />
                  </Button>
                  <span className="text-xs font-mono text-slate-400 ml-2">
                    {currentTimeSec}s / {Math.round(currentChapter.durationSec || 18)}s
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    className="bg-slate-900 border-slate-700 text-slate-200"
                    onClick={() => setIsMuted(!isMuted)}
                  >
                    {isMuted ? <VolumeX className="h-4 w-4 mr-1" /> : <Volume2 className="h-4 w-4 mr-1" />}
                    {isMuted ? "Unmute" : "Voice On"}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="bg-slate-900 border-slate-700 text-slate-200"
                    onClick={() => setPlaybackRate((r) => (r === 1 ? 1.25 : 1))}
                  >
                    {playbackRate}x Speed
                  </Button>
                </div>
              </div>

              {/* Chapter Scrubber Pills */}
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2 pt-2">
                {chapters.map((ch, idx) => (
                  <button
                    key={ch.id}
                    onClick={() => startChapter(idx, true)}
                    className={`text-left p-2.5 rounded-lg border text-xs transition-all ${
                      idx === activeIndex
                        ? "border-emerald-400 bg-emerald-950/40 text-white"
                        : "border-slate-800 bg-slate-900/70 text-slate-400 hover:border-slate-600"
                    }`}
                  >
                    <div className="font-semibold truncate">
                      {idx + 1}. {ch.title}
                    </div>
                    <div className="text-[11px] opacity-75 mt-0.5">{Math.round(ch.durationSec)}s narrated</div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </Card>

        {/* Detailed Interactive System Flow Explorer */}
        <Card className="mb-12">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Database className="h-5 w-5 text-purple-600" />
              Detailed End-to-End Architecture & Data Flow
            </CardTitle>
            <CardDescription>
              Click any stage below to open that live module backed by Supabase PostgreSQL & Python AI microservices
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
              {pipelineModules.map((mod, idx) => (
                <button
                  key={idx}
                  onClick={() => navigate(mod.route)}
                  className="text-left p-4 rounded-xl border border-gray-200 dark:border-gray-700 hover:border-purple-500 hover:shadow-md transition-all bg-white dark:bg-gray-900 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <Badge variant="secondary">{mod.stage}</Badge>
                      <mod.icon className="h-4 w-4 text-purple-600" />
                    </div>
                    <h4 className="font-semibold text-gray-900 dark:text-white">{mod.title}</h4>
                    <div className="text-[11px] font-mono text-purple-600 dark:text-purple-400 mt-1">{mod.engine}</div>
                    <p className="text-xs text-gray-600 dark:text-gray-400 mt-2 leading-relaxed">{mod.desc}</p>
                  </div>
                  <div className="mt-4 inline-flex items-center text-xs font-semibold text-purple-600 dark:text-purple-400">
                    Open Module <ArrowRight className="h-3.5 w-3.5 ml-1" />
                  </div>
                </button>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* 12-Step Seller Journey Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {steps.map((step, idx) => (
            <motion.div
              key={idx}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-50px" }}
              transition={{ duration: 0.4, delay: idx * 0.04 }}
              className="relative group bg-white/70 dark:bg-gray-800/50 backdrop-blur-md p-6 rounded-3xl border border-gray-200/70 dark:border-gray-700/50 shadow-lg hover:shadow-xl transition-all duration-300 flex flex-col h-full"
            >
              <div className="flex items-center gap-4 mb-4">
                <div className="p-3 rounded-2xl bg-purple-100 dark:bg-purple-900/40 text-purple-600 dark:text-purple-400">
                  <step.icon className="w-6 h-6" />
                </div>
                <Badge variant="outline">Step {idx + 1}</Badge>
              </div>
              <div className="flex-1">
                <h3 className="text-base font-semibold text-gray-900 dark:text-white mb-2">{step.title}</h3>
                <p className="text-gray-600 dark:text-gray-400 text-sm leading-relaxed">{step.desc}</p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}

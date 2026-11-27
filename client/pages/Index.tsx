import { Button } from "../components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../components/ui/card";
import { Progress } from "../components/ui/progress";
import { motion } from "framer-motion";
import type { ReactNode } from "react";
import { useState, useMemo, useCallback, memo } from "react";
import { useNavigate, Link } from "react-router-dom";
import QuickActionsSidebar from "../components/QuickActionsSidebar";
import ScrollToTopButton from "../components/ScrollToTopButton";
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from "@clerk/clerk-react";
import OndcLogo from "../components/OndcLogo";
import VideoBackground from "../components/VideoBackground";
import bgVideo from "/videos/183108-870151713.mp4";

const Index = memo(function Index() {
    const navigate = useNavigate();
    const { t } = useLanguage();
    const { isSignedIn } = useAuth();
    const [isQuickActionsOpen, setIsQuickActionsOpen] = useState(false);

    const handleQuickActionSelect = useCallback((actionId: string) => {
        switch (actionId) {
            case 'business-documents':
                navigate('/business-documents');
                break;
            case 'product-catalog':
                navigate('/product-catalog');
                break;
            case 'compliance-check':
                navigate('/compliance-check');
                break;
            case 'api-testing':
                navigate('/api-testing');
                break;
            case 'generate-bpp-configs':
                navigate('/bpp-config');
                break;
            case 'guided-setup':
                navigate('/guided-setup');
                break;
            default:
                break;
        }
    }, [navigate]);

    const handleStartOnboarding = useCallback(() => {
        if (!isSignedIn) {
            navigate('/sign-in');
        } else {
            setIsQuickActionsOpen(true);
        }
    }, [isSignedIn, navigate]);

    const features = useMemo(() => [
        { title: t('feature.smartDoc.title'), desc: t('feature.smartDoc.desc'), icon: DocumentIcon, color: 'bg-blue-50 border-blue-200 text-blue-600 dark:bg-blue-900/20 dark:border-blue-700 dark:text-blue-400', iconBg: 'bg-blue-600' },
        { title: t('feature.autoCatalog.title'), desc: t('feature.autoCatalog.desc'), icon: CatalogIcon, color: 'bg-green-50 border-green-200 text-green-600 dark:bg-green-900/20 dark:border-green-700 dark:text-green-400', iconBg: 'bg-green-600' },
        { title: t('feature.compAuto.title'), desc: t('feature.compAuto.desc'), icon: ComplianceIcon, color: 'bg-purple-50 border-purple-200 text-purple-600 dark:bg-purple-900/20 dark:border-purple-700 dark:text-purple-400', iconBg: 'bg-purple-600' },
        { title: t('feature.apiTest.title'), desc: t('feature.apiTest.desc'), icon: ApiIcon, color: 'bg-orange-50 border-orange-200 text-orange-600 dark:bg-orange-900/20 dark:border-orange-700 dark:text-orange-400', iconBg: 'bg-orange-600' },
        { title: t('feature.perfAnalytics.title'), desc: t('feature.perfAnalytics.desc'), icon: AnalyticsIcon, color: 'bg-teal-50 border-teal-200 text-teal-600 dark:bg-teal-900/20 dark:border-teal-700 dark:text-teal-400', iconBg: 'bg-teal-600' },
        { title: t('feature.guidedOnboarding.title'), desc: t('feature.guidedOnboarding.desc'), icon: OnboardingIcon, color: 'bg-indigo-50 border-indigo-200 text-indigo-600 dark:bg-indigo-900/20 dark:border-indigo-700 dark:text-indigo-400', iconBg: 'bg-indigo-600' }
    ], [t]);

    return (
        <div className="scroll-smooth bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-900 dark:to-gray-800">
            {/* Hero with Video Background */}
            <VideoBackground src={bgVideo} className="min-h-[80vh] flex items-center">
                <div className="container mx-auto grid lg:grid-cols-3 gap-4 py-16 items-center">
                    <div className="lg:col-span-2 transform -translate-y-8 lg:-translate-y-12">
                        <div className="inline-flex items-center gap-2 rounded-full bg-purple-100 dark:bg-purple-900/30 px-3 py-0 text-sm text-purple-700 dark:text-purple-300 mb-4">
                            <span>{t('hero.badge')}</span>
                        </div>
                        <motion.h1
                            initial={{ opacity: 0, y: 20, scale: 0.95 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            transition={{ duration: 0.7, ease: "easeOut" }}
                            className="font-bold tracking-tight text-2xl md:text-3xl lg:text-4xl leading-[1.1] text-white drop-shadow-2xl bg-clip-text text-transparent bg-gradient-to-r from-white to-yellow-200"
                            dangerouslySetInnerHTML={{ __html: t('hero.title') }}
                        />

                        <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.7, delay: 0.4, ease: "easeOut" }}
                            className="flex flex-col items-start gap-3 mt-3"
                        >
                            <a
                                href="#features"
                                className="text-sm font-medium text-gray-400 hover:text-gray-200 transition-colors flex items-center gap-2"
                            >
                                {t('hero.learnMore')}
                            </a>
                            
                            <div className="flex flex-wrap items-center gap-3">
                                <Button 
                                    onClick={handleStartOnboarding}
                                    className="group relative overflow-hidden bg-purple-900/40 hover:bg-purple-800/60 text-white rounded-full px-6 py-2 text-sm font-medium border border-purple-500/50 shadow-[0_0_15px_rgba(147,51,234,0.4)] hover:shadow-[0_0_30px_rgba(147,51,234,0.7)] backdrop-blur-md transition-all duration-300"
                                >
                                    <span className="flex items-center gap-2">
                                        <span className="w-2 h-2 rounded-full bg-purple-400 animate-pulse" />
                                        Start Onboarding
                                        <svg className="w-4 h-4 text-white group-hover:-translate-y-1 group-hover:translate-x-1 transition-transform" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                            <path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"></path>
                                            <path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"></path>
                                            <path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0"></path>
                                            <path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"></path>
                                        </svg>
                                    </span>
                                </Button>

                                <Button
                                    variant="outline"
                                    onClick={() => navigate('/how-it-works')}
                                    className="bg-white/10 hover:bg-white/20 text-white border border-white/30 rounded-full px-5 py-2 text-sm font-medium backdrop-blur-md transition-all"
                                >
                                    Watch Working Video & Voice Flow
                                </Button>
                            </div>
                        </motion.div>
                    </div>
                    <div className="lg:pl-4 flex justify-start transform translate-x-12 translate-y-12 lg:translate-x-24 lg:translate-y-16">
                        <div className="mb-0 w-full max-w-sm">
                            {/* @ts-ignore */}
                            <lottie-player
                                src="https://assets8.lottiefiles.com/packages/lf20_49rdyysj.json"
                                background="transparent"
                                speed="1"
                                loop
                                justify-content="left"
                                autoplay
                                style={{ width: "90%", height: "615px" }}
                                mode="normal"
                            />
                        </div>
                    </div>
                </div>
            </VideoBackground>

            {/* Features */}
            <section id="features" className="relative container mx-auto mt-0 py-16">
                <div className="absolute inset-0 bg-gradient-to-b from-transparent to-transparent dark:via-gray-900/50 rounded-3xl backdrop-blur-sm"></div>
                <div className="relative">
                    <motion.div
                        initial={{ opacity: 0, y: 30 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true, margin: "-100px" }}
                        transition={{ duration: 0.6 }}
                        className="max-w-3xl"
                    >
                        <h2 className="text-3xl md:text-4xl font-bold tracking-tight text-center mb-2 text-purple-800 dark:text-purple-400">{t('features.title')}</h2>
                        <p className="text-muted-foreground text-center mt-2 max-w-2xl mx-auto">{t('features.subtitle')}</p>
                    </motion.div>
                    <motion.div
                        initial={{ opacity: 0, y: 30 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true, margin: "-100px" }}
                        transition={{ duration: 0.6, delay: 0.2 }}
                        className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3"
                    >
                        {features.map((feature, index) => (
                            <motion.div
                                key={index}
                                initial={{ opacity: 0, y: 20 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                viewport={{ once: true }}
                                transition={{ duration: 0.4, delay: index * 0.1 }}
                            >
                                <Feature title={feature.title} desc={feature.desc} color={feature.color} iconBg={feature.iconBg}>
                                    <feature.icon />
                                </Feature>
                            </motion.div>
                        ))}
                    </motion.div>
                </div>
            </section>

            {/* Key Benefits */}
            <section className="relative container mx-auto mt-0 pb-16">
                <div className="absolute inset-0 bg-gradient-to-r from-transparent to-transparent dark:from-green-900/10 dark:via-transparent dark:to-blue-900/10 rounded-3xl backdrop-blur-sm"></div>
                <div className="relative">
                    <motion.div
                        initial={{ opacity: 0, y: 30 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true, margin: "-100px" }}
                        transition={{ duration: 0.6 }}
                        className="text-center max-w-3xl mx-auto mb-8"
                    >
                        <h2 className="text-3xl md:text-4xl font-bold tracking-tight mb-3 text-purple-800 dark:text-purple-400">{t('outcomes.title')}</h2>
                        <p className="text-muted-foreground text-lg">{t('outcomes.subtitle')}</p>
                    </motion.div>
                    <motion.div
                        initial={{ opacity: 0, y: 30 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true, margin: "-100px" }}
                        transition={{ duration: 0.6, delay: 0.2 }}
                        className="grid md:grid-cols-2 lg:grid-cols-3 gap-6"
                    >
                        {/* Time Saved */}
                        <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true }}
                            transition={{ duration: 0.4, delay: 0.1 }}
                            className="rounded-xl border p-6 backdrop-blur-md bg-white/70 dark:bg-gray-800/70 hover:bg-white/90 dark:hover:bg-gray-700/80 transition-all duration-500 transform hover:-translate-y-2 hover:shadow-xl border-gray-200/50 dark:border-gray-700/50"
                        >
                            <div className="h-12 w-12 rounded-full bg-gradient-to-br from-green-500 to-emerald-500 text-white flex items-center justify-center mb-4">
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" stroke="currentColor" strokeWidth="1.5" fill="currentColor" fillOpacity="0.1" /></svg>
                            </div>
                            <h3 className="font-bold text-gray-900 dark:text-white mb-2 text-lg">{t('outcome.time.title')}</h3>
                            <p className="text-sm text-gray-600 dark:text-gray-300 mb-3">{t('outcome.time.desc')}</p>
                            <div className="text-2xl font-bold text-green-600 dark:text-green-400">{t('outcome.time.value')}</div>
                        </motion.div>

                        {/* Accuracy */}
                        <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true }}
                            transition={{ duration: 0.4, delay: 0.2 }}
                            className="rounded-xl border p-6 backdrop-blur-md bg-white/70 dark:bg-gray-800/70 hover:bg-white/90 dark:hover:bg-gray-700/80 transition-all duration-500 transform hover:-translate-y-2 hover:shadow-xl border-gray-200/50 dark:border-gray-700/50"
                        >
                            <div className="h-12 w-12 rounded-full bg-gradient-to-br from-blue-500 to-cyan-500 text-white flex items-center justify-center mb-4">
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none"><path d="M9 12l2 2 4-4" stroke="currentColor" strokeWidth="1.5" /><circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.5" /></svg>
                            </div>
                            <h3 className="font-bold text-gray-900 dark:text-white mb-2 text-lg">{t('outcome.accuracy.title')}</h3>
                            <p className="text-sm text-gray-600 dark:text-gray-300 mb-3">{t('outcome.accuracy.desc')}</p>
                            <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">{t('outcome.accuracy.value')}</div>
                        </motion.div>

                        {/* Catalog */}
                        <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true }}
                            transition={{ duration: 0.4, delay: 0.3 }}
                            className="rounded-xl border p-6 backdrop-blur-md bg-white/70 dark:bg-gray-800/70 hover:bg-white/90 dark:hover:bg-gray-700/80 transition-all duration-500 transform hover:-translate-y-2 hover:shadow-xl border-gray-200/50 dark:border-gray-700/50"
                        >
                            <div className="h-12 w-12 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 text-white flex items-center justify-center mb-4">
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" stroke="currentColor" strokeWidth="1.5" /><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" stroke="currentColor" strokeWidth="1.5" /></svg>
                            </div>
                            <h3 className="font-bold text-gray-900 dark:text-white mb-2 text-lg">{t('outcome.catalog.title')}</h3>
                            <p className="text-sm text-gray-600 dark:text-gray-300 mb-3">{t('outcome.catalog.desc')}</p>
                            <div className="text-2xl font-bold text-purple-600 dark:text-purple-400">{t('outcome.catalog.value')}</div>
                        </motion.div>

                        {/* Compliance */}
                        <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true }}
                            transition={{ duration: 0.4, delay: 0.4 }}
                            className="rounded-xl border p-6 backdrop-blur-md bg-white/70 dark:bg-gray-800/70 hover:bg-white/90 dark:hover:bg-gray-700/80 transition-all duration-500 transform hover:-translate-y-2 hover:shadow-xl border-gray-200/50 dark:border-gray-700/50"
                        >
                            <div className="h-12 w-12 rounded-full bg-gradient-to-br from-teal-500 to-green-500 text-white flex items-center justify-center mb-4">
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none"><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" stroke="currentColor" strokeWidth="1.5" /><rect x="8" y="2" width="8" height="4" rx="1" ry="1" stroke="currentColor" strokeWidth="1.5" /><path d="m9 12 2 2 4-4" stroke="currentColor" strokeWidth="1.5" /></svg>
                            </div>
                            <h3 className="font-bold text-gray-900 dark:text-white mb-2 text-lg">{t('outcome.compliance.title')}</h3>
                            <p className="text-sm text-gray-600 dark:text-gray-300 mb-3">{t('outcome.compliance.desc')}</p>
                            <div className="text-2xl font-bold text-teal-600 dark:text-teal-400">{t('outcome.compliance.value')}</div>
                        </motion.div>

                        {/* Market Ready */}
                        <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true }}
                            transition={{ duration: 0.4, delay: 0.5 }}
                            className="rounded-xl border p-6 backdrop-blur-md bg-white/70 dark:bg-gray-800/70 hover:bg-white/90 dark:hover:bg-gray-700/80 transition-all duration-500 transform hover:-translate-y-2 hover:shadow-xl border-gray-200/50 dark:border-gray-700/50"
                        >
                            <div className="h-12 w-12 rounded-full bg-gradient-to-br from-indigo-500 to-blue-500 text-white flex items-center justify-center mb-4">
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="1.5" /><polyline points="12,6 12,12 16,14" stroke="currentColor" strokeWidth="1.5" /></svg>
                            </div>
                            <h3 className="font-bold text-gray-900 dark:text-white mb-2 text-lg">{t('outcome.market.title')}</h3>
                            <p className="text-sm text-gray-600 dark:text-gray-300 mb-3">{t('outcome.market.desc')}</p>
                            <div className="text-2xl font-bold text-indigo-600 dark:text-indigo-400">{t('outcome.market.value')}</div>
                        </motion.div>

                        {/* Cost Savings */}
                        <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true }}
                            transition={{ duration: 0.4, delay: 0.6 }}
                            className="rounded-xl border p-6 backdrop-blur-md bg-white/70 dark:bg-gray-800/70 hover:bg-white/90 dark:hover:bg-gray-700/80 transition-all duration-500 transform hover:-translate-y-2 hover:shadow-xl border-gray-200/50 dark:border-gray-700/50"
                        >
                            <div className="h-12 w-12 rounded-full bg-gradient-to-br from-amber-500 to-orange-500 text-white flex items-center justify-center mb-4">
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                                    <path d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" stroke="currentColor" strokeWidth="1.5" />
                                </svg>
                            </div>
                            <h3 className="font-bold text-gray-900 dark:text-white mb-2 text-lg">{t('outcome.costSavings.title')}</h3>
                            <p className="text-sm text-gray-600 dark:text-gray-300 mb-3">{t('outcome.costSavings.desc')}</p>
                            <div className="text-2xl font-bold text-amber-600 dark:text-amber-400">Up to 40%</div>
                        </motion.div>
                    </motion.div>
                </div>
            </section>

            <QuickActionsSidebar 
                isOpen={isQuickActionsOpen} 
                onClose={() => setIsQuickActionsOpen(false)} 
                onActionSelect={handleQuickActionSelect} 
            />
        </div >
    );
});

export default Index;

// ── Helper Components ──────────────────────────────────────────────────────────

function Metric({ label, value, suffix = "" }: { label: string; value: number; suffix?: string }) {
    return (
        <div className="rounded-lg border p-3">
            <div className="text-xs text-muted-foreground">{label}</div>
            <div className="text-2xl font-bold">{value}{suffix}</div>
            <Progress value={value} className="h-1.5 mt-2" />
        </div>
    );
}

function Feature({ title, desc, color, iconBg, children }: { title: string; desc: string; color: string; iconBg: string; children: ReactNode }) {
    return (
        <motion.div
            whileHover={{ y: -10, scale: 1.02 }}
            transition={{ type: "spring", stiffness: 300, damping: 20 }}
            className={`rounded-xl border p-6 hover:shadow-2xl transition-all duration-500 backdrop-blur-md ${color} transform`}
        >
            <div className={`h-14 w-14 rounded-xl ${iconBg} flex items-center justify-center mb-4 backdrop-blur-sm text-white shadow-lg`}>
                {children}
            </div>
            <div className="font-bold text-gray-900 dark:text-white text-lg mb-2">{title}</div>
            <div className="text-sm text-gray-600 dark:text-gray-300 leading-relaxed">{desc}</div>
        </motion.div>
    );
}

// ── SVG Icons ─────────────────────────────────────────────────────────────────

function DocumentIcon() {
    return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" stroke="currentColor" strokeWidth="1.5" />
            <polyline points="14,2 14,8 20,8" stroke="currentColor" strokeWidth="1.5" />
            <line x1="16" y1="13" x2="8" y2="13" stroke="currentColor" strokeWidth="1.5" />
            <line x1="16" y1="17" x2="8" y2="17" stroke="currentColor" strokeWidth="1.5" />
            <polyline points="10,9 9,9 8,9" stroke="currentColor" strokeWidth="1.5" />
        </svg>
    );
}

function CatalogIcon() {
    return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
            <rect x="2" y="3" width="20" height="14" rx="2" stroke="currentColor" strokeWidth="1.5" />
            <line x1="7" y1="8" x2="17" y2="8" stroke="currentColor" strokeWidth="1.5" />
            <line x1="7" y1="12" x2="17" y2="12" stroke="currentColor" strokeWidth="1.5" />
            <line x1="7" y1="16" x2="13" y2="16" stroke="currentColor" strokeWidth="1.5" />
            <circle cx="19" cy="6" r="1" fill="currentColor" />
        </svg>
    );
}

function ComplianceIcon() {
    return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
            <path d="M12 3l8 4v5c0 5-3.5 7.5-8 9-4.5-1.5-8-4-8-9V7l8-4z" stroke="currentColor" strokeWidth="1.5" />
            <path d="M9 12l2 2 4-4" stroke="currentColor" strokeWidth="1.5" />
        </svg>
    );
}

function ApiIcon() {
    return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
            <rect x="3" y="3" width="18" height="18" rx="2" stroke="currentColor" strokeWidth="1.5" />
            <path d="M7 9l2 2-2 2M17 9l-2 2 2 2M9 7l6 10" stroke="currentColor" strokeWidth="1.5" />
            <circle cx="12" cy="12" r="1" fill="currentColor" />
        </svg>
    );
}

function AnalyticsIcon() {
    return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
            <path d="M3 3v18h18" stroke="currentColor" strokeWidth="1.5" />
            <polyline points="7,14 11,10 15,12 19,8" stroke="currentColor" strokeWidth="2" />
            <circle cx="19" cy="8" r="1" fill="currentColor" />
        </svg>
    );
}

function OnboardingIcon() {
    return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
            <path d="M9 19v-6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v6" stroke="currentColor" strokeWidth="1.5" />
            <path d="M21 12V7a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v5" stroke="currentColor" strokeWidth="1.5" />
            <circle cx="7" cy="12" r="1" fill="currentColor" />
            <circle cx="12" cy="12" r="1" fill="currentColor" />
            <circle cx="17" cy="12" r="1" fill="currentColor" />
            <path d="M3 12h18" stroke="currentColor" strokeWidth="1.5" />
        </svg>
    );
}

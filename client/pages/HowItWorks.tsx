import { ArrowLeft, PlayCircle, FileText, Search, Image, Download, Network, Shield, Settings, Zap, ShoppingBag, LayoutDashboard } from "lucide-react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { useLanguage } from "../context/LanguageContext";

export default function HowItWorks() {
    const { t } = useLanguage();

    const steps = [
        {
            icon: PlayCircle,
            title: t('manual.step1.title'),
            desc: t('manual.step1.desc'),
            color: "blue"
        },
        {
            icon: FileText,
            title: t('manual.step2.title'),
            desc: t('manual.step2.desc'),
            color: "purple"
        },
        {
            icon: Search,
            title: t('manual.step3.title'),
            desc: t('manual.step3.desc'),
            color: "indigo"
        },
        {
            icon: Image,
            title: t('manual.step4.title'),
            desc: t('manual.step4.desc'),
            color: "pink"
        },
        {
            icon: FileText,
            title: t('manual.step5.title'),
            desc: t('manual.step5.desc'),
            color: "orange"
        },
        {
            icon: Download,
            title: t('manual.step6.title'),
            desc: t('manual.step6.desc'),
            color: "green"
        },
        {
            icon: Network,
            title: t('manual.step7.title'),
            desc: t('manual.step7.desc'),
            color: "teal"
        },
        {
            icon: Shield,
            title: t('manual.step8.title'),
            desc: t('manual.step8.desc'),
            color: "red"
        },
        {
            icon: Settings,
            title: t('manual.step9.title'),
            desc: t('manual.step9.desc'),
            color: "slate"
        },
        {
            icon: Zap,
            title: t('manual.step10.title'),
            desc: t('manual.step10.desc'),
            color: "yellow"
        },
        {
            icon: ShoppingBag,
            title: t('manual.step11.title'),
            desc: t('manual.step11.desc'),
            color: "sky"
        },
        {
            icon: LayoutDashboard,
            title: t('manual.step12.title'),
            desc: t('manual.step12.desc'),
            color: "violet"
        }
    ];

    return (
        <div className="min-h-screen bg-gradient-to-br from-purple-50 via-white to-violet-50 dark:from-gray-950 dark:via-gray-900 dark:to-gray-950 p-6 transition-colors duration-500">
            <div className="max-w-7xl mx-auto pt-12">
                <Link to="/" className="inline-flex items-center gap-2 text-purple-600 dark:text-purple-400 hover:underline mb-8 group transition-all">
                    <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
                    {t('how.backToHome')}
                </Link>

                <div className="text-center mb-16">
                    <motion.h1 
                        initial={{ opacity: 0, y: -20 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="text-4xl md:text-5xl font-extrabold mb-6 text-transparent bg-clip-text bg-gradient-to-r from-purple-700 to-indigo-600 dark:from-purple-400 dark:to-indigo-300"
                    >
                        {t('how.title')}
                    </motion.h1>
                    <motion.p 
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: 0.2 }}
                        className="text-lg md:text-xl text-gray-600 dark:text-gray-400 max-w-3xl mx-auto"
                    >
                        {t('how.subtitle')}
                    </motion.p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                    {steps.map((step, idx) => (
                        <motion.div
                            key={idx}
                            initial={{ opacity: 0, y: 30 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true, margin: "-50px" }}
                            transition={{ duration: 0.5, delay: idx * 0.05, type: "spring", stiffness: 100 }}
                            whileHover={{ scale: 1.03, y: -5 }}
                            className="relative group bg-white/60 dark:bg-gray-800/40 backdrop-blur-md p-6 rounded-3xl border border-white/50 dark:border-gray-700/50 shadow-lg hover:shadow-2xl hover:shadow-purple-500/10 transition-all duration-300 flex flex-col h-full overflow-hidden"
                        >
                            <div className={`absolute top-0 right-0 w-32 h-32 bg-${step.color}-500/10 dark:bg-${step.color}-500/5 rounded-full blur-3xl -mr-10 -mt-10 transition-transform group-hover:scale-150`}></div>
                            
                            <div className="flex items-center gap-4 mb-4 relative z-10">
                                <div className={`p-3 rounded-2xl bg-gradient-to-br from-${step.color}-100 to-${step.color}-50 dark:from-${step.color}-900/40 dark:to-${step.color}-800/20 text-${step.color}-600 dark:text-${step.color}-400 shadow-sm group-hover:shadow-md transition-all duration-300`}>
                                    <step.icon className="w-6 h-6" />
                                </div>
                                <div className={`text-xs font-bold px-3 py-1 rounded-full bg-${step.color}-100 dark:bg-${step.color}-900/30 text-${step.color}-700 dark:text-${step.color}-300 border border-${step.color}-200 dark:border-${step.color}-800/50`}>
                                    Step {idx + 1}
                                </div>
                            </div>
                            <div className="relative z-10 flex-1">
                                <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2 leading-tight group-hover:text-purple-700 dark:group-hover:text-purple-400 transition-colors">{step.title}</h3>
                                <p className="text-gray-600 dark:text-gray-400 text-sm leading-relaxed">
                                    {step.desc}
                                </p>
                            </div>
                        </motion.div>
                    ))}
                </div>
            </div>
        </div>
    );
}

import { ArrowLeft, PlayCircle, Shield, Zap, CheckCircle, Clock } from "lucide-react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { useLanguage } from "../context/LanguageContext";

export default function HowItWorks() {
    const { t } = useLanguage();

    const steps = [
        {
            icon: PlayCircle,
            title: t('how.step1.title'),
            desc: t('how.step1.desc'),
            color: "blue"
        },
        {
            icon: Shield,
            title: t('how.step2.title'),
            desc: t('how.step2.desc'),
            color: "purple"
        },
        {
            icon: Zap,
            title: t('how.step3.title'),
            desc: t('how.step3.desc'),
            color: "green"
        },
        {
            icon: CheckCircle,
            title: t('how.step4.title'),
            desc: t('how.step4.desc'),
            color: "orange"
        },
        {
            icon: Clock,
            title: t('how.step5.title'),
            desc: t('how.step5.desc'),
            color: "red"
        }
    ];

    return (
        <div className="min-h-screen bg-gradient-to-br from-purple-50 via-white to-violet-50 dark:from-gray-950 dark:via-gray-900 dark:to-gray-950 p-6 transition-colors duration-500">
            <div className="max-w-4xl mx-auto pt-12">
                <Link to="/" className="inline-flex items-center gap-2 text-purple-600 dark:text-purple-400 hover:underline mb-8 group transition-all">
                    <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
                    {t('how.backToHome')}
                </Link>

                <h1 className="text-4xl md:text-5xl font-bold mb-6 text-gray-900 dark:text-white">
                    {t('how.title')}
                </h1>
                <p className="text-xl text-gray-600 dark:text-gray-400 mb-12">
                    {t('how.subtitle')}
                </p>

                <div className="space-y-8">
                    {steps.map((step, idx) => (
                        <motion.div
                            key={idx}
                            initial={{ opacity: 0, x: -20 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: idx * 0.1 }}
                            className="bg-white/80 dark:bg-gray-800/50 backdrop-blur-xl p-8 rounded-3xl border border-purple-100 dark:border-purple-900/30 shadow-xl hover:shadow-2xl transition-all"
                        >
                            <div className="flex gap-6 items-start">
                                <div className={`p-4 rounded-2xl bg-${step.color}-100 dark:bg-${step.color}-900/30 text-${step.color}-600 dark:text-${step.color}-400`}>
                                    <step.icon className="w-8 h-8" />
                                </div>
                                <div>
                                    <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-3">{step.title}</h3>
                                    <p className="text-gray-600 dark:text-gray-300 leading-relaxed text-lg">
                                        {step.desc}
                                    </p>
                                </div>
                            </div>
                        </motion.div>
                    ))}
                </div>
            </div>
        </div>
    );
}

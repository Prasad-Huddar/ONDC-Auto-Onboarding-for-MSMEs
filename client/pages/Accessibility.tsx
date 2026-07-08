import { ArrowLeft, Accessibility as AccessIcon, CheckCircle, Eye, Globe } from "lucide-react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { useLanguage } from "../context/LanguageContext";

export default function Accessibility() {
    const { t } = useLanguage();

    const sections = [
        {
            icon: Globe,
            title: t('accessibility.lang.title'),
            desc: t('accessibility.lang.desc')
        },
        {
            icon: Eye,
            title: t('accessibility.visual.title'),
            desc: t('accessibility.visual.desc')
        },
        {
            icon: CheckCircle,
            title: t('accessibility.ui.title'),
            desc: t('accessibility.ui.desc')
        }
    ];

    return (
        <div className="min-h-screen bg-gradient-to-br from-purple-50 via-white to-violet-50 dark:from-gray-950 dark:via-gray-900 dark:to-gray-950 p-6 transition-colors duration-500">
            <div className="max-w-4xl mx-auto pt-12">
                <Link to="/" className="inline-flex items-center gap-2 text-purple-600 dark:text-purple-400 hover:underline mb-8 group">
                    <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
                    {t('common.backToHome')}
                </Link>

                <h1 className="text-4xl md:text-5xl font-bold mb-6 text-gray-900 dark:text-white flex items-center gap-4">
                    <AccessIcon className="w-10 h-10 text-purple-600" />
                    {t('accessibility.title')}
                </h1>
                <p className="text-xl text-gray-600 dark:text-gray-400 mb-12">
                    {t('accessibility.subtitle')}
                </p>

                <div className="grid md:grid-cols-3 gap-6">
                    {sections.map((section, idx) => (
                        <motion.div
                            key={idx}
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ delay: idx * 0.1 }}
                            className="bg-white/80 dark:bg-gray-800/50 backdrop-blur-md p-6 rounded-2xl border border-purple-100 dark:border-purple-900/20 flex flex-col items-center text-center"
                        >
                            <div className="p-4 rounded-full bg-purple-100 dark:bg-purple-900/30 text-purple-600 mb-4">
                                <section.icon className="w-8 h-8" />
                            </div>
                            <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">{section.title}</h3>
                            <p className="text-sm text-gray-600 dark:text-gray-300">
                                {section.desc}
                            </p>
                        </motion.div>
                    ))}
                </div>

                <div className="mt-16 p-8 rounded-3xl border border-dashed border-purple-300 dark:border-purple-700 bg-purple-50/30 dark:bg-purple-900/10">
                    <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">{t('accessibility.commitment.title')}</h2>
                    <p className="text-gray-700 dark:text-gray-400 leading-relaxed">
                        {t('accessibility.commitment.desc')}
                    </p>
                </div>
            </div>
        </div>
    );
}

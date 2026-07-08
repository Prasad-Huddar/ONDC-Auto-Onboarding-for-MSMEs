import { ArrowLeft, MessageCircle, HelpCircle } from "lucide-react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { useLanguage } from "../context/LanguageContext";

export default function FAQs() {
    const { t } = useLanguage();

    const faqs = [
        {
            q: t('faq.q1'),
            a: t('faq.a1')
        },
        {
            q: t('faq.q2'),
            a: t('faq.a2')
        },
        {
            q: t('faq.q3'),
            a: t('faq.a3')
        },
        {
            q: t('faq.q4'),
            a: t('faq.a4')
        },
        {
            q: t('faq.q5'),
            a: t('faq.a5')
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
                    <HelpCircle className="w-10 h-10 text-purple-600" />
                    {t('faq.title')}
                </h1>

                <div className="mt-12 space-y-6">
                    {faqs.map((faq, idx) => (
                        <motion.div
                            key={idx}
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: idx * 0.1 }}
                            className="bg-white/80 dark:bg-gray-800/50 backdrop-blur-md p-6 rounded-2xl border border-purple-100 dark:border-purple-900/20"
                        >
                            <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-3">
                                {faq.q}
                            </h3>
                            <p className="text-gray-600 dark:text-gray-300 leading-relaxed">
                                {faq.a}
                            </p>
                        </motion.div>
                    ))}
                </div>

                <div className="mt-16 text-center bg-purple-600 rounded-3xl p-12 text-white shadow-2xl">
                    <h2 className="text-3xl font-bold mb-4">{t('faq.cta.title')}</h2>
                    <p className="text-purple-100 mb-8 max-w-lg mx-auto">
                        {t('faq.cta.desc')}
                    </p>
                    <Link to="/support">
                        <button className="bg-white text-purple-700 px-8 py-3 rounded-xl font-bold hover:bg-purple-50 transition-colors flex items-center gap-2 mx-auto">
                            <MessageCircle className="w-5 h-5" />
                            {t('faq.cta.btn')}
                        </button>
                    </Link>
                </div>
            </div>
        </div>
    );
}

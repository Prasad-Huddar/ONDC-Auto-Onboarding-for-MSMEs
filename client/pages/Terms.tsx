import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Scale, Shield, Users, CreditCard, Lock, Gavel, Mail, AlertCircle, Bookmark } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

const Terms: React.FC = () => {
  const { t } = useLanguage();

  const sections = [
    {
      icon: Bookmark,
      title: t('terms.acceptance.title'),
      content: t('terms.acceptance.desc')
    },
    {
      icon: Users,
      title: t('terms.age.title'),
      content: t('terms.age.desc')
    },
    {
      icon: Shield,
      title: t('terms.services.title'),
      content: t('terms.services.desc')
    },
    {
      icon: Users,
      title: t('terms.userResponsibilities.title'),
      content: t('terms.userResponsibilities.desc')
    },
    {
      icon: CreditCard,
      title: t('terms.payment.title'),
      content: t('terms.payment.desc')
    },
    {
      icon: Lock,
      title: t('terms.intellectualProperty.title'),
      content: t('terms.intellectualProperty.desc')
    },
    {
      icon: AlertCircle,
      title: t('terms.liability.title'),
      content: t('terms.liability.desc')
    },
    {
      icon: Scale,
      title: t('terms.termination.title'),
      content: t('terms.termination.desc')
    },
    {
      icon: Gavel,
      title: t('terms.governingLaw.title'),
      content: t('terms.governingLaw.desc')
    }
  ];

  return (
    <div className="min-h-screen bg-[#f8fafc] dark:bg-gray-900 p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-4">
          <Link
            to="/"
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white/80 dark:bg-gray-800/80 backdrop-blur-md border border-purple-200/50 dark:border-purple-700/50 hover:bg-purple-50 dark:hover:bg-purple-900/40 transition-all duration-300 text-purple-700 dark:text-purple-300 shadow-sm"
          >
            <ArrowLeft className="w-4 h-4" />
            {t('common.back')}
          </Link>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
            {t('terms.title')}
          </h1>
        </div>
      </div>

      <div className="max-w-4xl mx-auto">
        {/* Hero Section */}
        <div className="bg-white/80 dark:bg-gray-800/50 backdrop-blur-md border border-purple-100 dark:border-purple-900/30 rounded-2xl p-8 mb-8 shadow-lg">
          <div className="flex items-center gap-4 mb-6">
            <div className="p-3 rounded-xl bg-purple-600 text-white shadow-lg">
              <Scale className="w-8 h-8" />
            </div>
            <div>
              <h2 className="text-3xl font-bold text-gray-900 dark:text-white">{t('terms.subtitle')}</h2>
              <p className="text-gray-600 dark:text-gray-400">{t('terms.lastUpdated')}: January 2025</p>
            </div>
          </div>
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed text-lg italic">
            "{t('terms.intro')}"
          </p>
        </div>

        {/* Main Content Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-12">
          {sections.map((section, idx) => (
            <div key={idx} className="bg-white/80 dark:bg-gray-800/50 backdrop-blur-md border border-purple-100 dark:border-purple-900/10 rounded-2xl p-6 shadow-sm hover:shadow-md transition-all duration-300 group">
              <div className="flex items-center gap-3 mb-4">
                <div className="p-2 rounded-lg bg-purple-50 dark:bg-purple-900/20 text-purple-600 dark:text-purple-400 group-hover:bg-purple-600 group-hover:text-white transition-colors duration-300">
                  <section.icon className="w-5 h-5" />
                </div>
                <h3 className="text-xl font-bold text-gray-900 dark:text-white">{section.title}</h3>
              </div>
              <p className="text-gray-600 dark:text-gray-300 leading-relaxed">
                {section.content}
              </p>
            </div>
          ))}
        </div>

        {/* Contact Footer */}
        <div className="bg-purple-900 text-white rounded-3xl p-10 shadow-2xl relative overflow-hidden text-center">
          <div className="absolute top-0 right-0 w-64 h-64 bg-purple-600/20 rounded-full -translate-y-1/2 translate-x-1/2 blur-3xl"></div>
          <div className="relative z-10">
            <Mail className="w-12 h-12 text-purple-300 mx-auto mb-6" />
            <h2 className="text-2xl font-bold mb-4">{t('terms.contact.title')}</h2>
            <p className="text-purple-100 mb-8 max-w-lg mx-auto">
              {t('terms.contact.desc')}
            </p>
            <a
              href="mailto:legal@prasad-company.com"
              className="inline-flex items-center gap-2 px-8 py-3 rounded-xl bg-white text-purple-900 font-bold hover:bg-purple-50 transition-colors duration-300"
            >
              Email Legal Team
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Terms;
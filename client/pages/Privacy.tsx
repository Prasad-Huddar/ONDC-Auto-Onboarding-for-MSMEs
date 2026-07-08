import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Shield, Eye, Lock, Database, Users, Globe, FileText, AlertTriangle, CheckCircle } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

const Privacy: React.FC = () => {
  const { t } = useLanguage();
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
            {t('privacy.title')}
          </h1>
        </div>
      </div>

      <div className="max-w-4xl mx-auto">
        {/* Introduction */}
        <div className="bg-white/80 dark:bg-gray-800/50 backdrop-blur-md border border-purple-100 dark:border-purple-900/30 rounded-2xl p-8 mb-6 shadow-lg">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-3 rounded-xl bg-purple-600 text-white">
              <Shield className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-gray-900 dark:text-white">{t('privacy.matters')}</h2>
              <p className="text-gray-600 dark:text-gray-400 mt-1">{t('privacy.lastUpdated')}: January 2025</p>
            </div>
          </div>

          <p className="text-gray-700 dark:text-gray-300 leading-relaxed mb-4 text-lg">
            {t('privacy.intro')}
          </p>

          <div className="flex items-center gap-2 p-4 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800/30 rounded-xl">
            <CheckCircle className="w-5 h-5 text-green-500" />
            <span className="text-green-800 dark:text-green-300 font-medium">{t('privacy.compliance')}</span>
          </div>
        </div>

        {/* Information We Collect */}
        <div className="bg-white/80 dark:bg-gray-800/50 backdrop-blur-md border border-purple-100 dark:border-purple-900/30 rounded-2xl p-8 mb-6 shadow-lg">
          <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-6 flex items-center gap-2">
            <Database className="w-5 h-5 text-purple-600 dark:text-purple-400" />
            {t('privacy.weCollect')}
          </h3>

          <div className="space-y-6">
            <div>
              <h4 className="text-lg font-semibold text-gray-800 dark:text-gray-200 mb-3">{t('privacy.personalInfo')}</h4>
              <ul className="space-y-2 text-gray-700 dark:text-gray-300">
                <li className="flex items-start gap-2">
                  <div className="w-2 h-2 bg-blue-500 rounded-full mt-2 flex-shrink-0"></div>
                  <span><strong>{t('privacy.identity.label')}</strong> {t('privacy.identity.desc')}</span>
                </li>
                <li className="flex items-start gap-2">
                  <div className="w-2 h-2 bg-blue-500 rounded-full mt-2 flex-shrink-0"></div>
                  <span><strong>{t('privacy.businessInfo.label')}</strong> {t('privacy.businessInfo.desc')}</span>
                </li>
                <li className="flex items-start gap-2">
                  <div className="w-2 h-2 bg-blue-500 rounded-full mt-2 flex-shrink-0"></div>
                  <span><strong>{t('privacy.contactInfo.label')}</strong> {t('privacy.contactInfo.desc')}</span>
                </li>
                <li className="flex items-start gap-2">
                  <div className="w-2 h-2 bg-blue-500 rounded-full mt-2 flex-shrink-0"></div>
                  <span><strong>{t('privacy.financialInfo.label')}</strong> {t('privacy.financialInfo.desc')}</span>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="text-lg font-semibold text-gray-800 dark:text-gray-200 mb-3">{t('privacy.technicalInfo')}</h4>
              <ul className="space-y-2 text-gray-700 dark:text-gray-300">
                <li className="flex items-start gap-2">
                  <div className="w-2 h-2 bg-purple-500 rounded-full mt-2 flex-shrink-0"></div>
                  <span><strong>{t('privacy.usageData.label')}</strong> {t('privacy.usageData.desc')}</span>
                </li>
                <li className="flex items-start gap-2">
                  <div className="w-2 h-2 bg-purple-500 rounded-full mt-2 flex-shrink-0"></div>
                  <span><strong>{t('privacy.deviceInfo.label')}</strong> {t('privacy.deviceInfo.desc')}</span>
                </li>
                <li className="flex items-start gap-2">
                  <div className="w-2 h-2 bg-purple-500 rounded-full mt-2 flex-shrink-0"></div>
                  <span><strong>{t('privacy.logData.label')}</strong> {t('privacy.logData.desc')}</span>
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* How We Use Information */}
        <div className="bg-white/80 dark:bg-gray-800/50 backdrop-blur-md border border-purple-100 dark:border-purple-900/30 rounded-2xl p-8 mb-6 shadow-lg">
          <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-6 flex items-center gap-2">
            <Eye className="w-5 h-5 text-purple-600 dark:text-purple-400" />
            {t('privacy.howWeUse')}
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <h4 className="text-lg font-semibold text-gray-800 dark:text-gray-200">{t('privacy.serviceDelivery')}</h4>
              <ul className="space-y-2 text-gray-700 dark:text-gray-300">
                <li className="flex items-start gap-2">
                  <CheckCircle className="w-4 h-4 text-green-500 mt-1 flex-shrink-0" />
                  <span>{t('privacy.onboarding')}</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle className="w-4 h-4 text-green-500 mt-1 flex-shrink-0" />
                  <span>{t('privacy.verification')}</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle className="w-4 h-4 text-green-500 mt-1 flex-shrink-0" />
                  <span>{t('privacy.integration')}</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle className="w-4 h-4 text-green-500 mt-1 flex-shrink-0" />
                  <span>{t('privacy.complianceCheck')}</span>
                </li>
              </ul>
            </div>

            <div className="space-y-4">
              <h4 className="text-lg font-semibold text-gray-800 dark:text-gray-200">{t('privacy.platformImprovement')}</h4>
              <ul className="space-y-2 text-gray-700 dark:text-gray-300">
                <li className="flex items-start gap-2">
                  <CheckCircle className="w-4 h-4 text-blue-500 mt-1 flex-shrink-0" />
                  <span>{t('privacy.analyticsOpt')}</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle className="w-4 h-4 text-blue-500 mt-1 flex-shrink-0" />
                  <span>{t('privacy.featureDev')}</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle className="w-4 h-4 text-blue-500 mt-1 flex-shrink-0" />
                  <span>{t('privacy.uxPersonalization')}</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle className="w-4 h-4 text-blue-500 mt-1 flex-shrink-0" />
                  <span>{t('privacy.securityMonitoring')}</span>
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* Data Security */}
        <div className="bg-white/80 dark:bg-gray-800/50 backdrop-blur-md border border-purple-100 dark:border-purple-900/30 rounded-2xl p-8 mb-6 shadow-lg">
          <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-6 flex items-center gap-2">
            <Lock className="w-5 h-5 text-purple-600 dark:text-purple-400" />
            {t('privacy.dataSecurity')}
          </h3>

          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="text-center p-4 rounded-xl bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800/30">
                <Shield className="w-8 h-8 text-green-600 dark:text-green-500 mx-auto mb-2" />
                <h4 className="font-semibold text-green-800 dark:text-green-300">{t('privacy.encryption')}</h4>
                <p className="text-sm text-green-700 dark:text-green-400 mt-1">{t('privacy.encryptionDesc')}</p>
              </div>

              <div className="text-center p-4 rounded-xl bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800/30">
                <Database className="w-8 h-8 text-blue-600 dark:text-blue-500 mx-auto mb-2" />
                <h4 className="font-semibold text-blue-800 dark:text-blue-300">{t('privacy.secureStorage')}</h4>
                <p className="text-sm text-blue-700 dark:text-blue-400 mt-1">{t('privacy.storageDesc')}</p>
              </div>

              <div className="text-center p-4 rounded-xl bg-purple-50 dark:bg-purple-900/20 border border-purple-200 dark:border-purple-800/30">
                <Eye className="w-8 h-8 text-purple-600 dark:text-purple-500 mx-auto mb-2" />
                <h4 className="font-semibold text-purple-800 dark:text-purple-300">{t('privacy.accessControl')}</h4>
                <p className="text-sm text-purple-700 dark:text-purple-400 mt-1">{t('privacy.accessControlDesc')}</p>
              </div>
            </div>

            <div className="p-4 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800/30 rounded-xl">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-yellow-600 mt-1 flex-shrink-0" />
                <div>
                  <h4 className="font-semibold text-yellow-800 dark:text-yellow-300">{t('privacy.breachProtocol')}</h4>
                  <p className="text-yellow-700 dark:text-yellow-400 text-sm mt-1 leading-relaxed">
                    {t('privacy.breachDesc')}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Data Sharing */}
        <div className="bg-white/80 dark:bg-gray-800/50 backdrop-blur-md border border-purple-100 dark:border-purple-900/30 rounded-2xl p-8 mb-6 shadow-lg">
          <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-6 flex items-center gap-2">
            <Users className="w-5 h-5 text-purple-600 dark:text-purple-400" />
            {t('privacy.dataSharing')}
          </h3>

          <div className="space-y-4 font-medium">
            <div className="p-4 border border-purple-200 dark:border-purple-800/50 rounded-xl bg-purple-50/50 dark:bg-purple-900/10">
              <h4 className="font-bold text-purple-800 dark:text-purple-300 mb-2">{t('privacy.noSell')}</h4>
              <p className="text-gray-700 dark:text-gray-300 text-sm">{t('privacy.noSellDesc')}</p>
            </div>

            <div className="pt-4">
              <h4 className="text-lg font-semibold text-gray-800 dark:text-gray-200 mb-3 ml-1 text-center">{t('privacy.sharingScenarios')}</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="flex items-center gap-2 p-3 rounded-lg bg-red-50 dark:bg-red-900/10 border border-red-100 dark:border-red-900/20">
                  <div className="w-2 h-2 bg-red-500 rounded-full flex-shrink-0"></div>
                  <span className="text-sm text-gray-800 dark:text-gray-200">{t('privacy.ondcNetwork')}</span>
                </div>
                <div className="flex items-center gap-2 p-3 rounded-lg bg-blue-50 dark:bg-blue-900/10 border border-blue-100 dark:border-blue-900/20">
                  <div className="w-2 h-2 bg-blue-500 rounded-full flex-shrink-0"></div>
                  <span className="text-sm text-gray-800 dark:text-gray-200">{t('privacy.serviceProviders')}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Your Rights */}
        <div className="bg-white/80 dark:bg-gray-800/50 backdrop-blur-md border border-purple-100 dark:border-purple-900/30 rounded-2xl p-8 mb-6 shadow-lg">
          <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-6 flex items-center gap-2">
            <FileText className="w-5 h-5 text-purple-600 dark:text-purple-400" />
            {t('privacy.yourRights')}
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="space-y-3">
              <h4 className="text-lg font-semibold text-gray-800 dark:text-gray-200 mb-4 ml-1">{t('privacy.dataRights')}</h4>
              <ul className="space-y-4 text-gray-700 dark:text-gray-300">
                <li className="flex items-center gap-3">
                  <CheckCircle className="w-5 h-5 text-green-500 flex-shrink-0" />
                  <span><strong>{t('privacy.accessRight')}</strong></span>
                </li>
                <li className="flex items-center gap-3">
                  <CheckCircle className="w-5 h-5 text-green-500 flex-shrink-0" />
                  <span><strong>{t('privacy.correctionRight')}</strong></span>
                </li>
                <li className="flex items-center gap-3">
                  <CheckCircle className="w-5 h-5 text-green-500 flex-shrink-0" />
                  <span><strong>{t('privacy.deletionRight')}</strong></span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle className="w-4 h-4 text-green-500 mt-1 flex-shrink-0" />
                  <span><strong>{t('privacy.portabilityRight')}</strong></span>
                </li>
              </ul>
            </div>

            <div className="space-y-3">
              <h4 className="text-lg font-semibold text-gray-800 dark:text-gray-200 mb-4 ml-1 text-center">{t('privacy.commPreferences')}</h4>
              <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-xl border border-blue-100 dark:border-blue-800/30">
                <p className="text-blue-800 dark:text-blue-300 text-sm leading-relaxed">
                  {t('privacy.settingsDesc')}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-8 p-6 bg-purple-600 text-white rounded-2xl shadow-xl">
            <p className="font-medium text-lg text-center">
              <strong>{t('privacy.exerciseRights')}</strong><br />
              <span className="text-purple-200">privacy@prasad-company.com</span>
            </p>
          </div>
        </div>

        {/* International Transfers */}
        <div className="bg-white/80 dark:bg-gray-800/50 backdrop-blur-md border border-purple-100 dark:border-purple-900/30 rounded-2xl p-8 mb-6 shadow-lg">
          <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-6 flex items-center gap-2">
            <Globe className="w-5 h-5 text-purple-600 dark:text-purple-400" />
            {t('privacy.transfers')}
          </h3>

          <p className="text-gray-700 dark:text-gray-300 mb-4">
            {t('privacy.transferDesc')}
          </p>

          <ul className="space-y-2 text-gray-700 dark:text-gray-300 mb-4">
            <li className="flex items-start gap-2">
              <CheckCircle className="w-4 h-4 text-green-500 mt-1 flex-shrink-0" />
              <span>{t('privacy.adequacy')}</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle className="w-4 h-4 text-green-500 mt-1 flex-shrink-0" />
              <span>{t('privacy.clauses')}</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle className="w-4 h-4 text-green-500 mt-1 flex-shrink-0" />
              <span>{t('privacy.lawCompliance')}</span>
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
};

export default Privacy;

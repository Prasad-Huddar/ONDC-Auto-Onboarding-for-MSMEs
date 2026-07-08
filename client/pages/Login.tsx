import { SignIn } from "@clerk/clerk-react";
import { useNavigate } from "react-router-dom";
import { Button } from "../components/ui/button";
import { ArrowLeft, Languages } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../components/ui/dropdown-menu";
import { useLanguage } from '../context/LanguageContext';
import { useSettings } from '../context/SettingsContext';
import { motion } from "framer-motion";
import OndcLogo from '../components/OndcLogo';

export default function Login() {
  const navigate = useNavigate();
  const { currentLanguage, setLanguage, availableLanguages, t } = useLanguage();
  const { settings, updateSetting } = useSettings();

  const isDarkMode = settings.theme === 'dark' ||
    (settings.theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 via-white to-violet-50 dark:from-gray-950 dark:via-gray-900 dark:to-gray-950 relative overflow-hidden transition-colors duration-500">
      {/* Background Elements */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_50%,rgba(120,119,198,0.1),transparent_50%)] dark:bg-[radial-gradient(circle_at_20%_50%,rgba(139,92,246,0.15),transparent_50%)]"></div>
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_80%_20%,rgba(255,119,198,0.1),transparent_50%)] dark:bg-[radial-gradient(circle_at_80%_20%,rgba(139,92,246,0.1),transparent_50%)]"></div>
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_40%_80%,rgba(139,92,246,0.08),transparent_50%)] dark:bg-[radial-gradient(circle_at_40%_80%,rgba(216,180,254,0.05),transparent_50%)]"></div>

      {/* Floating Elements */}
      <div className="absolute top-20 left-10 w-32 h-32 bg-purple-200/20 dark:bg-purple-500/10 rounded-full blur-2xl animate-pulse"></div>
      <div className="absolute top-40 right-20 w-24 h-24 bg-violet-200/20 dark:bg-violet-500/10 rounded-full blur-2xl animate-pulse" style={{ animationDelay: '2s' }}></div>
      <div className="absolute bottom-20 left-1/4 w-40 h-40 bg-pink-200/15 dark:bg-pink-500/8 rounded-full blur-3xl animate-pulse" style={{ animationDelay: '4s' }}></div>

      {/* Navigation */}
      <div className="relative z-20 p-6 flex justify-between items-center">
        <Button
          onClick={() => navigate("/")}
          variant="outline"
          className="bg-white/80 backdrop-blur-md border-purple-200/50 text-purple-700 hover:bg-purple-50 hover:border-purple-300 dark:bg-gray-800/80 dark:border-purple-700 dark:text-purple-100 dark:hover:bg-purple-900/40 shadow-lg hover:shadow-xl transition-all duration-300"
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          {t('common.backToHome')}
        </Button>

        <div className="flex items-center gap-3">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm" className="flex items-center gap-2 bg-white/80 backdrop-blur-sm hover:bg-purple-50/80 dark:bg-gray-800/80 dark:hover:bg-purple-900/40 rounded-lg border border-purple-200/30 dark:border-purple-700/30 shadow-sm">
                <Languages className="h-4 w-4 text-purple-600 dark:text-purple-400" />
                <span className="text-sm font-medium text-purple-700 dark:text-purple-100">
                  {availableLanguages.find(lang => lang.code === currentLanguage)?.nativeName || 'English'}
                </span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48 backdrop-blur-md bg-white/95 dark:bg-gray-900/95 border-purple-200/50 dark:border-purple-700/50 shadow-2xl">
              {availableLanguages.map((lang) => (
                <DropdownMenuItem
                  key={lang.code}
                  onClick={() => setLanguage(lang.code)}
                  className={`cursor-pointer transition-colors ${currentLanguage === lang.code
                    ? 'bg-purple-100 dark:bg-purple-900/40 text-purple-800 dark:text-purple-200'
                    : 'text-gray-700 dark:text-gray-300 hover:bg-purple-50 dark:hover:bg-purple-900/20'
                    }`}
                >
                  <span className="font-medium">{lang.nativeName}</span>
                  <span className="ml-2 text-xs text-gray-500 dark:text-gray-400">({lang.name})</span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex min-h-[calc(100vh-100px)] items-center justify-center px-4 py-8 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="w-full max-w-md"
        >
          {/* Header */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="text-center mb-6"
          >
            <OndcLogo className="h-14 w-auto mb-4 mx-auto drop-shadow-lg" />
            <h1 className="text-3xl font-bold bg-gradient-to-r from-purple-600 via-violet-600 to-indigo-600 dark:from-purple-400 dark:via-violet-400 dark:to-indigo-400 bg-clip-text text-transparent mb-2">
              {t('auth.welcomeBack')}
            </h1>
            <p className="text-gray-600 dark:text-gray-300 font-medium">
              {t('auth.signInDesc')}
            </p>
          </motion.div>

          {/* Form Container */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5, delay: 0.2 }}
            className="w-full flex justify-center"
          >
            <SignIn
              routing="path"
              path="/sign-in"
              signUpUrl="/sign-up"
              afterSignInUrl="/guided-setup"
              appearance={{
                elements: {
                  rootBox: "w-full",
                  card: "shadow-xl border border-purple-100/50 dark:border-purple-500/10 bg-white/95 dark:bg-gray-900/95 w-full rounded-2xl",
                  headerTitle: "hidden",
                  headerSubtitle: "hidden",
                  socialButtonsBlockButton: "border border-purple-200/60 hover:bg-purple-50/50 dark:border-purple-700/40 dark:hover:bg-purple-900/30 rounded-xl shadow-sm hover:shadow-md transition-all duration-300 mb-4 py-2",
                  socialButtonsBlockButtonText: "text-gray-700 dark:text-gray-200 font-semibold",
                  formButtonPrimary: "bg-gradient-to-r from-purple-600 to-violet-600 hover:from-purple-700 hover:to-violet-700 dark:from-purple-500 dark:to-violet-500 text-white shadow-lg hover:shadow-purple-500/20 rounded-xl py-3 font-bold transition-all duration-300 transform hover:scale-[1.01] active:scale-[0.99] w-full mt-2",
                  footerActionLink: "text-purple-600 hover:text-purple-700 dark:text-purple-400 dark:hover:text-purple-300 font-bold ml-1",
                  identityPreviewEditButton: "text-purple-600 hover:text-purple-700 dark:text-purple-400 font-medium",
                  formFieldInput: "border border-purple-100/80 focus:border-purple-500 dark:border-purple-800/60 dark:focus:border-purple-400 bg-white dark:bg-gray-800/50 dark:text-white rounded-xl px-4 py-2 text-base shadow-sm focus:shadow-md transition-all duration-300 w-full",
                  formFieldLabel: "text-gray-700 dark:text-gray-200 font-bold text-sm mb-1 ml-1 block",
                  dividerLine: "bg-purple-100 dark:bg-purple-800/50",
                  dividerText: "bg-white dark:bg-gray-900 px-4 text-purple-600 dark:text-purple-400 font-bold text-xs uppercase tracking-wider",
                  formFieldAction: "text-purple-600 dark:text-purple-400 font-bold text-sm hover:text-purple-700 dark:hover:text-purple-300",
                },
                variables: {
                  colorPrimary: "#9333ea",
                  colorBackground: isDarkMode ? "#111827" : "#ffffff",
                  colorInputText: isDarkMode ? "#ffffff" : "#1f2937",
                  colorText: isDarkMode ? "#e2e8f0" : "#1f2937",
                  colorTextSecondary: isDarkMode ? "#94a3b8" : "#4b5563",
                  borderRadius: "0.75rem",
                },
              }}
            />
          </motion.div>
        </motion.div>
      </div>
    </div>
  );
}

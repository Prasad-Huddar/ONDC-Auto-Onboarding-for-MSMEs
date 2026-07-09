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
      {/* Enhanced Animated Background Elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <motion.div 
          animate={{ 
            scale: [1, 1.2, 1],
            rotate: [0, 90, 0],
            x: [0, 50, 0],
            y: [0, -50, 0]
          }}
          transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
          className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-purple-400/20 dark:bg-purple-600/20 rounded-full blur-[120px] mix-blend-multiply dark:mix-blend-screen"
        />
        <motion.div 
          animate={{ 
            scale: [1, 1.3, 1],
            rotate: [0, -90, 0],
            x: [0, -60, 0],
            y: [0, 60, 0]
          }}
          transition={{ duration: 25, repeat: Infinity, ease: "linear" }}
          className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-violet-400/20 dark:bg-violet-600/20 rounded-full blur-[120px] mix-blend-multiply dark:mix-blend-screen"
        />
        <motion.div 
          animate={{ 
            scale: [1, 1.1, 1],
            x: [0, 30, -30, 0],
            y: [0, 30, -30, 0]
          }}
          transition={{ duration: 15, repeat: Infinity, ease: "linear" }}
          className="absolute top-[30%] left-[30%] w-[30%] h-[30%] bg-indigo-400/10 dark:bg-indigo-600/10 rounded-full blur-[100px] mix-blend-multiply dark:mix-blend-screen"
        />
      </div>

      {/* Navigation */}
      <div className="relative z-20 p-6 flex justify-between items-center">
        <Button
          onClick={() => navigate("/")}
          variant="outline"
          className="bg-white/60 backdrop-blur-xl border-white/50 text-purple-700 hover:bg-white/90 dark:bg-gray-900/60 dark:border-gray-700/50 dark:text-purple-300 dark:hover:bg-gray-800/90 shadow-sm transition-all duration-300"
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          {t('common.backToHome')}
        </Button>

        <div className="flex items-center gap-3">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm" className="flex items-center gap-2 bg-white/60 backdrop-blur-xl hover:bg-white/90 dark:bg-gray-900/60 dark:hover:bg-gray-800/90 rounded-lg border border-white/50 dark:border-gray-700/50 shadow-sm transition-all duration-300">
                <Languages className="h-4 w-4 text-purple-600 dark:text-purple-400" />
                <span className="text-sm font-medium text-purple-700 dark:text-purple-300">
                  {availableLanguages.find(lang => lang.code === currentLanguage)?.nativeName || 'English'}
                </span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48 backdrop-blur-2xl bg-white/80 dark:bg-gray-900/80 border-white/50 dark:border-gray-700/50 shadow-2xl rounded-xl">
              {availableLanguages.map((lang) => (
                <DropdownMenuItem
                  key={lang.code}
                  onClick={() => setLanguage(lang.code)}
                  className={`cursor-pointer transition-colors rounded-lg m-1 ${currentLanguage === lang.code
                    ? 'bg-purple-100/50 dark:bg-purple-900/50 text-purple-800 dark:text-purple-200 font-semibold'
                    : 'text-gray-700 dark:text-gray-300 hover:bg-purple-50 dark:hover:bg-purple-900/30'
                    }`}
                >
                  <span className="font-medium">{lang.nativeName}</span>
                  <span className="ml-2 text-xs opacity-60">({lang.name})</span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex min-h-[calc(100vh-100px)] items-center justify-center px-4 py-2 relative z-10">
        <motion.div
          initial={{ opacity: 0, scale: 0.9, y: 30 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ type: "spring", stiffness: 300, damping: 25 }}
          className="w-full max-w-md relative group"
        >
          {/* Subtle glow behind the card */}
          <div className="absolute -inset-1 bg-gradient-to-r from-purple-500 to-indigo-500 rounded-3xl blur-lg opacity-20 group-hover:opacity-30 transition duration-1000 group-hover:duration-200"></div>
          
          <div className="relative">
            {/* Header */}
            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2, duration: 0.5 }}
              className="text-center mb-4"
            >
              <OndcLogo className="h-10 w-auto mb-3 mx-auto drop-shadow-xl hover:scale-105 transition-transform duration-500" />
              <h1 className="text-2xl md:text-3xl font-extrabold bg-gradient-to-r from-purple-700 via-violet-600 to-indigo-600 dark:from-purple-300 dark:via-violet-300 dark:to-indigo-300 bg-clip-text text-transparent mb-1 tracking-tight">
                {t('auth.welcomeBack')}
              </h1>
              <p className="text-sm text-gray-500 dark:text-gray-400 font-medium">
                {t('auth.signInDesc')}
              </p>
            </motion.div>

            {/* Form Container */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3, duration: 0.5 }}
              className="w-full flex justify-center"
            >
            <SignIn
              routing="path"
              path="/sign-in"
              signUpUrl="/sign-up"
              afterSignInUrl="/"
              appearance={{
                elements: {
                  rootBox: "w-full",
                  card: "shadow-xl border-2 border-purple-300 dark:border-purple-500/60 bg-white/95 dark:bg-gray-900/95 w-full rounded-2xl",
                  headerTitle: "hidden",
                  headerSubtitle: "hidden",
                  socialButtonsBlockButton: "border border-purple-200/60 hover:bg-purple-50/50 dark:border-purple-700/40 dark:hover:bg-purple-900/30 rounded-xl shadow-sm hover:shadow-md transition-all duration-300 mb-4 py-2",
                  socialButtonsBlockButtonText: "text-gray-700 dark:text-gray-200 font-semibold",
                  formButtonPrimary: "bg-gradient-to-r from-purple-600 to-violet-600 hover:from-purple-700 hover:to-violet-700 dark:from-purple-500 dark:to-violet-500 text-white shadow-lg hover:shadow-purple-500/20 rounded-xl py-3 font-bold transition-all duration-300 transform hover:scale-[1.01] active:scale-[0.99] w-full mt-2",
                  footerActionLink: "text-purple-600 hover:text-purple-700 dark:text-purple-400 dark:hover:text-purple-300 font-bold ml-1",
                  identityPreviewEditButton: "text-purple-600 hover:text-purple-700 dark:text-purple-400 font-medium",
                  formFieldInput: "border border-purple-100/80 focus:border-purple-500 dark:border-purple-800/60 dark:focus:border-purple-400 dark:text-white rounded-xl px-4 py-2 text-base shadow-sm focus:shadow-md transition-all duration-300 w-full",
                  formFieldLabel: "text-gray-700 dark:text-gray-200 font-bold text-sm mb-1 ml-1 block",
                  dividerLine: "bg-purple-100 dark:bg-purple-800/50",
                  dividerText: "bg-white dark:bg-gray-900 px-4 text-purple-600 dark:text-purple-400 font-bold text-xs uppercase tracking-wider",
                  formFieldAction: "text-purple-600 dark:text-purple-400 font-bold text-sm hover:text-purple-700 dark:hover:text-purple-300",
                },
                variables: {
                  colorPrimary: "#9333ea",
                  colorBackground: isDarkMode ? "#111827" : "#ffffff",
                  colorInputBackground: isDarkMode ? "#1f2937" : "#ffffff",
                  colorInputText: isDarkMode ? "#ffffff" : "#1f2937",
                  colorText: isDarkMode ? "#e2e8f0" : "#1f2937",
                  colorTextSecondary: isDarkMode ? "#94a3b8" : "#4b5563",
                  borderRadius: "0.75rem",
                },
              }}
            />
          </motion.div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}

import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { Button } from "../ui/button";
import { cn } from "../../lib/utils";
import { useAuth } from "../../context/AuthContext";
import { useNotifications } from "../../context/NotificationContext";
import { useSettings } from "../../context/SettingsContext";
import { useLanguage } from "../../context/LanguageContext";
import { Languages } from "lucide-react";
import { useEffect, useState } from "react";
import { Sun, Moon, User, Settings, BarChart3, ChevronDown, Bell, Menu, X, Inbox, Mail, FileText, Package, Shield, Zap, Timer, PlayCircle, Home, Info, LayoutDashboard, Compass, UserPlus, LogIn, RefreshCw, ShoppingCart, Github, Linkedin } from "lucide-react";
import { UserButton, SignedIn, SignedOut } from "@clerk/clerk-react";
import { toast } from 'sonner';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import QuickActionsSidebar from "../QuickActionsSidebar";

import OndcLogo from "../OndcLogo";
import ResetDataButton from "../ResetDataButton";
import ScrollToTopButton from "../ScrollToTopButton";
import { OnboardingInstructions } from "../OnboardingInstructions";

function NavLink({ to, children }: { to: string; children: React.ReactNode }) {
  const location = useLocation();
  const active = location.pathname === to;
  return (
    <Link
      to={to}
      className={cn(
        "px-3 py-2 rounded-md text-sm font-medium transition-colors",
        active
          ? "text-primary-foreground bg-primary/90"
          : "text-foreground/80 hover:text-foreground hover:bg-accent",
      )}
    >
      {children}
    </Link>
  );
}

function ThemeSwitch() {
  const { settings, updateSetting } = useSettings();

  const isDark = settings.theme === 'dark' ||
    (settings.theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);

  function toggle() {
    const nextTheme = isDark ? 'light' : 'dark';
    updateSetting('theme', nextTheme);
  }
  return (
    <button
      role="switch"
      aria-checked={isDark}
      onClick={toggle}
      className={cn(
        "relative inline-flex h-7 w-12 items-center rounded-full transition-colors",
        isDark ? "bg-gray-600" : "bg-gray-200",
        "hover:shadow-md focus:outline-none focus:ring-2 focus:ring-red-500/50"
      )}
    >
      <span className="sr-only">Toggle theme</span>
      <Sun className={cn("absolute left-1 size-4 text-yellow-500", isDark ? "opacity-40" : "opacity-100")} />
      <Moon className={cn("absolute right-1 size-4 text-blue-400", isDark ? "opacity-100" : "opacity-40")} />
      <span
        className={cn(
          "inline-block h-5 w-5 transform rounded-full shadow-md transition-all duration-300",
          isDark ? "translate-x-6 bg-gray-100" : "translate-x-1 bg-white",
        )}
      />
    </button>
  );
}

export default function AppLayout() {
  const { notifications, unreadCount, markAsRead, markAllAsRead, clearAll } = useNotifications();
  const { settings, updateSetting } = useSettings();
  const { currentLanguage, setLanguage, availableLanguages, t } = useLanguage();
  const navigate = useNavigate();
  const [isQuickActionsOpen, setIsQuickActionsOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // Check if Clerk is available
  const clerkKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;
  const clerkEnabled = clerkKey && clerkKey !== 'pk_test_placeholder_key';


  const handleQuickActionSelect = (actionId: string) => {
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
      case 'bpp-configs':
        navigate('/bpp-config');
        break;
      case 'api-testing':
        navigate('/api-testing');
        break;
      case 'guided-setup':
        navigate('/guided-setup');
        break;
      default:
        break;
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-50 mt-0 backdrop-blur-xl bg-white/20 dark:bg-gray-900/20 border-b border-white/20 dark:border-gray-700/30 shadow-lg transition-all duration-300">
        <div className="absolute inset-0 bg-gradient-to-r from-white/30 via-white/20 to-white/30 dark:from-gray-900/30 dark:via-gray-900/20 dark:to-gray-900/30"></div>
        <div className="absolute inset-0 bg-white/10 dark:bg-gray-800/10 backdrop-blur-2xl"></div>
        <div className="relative container mx-auto flex h-16 items-center justify-between">
          <Link to="/" className="flex items-center gap-3 transition-transform hover:scale-105">
            <OndcLogo className="h-12 w-auto object-contain" />
          </Link>

          {/* Mobile Menu Button */}
          <div className="md:hidden">
            <Button variant="ghost" size="sm" onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}>
              {isMobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </Button>
          </div>

          <nav className="hidden md:flex items-center gap-1 lg:gap-2">
            {/* Main Navigation Links */}
            <Link
              to="/"
              className="flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-gray-700 hover:text-purple-600 dark:text-gray-300 dark:hover:text-purple-400 transition-all duration-300 rounded-lg hover:bg-gray-100/70 dark:hover:bg-gray-800/50 hover:shadow-sm hover:scale-[1.02]"
            >
              <Home className="h-4 w-4" />
              {t('nav.home')}
            </Link>
            <Link
              to="/about"
              className="flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-gray-700 hover:text-purple-600 dark:text-gray-300 dark:hover:text-purple-400 transition-all duration-300 rounded-lg hover:bg-gray-100/70 dark:hover:bg-gray-800/50 hover:shadow-sm hover:scale-[1.02]"
            >
              <Info className="h-4 w-4" />
              {t('nav.about')}
            </Link>
            <Link
              to="/how-it-works"
              className="flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-gray-700 hover:text-purple-600 dark:text-gray-300 dark:hover:text-purple-400 transition-all duration-300 rounded-lg hover:bg-gray-100/70 dark:hover:bg-gray-800/50 hover:shadow-sm hover:scale-[1.02]"
            >
              <PlayCircle className="h-4 w-4 text-purple-500" />
              Video & Flow
            </Link>
            <SignedIn>
              <Link
                to="/dashboard"
                className="flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-gray-700 hover:text-purple-600 dark:text-gray-300 dark:hover:text-purple-400 transition-all duration-300 rounded-lg hover:bg-gray-100/70 dark:hover:bg-gray-800/50 hover:shadow-sm hover:scale-[1.02]"
              >
                <LayoutDashboard className="h-4 w-4" />
                {t('nav.dashboard')}
              </Link>
              <Link
                to="/guided-setup"
                className="flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-gray-700 hover:text-purple-600 dark:text-gray-300 dark:hover:text-purple-400 transition-all duration-300 rounded-lg hover:bg-gray-100/70 dark:hover:bg-gray-800/50 hover:shadow-sm hover:scale-[1.02]"
              >
                <Compass className="h-4 w-4" />
                {t('nav.guidedSetup')}
              </Link>
              <Link
                to="/orders"
                className="flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-gray-700 hover:text-purple-600 dark:text-gray-300 dark:hover:text-purple-400 transition-all duration-300 rounded-lg hover:bg-gray-100/70 dark:hover:bg-gray-800/50 hover:shadow-sm hover:scale-[1.02]"
              >
                <ShoppingCart className="h-4 w-4" />
                {t('nav.orders')}
              </Link>
            </SignedIn>
          </nav>

          <div className="hidden md:flex items-center gap-2">
            {clerkEnabled ? (
              <>
                <SignedIn>
                  {/* Start Onboarding button removed from here - now floating */}

                  {/* Notification Bell */}
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="sm" className="relative p-2 hover:bg-purple-100/50 dark:hover:bg-purple-800/20">
                        <Inbox className="h-4 w-4 text-purple-600 dark:text-purple-400" />
                        {unreadCount > 0 && (
                          <span className="absolute -top-1 -right-1 h-4 w-4 bg-purple-500 text-white text-xs rounded-full flex items-center justify-center">
                            {unreadCount > 9 ? '9+' : unreadCount}
                          </span>
                        )}
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-80 max-h-96 overflow-y-auto backdrop-blur-md bg-white/90 dark:bg-gray-800/90 border-white/20">
                      <div className="p-3 border-b border-gray-200/50 dark:border-gray-700/50">
                        <div className="flex items-center justify-between">
                          <h3 className="font-semibold text-sm text-gray-900 dark:text-gray-100">{t('nav.notifications')} ({notifications.length})</h3>
                          <div className="flex gap-2">
                            {unreadCount > 0 && (
                              <button
                                onClick={markAllAsRead}
                                className="text-xs text-purple-600 hover:text-purple-800 dark:text-purple-400 dark:hover:text-purple-300"
                              >
                                {t('nav.markAllRead')}
                              </button>
                            )}
                            <button
                              onClick={() => {
                                // Clear all notifications completely
                                clearAll();
                                toast.success(t('nav.notificationsCleared'));
                              }}
                              className="text-xs text-red-600 hover:text-red-800 dark:text-red-400 dark:hover:text-red-300 font-medium transition-colors"
                            >
                              {t('nav.clearChats')}
                            </button>
                          </div>
                        </div>
                      </div>
                      {notifications.length === 0 ? (
                        <div className="p-6 text-center text-gray-500 dark:text-gray-400">
                          <Inbox className="h-8 w-8 mx-auto mb-2 opacity-50" />
                          <p className="text-sm">{t('nav.noNotifications')}</p>
                        </div>
                      ) : (
                        notifications.slice(0, 10).map((notif) => (
                          <div
                            key={notif.id}
                            className={`p-3 border-b border-gray-100/50 dark:border-gray-700/50 hover:bg-purple-50/50 dark:hover:bg-purple-900/10 cursor-pointer transition-colors ${!notif.read ? 'bg-purple-50/20 dark:bg-purple-900/10' : ''
                              }`}
                            onClick={() => {
                              markAsRead(notif.id);
                              if (notif.actionUrl) {
                                navigate(notif.actionUrl);
                              }
                            }}
                          >
                            <div className="flex items-start gap-3">
                              <div className={`w-2 h-2 rounded-full mt-2 flex-shrink-0 ${notif.type === 'success' ? 'bg-green-500' :
                                notif.type === 'warning' ? 'bg-yellow-500' :
                                  notif.type === 'error' ? 'bg-red-500' : 'bg-blue-500'
                                }`}></div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2">
                                  <p className={`text-sm font-medium text-gray-900 dark:text-gray-100 ${!notif.read ? 'font-semibold' : ''
                                    }`}>{notif.title}</p>
                                  {!notif.read && <div className="w-2 h-2 bg-blue-500 rounded-full"></div>}
                                </div>
                                <p className="text-xs text-gray-600 dark:text-gray-400 mt-1">{notif.message}</p>
                                <p className="text-xs text-gray-500 dark:text-gray-500 mt-1">
                                  {new Date(notif.timestamp).toLocaleString()}
                                </p>
                              </div>
                            </div>
                          </div>
                        ))
                      )}
                      <div className="p-3">
                        <Button variant="ghost" size="sm" className="w-full text-xs">
                          {t('nav.viewAllNotifications')}
                        </Button>
                      </div>
                    </DropdownMenuContent>
                  </DropdownMenu>

                  {/* Language Selector */}
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="sm" className="flex items-center gap-2 hover:bg-purple-100/50 dark:hover:bg-purple-800/20">
                        <Languages className="h-4 w-4" />
                        <span className="text-sm font-medium">
                          {availableLanguages.find(lang => lang.code === currentLanguage)?.nativeName || 'English'}
                        </span>
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="backdrop-blur-md bg-white/90 dark:bg-gray-800/90 border-white/20">
                      {availableLanguages.map((lang) => (
                        <DropdownMenuItem
                          key={lang.code}
                          onClick={() => setLanguage(lang.code)}
                          className={`cursor-pointer ${currentLanguage === lang.code
                            ? 'bg-purple-100 dark:bg-purple-900/20 text-purple-700 dark:text-purple-300'
                            : 'hover:bg-purple-50 dark:hover:bg-purple-900/10'
                            }`}
                        >
                          <span className="font-medium">{lang.nativeName}</span>
                          <span className="ml-2 text-xs text-gray-500">({lang.name})</span>
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>

                  {/* Clerk User Button */}
                  <UserButton
                    afterSignOutUrl="/"
                    appearance={{
                      elements: {
                        avatarBox: "w-8 h-8",
                        userButtonPopoverCard: "shadow-xl border border-purple-200 dark:border-purple-800",
                        userButtonPopoverActionButton: "hover:bg-purple-50 dark:hover:bg-purple-900/20",
                        userButtonPopoverActionButtonText: "text-gray-700 dark:text-gray-300",
                      },
                      variables: {
                        colorPrimary: "#9333ea",
                      },
                    }}
                  />
                  <ThemeSwitch />
                </SignedIn>
                <SignedOut>
                  <Link to="/sign-in" className="flex items-center gap-2 px-4 py-2 text-sm font-semibold border-2 border-purple-300 text-purple-700 bg-white/90 hover:bg-purple-50 hover:border-purple-400 dark:border-purple-600 dark:text-purple-300 dark:bg-gray-800/90 dark:hover:bg-purple-900/20 rounded-lg shadow-sm hover:shadow-md transition-all duration-300 transform hover:scale-105">
                    <LogIn className="h-4 w-4" />
                    {t('nav.login')}
                  </Link>
                  <Link to="/sign-up" className="flex items-center gap-2 px-4 py-2 text-sm font-semibold bg-purple-600 hover:bg-purple-700 text-white rounded-lg shadow-md hover:shadow-lg transition-all duration-300 transform hover:scale-105 hover:rotate-1 ml-2">
                    <UserPlus className="h-4 w-4" />
                    {t('nav.signup')}
                  </Link>

                  {/* Language Selector */}
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="sm" className="flex items-center gap-2 hover:bg-purple-100/50 dark:hover:bg-purple-800/20">
                        <Languages className="h-4 w-4" />
                        <span className="text-sm font-medium">
                          {availableLanguages.find(lang => lang.code === currentLanguage)?.nativeName || 'English'}
                        </span>
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="backdrop-blur-md bg-white/90 dark:bg-gray-800/90 border-white/20">
                      {availableLanguages.map((lang) => (
                        <DropdownMenuItem
                          key={lang.code}
                          onClick={() => setLanguage(lang.code)}
                          className={`cursor-pointer ${currentLanguage === lang.code
                            ? 'bg-purple-100 dark:bg-purple-900/20 text-purple-700 dark:text-purple-300'
                            : 'hover:bg-purple-50 dark:hover:bg-purple-900/10'
                            }`}
                        >
                          <span className="font-medium">{lang.nativeName}</span>
                          <span className="ml-2 text-xs text-gray-500">({lang.name})</span>
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>

                  <ThemeSwitch />
                </SignedOut>
              </>
            ) : (
              <>
                {/* Development mode - no auth */}
                {/* Notification Bell */}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="sm" className="relative p-2 hover:bg-purple-100/50 dark:hover:bg-purple-800/20">
                      <Bell className={`h-4 w-4 text-purple-600 dark:text-purple-400 transition-all duration-500 ${unreadCount > 0 ? 'animate-bounce text-purple-700 dark:text-purple-300 drop-shadow-lg' : ''}`} style={unreadCount > 0 ? { transform: 'rotate(-15deg) scale(1.1)' } : {}} />
                      {unreadCount > 0 && (
                        <span className="absolute -top-1 -right-1 h-5 w-5 bg-red-500 text-white text-xs rounded-full flex items-center justify-center animate-pulse shadow-lg border-2 border-white dark:border-gray-800">
                          {unreadCount > 9 ? '9+' : unreadCount}
                        </span>
                      )}
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-80 max-h-96 overflow-y-auto backdrop-blur-md bg-white/90 dark:bg-gray-800/90 border-white/20">
                    <div className="p-3 border-b border-gray-200/50 dark:border-gray-700/50">
                      <div className="flex items-center justify-between">
                        <h3 className="font-semibold text-sm text-gray-900 dark:text-gray-100">{t('nav.notifications')} ({notifications.length})</h3>
                        {unreadCount > 0 && (
                          <button
                            onClick={markAllAsRead}
                            className="text-xs text-purple-600 hover:text-purple-800 dark:text-purple-400 dark:hover:text-purple-300"
                          >
                            {t('nav.markAllRead')}
                          </button>
                        )}
                      </div>
                    </div>
                    {notifications.length === 0 ? (
                      <div className="p-6 text-center text-gray-500 dark:text-gray-400">
                        <Inbox className="h-8 w-8 mx-auto mb-2 opacity-50" />
                        <p className="text-sm">{t('nav.noNotifications')}</p>
                      </div>
                    ) : (
                      notifications.slice(0, 10).map((notif) => (
                        <div
                          key={notif.id}
                          className={`p-3 border-b border-gray-100/50 dark:border-gray-700/50 hover:bg-purple-50/50 dark:hover:bg-purple-900/10 cursor-pointer transition-colors ${!notif.read ? 'bg-purple-50/20 dark:bg-purple-900/10' : ''
                            }`}
                          onClick={() => {
                            markAsRead(notif.id);
                            if (notif.actionUrl) {
                              navigate(notif.actionUrl);
                            }
                          }}
                        >
                          <div className="flex items-start gap-3">
                            <div className={`w-2 h-2 rounded-full mt-2 flex-shrink-0 ${notif.type === 'success' ? 'bg-green-500' :
                              notif.type === 'warning' ? 'bg-yellow-500' :
                                notif.type === 'error' ? 'bg-red-500' : 'bg-blue-500'
                              }`}></div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2">
                                <p className={`text-sm font-medium text-gray-900 dark:text-gray-100 ${!notif.read ? 'font-semibold' : ''
                                  }`}>{notif.title}</p>
                                {!notif.read && <div className="w-2 h-2 bg-blue-500 rounded-full"></div>}
                              </div>
                              <p className="text-xs text-gray-600 dark:text-gray-400 mt-1">{notif.message}</p>
                              <p className="text-xs text-gray-500 dark:text-gray-500 mt-1">
                                {new Date(notif.timestamp).toLocaleString()}
                              </p>
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                    <div className="p-3">
                      <Button variant="ghost" size="sm" className="w-full text-xs">
                        {t('nav.viewAllNotifications')}
                      </Button>
                    </div>
                  </DropdownMenuContent>
                </DropdownMenu>

                {/* Language Selector */}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="sm" className="flex items-center gap-2 hover:bg-purple-100/50 dark:hover:bg-purple-800/20">
                      <Languages className="h-4 w-4" />
                      <span className="text-sm font-medium">
                        {availableLanguages.find(lang => lang.code === currentLanguage)?.nativeName || 'English'}
                      </span>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="backdrop-blur-md bg-white/90 dark:bg-gray-800/90 border-white/20">
                    {availableLanguages.map((lang) => (
                      <DropdownMenuItem
                        key={lang.code}
                        onClick={() => setLanguage(lang.code)}
                        className={`cursor-pointer ${currentLanguage === lang.code
                          ? 'bg-purple-100 dark:bg-purple-900/20 text-purple-700 dark:text-purple-300'
                          : 'hover:bg-purple-50 dark:hover:bg-purple-900/10'
                          }`}
                      >
                        <span className="font-medium">{lang.nativeName}</span>
                        <span className="ml-2 text-xs text-gray-500">({lang.name})</span>
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>

                <ThemeSwitch />
              </>
            )}
          </div>
        </div>

        {/* Mobile Menu */}
        {isMobileMenuOpen && (
          <div className="md:hidden border-t border-white/20 dark:border-gray-700/30 bg-white/20 dark:bg-gray-900/20 backdrop-blur-xl">
            <div className="container mx-auto py-4 space-y-2 max-h-screen overflow-y-auto">
              <Link to="/" className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-gray-700 hover:text-purple-600 dark:text-gray-300 dark:hover:text-purple-400 transition-colors rounded-lg hover:bg-gray-100/50 dark:hover:bg-gray-800/20" onClick={() => setIsMobileMenuOpen(false)}>
                <Home className="h-4 w-4" />
                {t('nav.home')}
              </Link>
              <Link to="/about" className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-gray-700 hover:text-purple-600 dark:text-gray-300 dark:hover:text-purple-400 transition-colors rounded-lg hover:bg-gray-100/50 dark:hover:bg-gray-800/20" onClick={() => setIsMobileMenuOpen(false)}>
                <Info className="h-4 w-4" />
                {t('nav.about')}
              </Link>
              {clerkEnabled && (
                <SignedIn>
                  <Link to="/dashboard" className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-gray-700 hover:text-purple-600 dark:text-gray-300 dark:hover:text-purple-400 transition-colors rounded-lg hover:bg-gray-100/50 dark:hover:bg-gray-800/20" onClick={() => setIsMobileMenuOpen(false)}>
                    <LayoutDashboard className="h-4 w-4" />
                    {t('nav.dashboard')}
                  </Link>
                  <Link to="/orders" className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-gray-700 hover:text-purple-600 dark:text-gray-300 dark:hover:text-purple-400 transition-colors rounded-lg hover:bg-gray-100/50 dark:hover:bg-gray-800/20" onClick={() => setIsMobileMenuOpen(false)}>
                    <ShoppingCart className="h-4 w-4" />
                    Orders
                  </Link>
                </SignedIn>
              )}

              {clerkEnabled ? (
                <>
                  <SignedIn>
                    <Link to="/profile" className="block px-3 py-2 text-sm font-medium text-gray-700 hover:text-purple-600 dark:text-gray-300 dark:hover:text-purple-400 transition-colors rounded-lg hover:bg-gray-100/50 dark:hover:bg-gray-800/20" onClick={() => setIsMobileMenuOpen(false)}>{t('nav.profile')}</Link>
                    <Link to="/settings" className="block px-3 py-2 text-sm font-medium text-gray-700 hover:text-purple-600 dark:text-gray-300 dark:hover:text-purple-400 transition-colors rounded-lg hover:bg-gray-100/50 dark:hover:bg-gray-800/20" onClick={() => setIsMobileMenuOpen(false)}>{t('nav.settings')}</Link>
                    <Link to="/analytics" className="block px-3 py-2 text-sm font-medium text-gray-700 hover:text-purple-600 dark:text-gray-300 dark:hover:text-purple-400 transition-colors rounded-lg hover:bg-gray-100/50 dark:hover:bg-gray-800/20" onClick={() => setIsMobileMenuOpen(false)}>{t('nav.analytics')}</Link>
                    <div className="px-3 py-2">
                      <UserButton afterSignOutUrl="/" />
                    </div>
                  </SignedIn>
                  <SignedOut>
                    <Link to="/sign-in" className="block px-4 py-2 text-sm font-semibold bg-[#7c3aed] hover:bg-[#6d28d9] text-white rounded-lg shadow-md hover:shadow-lg transition-all duration-300 transform hover:-translate-y-0.5 mx-3 mb-2" onClick={() => setIsMobileMenuOpen(false)}>{t('nav.login')}</Link>
                    <Link to="/sign-up" className="block px-4 py-2 text-sm font-semibold bg-[#7c3aed] hover:bg-[#6d28d9] text-white rounded-lg shadow-md hover:shadow-lg transition-all duration-300 transform hover:-translate-y-0.5 mx-3" onClick={() => setIsMobileMenuOpen(false)}>{t('nav.signup')}</Link>
                  </SignedOut>
                </>
              ) : (
                <>
                  {/* Development mode - no auth */}
                  <Link to="/profile" className="block px-3 py-2 text-sm font-medium text-gray-700 hover:text-purple-600 dark:text-gray-300 dark:hover:text-purple-400 transition-colors rounded-lg hover:bg-gray-100/50 dark:hover:bg-gray-800/20" onClick={() => setIsMobileMenuOpen(false)}>{t('nav.profile')}</Link>
                  <Link to="/settings" className="block px-3 py-2 text-sm font-medium text-gray-700 hover:text-purple-600 dark:text-gray-300 dark:hover:text-purple-400 transition-colors rounded-lg hover:bg-gray-100/50 dark:hover:bg-gray-800/20" onClick={() => setIsMobileMenuOpen(false)}>{t('nav.settings')}</Link>
                  <Link to="/analytics" className="block px-3 py-2 text-sm font-medium text-gray-700 hover:text-purple-600 dark:text-gray-300 dark:hover:text-purple-400 transition-colors rounded-lg hover:bg-gray-100/50 dark:hover:bg-gray-800/20" onClick={() => setIsMobileMenuOpen(false)}>{t('nav.analytics')}</Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>
      <main>
        <Outlet />
        <ResetDataButton />
      </main>
      <footer className="relative border-t backdrop-blur-md bg-white/70 dark:bg-gray-900/70">
        <div className="absolute inset-0 bg-purple-50/80 dark:bg-purple-900/20"></div>
        <div className="relative container mx-auto py-8">
          {/* Main Footer Content */}
          <div className="grid gap-6 md:grid-cols-2 mb-6">
            {/* Platform Section */}
            <div>
              <h4 className="font-semibold mb-3 text-gray-900 dark:text-white text-base">{t('footer.platform')}</h4>
              <ul className="space-y-2 text-sm">
                <li><Link to="/about" className="text-gray-600 hover:text-purple-600 dark:text-gray-300 dark:hover:text-purple-400 transition-colors">{t('footer.about')}</Link></li>
                <li><Link to="/how-it-works" className="text-gray-600 hover:text-purple-600 dark:text-gray-300 dark:hover:text-purple-400 transition-colors">{t('footer.howItWorks')}</Link></li>
                <li><Link to="/faqs" className="text-gray-600 hover:text-purple-600 dark:text-gray-300 dark:hover:text-purple-400 transition-colors">{t('footer.faqs')}</Link></li>
                <li><Link to="/accessibility" className="text-gray-600 hover:text-purple-600 dark:text-gray-300 dark:hover:text-purple-400 transition-colors">{t('footer.accessibility')}</Link></li>
              </ul>
            </div>

            {/* Legal & Contact Section */}
            <div>
              <h4 className="font-semibold mb-3 text-gray-900 dark:text-white text-base">{t('footer.legalContact')}</h4>
              <ul className="space-y-2 text-sm">
                <li><Link to="/privacy" className="text-gray-600 hover:text-purple-600 dark:text-gray-300 dark:hover:text-purple-400 transition-colors">{t('footer.privacy')}</Link></li>
                <li><Link to="/terms" className="text-gray-600 hover:text-purple-600 dark:text-gray-300 dark:hover:text-purple-400 transition-colors">{t('footer.terms')}</Link></li>
                <li>
                  <div className="text-gray-600 dark:text-gray-300">
                    <div className="space-y-1">
                      <a href="tel:+1234567890" className="flex items-center gap-2 hover:text-purple-600 dark:hover:text-purple-400 transition-colors">
                        <span>📞</span>
                        <span>+1 (234) 567-890</span>
                      </a>
                      <a href="mailto:ondcsupport@gmail.com" className="flex items-center gap-2 hover:text-purple-600 dark:hover:text-purple-400 transition-colors">
                        <span>✉️</span>
                        <span>ondcsupport@gmail.com</span>
                      </a>
                    </div>
                  </div>
                </li>
              </ul>
            </div>
          </div>

          {/* Bottom Section */}
          <div className="border-t border-gray-200/50 dark:border-gray-700/50 pt-4">
            <div className="flex flex-col md:flex-row items-center justify-between gap-6 md:gap-12">
              {/* Left Side - Logo and Language */}
              <div className="flex items-center gap-4">
                <OndcLogo className="h-8 w-auto object-contain" />
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="sm" className="flex items-center gap-2 hover:bg-purple-100/50 dark:hover:bg-purple-800/20 p-2">
                      <Languages className="h-4 w-4 text-purple-600 dark:text-purple-400" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="backdrop-blur-md bg-white/90 dark:bg-gray-800/90 border-white/20">
                    {availableLanguages.map((lang) => (
                      <DropdownMenuItem
                        key={lang.code}
                        onClick={() => setLanguage(lang.code)}
                        className={`cursor-pointer ${currentLanguage === lang.code
                          ? 'bg-purple-100 dark:bg-purple-900/20 text-purple-700 dark:text-purple-300'
                          : 'hover:bg-purple-50 dark:hover:bg-purple-900/10'
                          }`}
                      >
                        <span className="font-medium">{lang.nativeName}</span>
                        <span className="ml-2 text-xs text-gray-500">({lang.name})</span>
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>

              {/* Center - Copyright */}
              <div className="text-sm text-gray-600 dark:text-gray-400 text-center">
                <span>{t('footer.copyright')}</span>
              </div>

              <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
                <span>{t('footer.designedBy')}</span>
                <span className="font-semibold text-purple-600 dark:text-purple-400 flex items-center gap-2">
                  Prasad Huddar
                  <a href="https://github.com/prasad-huddar" target="_blank" rel="noopener noreferrer" className="hover:text-gray-900 dark:hover:text-white transition-colors" title="GitHub">
                    <Github className="w-4 h-4" />
                  </a>
                  <a href="https://www.linkedin.com/in/prasad-huddar18/" target="_blank" rel="noopener noreferrer" className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors" title="LinkedIn">
                    <Linkedin className="w-4 h-4" />
                  </a>
                </span>
              </div>
            </div>
          </div>
        </div>
      </footer>

      {/* Floating Start Onboarding Button - Compact & Centered */}
      <SignedIn>
        <div className="fixed bottom-24 left-4 z-[100] group">
          {/* Rotating border animation */}
          <div className="absolute inset-0 rounded-xl border-2 border-purple-400/40 animate-spin" style={{ animationDuration: '4s' }}></div>

          {/* Pulsing glow effect */}
          <div className="absolute inset-0 rounded-xl bg-purple-500/30 animate-pulse blur-sm"></div>

          {/* Main button */}
          <Button
            onClick={() => setIsQuickActionsOpen(true)}
            size="sm"
            className="relative h-12 w-12 rounded-xl bg-[#7c3aed] hover:bg-[#6d28d9] text-white shadow-xl hover:shadow-purple-500/40 transition-all duration-300 transform hover:scale-110 hover:rotate-6 border border-white/30 flex items-center justify-center p-0"
            title={t('nav.startOnboarding')}
          >
            {/* Settings icon with spin - fixed size */}
            <Settings className="h-6 w-6 animate-spin-slow" />
          </Button>

          {/* Side tooltip - enhanced visibility */}
          <div className="absolute left-full ml-4 top-1/2 transform -translate-y-1/2 bg-gray-900 dark:bg-black text-white text-sm font-bold px-4 py-2 rounded-xl shadow-[0_10px_30px_rgba(0,0,0,0.5)] opacity-0 group-hover:opacity-100 transition-all duration-300 whitespace-nowrap pointer-events-none z-[101] border border-white/10">
            {t('nav.startOnboarding')}
            {/* Tooltip Arrow */}
            <div className="absolute right-full top-1/2 transform -translate-y-1/2 w-0 h-0 border-t-6 border-b-6 border-r-6 border-transparent border-r-gray-900 dark:border-r-black"></div>
          </div>

          {/* Subtle floating dots */}
          <div className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-purple-400 rounded-full animate-ping opacity-75"></div>
        </div>
      </SignedIn>
      
      <OnboardingInstructions />

      <QuickActionsSidebar
        isOpen={isQuickActionsOpen}
        onClose={() => setIsQuickActionsOpen(false)}
        onActionSelect={handleQuickActionSelect}
      />

      <ScrollToTopButton />

    </div>
  );
}

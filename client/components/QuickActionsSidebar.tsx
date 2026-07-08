import React from 'react';
import { X, FileText, Package, Shield, Zap, ArrowRight, Settings } from 'lucide-react';
import { Button } from './ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { cn } from '../lib/utils';
import { useLanguage } from '../context/LanguageContext';

interface QuickActionsSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  onActionSelect: (actionId: string) => void;
}

const quickActions = [
  {
    id: 'business-documents',
    titleKey: 'quickActions.upload.title',
    descriptionKey: 'quickActions.upload.desc',
    icon: FileText,
    color: 'purple',
  },
  {
    id: 'product-catalog',
    titleKey: 'quickActions.catalog.title',
    descriptionKey: 'quickActions.catalog.desc',
    icon: Package,
    color: 'violet',
  },
  {
    id: 'compliance-check',
    titleKey: 'quickActions.compliance.title',
    descriptionKey: 'quickActions.compliance.desc',
    icon: Shield,
    color: 'purple',
  },
  {
    id: 'bpp-configs',
    titleKey: 'quickActions.bpp.title',
    descriptionKey: 'quickActions.bpp.desc',
    icon: Settings,
    color: 'purple',
  },
  {
    id: 'api-testing',
    titleKey: 'quickActions.api.title',
    descriptionKey: 'quickActions.api.desc',
    icon: Zap,
    color: 'violet',
  },
  {
    id: 'guided-setup',
    titleKey: 'quickActions.setup.title',
    descriptionKey: 'quickActions.setup.desc',
    icon: ArrowRight,
    color: 'purple',
  },
];

export default function QuickActionsSidebar({ isOpen, onClose, onActionSelect }: QuickActionsSidebarProps) {
  const { t } = useLanguage();

  if (!isOpen) return null;

  return (
    <>
      {/* Overlay with subtle glass effect */}
      <div
        className="fixed inset-0 bg-black/30 backdrop-blur-sm z-40 transition-opacity"
        onClick={onClose}
      />
      
      {/* Sidebar with glass effect */}
      <div className="fixed right-0 top-0 h-full w-full max-w-md bg-white/90 dark:bg-gray-900/90 backdrop-blur-lg shadow-2xl z-50 transform transition-transform duration-300 ease-in-out overflow-y-auto border border-white/20 dark:border-gray-700/50">
        <div className="p-6">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-2xl font-bold text-purple-600 dark:text-purple-400">{t('quickActions.title')}</h2>
            <Button
              variant="ghost"
              size="icon"
              onClick={onClose}
              className="text-purple-600 hover:text-purple-700 dark:text-purple-400"
            >
              <X className="h-5 w-5" />
            </Button>
          </div>

          <div className="space-y-4">
            {quickActions.map((action) => {
              const Icon = action.icon;
              return (
                <Card
                  key={action.id}
                  className="cursor-pointer hover:shadow-lg transition-all duration-200 border-purple-200 dark:border-purple-800 hover:border-purple-400 dark:hover:border-purple-600 bg-white/70 dark:bg-gray-800/70 backdrop-blur-sm border border-white/30 dark:border-gray-700/30"
                  onClick={() => {
                    onActionSelect(action.id);
                    onClose();
                  }}
                >
                  <CardHeader className="pb-3">
                    <div className="flex items-center gap-3">
                      <div className={cn(
                        "p-2 rounded-lg backdrop-blur-sm",
                        action.color === 'purple' 
                          ? "bg-purple-100/70 dark:bg-purple-900/30" 
                          : "bg-violet-100/70 dark:bg-violet-900/30"
                      )}>
                        <Icon className={cn(
                          "h-5 w-5",
                          action.color === 'purple' 
                            ? "text-purple-600 dark:text-purple-400" 
                            : "text-violet-600 dark:text-violet-400"
                        )} />
                      </div>
                      <div className="flex-1">
                        <CardTitle className="text-lg">{t(action.titleKey)}</CardTitle>
                        <CardDescription className="text-sm mt-1">{t(action.descriptionKey)}</CardDescription>
                      </div>
                    </div>
                  </CardHeader>
                </Card>
              );
            })}
          </div>

          <div className="mt-8 pt-6 border-t border-purple-200/50 dark:border-purple-800/50 backdrop-blur-sm">
            <p className="text-sm text-gray-600 dark:text-gray-400 text-center">
              {t('quickActions.footer')}
            </p>
          </div>
        </div>
      </div>
    </>
  );
}

import React, { useState, useEffect } from 'react';
import { Info, X, Check, BookOpen, AlertCircle, Globe } from 'lucide-react';
import { Button } from './ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from './ui/card';

import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

export function OnboardingInstructions() {
  const [isOpen, setIsOpen] = useState(false);
  const [hasRead, setHasRead] = useState(false);
  const [isAcknowledged, setIsAcknowledged] = useState(false);
  const { isSignedIn, isLoaded } = useAuth();
  const { t, language, setLanguage } = useLanguage();

  useEffect(() => {
    if (!isLoaded) return;

    // Reset the viewed status if the user logs out so it will pop up again next time they log in
    if (!isSignedIn) {
      sessionStorage.removeItem('ondc_instructions_read');
      return;
    }

    // If the user is signed in, check if they've already seen it this session
    const readStatus = sessionStorage.getItem('ondc_instructions_read');
    if (readStatus === 'true') {
      setIsAcknowledged(true);
      setHasRead(true);
    } else {
      // Auto-open instantly on first visit after login
      setIsOpen(true);
    }
  }, [isLoaded, isSignedIn]);

  const handleClose = () => {
    if (hasRead) {
      setIsOpen(false);
      setIsAcknowledged(true);
      sessionStorage.setItem('ondc_instructions_read', 'true');
    }
  };

  const toggleLanguage = () => {
    setLanguage(language === 'en' ? 'hi' : 'en');
  };

  return (
    <>
      {/* Floating Button */}
      <div className="fixed top-1/2 right-0 z-40 transform -translate-y-1/2 translate-x-[calc(100%-40px)] hover:translate-x-0 transition-transform duration-300 ease-in-out group">
        <button
          onClick={() => setIsOpen(true)}
          className="flex items-center bg-purple-600 hover:bg-purple-500 text-white shadow-lg shadow-purple-500/30 py-2 px-3 rounded-l-xl border-y border-l border-purple-400/30"
          title={t('manual.button')}
        >
          <BookOpen className="h-4 w-4 animate-pulse shrink-0 mr-2.5" />
          <span className="text-xs font-bold uppercase tracking-wider whitespace-nowrap opacity-50 group-hover:opacity-100 transition-opacity duration-300">
            {t('manual.button')}
          </span>
        </button>
      </div>

      {/* Modal Overlay */}
      {isOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-in fade-in duration-300">
          <Card className="max-w-2xl w-full bg-card text-card-foreground shadow-2xl border-indigo-500/20 border-2 max-h-[90vh] flex flex-col">
            <CardHeader className="border-b border-border/50 pb-4 relative shrink-0">
              <div className="flex items-center gap-3">
                <div className="bg-indigo-100 dark:bg-indigo-900/50 p-2 rounded-full">
                  <AlertCircle className="h-6 w-6 text-indigo-600 dark:text-indigo-400" />
                </div>
                <div>
                  <CardTitle className="text-lg md:text-xl font-bold text-foreground flex items-center gap-2">
                    {t('manual.title')}
                  </CardTitle>
                  <p className="text-sm text-muted-foreground mt-1">
                    {t('manual.subtitle')}
                  </p>
                </div>
              </div>
              
              <div className="absolute top-4 right-4 flex items-center gap-2">
                <button
                  onClick={toggleLanguage}
                  className="text-muted-foreground hover:text-foreground bg-secondary/50 hover:bg-secondary px-3 py-1.5 rounded-md flex items-center gap-1.5 transition-colors text-sm font-medium border border-border/50"
                  title="Toggle Language / भाषा बदलें"
                >
                  <Globe className="h-4 w-4" />
                  {language === 'en' ? 'हिन्दी' : 'English'}
                </button>
                {isAcknowledged && (
                  <button 
                    onClick={() => setIsOpen(false)}
                    className="text-muted-foreground hover:text-foreground bg-secondary/50 hover:bg-secondary p-2 rounded-full transition-colors"
                    title={t('manual.close')}
                  >
                    <X className="h-5 w-5" />
                  </button>
                )}
              </div>
            </CardHeader>
            
            <CardContent className="pt-6 overflow-y-auto space-y-6 flex-1 text-sm md:text-base">
              <div className="space-y-4 pb-4">
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((step) => (
                  <div key={step} className="flex gap-4">
                    <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center font-bold text-primary">{step}</div>
                    <div>
                      <strong className="text-foreground">{t(`manual.step${step}.title`)} </strong> 
                      {t(`manual.step${step}.desc`)}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>

            <CardFooter className="border-t border-border/50 pt-6 flex flex-col gap-4 shrink-0 bg-secondary/20 rounded-b-xl">
              <label className="flex items-center gap-3 cursor-pointer select-none group w-full p-2 hover:bg-secondary/40 rounded-lg transition-colors">
                <div className="relative flex items-center justify-center">
                  <input
                    type="checkbox"
                    className="peer sr-only"
                    checked={hasRead}
                    onChange={(e) => setHasRead(e.target.checked)}
                  />
                  <div className={`w-6 h-6 border-2 rounded transition-all duration-200 flex items-center justify-center
                    ${hasRead ? 'bg-primary border-primary' : 'border-muted-foreground group-hover:border-primary'}`}>
                    {hasRead && <Check className="w-4 h-4 text-primary-foreground" strokeWidth={3} />}
                  </div>
                </div>
                <span className="text-base font-medium text-foreground">
                  {t('manual.checkbox')}
                </span>
              </label>

              <div className="w-full flex justify-end">
                <Button 
                  onClick={handleClose} 
                  disabled={!hasRead}
                  className={`w-full sm:w-auto px-8 transition-all ${
                    hasRead ? 'bg-green-600 hover:bg-green-700 text-white' : 'bg-muted text-muted-foreground'
                  }`}
                  size="lg"
                >
                  <Check className="w-5 h-5 mr-2" />
                  {isAcknowledged ? t('manual.close') : t('manual.start')}
                </Button>
              </div>
            </CardFooter>
          </Card>
        </div>
      )}
    </>
  );
}

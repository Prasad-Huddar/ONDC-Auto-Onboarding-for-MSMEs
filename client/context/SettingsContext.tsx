import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';

interface AppSettings {
   language: string;
   theme: 'light' | 'dark' | 'system';
   autoSave: boolean;
   dataRetention: string;
   apiTimeout: string;
   cacheDuration: string;
   enableAnalytics: boolean;
   debugMode: boolean;
   autoLogout: string;
   timezone: string;
   dateFormat: string;
   numberFormat: string;
   currency: string;
   apiEndpoint: string;
   apiKey: string;
   webhookUrl: string;
   organizationName: string;
   contactEmail: string;
   notificationsEnabled: boolean;
   emailNotifications: boolean;
   notifications: {
     email: boolean;
     push: boolean;
     sms: boolean;
     desktop: boolean;
   };
}

interface SettingsContextType {
  settings: AppSettings;
  updateSetting: (key: keyof AppSettings | string, value: any) => void;
  resetSettings: () => void;
  exportSettings: () => void;
  importSettings: (settings: Partial<AppSettings>) => void;
  syncSettingsToDb: () => Promise<void>;
}

const defaultSettings: AppSettings = {
   language: 'en',
   theme: 'system',
   autoSave: true,
   dataRetention: '365',
   apiTimeout: '30',
   cacheDuration: '24',
   enableAnalytics: true,
   debugMode: false,
   autoLogout: '60',
   timezone: 'Asia/Kolkata',
   dateFormat: 'DD/MM/YYYY',
   numberFormat: 'Indian',
   currency: 'INR',
   apiEndpoint: 'https://api.ondc.network/v1',
   apiKey: '',
   webhookUrl: '',
   organizationName: '',
   contactEmail: '',
   notificationsEnabled: true,
   emailNotifications: true,
   notifications: {
     email: true,
     push: true,
     sms: false,
     desktop: true
   }
};

const SettingsContext = createContext<SettingsContextType | undefined>(undefined);

export const useSettings = () => {
  const context = useContext(SettingsContext);
  if (!context) {
    throw new Error('useSettings must be used within a SettingsProvider');
  }
  return context;
};

export const SettingsProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [settings, setSettings] = useState<AppSettings>(defaultSettings);

  // Load settings from localStorage on mount, then try fetching from DB
  useEffect(() => {
    const saved = localStorage.getItem('ondc_app_settings');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setSettings({ ...defaultSettings, ...parsed });
      } catch (error) {
        console.error('Failed to load settings from local storage:', error);
      }
    }

    // Fetch from backend
    const fetchDbSettings = async () => {
      try {
        const res = await fetch('/api/settings', {
          headers: { 'x-user-id': 'anonymous' } // or proper user id if available
        });
        if (res.ok) {
          const dbSettings = await res.json();
          if (Object.keys(dbSettings).length > 0) {
            setSettings(prev => {
              const updated = { ...prev, ...dbSettings };
              localStorage.setItem('ondc_app_settings', JSON.stringify(updated));
              return updated;
            });
          }
        }
      } catch (err) {
        console.error('Failed to fetch settings from DB:', err);
      }
    };
    fetchDbSettings();
  }, []);

  // Save settings to localStorage whenever they change
  useEffect(() => {
    localStorage.setItem('ondc_app_settings', JSON.stringify(settings));
  }, [settings]);

  // Apply theme changes to document
  useEffect(() => {
    const applyTheme = () => {
      if (settings.theme === 'system') {
        const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        document.documentElement.classList.toggle('dark', prefersDark);
      } else {
        document.documentElement.classList.toggle('dark', settings.theme === 'dark');
      }
    };

    applyTheme();

    if (settings.theme === 'system') {
      const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
      mediaQuery.addEventListener('change', applyTheme);
      return () => mediaQuery.removeEventListener('change', applyTheme);
    }
  }, [settings.theme]);

  // Apply language changes
  useEffect(() => {
    document.documentElement.lang = settings.language;
  }, [settings.language]);

  // Apply auto-logout timer
  useEffect(() => {
    if (settings.autoLogout && settings.autoLogout !== 'never') {
      const timeout = parseInt(settings.autoLogout) * 60 * 1000; // Convert minutes to milliseconds
      let logoutTimer: NodeJS.Timeout;

      const resetTimer = () => {
        clearTimeout(logoutTimer);
        logoutTimer = setTimeout(() => {
          // Dispatch logout event
          window.dispatchEvent(new CustomEvent('auto-logout'));
        }, timeout);
      };

      const events = ['mousedown', 'mousemove', 'keypress', 'scroll', 'touchstart', 'click'];
      events.forEach(event => {
        document.addEventListener(event, resetTimer, true);
      });

      resetTimer();

      return () => {
        clearTimeout(logoutTimer);
        events.forEach(event => {
          document.removeEventListener(event, resetTimer, true);
        });
      };
    }
  }, [settings.autoLogout]);

  const updateSetting = (key: keyof AppSettings | string, value: any) => {
    setSettings(prev => {
      if (key.includes('.')) {
        const [mainKey, subKey] = key.split('.');
        return {
          ...prev,
          [mainKey]: {
            ...(prev[mainKey as keyof AppSettings] as any),
            [subKey]: value
          }
        };
      }
      return {
        ...prev,
        [key]: value
      };
    });
  };

  const resetSettings = () => {
    setSettings(defaultSettings);
    localStorage.removeItem('ondc_app_settings');
  };

  const exportSettings = () => {
    const dataStr = JSON.stringify(settings, null, 2);
    const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);
    
    const exportFileDefaultName = 'ondc-settings.json';
    
    const linkElement = document.createElement('a');
    linkElement.setAttribute('href', dataUri);
    linkElement.setAttribute('download', exportFileDefaultName);
    linkElement.click();
  };

  const importSettings = (newSettings: Partial<AppSettings>) => {
    setSettings(prev => ({ ...prev, ...newSettings }));
  };

  const syncSettingsToDb = async () => {
    try {
      await fetch('/api/settings', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'x-user-id': 'anonymous' 
        },
        body: JSON.stringify(settings)
      });
    } catch (err) {
      console.error('Failed to sync settings to DB:', err);
    }
  };

  return (
    <SettingsContext.Provider value={{
      settings,
      updateSetting,
      resetSettings,
      exportSettings,
      importSettings,
      syncSettingsToDb
    }}>
      {children}
    </SettingsContext.Provider>
  );
};
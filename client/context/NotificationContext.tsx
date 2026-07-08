import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';

interface Notification {
  id: string;
  title: string;
  message: string;
  type: 'success' | 'warning' | 'error' | 'info';
  timestamp: Date;
  read: boolean;
  actionUrl?: string;
  persistent?: boolean;
}

interface NotificationContextType {
  notifications: Notification[];
  unreadCount: number;
  addNotification: (notification: Omit<Notification, 'id' | 'timestamp' | 'read'>) => void;
  markAsRead: (id: string) => void;
  markAllAsRead: () => void;
  removeNotification: (id: string) => void;
  clearAll: () => void;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

export const useNotifications = () => {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotifications must be used within a NotificationProvider');
  }
  return context;
};

export const NotificationProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [notifications, setNotifications] = useState<Notification[]>([]);

  // Load notifications from localStorage on mount
  useEffect(() => {
    const saved = localStorage.getItem('ondc_notifications');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setNotifications(parsed.map((n: any) => ({
          ...n,
          timestamp: new Date(n.timestamp)
        })));
      } catch (error) {
        console.error('Failed to load notifications:', error);
      }
    } else {
      // Add welcome notifications for first-time users
      const welcomeNotifications: Notification[] = [
        {
          id: 'welcome-1',
          title: '🎉 Welcome to ONDC Auto-Onboarder!',
          message: 'Start your ONDC onboarding journey with AI-powered automation.',
          type: 'info',
          timestamp: new Date(),
          read: false,
          actionUrl: '/',
          persistent: true
        },
        {
          id: 'welcome-2',
          title: '📚 Getting Started',
          message: 'Click "Start Onboarding" to begin with Business Documents upload.',
          type: 'info',
          timestamp: new Date(Date.now() - 60000), // 1 minute ago
          read: false,
          actionUrl: '/business-documents',
          persistent: true
        },
        {
          id: 'welcome-3',
          title: '⚙️ Customize Your Experience',
          message: 'Visit Settings to change language, theme, and app preferences.',
          type: 'info',
          timestamp: new Date(Date.now() - 120000), // 2 minutes ago
          read: false,
          actionUrl: '/settings'
        }
      ];
      setNotifications(welcomeNotifications);
    }
  }, []);

  // Save notifications to localStorage whenever they change
  useEffect(() => {
    localStorage.setItem('ondc_notifications', JSON.stringify(notifications));
  }, [notifications]);

  // Clean up old non-persistent notifications (older than 7 days)
  useEffect(() => {
    const cleanup = () => {
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
      
      setNotifications(prev => prev.filter(notification => 
        notification.persistent || notification.timestamp > sevenDaysAgo
      ));
    };

    const interval = setInterval(cleanup, 24 * 60 * 60 * 1000); // Daily cleanup
    return () => clearInterval(interval);
  }, []);

  const addNotification = (notification: Omit<Notification, 'id' | 'timestamp' | 'read'>) => {
    const newNotification: Notification = {
      ...notification,
      id: `notif_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      timestamp: new Date(),
      read: false
    };

    setNotifications(prev => [newNotification, ...prev]);
  };

  const markAsRead = (id: string) => {
    setNotifications(prev => prev.map(notification =>
      notification.id === id ? { ...notification, read: true } : notification
    ));
  };

  const markAllAsRead = () => {
    setNotifications(prev => prev.map(notification => ({ ...notification, read: true })));
  };

  const removeNotification = (id: string) => {
    setNotifications(prev => prev.filter(notification => notification.id !== id));
  };

  const clearAll = () => {
    setNotifications([]);
  };

  const unreadCount = notifications.filter(n => !n.read).length;

  return (
    <NotificationContext.Provider value={{
      notifications,
      unreadCount,
      addNotification,
      markAsRead,
      markAllAsRead,
      removeNotification,
      clearAll
    }}>
      {children}
    </NotificationContext.Provider>
  );
};
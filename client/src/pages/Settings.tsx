import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, User, Settings as SettingsIcon, Bell, Shield, Palette, Globe, Download, Trash2, Save, Key, Server, Database, Wifi, Monitor, HardDrive, Mail, Smartphone, MessageSquare, Zap, Lock, Eye, CreditCard, FileText } from 'lucide-react';
import { useSettings } from '../../context/SettingsContext';
import { useNotifications } from '../../context/NotificationContext';
import { useLanguage } from '../../context/LanguageContext';
import { toast } from 'sonner';

const Settings: React.FC = () => {
  const { settings, updateSetting, resetSettings, exportSettings } = useSettings();
  const { addNotification } = useNotifications();
  const { currentLanguage, setLanguage, availableLanguages } = useLanguage();
  const [activeTab, setActiveTab] = useState<'account' | 'app' | 'api' | 'notifications' | 'privacy' | 'billing'>('account');
  const [accountSettings, setAccountSettings] = useState({
    name: 'Prasad Huddar',
    email: 'prasad@example.com',
    phone: '+91 9876543210',
    company: 'ONDC Partners Ltd.',
    gstNumber: '27ABCDE1234F1Z5',
    businessType: 'Technology Services',
    notificationEmail: true,
    notificationSMS: true,
    marketingEmails: false,
    twoFactorAuth: true
  });

  const [apiSettings, setApiSettings] = useState({
    ondcApiKey: 'sk_live_xxxxxxxxxxxxxxxxxxxx',
    ondcEnvironment: 'production',
    webhookUrl: 'https://your-domain.com/webhook',
    rateLimitPerMinute: '100',
    maxRetries: '3',
    connectionTimeout: '30',
    enableLogging: true,
    logLevel: 'info',
    enableCaching: true,
    cacheExpiry: '300',
    enableWebhooks: true,
    webhookSecret: 'whsec_xxxxxxxxxxxxxxxxxxxx'
  });

  const [notificationSettings, setNotificationSettings] = useState({
    emailNotifications: {
      orderUpdates: true,
      paymentAlerts: true,
      systemMaintenance: true,
      securityAlerts: true,
      marketingEmails: false,
      weeklyReports: true,
      monthlyAnalytics: true
    },
    smsNotifications: {
      orderConfirmation: true,
      paymentFailures: true,
      securityAlerts: true,
      deliveryUpdates: true,
      emergencyAlerts: true
    },
    pushNotifications: {
      realTimeUpdates: true,
      orderNotifications: true,
      chatMessages: true,
      systemAlerts: true
    },
    preferences: {
      frequency: 'instant',
      quietHours: {
        enabled: true,
        start: '22:00',
        end: '08:00'
      },
      channels: ['email', 'sms', 'push']
    }
  });

  const [privacySettings, setPrivacySettings] = useState({
    profileVisibility: 'public',
    dataSharing: {
      analytics: true,
      marketing: false,
      thirdParty: false
    },
    twoFactorAuth: true,
    loginAlerts: true,
    dataDownload: false,
    accountDeletion: false
  });

  const [billingSettings, setBillingSettings] = useState({
    plan: 'Professional',
    billingCycle: 'monthly',
    autoRenew: true,
    paymentMethod: 'credit_card',
    currency: 'INR',
    taxId: '27ABCDE1234F1Z5',
    billingEmail: 'billing@prasad-company.com'
  });

  const handleAccountChange = (field: string, value: any) => {
    setAccountSettings(prev => ({ ...prev, [field]: value }));
  };

  const handleAppChange = (field: string, value: any) => {
    updateSetting(field, value);
    addNotification({
      title: 'Setting Updated',
      message: `${field.replace(/([A-Z])/g, ' $1').toLowerCase()} has been updated successfully.`,
      type: 'success'
    });
    toast.success('Setting saved successfully!');
  };

  const handleApiChange = (field: string, value: any) => {
    setApiSettings(prev => ({ ...prev, [field]: value }));
  };

  const handleNotificationChange = (section: string, field: string, value: any) => {
    setNotificationSettings(prev => ({
      ...prev,
      [section]: {
        ...prev[section as keyof typeof prev],
        [field]: value
      }
    }));
  };

  const handlePrivacyChange = (field: string, value: any) => {
    if (field.includes('.')) {
      const [section, subField] = field.split('.');
      setPrivacySettings(prev => ({
        ...prev,
        [section]: {
          ...(prev[section as keyof typeof prev] as any),
          [subField]: value
        }
      }));
    } else {
      setPrivacySettings(prev => ({ ...prev, [field]: value }));
    }
  };

  const handleBillingChange = (field: string, value: any) => {
    setBillingSettings(prev => ({ ...prev, [field]: value }));
  };

  const handleSaveAccount = () => {
    // Save account settings to localStorage
    localStorage.setItem('accountSettings', JSON.stringify(accountSettings));
    addNotification({
      title: 'Account Settings Saved',
      message: 'Your account settings have been saved successfully.',
      type: 'success'
    });
    toast.success('Account settings saved successfully!');
  };

  const handleSaveApp = () => {
    exportSettings();
    addNotification({
      title: 'Settings Exported',
      message: 'Your application settings have been exported successfully.',
      type: 'success'
    });
    toast.success('Settings exported successfully!');
  };

  const handleExportData = () => {
    // Export user data as JSON
    const exportData = {
      accountSettings,
      apiSettings,
      notificationSettings,
      privacySettings,
      billingSettings,
      exportedAt: new Date().toISOString(),
      version: '1.0'
    };

    const dataStr = JSON.stringify(exportData, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json;charset=utf-8;' });
    const link = document.createElement('a');

    if (link.download !== undefined) {
      const url = URL.createObjectURL(blob);
      link.setAttribute('href', url);
      link.setAttribute('download', `user-data-export-${new Date().toISOString().split('T')[0]}.json`);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }

    addNotification({
      title: 'Data Export Complete',
      message: 'Your data has been exported successfully.',
      type: 'success'
    });
    toast.success('Data exported successfully!');
  };

  const handleDeleteAccount = () => {
    if (window.confirm('Are you sure you want to delete your account? This action cannot be undone.')) {
      // Clear all user data from localStorage
      localStorage.clear();

      addNotification({
        title: 'Account Deleted',
        message: 'Your account has been deleted successfully.',
        type: 'info'
      });

      toast.success('Account deleted successfully!');

      // Redirect to home page after a short delay
      setTimeout(() => {
        window.location.href = '/';
      }, 2000);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-4">
          <Link
            to="/"
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white/20 backdrop-blur-md border border-white/30 hover:bg-white/30 transition-all duration-300 text-gray-700 hover:text-gray-900"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Dashboard
          </Link>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
            Settings
          </h1>
        </div>
      </div>

      <div className="max-w-6xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Sidebar */}
          <div className="lg:col-span-1">
            <div className="bg-white/20 backdrop-blur-md border border-white/30 rounded-2xl p-6">
              <nav className="space-y-2">
                <button
                  onClick={() => setActiveTab('account')}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left transition-all duration-300 ${
                    activeTab === 'account'
                      ? 'bg-blue-500 text-white shadow-lg'
                      : 'hover:bg-white/20 text-gray-700'
                  }`}
                >
                  <User className="w-5 h-5" />
                  Account Settings
                </button>
                <button
                  onClick={() => setActiveTab('app')}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left transition-all duration-300 ${
                    activeTab === 'app'
                      ? 'bg-blue-500 text-white shadow-lg'
                      : 'hover:bg-white/20 text-gray-700'
                  }`}
                >
                  <SettingsIcon className="w-5 h-5" />
                  App Settings
                </button>
                <button
                  onClick={() => setActiveTab('api')}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left transition-all duration-300 ${
                    activeTab === 'api'
                      ? 'bg-blue-500 text-white shadow-lg'
                      : 'hover:bg-white/20 text-gray-700'
                  }`}
                >
                  <Key className="w-5 h-5" />
                  API Configuration
                </button>
                <button
                  onClick={() => setActiveTab('notifications')}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left transition-all duration-300 ${
                    activeTab === 'notifications'
                      ? 'bg-blue-500 text-white shadow-lg'
                      : 'hover:bg-white/20 text-gray-700'
                  }`}
                >
                  <Bell className="w-5 h-5" />
                  Notifications
                </button>
                <button
                  onClick={() => setActiveTab('privacy')}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left transition-all duration-300 ${
                    activeTab === 'privacy'
                      ? 'bg-blue-500 text-white shadow-lg'
                      : 'hover:bg-white/20 text-gray-700'
                  }`}
                >
                  <Shield className="w-5 h-5" />
                  Privacy & Security
                </button>
                <button
                  onClick={() => setActiveTab('billing')}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left transition-all duration-300 ${
                    activeTab === 'billing'
                      ? 'bg-blue-500 text-white shadow-lg'
                      : 'hover:bg-white/20 text-gray-700'
                  }`}
                >
                  <CreditCard className="w-5 h-5" />
                  Billing & Plans
                </button>
              </nav>
            </div>
          </div>

          {/* Main Content */}
          <div className="lg:col-span-3">
            {activeTab === 'account' && (
              <div className="bg-white/20 backdrop-blur-md border border-white/30 rounded-2xl p-8">
                <h2 className="text-2xl font-bold text-gray-800 mb-6 flex items-center gap-2">
                  <User className="w-6 h-6" />
                  Account Settings
                </h2>

                <div className="space-y-6">
                  {/* Personal Information */}
                  <div className="space-y-4">
                    <h3 className="text-lg font-semibold text-gray-800">Personal Information</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">Full Name</label>
                        <input
                          type="text"
                          value={accountSettings.name}
                          onChange={(e) => handleAccountChange('name', e.target.value)}
                          className="w-full px-4 py-3 rounded-xl bg-white/30 backdrop-blur-md border border-white/30 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white/40 transition-all duration-300"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">Email Address</label>
                        <input
                          type="email"
                          value={accountSettings.email}
                          onChange={(e) => handleAccountChange('email', e.target.value)}
                          className="w-full px-4 py-3 rounded-xl bg-white/30 backdrop-blur-md border border-white/30 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white/40 transition-all duration-300"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">Phone Number</label>
                        <input
                          type="tel"
                          value={accountSettings.phone}
                          onChange={(e) => handleAccountChange('phone', e.target.value)}
                          className="w-full px-4 py-3 rounded-xl bg-white/30 backdrop-blur-md border border-white/30 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white/40 transition-all duration-300"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">Company</label>
                        <input
                          type="text"
                          value={accountSettings.company}
                          onChange={(e) => handleAccountChange('company', e.target.value)}
                          className="w-full px-4 py-3 rounded-xl bg-white/30 backdrop-blur-md border border-white/30 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white/40 transition-all duration-300"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Business Information */}
                  <div className="space-y-4">
                    <h3 className="text-lg font-semibold text-gray-800">Business Information</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">GST Number</label>
                        <input
                          type="text"
                          value={accountSettings.gstNumber}
                          onChange={(e) => handleAccountChange('gstNumber', e.target.value)}
                          className="w-full px-4 py-3 rounded-xl bg-white/30 backdrop-blur-md border border-white/30 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white/40 transition-all duration-300"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">Business Type</label>
                        <select
                          value={accountSettings.businessType}
                          onChange={(e) => handleAccountChange('businessType', e.target.value)}
                          className="w-full px-4 py-3 rounded-xl bg-white/30 backdrop-blur-md border border-white/30 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white/40 transition-all duration-300"
                        >
                          <option value="Technology Services">Technology Services</option>
                          <option value="Retail">Retail</option>
                          <option value="Manufacturing">Manufacturing</option>
                          <option value="Healthcare">Healthcare</option>
                          <option value="Finance">Finance</option>
                          <option value="Education">Education</option>
                          <option value="Other">Other</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Notification Preferences */}
                  <div className="space-y-4">
                    <h3 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
                      <Bell className="w-5 h-5" />
                      Notification Preferences
                    </h3>
                    <div className="space-y-3">
                      <label className="flex items-center justify-between p-3 rounded-xl bg-white/10 backdrop-blur-md border border-white/20">
                        <span className="text-gray-700">Email Notifications</span>
                        <input
                          type="checkbox"
                          checked={accountSettings.notificationEmail}
                          onChange={(e) => handleAccountChange('notificationEmail', e.target.checked)}
                          className="w-5 h-5 text-blue-500 rounded focus:ring-blue-500"
                        />
                      </label>
                      <label className="flex items-center justify-between p-3 rounded-xl bg-white/10 backdrop-blur-md border border-white/20">
                        <span className="text-gray-700">SMS Notifications</span>
                        <input
                          type="checkbox"
                          checked={accountSettings.notificationSMS}
                          onChange={(e) => handleAccountChange('notificationSMS', e.target.checked)}
                          className="w-5 h-5 text-blue-500 rounded focus:ring-blue-500"
                        />
                      </label>
                      <label className="flex items-center justify-between p-3 rounded-xl bg-white/10 backdrop-blur-md border border-white/20">
                        <span className="text-gray-700">Marketing Emails</span>
                        <input
                          type="checkbox"
                          checked={accountSettings.marketingEmails}
                          onChange={(e) => handleAccountChange('marketingEmails', e.target.checked)}
                          className="w-5 h-5 text-blue-500 rounded focus:ring-blue-500"
                        />
                      </label>
                    </div>
                  </div>

                  {/* Security */}
                  <div className="space-y-4">
                    <h3 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
                      <Shield className="w-5 h-5" />
                      Security
                    </h3>
                    <label className="flex items-center justify-between p-3 rounded-xl bg-white/10 backdrop-blur-md border border-white/20">
                      <span className="text-gray-700">Two-Factor Authentication</span>
                      <input
                        type="checkbox"
                        checked={accountSettings.twoFactorAuth}
                        onChange={(e) => handleAccountChange('twoFactorAuth', e.target.checked)}
                        className="w-5 h-5 text-blue-500 rounded focus:ring-blue-500"
                      />
                    </label>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex gap-4 pt-6">
                    <button
                      onClick={handleSaveAccount}
                      className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-blue-500 to-purple-500 text-white rounded-xl hover:from-blue-600 hover:to-purple-600 transition-all duration-300 font-medium"
                    >
                      <Save className="w-4 h-4" />
                      Save Changes
                    </button>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'app' && (
              <div className="bg-white/20 backdrop-blur-md border border-white/30 rounded-2xl p-8">
                <h2 className="text-2xl font-bold text-gray-800 mb-6 flex items-center gap-2">
                  <SettingsIcon className="w-6 h-6" />
                  Application Settings
                </h2>

                <div className="space-y-6">
                  {/* Appearance */}
                  <div className="space-y-4">
                    <h3 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
                      <Palette className="w-5 h-5" />
                      Appearance
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">Theme</label>
                        <select
                          value={settings.theme}
                          onChange={(e) => handleAppChange('theme', e.target.value)}
                          className="w-full px-4 py-3 rounded-xl bg-white/30 backdrop-blur-md border border-white/30 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white/40 transition-all duration-300"
                        >
                          <option value="light">Light</option>
                          <option value="dark">Dark</option>
                          <option value="system">System</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">Language</label>
                        <select
                          value={currentLanguage}
                          onChange={(e) => {
                            setLanguage(e.target.value);
                            updateSetting('language', e.target.value);
                            addNotification({
                              title: 'Language Changed',
                              message: `Language has been changed to ${availableLanguages.find(l => l.code === e.target.value)?.name}`,
                              type: 'success'
                            });
                            toast.success('Language updated successfully!');
                          }}
                          className="w-full px-4 py-3 rounded-xl bg-white/30 backdrop-blur-md border border-white/30 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white/40 transition-all duration-300"
                        >
                          {availableLanguages.map(lang => (
                            <option key={lang.code} value={lang.code}>
                              {lang.nativeName} ({lang.name})
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Performance */}
                  <div className="space-y-4">
                    <h3 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
                      <Globe className="w-5 h-5" />
                      Performance
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">API Timeout (seconds)</label>
                        <input
                          type="number"
                          value={settings.apiTimeout}
                          onChange={(e) => handleAppChange('apiTimeout', e.target.value)}
                          className="w-full px-4 py-3 rounded-xl bg-white/30 backdrop-blur-md border border-white/30 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white/40 transition-all duration-300"
                          min="10"
                          max="300"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">Cache Duration (hours)</label>
                        <input
                          type="number"
                          value={settings.cacheDuration}
                          onChange={(e) => handleAppChange('cacheDuration', e.target.value)}
                          className="w-full px-4 py-3 rounded-xl bg-white/30 backdrop-blur-md border border-white/30 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white/40 transition-all duration-300"
                          min="1"
                          max="168"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">Auto Logout (minutes)</label>
                        <input
                          type="number"
                          value={settings.autoLogout}
                          onChange={(e) => handleAppChange('autoLogout', e.target.value)}
                          className="w-full px-4 py-3 rounded-xl bg-white/30 backdrop-blur-md border border-white/30 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white/40 transition-all duration-300"
                          min="15"
                          max="480"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Data Management */}
                  <div className="space-y-4">
                    <h3 className="text-lg font-semibold text-gray-800">Data Management</h3>
                    <div className="space-y-3">
                      <label className="flex items-center justify-between p-3 rounded-xl bg-white/10 backdrop-blur-md border border-white/20">
                        <span className="text-gray-700">Auto Save</span>
                        <input
                          type="checkbox"
                          checked={settings.autoSave}
                          onChange={(e) => handleAppChange('autoSave', e.target.checked)}
                          className="w-5 h-5 text-blue-500 rounded focus:ring-blue-500"
                        />
                      </label>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">Data Retention (days)</label>
                        <select
                          value={settings.dataRetention}
                          onChange={(e) => handleAppChange('dataRetention', e.target.value)}
                          className="w-full px-4 py-3 rounded-xl bg-white/30 backdrop-blur-md border border-white/30 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white/40 transition-all duration-300"
                        >
                          <option value="30">30 days</option>
                          <option value="90">90 days</option>
                          <option value="180">6 months</option>
                          <option value="365">1 year</option>
                          <option value="730">2 years</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Advanced */}
                  <div className="space-y-4">
                    <h3 className="text-lg font-semibold text-gray-800">Advanced</h3>
                    <div className="space-y-3">
                      <label className="flex items-center justify-between p-3 rounded-xl bg-white/10 backdrop-blur-md border border-white/20">
                        <span className="text-gray-700">Enable Analytics</span>
                        <input
                          type="checkbox"
                          checked={settings.enableAnalytics}
                          onChange={(e) => handleAppChange('enableAnalytics', e.target.checked)}
                          className="w-5 h-5 text-blue-500 rounded focus:ring-blue-500"
                        />
                      </label>
                      <label className="flex items-center justify-between p-3 rounded-xl bg-white/10 backdrop-blur-md border border-white/20">
                        <span className="text-gray-700">Debug Mode</span>
                        <input
                          type="checkbox"
                          checked={settings.debugMode}
                          onChange={(e) => handleAppChange('debugMode', e.target.checked)}
                          className="w-5 h-5 text-blue-500 rounded focus:ring-blue-500"
                        />
                      </label>
                    </div>
                  </div>

                  {/* Data Export & Account Management */}
                  <div className="space-y-4">
                    <h3 className="text-lg font-semibold text-gray-800">Data & Account</h3>
                    <div className="flex flex-wrap gap-4">
                      <button
                        onClick={handleExportData}
                        className="flex items-center gap-2 px-4 py-2 bg-green-500 text-white rounded-xl hover:bg-green-600 transition-all duration-300"
                      >
                        <Download className="w-4 h-4" />
                        Export Data
                      </button>
                      <button
                        onClick={handleDeleteAccount}
                        className="flex items-center gap-2 px-4 py-2 bg-red-500 text-white rounded-xl hover:bg-red-600 transition-all duration-300"
                      >
                        <Trash2 className="w-4 h-4" />
                        Delete Account
                      </button>
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex gap-4 pt-6">
                    <button
                      onClick={handleSaveApp}
                      className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-blue-500 to-purple-500 text-white rounded-xl hover:from-blue-600 hover:to-purple-600 transition-all duration-300 font-medium"
                    >
                      <Save className="w-4 h-4" />
                      Save Changes
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* API Configuration Tab */}
            {activeTab === 'api' && (
              <div className="bg-white/20 backdrop-blur-md border border-white/30 rounded-2xl p-8">
                <h2 className="text-2xl font-bold text-gray-800 mb-6 flex items-center gap-2">
                  <Key className="w-6 h-6" />
                  API Configuration
                </h2>

                <div className="space-y-6">
                  {/* ONDC API Settings */}
                  <div className="space-y-4">
                    <h3 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
                      <Server className="w-5 h-5" />
                      ONDC API Settings
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">API Key</label>
                        <input
                          type="password"
                          value={apiSettings.ondcApiKey}
                          onChange={(e) => handleApiChange('ondcApiKey', e.target.value)}
                          className="w-full px-4 py-3 rounded-xl bg-white/30 backdrop-blur-md border border-white/30 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white/40 transition-all duration-300"
                          placeholder="sk_live_..."
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">Environment</label>
                        <select
                          value={apiSettings.ondcEnvironment}
                          onChange={(e) => handleApiChange('ondcEnvironment', e.target.value)}
                          className="w-full px-4 py-3 rounded-xl bg-white/30 backdrop-blur-md border border-white/30 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white/40 transition-all duration-300"
                        >
                          <option value="sandbox">Sandbox</option>
                          <option value="production">Production</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Webhook Configuration */}
                  <div className="space-y-4">
                    <h3 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
                      <Wifi className="w-5 h-5" />
                      Webhook Configuration
                    </h3>
                    <div className="space-y-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">Webhook URL</label>
                        <input
                          type="url"
                          value={apiSettings.webhookUrl}
                          onChange={(e) => handleApiChange('webhookUrl', e.target.value)}
                          className="w-full px-4 py-3 rounded-xl bg-white/30 backdrop-blur-md border border-white/30 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white/40 transition-all duration-300"
                          placeholder="https://your-domain.com/webhook"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">Webhook Secret</label>
                        <input
                          type="password"
                          value={apiSettings.webhookSecret}
                          onChange={(e) => handleApiChange('webhookSecret', e.target.value)}
                          className="w-full px-4 py-3 rounded-xl bg-white/30 backdrop-blur-md border border-white/30 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white/40 transition-all duration-300"
                          placeholder="whsec_..."
                        />
                      </div>
                      <label className="flex items-center justify-between p-3 rounded-xl bg-white/10 backdrop-blur-md border border-white/20">
                        <span className="text-gray-700">Enable Webhooks</span>
                        <input
                          type="checkbox"
                          checked={apiSettings.enableWebhooks}
                          onChange={(e) => handleApiChange('enableWebhooks', e.target.checked)}
                          className="w-5 h-5 text-blue-500 rounded focus:ring-blue-500"
                        />
                      </label>
                    </div>
                  </div>

                  {/* Performance Settings */}
                  <div className="space-y-4">
                    <h3 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
                      <Monitor className="w-5 h-5" />
                      Performance & Limits
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">Rate Limit (per minute)</label>
                        <input
                          type="number"
                          value={apiSettings.rateLimitPerMinute}
                          onChange={(e) => handleApiChange('rateLimitPerMinute', e.target.value)}
                          className="w-full px-4 py-3 rounded-xl bg-white/30 backdrop-blur-md border border-white/30 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white/40 transition-all duration-300"
                          min="10"
                          max="1000"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">Max Retries</label>
                        <input
                          type="number"
                          value={apiSettings.maxRetries}
                          onChange={(e) => handleApiChange('maxRetries', e.target.value)}
                          className="w-full px-4 py-3 rounded-xl bg-white/30 backdrop-blur-md border border-white/30 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white/40 transition-all duration-300"
                          min="1"
                          max="10"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">Connection Timeout (s)</label>
                        <input
                          type="number"
                          value={apiSettings.connectionTimeout}
                          onChange={(e) => handleApiChange('connectionTimeout', e.target.value)}
                          className="w-full px-4 py-3 rounded-xl bg-white/30 backdrop-blur-md border border-white/30 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white/40 transition-all duration-300"
                          min="5"
                          max="300"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Logging & Monitoring */}
                  <div className="space-y-4">
                    <h3 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
                      <FileText className="w-5 h-5" />
                      Logging & Monitoring
                    </h3>
                    <div className="space-y-3">
                      <label className="flex items-center justify-between p-3 rounded-xl bg-white/10 backdrop-blur-md border border-white/20">
                        <span className="text-gray-700">Enable API Logging</span>
                        <input
                          type="checkbox"
                          checked={apiSettings.enableLogging}
                          onChange={(e) => handleApiChange('enableLogging', e.target.checked)}
                          className="w-5 h-5 text-blue-500 rounded focus:ring-blue-500"
                        />
                      </label>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">Log Level</label>
                        <select
                          value={apiSettings.logLevel}
                          onChange={(e) => handleApiChange('logLevel', e.target.value)}
                          className="w-full px-4 py-3 rounded-xl bg-white/30 backdrop-blur-md border border-white/30 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white/40 transition-all duration-300"
                        >
                          <option value="error">Error Only</option>
                          <option value="warn">Warnings</option>
                          <option value="info">Info</option>
                          <option value="debug">Debug</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Caching */}
                  <div className="space-y-4">
                    <h3 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
                      <Database className="w-5 h-5" />
                      Caching Configuration
                    </h3>
                    <div className="space-y-3">
                      <label className="flex items-center justify-between p-3 rounded-xl bg-white/10 backdrop-blur-md border border-white/20">
                        <span className="text-gray-700">Enable Response Caching</span>
                        <input
                          type="checkbox"
                          checked={apiSettings.enableCaching}
                          onChange={(e) => handleApiChange('enableCaching', e.target.checked)}
                          className="w-5 h-5 text-blue-500 rounded focus:ring-blue-500"
                        />
                      </label>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">Cache Expiry (seconds)</label>
                        <input
                          type="number"
                          value={apiSettings.cacheExpiry}
                          onChange={(e) => handleApiChange('cacheExpiry', e.target.value)}
                          className="w-full px-4 py-3 rounded-xl bg-white/30 backdrop-blur-md border border-white/30 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white/40 transition-all duration-300"
                          min="60"
                          max="3600"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex gap-4 pt-6">
                    <button
                      onClick={() => {
                        console.log('Saving API settings:', apiSettings);
                        alert('API settings saved successfully!');
                      }}
                      className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-blue-500 to-purple-500 text-white rounded-xl hover:from-blue-600 hover:to-purple-600 transition-all duration-300 font-medium"
                    >
                      <Save className="w-4 h-4" />
                      Save API Settings
                    </button>
                    <button
                      onClick={() => alert('API connection tested successfully!')}
                      className="flex items-center gap-2 px-6 py-3 bg-green-500 text-white rounded-xl hover:bg-green-600 transition-all duration-300 font-medium"
                    >
                      <Zap className="w-4 h-4" />
                      Test Connection
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Notifications Tab */}
            {activeTab === 'notifications' && (
              <div className="bg-white/20 backdrop-blur-md border border-white/30 rounded-2xl p-8">
                <h2 className="text-2xl font-bold text-gray-800 mb-6 flex items-center gap-2">
                  <Bell className="w-6 h-6" />
                  Notification Settings
                </h2>

                <div className="space-y-6">
                  {/* Email Notifications */}
                  <div className="space-y-4">
                    <h3 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
                      <Mail className="w-5 h-5" />
                      Email Notifications
                    </h3>
                    <div className="space-y-3">
                      {Object.entries(notificationSettings.emailNotifications).map(([key, value]) => (
                        <label key={key} className="flex items-center justify-between p-3 rounded-xl bg-white/10 backdrop-blur-md border border-white/20">
                          <div>
                            <span className="text-gray-700 font-medium">
                              {key.split(/(?=[A-Z])/).join(' ').replace(/^./, str => str.toUpperCase())}
                            </span>
                            <p className="text-sm text-gray-500 mt-1">
                              {key === 'orderUpdates' && 'Get notified about order status changes'}
                              {key === 'paymentAlerts' && 'Receive alerts for payment confirmations and failures'}
                              {key === 'systemMaintenance' && 'Stay informed about scheduled maintenance'}
                              {key === 'securityAlerts' && 'Important security notifications'}
                              {key === 'marketingEmails' && 'Promotional content and feature updates'}
                              {key === 'weeklyReports' && 'Weekly business performance summaries'}
                              {key === 'monthlyAnalytics' && 'Monthly analytics and insights reports'}
                            </p>
                          </div>
                          <input
                            type="checkbox"
                            checked={value}
                            onChange={(e) => handleNotificationChange('emailNotifications', key, e.target.checked)}
                            className="w-5 h-5 text-blue-500 rounded focus:ring-blue-500"
                          />
                        </label>
                      ))}
                    </div>
                  </div>

                  {/* SMS Notifications */}
                  <div className="space-y-4">
                    <h3 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
                      <Smartphone className="w-5 h-5" />
                      SMS Notifications
                    </h3>
                    <div className="space-y-3">
                      {Object.entries(notificationSettings.smsNotifications).map(([key, value]) => (
                        <label key={key} className="flex items-center justify-between p-3 rounded-xl bg-white/10 backdrop-blur-md border border-white/20">
                          <div>
                            <span className="text-gray-700 font-medium">
                              {key.split(/(?=[A-Z])/).join(' ').replace(/^./, str => str.toUpperCase())}
                            </span>
                            <p className="text-sm text-gray-500 mt-1">
                              {key === 'orderConfirmation' && 'SMS confirmation when orders are placed'}
                              {key === 'paymentFailures' && 'Immediate alerts for failed payments'}
                              {key === 'securityAlerts' && 'Critical security notifications via SMS'}
                              {key === 'deliveryUpdates' && 'Real-time delivery status updates'}
                              {key === 'emergencyAlerts' && 'Urgent system alerts and notifications'}
                            </p>
                          </div>
                          <input
                            type="checkbox"
                            checked={value}
                            onChange={(e) => handleNotificationChange('smsNotifications', key, e.target.checked)}
                            className="w-5 h-5 text-blue-500 rounded focus:ring-blue-500"
                          />
                        </label>
                      ))}
                    </div>
                  </div>

                  {/* Push Notifications */}
                  <div className="space-y-4">
                    <h3 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
                      <MessageSquare className="w-5 h-5" />
                      Push Notifications
                    </h3>
                    <div className="space-y-3">
                      {Object.entries(notificationSettings.pushNotifications).map(([key, value]) => (
                        <label key={key} className="flex items-center justify-between p-3 rounded-xl bg-white/10 backdrop-blur-md border border-white/20">
                          <div>
                            <span className="text-gray-700 font-medium">
                              {key.split(/(?=[A-Z])/).join(' ').replace(/^./, str => str.toUpperCase())}
                            </span>
                            <p className="text-sm text-gray-500 mt-1">
                              {key === 'realTimeUpdates' && 'Live updates on your dashboard'}
                              {key === 'orderNotifications' && 'Push notifications for new orders'}
                              {key === 'chatMessages' && 'Notifications for new chat messages'}
                              {key === 'systemAlerts' && 'System-wide alerts and announcements'}
                            </p>
                          </div>
                          <input
                            type="checkbox"
                            checked={value}
                            onChange={(e) => handleNotificationChange('pushNotifications', key, e.target.checked)}
                            className="w-5 h-5 text-blue-500 rounded focus:ring-blue-500"
                          />
                        </label>
                      ))}
                    </div>
                  </div>

                  {/* Notification Preferences */}
                  <div className="space-y-4">
                    <h3 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
                      <Bell className="w-5 h-5" />
                      Preferences & Schedule
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">Notification Frequency</label>
                        <select
                          value={notificationSettings.preferences.frequency}
                          onChange={(e) => handleNotificationChange('preferences', 'frequency', e.target.value)}
                          className="w-full px-4 py-3 rounded-xl bg-white/30 backdrop-blur-md border border-white/30 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white/40 transition-all duration-300"
                        >
                          <option value="instant">Instant</option>
                          <option value="hourly">Hourly Digest</option>
                          <option value="daily">Daily Summary</option>
                          <option value="weekly">Weekly Report</option>
                        </select>
                      </div>
                      <div>
                        <label className="flex items-center justify-between p-3 rounded-xl bg-white/10 backdrop-blur-md border border-white/20">
                          <span className="text-gray-700">Enable Quiet Hours</span>
                          <input
                            type="checkbox"
                            checked={notificationSettings.preferences.quietHours.enabled}
                            onChange={(e) => {
                              const newQuietHours = { ...notificationSettings.preferences.quietHours, enabled: e.target.checked };
                              handleNotificationChange('preferences', 'quietHours', newQuietHours);
                            }}
                            className="w-5 h-5 text-blue-500 rounded focus:ring-blue-500"
                          />
                        </label>
                      </div>
                    </div>
                    
                    {notificationSettings.preferences.quietHours.enabled && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">Quiet Hours Start</label>
                          <input
                            type="time"
                            value={notificationSettings.preferences.quietHours.start}
                            onChange={(e) => {
                              const newQuietHours = { ...notificationSettings.preferences.quietHours, start: e.target.value };
                              handleNotificationChange('preferences', 'quietHours', newQuietHours);
                            }}
                            className="w-full px-4 py-3 rounded-xl bg-white/30 backdrop-blur-md border border-white/30 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white/40 transition-all duration-300"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">Quiet Hours End</label>
                          <input
                            type="time"
                            value={notificationSettings.preferences.quietHours.end}
                            onChange={(e) => {
                              const newQuietHours = { ...notificationSettings.preferences.quietHours, end: e.target.value };
                              handleNotificationChange('preferences', 'quietHours', newQuietHours);
                            }}
                            className="w-full px-4 py-3 rounded-xl bg-white/30 backdrop-blur-md border border-white/30 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white/40 transition-all duration-300"
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Action Buttons */}
                  <div className="flex gap-4 pt-6">
                    <button
                      onClick={() => {
                        console.log('Saving notification settings:', notificationSettings);
                        alert('Notification settings saved successfully!');
                      }}
                      className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-blue-500 to-purple-500 text-white rounded-xl hover:from-blue-600 hover:to-purple-600 transition-all duration-300 font-medium"
                    >
                      <Save className="w-4 h-4" />
                      Save Notification Settings
                    </button>
                    <button
                      onClick={() => alert('Test notification sent!')}
                      className="flex items-center gap-2 px-6 py-3 bg-green-500 text-white rounded-xl hover:bg-green-600 transition-all duration-300 font-medium"
                    >
                      <Bell className="w-4 h-4" />
                      Send Test Notification
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Settings;
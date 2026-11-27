import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '../components/ui/tooltip';
import {
  BarChart3,
  TrendingUp,
  Clock,
  CheckCircle,
  AlertCircle,
  DollarSign,
  Users,
  Package,
  RefreshCw,
  Download,
  Calendar,
  Zap,
  Shield,
  Database,
  Activity,
  FileText,
  Cpu,
  Globe,
  Timer,
  TrendingDown,
  ArrowRight,
  PlayCircle,
  Settings,
  BookOpen,
  User
} from 'lucide-react';
import { useWorkflow } from '../context/WorkflowContext';
import { useNotifications } from '../context/NotificationContext';
import { toast } from 'sonner';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

export default function Dashboard() {
  const { getAllStepData, getWorkflowProgress } = useWorkflow();
  const { notifications, addNotification } = useNotifications();
  const { user } = useAuth();
  const { t } = useLanguage();
  const location = useLocation();
  const navigate = useNavigate();
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Fetch real data from APIs
  const [dashboardData, setDashboardData] = useState({
    documents: [],
    products: [],
    compliance: null,
    apiTests: [],
    onboardingProgress: []
  });

  const fetchDashboardData = async () => {
    try {
      const userId = user?.id || 'anonymous';
      const headers = { 'x-user-id': userId };

      const [documentsRes, productsRes, productsAltRes, complianceRes, apiTestsRes] = await Promise.all([
        fetch('/api/documents', { headers }),
        fetch('/api/products', { headers }),
        fetch('/api/product-catalog', { headers }),
        fetch('/api/compliance/latest', { headers }),
        fetch('/api/ondc/logs', { headers })
      ]);

      const documentsData = documentsRes.ok ? await documentsRes.json() : [];
      const documents = Array.isArray(documentsData) ? documentsData : (documentsData.documents || []);

      const productsData = productsRes.ok ? await productsRes.json() : null;
      const productsAltData = productsAltRes.ok ? await productsAltRes.json() : null;
      const products = Array.isArray(productsData) ? productsData
        : Array.isArray(productsData?.products) ? productsData.products
        : Array.isArray(productsAltData) ? productsAltData
        : Array.isArray(productsAltData?.products) ? productsAltData.products
        : [];

      const compliance = complianceRes.ok ? await complianceRes.json() : null;
      const apiTestsData = apiTestsRes.ok ? await apiTestsRes.json() : { logs: [] };
      const apiTests = Array.isArray(apiTestsData) ? apiTestsData : (apiTestsData.logs || []);

      // Compute live onboarding progress
      const hasDocuments = documents.length > 0;
      const hasProducts = products.length > 0;
      const hasCompliance = compliance && compliance.overallScore > 0;
      const hasApiTests = apiTests.length > 0;
      const completedSteps = [hasDocuments, hasProducts, hasCompliance, hasApiTests].filter(Boolean).length;
      const liveProgress = Math.round((completedSteps / 7) * 100);

      setDashboardData({
        documents,
        products,
        compliance,
        apiTests,
        onboardingProgress: []
      });
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, [user]);

  const workflowData = getAllStepData();
  const overallProgress = getWorkflowProgress();

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await fetchDashboardData();
    setIsRefreshing(false);
    toast.success('Dashboard data refreshed');
  };

  const exportReport = () => {
    const report = {
      timestamp: new Date().toISOString(),
      user: user?.firstName || 'User',
      metrics: {
        documentsProcessed: dashboardData.documents.length,
        productsGenerated: dashboardData.products.length,
        complianceScore: dashboardData.compliance?.overallScore || 0,
        apiTestsPassed: dashboardData.apiTests.filter((t: any) => t.status === 'success').length
      },
      dashboardData,
      overallProgress: Math.round(overallProgress)
    };

    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dashboard-report-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    toast.success('Dashboard report exported');
  };

  // Quick actions
  const quickActions = [
    {
      title: 'Upload Documents',
      description: 'Process business documents with AI OCR',
      icon: <FileText className="h-8 w-8" />,
      action: () => navigate('/business-documents')
    },
    {
      title: 'Generate Catalog',
      description: 'Create ONDC-compliant product listings',
      icon: <Package className="h-8 w-8" />,
      action: () => navigate('/product-catalog')
    },
    {
      title: 'Check Compliance',
      description: 'Validate ONDC requirements',
      icon: <Shield className="h-8 w-8" />,
      action: () => navigate('/compliance-check')
    },
    {
      title: 'Generate BPP Configs',
      description: 'Create seller app configurations',
      icon: <Settings className="h-8 w-8" />,
      action: () => navigate('/bpp-config')
    },
    {
      title: 'Test APIs',
      description: 'Test ONDC sandbox endpoints',
      icon: <Zap className="h-8 w-8" />,
      action: () => navigate('/api-testing')
    }
  ];

  // Recent activity
  const recentActivity = [
    ...dashboardData.documents.slice(-2).map((doc: any) => ({
      action: t('dashboard.activityDocProcessed'),
      description: `${doc.type} ${t('dashboard.activityDocProcessed')}`,
      timestamp: new Date(doc.created_at).toLocaleString(),
      status: 'success',
      icon: <FileText className="h-4 w-4" />
    })),
    ...dashboardData.products.slice(-2).map((product: any) => ({
      action: t('dashboard.activityProductGenerated'),
      description: `${product.name} ${t('dashboard.activityProductGenerated')}`,
      timestamp: new Date(product.created_at).toLocaleString(),
      status: 'success',
      icon: <Package className="h-4 w-4" />
    })),
    ...(dashboardData.compliance ? [{
      action: t('dashboard.activityComplianceChecked'),
      description: `${t('dashboard.complianceScore')}: ${dashboardData.compliance.overallScore}%`,
      timestamp: new Date().toLocaleString(),
      status: 'success',
      icon: <Shield className="h-4 w-4" />
    }] : []),
    ...dashboardData.apiTests.slice(-2).map((test: any) => ({
      action: t('dashboard.activityApiTested'),
      description: `${test.endpoint} - ${test.status}`,
      timestamp: new Date(test.created_at).toLocaleString(),
      status: test.status === 'success' ? 'success' : 'error',
      icon: <Zap className="h-4 w-4" />
    }))
  ].slice(-5);

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex">
      {/* Sidebar */}
      <div className="w-64 bg-purple-100 dark:bg-purple-900/30 border-r border-purple-200 dark:border-purple-700">
        <div className="p-6">
          <div className="flex items-center gap-3 mb-8">
            <div className="p-2 bg-blue-600 rounded-lg">
              <BarChart3 className="h-6 w-6 text-white" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900 dark:text-white">{t('dashboard.title')}</h2>
              <p className="text-sm text-gray-500 dark:text-gray-400">{t('dashboard.platform')}</p>
            </div>
          </div>

          {/* Navigation */}
          <nav className="space-y-1">
            <div className="px-3 py-2 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
              {t('dashboard.tools')}
            </div>
            <button
              onClick={() => navigate('/business-documents')}
              className="w-full flex items-center gap-3 px-3 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
            >
              <FileText className="h-5 w-5" />
              {t('nav.businessDoc')}
            </button>
            <button
              onClick={() => navigate('/product-catalog')}
              className="w-full flex items-center gap-3 px-3 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
            >
              <Package className="h-5 w-5" />
              {t('nav.generateCatalog')}
            </button>
            <button
              onClick={() => navigate('/compliance-check')}
              className="w-full flex items-center gap-3 px-3 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
            >
              <Shield className="h-5 w-5" />
              {t('nav.runCompliance')}
            </button>
            <button
              onClick={() => navigate('/bpp-config')}
              className="w-full flex items-center gap-3 px-3 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
            >
              <Settings className="h-5 w-5" />
              {t('quickActions.bpp.title')}
            </button>
            <button
              onClick={() => navigate('/api-testing')}
              className="w-full flex items-center gap-3 px-3 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
            >
              <Zap className="h-5 w-5" />
              {t('nav.testApi')}
            </button>
            <button
              onClick={() => navigate('/guided-setup')}
              className="w-full flex items-center gap-3 px-3 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
            >
              <BookOpen className="h-5 w-5" />
              {t('nav.guidedSetup')}
            </button>

            <div className="px-3 py-2 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mt-3">
              {t('nav.analytics')}
            </div>
            <button
              onClick={() => navigate('/analytics')}
              className="w-full flex items-center gap-3 px-3 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
            >
              <TrendingUp className="h-5 w-5" />
              {t('nav.analytics')}
            </button>

            <div className="px-3 py-2 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mt-3">
              {t('nav.settings')}
            </div>
            <button
              onClick={() => navigate('/settings')}
              className="w-full flex items-center gap-3 px-3 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
            >
              <Settings className="h-5 w-5" />
              {t('nav.settings')}
            </button>
          </nav>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-auto">
        <div className="p-8">
          {/* Header */}
          <div className="mb-8">
            <div className="relative bg-[#1a103d] dark:bg-[#0f0a21] rounded-2xl p-8 text-white border border-purple-800/30 shadow-[0_20px_50px_rgba(45,10,100,0.3)] overflow-hidden backdrop-blur-xl transform hover:scale-[1.01] transition-all duration-300">
              {/* Floating decorative elements */}
              <div className="absolute top-6 right-8 w-24 h-24 bg-purple-500/10 rounded-full blur-2xl animate-pulse"></div>
              <div className="absolute bottom-8 left-12 w-32 h-32 bg-indigo-500/10 rounded-full blur-3xl animate-pulse delay-1000"></div>
              <div className="absolute top-1/2 right-1/4 w-16 h-16 bg-blue-500/10 rounded-full blur-xl animate-bounce"></div>

              {/* Curved Lines Design */}
              <div className="absolute inset-0 opacity-15">
                <svg className="w-full h-full" viewBox="0 0 1200 300" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M50 150 Q300 100 600 150 T1150 150" stroke="#a855f7" strokeWidth="3" fill="none" />
                  <path d="M80 180 Q330 130 630 180 T1180 180" stroke="#c084fc" strokeWidth="2" fill="none" className="opacity-60" />
                </svg>
              </div>

              {/* Glass shine */}
              <div className="absolute inset-0 bg-gradient-to-tr from-white/5 to-transparent pointer-events-none"></div>

              <div className="relative flex items-center gap-6">
                <div className="relative group flex-shrink-0">
                  <div className="w-16 h-16 md:w-20 md:h-20 bg-gradient-to-br from-purple-500/30 to-indigo-600/30 rounded-full flex items-center justify-center backdrop-blur-xl border border-white/20 shadow-2xl overflow-hidden">
                    <span className="text-3xl md:text-4xl font-semibold text-white drop-shadow-2xl">
                      {(user?.firstName || 'U')[0].toUpperCase()}
                    </span>
                    <div className="absolute inset-0 bg-gradient-to-tr from-white/20 to-transparent"></div>
                  </div>
                  <div className="absolute -inset-1 bg-purple-500/20 rounded-full blur-lg group-hover:bg-purple-500/35 transition-all duration-500"></div>
                </div>

                <div className="flex-1 min-w-0 space-y-2">
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1.5 px-2.5 py-1 bg-green-500/20 rounded-full border border-green-400/30 w-fit">
                      <div className="w-1.5 h-1.5 bg-green-400 rounded-full animate-pulse"></div>
                      <span className="text-xs font-medium text-green-300 uppercase tracking-wider">{t('dashboard.welcomeBack')}</span>
                    </div>
                  </div>

                  <h1 className="text-2xl md:text-3xl font-semibold text-white tracking-tight truncate">
                    {user?.firstName ? `Hello, ${user.firstName}` : 'Your Dashboard'}
                  </h1>

                  <div className="flex items-center gap-2 px-3 py-1.5 bg-white/5 rounded-lg border border-white/10 w-fit">
                    <Activity className="w-3.5 h-3.5 text-purple-300 flex-shrink-0" />
                    <span className="text-xs font-normal text-purple-100/80">{t('dashboard.subtitle')}</span>
                  </div>
                </div>

                <div className="hidden md:flex items-center gap-6 flex-shrink-0 text-center">
                  <div>
                    <div className="text-2xl font-semibold text-white">{dashboardData.documents.length}</div>
                    <div className="text-xs text-purple-300/80 mt-0.5">Documents</div>
                  </div>
                  <div className="w-px h-10 bg-white/15"></div>
                  <div>
                    <div className="text-2xl font-semibold text-white">{dashboardData.products.length}</div>
                    <div className="text-xs text-purple-300/80 mt-0.5">Products</div>
                  </div>
                  <div className="w-px h-10 bg-white/15"></div>
                  <div>
                    <div className="text-2xl font-semibold text-white">{dashboardData.compliance?.overallScore || 0}%</div>
                    <div className="text-xs text-purple-300/80 mt-0.5">Compliance</div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Key Metrics */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            <Card className="border border-gray-200 dark:border-gray-700">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-2xl font-bold text-gray-900 dark:text-white">{dashboardData.documents.length}</p>
                    <p className="text-sm text-gray-600 dark:text-gray-400">{t('dashboard.docsProcessed')}</p>
                  </div>
                  <div className="w-12 h-12 bg-blue-100 dark:bg-blue-900/20 rounded-lg flex items-center justify-center">
                    <FileText className="h-6 w-6 text-blue-600" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="border border-gray-200 dark:border-gray-700">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-2xl font-bold text-gray-900 dark:text-white">{dashboardData.products.length}</p>
                    <p className="text-sm text-gray-600 dark:text-gray-400">{t('dashboard.productsGenerated')}</p>
                  </div>
                  <div className="w-12 h-12 bg-green-100 dark:bg-green-900/20 rounded-lg flex items-center justify-center">
                    <Package className="h-6 w-6 text-green-600" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="border border-gray-200 dark:border-gray-700">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-2xl font-bold text-gray-900 dark:text-white">{dashboardData.compliance?.overallScore || 0}%</p>
                    <p className="text-sm text-gray-600 dark:text-gray-400">{t('dashboard.complianceScore')}</p>
                  </div>
                  <div className="w-12 h-12 bg-purple-100 dark:bg-purple-900/20 rounded-lg flex items-center justify-center">
                    <Shield className="h-6 w-6 text-purple-600" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="border border-gray-200 dark:border-gray-700">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-2xl font-bold text-gray-900 dark:text-white">{dashboardData.apiTests.filter((t: any) => t.status === 'success').length}</p>
                    <p className="text-sm text-gray-600 dark:text-gray-400">{t('dashboard.apiTestsPassed')}</p>
                  </div>
                  <div className="w-12 h-12 bg-orange-100 dark:bg-orange-900/20 rounded-lg flex items-center justify-center">
                    <Zap className="h-6 w-6 text-orange-600" />
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Progress & Activity */}
          <div className="grid lg:grid-cols-3 gap-6">
            {/* Progress Overview */}
            <div className="lg:col-span-2">
              <Card className="border border-gray-200 dark:border-gray-700 shadow-lg">
                <CardHeader className="pb-4">
                  <CardTitle className="flex items-center gap-3 text-xl">
                    <div className="p-2 bg-blue-600 rounded-lg">
                      <BarChart3 className="h-5 w-5 text-white" />
                    </div>
                    {t('dashboard.progressOverview')}
                  </CardTitle>
                  <CardDescription className="text-base">{t('dashboard.progressSubtitle')}</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-6">
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      <div className="text-center p-4 bg-white/50 dark:bg-gray-800/40 rounded-xl border border-gray-100 dark:border-gray-700 shadow-sm transition-all hover:shadow-md hover:scale-[1.02]">
                        <div className="w-10 h-10 bg-blue-100 dark:bg-blue-900/30 rounded-lg flex items-center justify-center mx-auto mb-3">
                          <FileText className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                        </div>
                        <p className="text-2xl font-semibold text-gray-900 dark:text-white">{dashboardData.documents.length}</p>
                        <p className="text-[11px] text-gray-500 dark:text-gray-400 uppercase tracking-wider">{t('business.documents')}</p>
                      </div>
                      <div className="text-center p-4 bg-white/50 dark:bg-gray-800/40 rounded-xl border border-gray-100 dark:border-gray-700 shadow-sm transition-all hover:shadow-md hover:scale-[1.02]">
                        <div className="w-10 h-10 bg-green-100 dark:bg-green-900/30 rounded-lg flex items-center justify-center mx-auto mb-3">
                          <Package className="h-5 w-5 text-green-600 dark:text-green-400" />
                        </div>
                        <p className="text-2xl font-semibold text-gray-900 dark:text-white">{dashboardData.products.length}</p>
                        <p className="text-[11px] text-gray-500 dark:text-gray-400 uppercase tracking-wider">{t('product.catalog')}</p>
                      </div>
                      <div className="text-center p-4 bg-white/50 dark:bg-gray-800/40 rounded-xl border border-gray-100 dark:border-gray-700 shadow-sm transition-all hover:shadow-md hover:scale-[1.02]">
                        <div className="w-10 h-10 bg-purple-100 dark:bg-purple-900/30 rounded-lg flex items-center justify-center mx-auto mb-3">
                          <Shield className="h-5 w-5 text-purple-600 dark:text-purple-400" />
                        </div>
                        <p className="text-2xl font-semibold text-gray-900 dark:text-white">{dashboardData.compliance?.overallScore || 0}%</p>
                        <p className="text-[11px] text-gray-500 dark:text-gray-400 uppercase tracking-wider">{t('compliance.check')}</p>
                      </div>
                      <div className="text-center p-4 bg-white/50 dark:bg-gray-800/40 rounded-xl border border-gray-100 dark:border-gray-700 shadow-sm transition-all hover:shadow-md hover:scale-[1.02]">
                        <div className="w-10 h-10 bg-orange-100 dark:bg-orange-900/30 rounded-lg flex items-center justify-center mx-auto mb-3">
                          <Zap className="h-5 w-5 text-orange-600 dark:text-orange-400" />
                        </div>
                        <p className="text-2xl font-semibold text-gray-900 dark:text-white">{dashboardData.apiTests.filter((t: any) => t.status === 'success').length}</p>
                        <p className="text-[11px] text-gray-500 dark:text-gray-400 uppercase tracking-wider">{t('api.testing')}</p>
                      </div>
                    </div>

                    {/* Progress Bar */}
                    <div className="space-y-2">
                      <div className="flex justify-between text-sm">
                        <span className="font-medium text-gray-700 dark:text-gray-300">{t('dashboard.overallProgress')}</span>
                        <span className="font-black text-blue-600 dark:text-blue-400">{Math.round(overallProgress)}%</span>
                      </div>
                      <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-3">
                        <div
                          className="bg-blue-600 dark:bg-blue-500 h-3 rounded-full transition-all duration-500 shadow-[0_0_10px_rgba(37,99,235,0.3)]"
                          style={{ width: `${overallProgress}%` }}
                        ></div>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Recent Activity */}
            <div>
              <Card className="border border-gray-200 dark:border-gray-700 shadow-lg">
                <CardHeader className="pb-4">
                  <CardTitle className="flex items-center gap-3 text-xl">
                    <div className="p-2 bg-green-600 rounded-lg">
                      <Activity className="h-5 w-5 text-white" />
                    </div>
                    {t('dashboard.recentActivity')}
                  </CardTitle>
                  <CardDescription className="text-base">{t('dashboard.activitySubtitle')}</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {recentActivity.length > 0 ? (
                      recentActivity.map((activity: any, index: number) => (
                        <div key={index} className="flex items-start gap-3 p-4 bg-white/50 dark:bg-gray-800/50 rounded-xl border border-gray-200/50 dark:border-gray-700/50 hover:shadow-md transition-all duration-200">
                          <div className={`w-3 h-3 rounded-full mt-2 ${activity.status === 'success' ? 'bg-green-500' :
                            activity.status === 'error' ? 'bg-red-500' : 'bg-blue-500'
                            }`}></div>
                          <div className="flex-1">
                            <p className="text-sm font-semibold text-gray-900 dark:text-white">{activity.action}</p>
                            <p className="text-xs text-gray-600 dark:text-gray-400 mt-1">{activity.description}</p>
                            <p className="text-xs text-gray-500 dark:text-gray-500 mt-2">{activity.timestamp}</p>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="text-center py-8 text-gray-500">
                        <div className="p-3 bg-gray-100 dark:bg-gray-700 rounded-full inline-block mb-4">
                          <Activity className="h-8 w-8 opacity-50" />
                        </div>
                        <p className="font-medium">{t('dashboard.noActivity')}</p>
                        <p className="text-sm mt-1">{t('dashboard.noActivityDesc')}</p>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row gap-4 mt-8 justify-center">
            <Button
              onClick={handleRefresh}
              disabled={isRefreshing}
              variant="outline"
              className="min-w-[160px] border-2 border-blue-300 text-blue-700 hover:bg-blue-50 dark:border-blue-600 dark:text-blue-400 dark:hover:bg-blue-900/20 shadow-lg hover:shadow-xl transform hover:-translate-y-0.5 transition-all duration-300"
            >
              <RefreshCw className={`h-4 w-4 mr-2 ${isRefreshing ? 'animate-spin' : ''}`} />
              {isRefreshing ? t('dashboard.refreshing') : t('dashboard.refreshData')}
            </Button>
            <Button
              onClick={exportReport}
              className="min-w-[160px] bg-purple-600 hover:bg-purple-700 text-white shadow-lg hover:shadow-xl transition-all duration-300"
            >
              <Download className="h-4 w-4 mr-2" />
              {t('dashboard.exportReport')}
            </Button>

          </div>
        </div>
      </div>
    </div>
  );
}
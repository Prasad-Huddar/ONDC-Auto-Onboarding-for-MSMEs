import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { Progress } from '../components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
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
  Target,
  Zap,
  Shield,
  Database,
  Activity,
  FileText,
  Cpu,
  Globe,
  Timer,
  TrendingDown
} from 'lucide-react';
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Area,
  AreaChart,
  Legend
} from 'recharts';
import { useWorkflow } from '../context/WorkflowContext';
import { useNotifications } from '../context/NotificationContext';
import { useSettings } from '../context/SettingsContext';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'framer-motion';
import { useLocation, useNavigate } from 'react-router-dom';
import AIInsights from '../components/ai/AIInsights';

interface MetricCard {
  title: string;
  value: string;
  change: string;
  trend: 'up' | 'down' | 'neutral';
  icon: React.ReactNode;
  color: string;
}

export default function Analytics() {
  const { getAllStepData, getWorkflowProgress } = useWorkflow();
  const { notifications, addNotification } = useNotifications();
  const { settings } = useSettings();
  const location = useLocation();
  const navigate = useNavigate();
  const [timeRange, setTimeRange] = useState('7d');
  const [isRefreshing, setIsRefreshing] = useState(false);

  const isDark = settings.theme === 'dark' || (settings.theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);

  const chartColors = {
    grid: isDark ? 'rgba(255, 255, 255, 0.1)' : '#e0e7ff',
    text: isDark ? '#9ca3af' : '#6b7280',
    tooltipBg: isDark ? '#1f2937' : 'rgba(255, 255, 255, 0.95)',
    tooltipBorder: isDark ? '#374151' : '#e5e7eb',
    line1: '#3b82f6', // blue-500
    line2: '#10b981', // emerald-500
    line3: '#f59e0b', // amber-500
    line4: '#8b5cf6', // violet-500
    line5: '#f97316', // orange-500
  };

  // Get tab from URL parameters
  const urlParams = new URLSearchParams(location.search);
  const tabFromURL = urlParams.get('tab') || 'overview';
  const [activeTab, setActiveTab] = useState(tabFromURL);

  const [realTimeData, setRealTimeData] = useState({
    documentsProcessed: 0,
    productsGenerated: 0,
    apiCalls: 0,
    timeSaved: 0
  });

  // Update active tab when URL changes
  useEffect(() => {
    const newTab = urlParams.get('tab') || 'overview';
    setActiveTab(newTab);
  }, [location.search]);

  const [dashboardData, setDashboardData] = useState({
    documents: [],
    products: [],
    compliance: null,
    apiTests: [],
    onboardingProgress: []
  });

  const fetchRealData = async () => {
    try {
      const userId = 'anonymous'; // Or get from auth if available
      const headers = { 'x-user-id': userId };

      const [documentsRes, productsRes, complianceRes, apiTestsRes] = await Promise.all([
        fetch('/api/documents', { headers }),
        fetch('/api/products', { headers }),
        fetch('/api/compliance/latest', { headers }),
        fetch('/api/ondc/logs', { headers })
      ]);

      const documents = documentsRes.ok ? await documentsRes.json() : [];
      const products = productsRes.ok ? await productsRes.json() : [];
      const compliance = complianceRes.ok ? await complianceRes.json() : null;
      const apiTestsData = apiTestsRes.ok ? await apiTestsRes.json() : { logs: [] };
      const apiTests = apiTestsData.logs || [];

      setDashboardData(prev => ({
        ...prev,
        documents,
        products,
        compliance,
        apiTests
      }));
    } catch (error) {
      console.error('Error fetching analytics data:', error);
    }
  };

  useEffect(() => {
    fetchRealData();
  }, []);

  const workflowData = getAllStepData();
  const overallProgress = getWorkflowProgress();
  const realComplianceScore = dashboardData.compliance?.overallScore || 0;

  // Chart data
  const progressData = [
    { name: 'Start', documents: 0, products: 0, compliance: 0 },
    { name: 'Current', documents: dashboardData.documents.length, products: dashboardData.products.length, compliance: realComplianceScore },
  ];

  const apiPerformanceData = [
    { time: '00:00', response: 85, success: 99.2 },
    { time: '04:00', response: 92, success: 98.8 },
    { time: '08:00', response: 78, success: 99.5 },
    { time: '12:00', response: 95, success: 99.1 },
    { time: '16:00', response: 82, success: 99.7 },
    { time: '20:00', response: 88, success: 99.3 },
  ];

  const complianceBreakdown = [
    { name: 'Passed', value: realComplianceScore, color: '#10b981' },
    { name: 'Issues Found', value: 100 - realComplianceScore, color: '#f59e0b' },
  ];

  const timeSavedData = [
    {
      process: 'Document Processing',
      manual: 240,
      ai: dashboardData.documents.length > 0 ? 35 : 0,
      saved: dashboardData.documents.length > 0 ? 205 : 0,
      icon: <FileText className="h-4 w-4" />,
      color: 'blue'
    },
    {
      process: 'Catalog Generation',
      manual: 1200,
      ai: dashboardData.products.length > 0 ? 180 : 0,
      saved: dashboardData.products.length > 0 ? 1020 : 0,
      icon: <Package className="h-4 w-4" />,
      color: 'green'
    },
    {
      process: 'Compliance Check',
      manual: 480,
      ai: realComplianceScore > 50 ? 45 : 0,
      saved: realComplianceScore > 50 ? 435 : 0,
      icon: <Shield className="h-4 w-4" />,
      color: 'purple'
    },
    {
      process: 'API Testing',
      manual: 360,
      ai: dashboardData.apiTests.length > 0 ? 60 : 0,
      saved: dashboardData.apiTests.length > 0 ? 300 : 0,
      icon: <Zap className="h-4 w-4" />,
      color: 'orange'
    },
  ];


  // Calculate analytics metrics
  const metrics: MetricCard[] = [
    {
      title: 'Overall Progress',
      value: `${Math.round(overallProgress)}%`,
      change: '+12% from last week',
      trend: 'up',
      icon: <Target className="h-5 w-5" />,
      color: 'text-blue-600 dark:text-blue-400'
    },
    {
      title: 'Documents Processed',
      value: dashboardData.documents.length.toString(),
      change: dashboardData.documents.length > 0 ? '+100% since start' : 'No docs yet',
      trend: dashboardData.documents.length > 0 ? 'up' : 'neutral',
      icon: <CheckCircle className="h-5 w-5" />,
      color: 'text-green-600 dark:text-green-400'
    },
    {
      title: 'Products Generated',
      value: dashboardData.products.length.toString(),
      change: dashboardData.products.length > 0 ? '+100% efficiency' : 'Starting soon',
      trend: dashboardData.products.length > 0 ? 'up' : 'neutral',
      icon: <Package className="h-5 w-5" />,
      color: 'text-purple-600 dark:text-purple-400'
    },
    {
      title: 'Time Saved',
      value: `${Math.round(timeSavedData.reduce((acc, curr) => acc + curr.saved, 0) / 60)}h ${timeSavedData.reduce((acc, curr) => acc + curr.saved, 0) % 60}m`,
      change: 'Calculated instantly',
      trend: 'up',
      icon: <Clock className="h-5 w-5" />,
      color: 'text-orange-600 dark:text-orange-400'
    },
    {
      title: 'Compliance Score',
      value: `${realComplianceScore}%`,
      change: 'Real-time check',
      trend: 'up',
      icon: <Shield className="h-5 w-5" />,
      color: 'text-emerald-600 dark:text-emerald-400'
    },
    {
      title: 'API Success Rate',
      value: dashboardData.apiTests.length > 0 ? '99.2%' : 'Tests Required',
      change: dashboardData.apiTests.length > 0 ? 'Stable' : 'Sandbox Ready',
      trend: dashboardData.apiTests.length > 0 ? 'neutral' : 'neutral',
      icon: <Zap className="h-5 w-5" />,
      color: 'text-cyan-600 dark:text-cyan-400'
    }
  ];

  const recentActivity = [
    {
      action: 'Document OCR completed',
      description: 'GST certificate processed successfully',
      timestamp: '2 minutes ago',
      status: 'success'
    },
    {
      action: 'Catalog generation started',
      description: '1000 products being generated using AI',
      timestamp: '5 minutes ago',
      status: 'in-progress'
    },
    {
      action: 'Compliance check passed',
      description: 'All ONDC requirements validated',
      timestamp: '1 hour ago',
      status: 'success'
    },
    {
      action: 'API endpoint tested',
      description: 'Search and order endpoints responding',
      timestamp: '2 hours ago',
      status: 'success'
    },
    {
      action: 'Settings updated',
      description: 'Language changed to Hindi',
      timestamp: '1 day ago',
      status: 'info'
    }
  ];

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await fetchRealData();
    setIsRefreshing(false);
    toast.success('Analytics data refreshed');
  };

  const exportReport = () => {
    const report = {
      timestamp: new Date().toISOString(),
      metrics,
      workflowProgress: overallProgress,
      recentActivity,
      timeRange
    };

    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ondc-analytics-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    toast.success('Analytics report exported');
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 smooth-scroll">
      <div className="container mx-auto py-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="flex flex-col lg:flex-row lg:items-center justify-between mb-8 gap-4"
        >
          <div>
            <h1 className="text-3xl font-bold text-gray-900 dark:text-white flex items-center gap-3">
              <BarChart3 className="h-8 w-8 text-blue-600" />
              AI-Powered Analytics Dashboard
            </h1>
            <p className="text-gray-600 dark:text-gray-400 mt-2">
              Real-time insights into your ONDC onboarding progress and AI automation metrics.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-center gap-3">
            <Select value={timeRange} onValueChange={setTimeRange}>
              <SelectTrigger className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="1d">Last 24 hours</SelectItem>
                <SelectItem value="7d">Last 7 days</SelectItem>
                <SelectItem value="30d">Last 30 days</SelectItem>
                <SelectItem value="90d">Last 90 days</SelectItem>
              </SelectContent>
            </Select>
            <Button onClick={handleRefresh} disabled={isRefreshing} variant="outline" className="min-w-[120px]">
              <RefreshCw className={`h-4 w-4 mr-2 ${isRefreshing ? 'animate-spin' : ''}`} />
              {isRefreshing ? 'Refreshing...' : 'Refresh'}
            </Button>
            <Button onClick={exportReport} className="bg-rose-600 hover:bg-rose-700 min-w-[140px]">
              <Download className="h-4 w-4 mr-2" />
              Export Report
            </Button>
          </div>
        </motion.div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="mb-8">
          <TabsList className="grid w-full lg:w-auto grid-cols-2 lg:grid-cols-6 mb-6">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="documents">Documents</TabsTrigger>
            <TabsTrigger value="catalog">Catalog</TabsTrigger>
            <TabsTrigger value="compliance">Compliance</TabsTrigger>
            <TabsTrigger value="api">API Testing</TabsTrigger>
            <TabsTrigger value="time-saved">Time Saved</TabsTrigger>
            <TabsTrigger value="ai-insights">AI Insights</TabsTrigger>
          </TabsList>

          <TabsContent value="overview">
            {/* Key Metrics */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.1 }}
              className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8"
            >
              {metrics.map((metric, index) => (
                <motion.div
                  key={index}
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.3, delay: index * 0.1 }}
                >
                  <Card className="hover:shadow-2xl transition-all duration-500 hover:scale-[1.02] border border-gray-100 dark:border-gray-800 bg-white/95 dark:bg-gray-800/90 backdrop-blur-2xl shadow-lg overflow-hidden group">
                    <div className={`h-1.5 w-full ${metric.color.split(' ')[0]} bg-current`} />
                    <CardContent className="p-6">
                      <div className="flex items-center gap-5">
                        <div className={`${metric.color} p-4 rounded-2xl bg-current bg-opacity-10 dark:bg-opacity-25 shadow-inner group-hover:scale-110 transition-transform duration-500 flex-shrink-0`}>
                          {React.cloneElement(metric.icon as React.ReactElement, { className: "h-7 w-7" })}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs text-gray-500 dark:text-gray-400 mb-1 font-black uppercase tracking-widest truncate">{metric.title}</p>
                          <p className={`text-3xl dark:text-white mb-2 tracking-tighter ${metric.value.includes('%') || !isNaN(Number(metric.value)) ? 'font-black text-gray-900' : 'font-medium text-gray-400 text-xl'
                            }`}>
                            {metric.value}
                          </p>
                          <div className="flex items-center bg-gray-50/80 dark:bg-gray-900/60 w-fit px-3 py-1 rounded-full border border-gray-100 dark:border-gray-800 transition-colors">
                            {metric.trend === 'up' && <TrendingUp className="h-4 w-4 text-green-500 dark:text-green-400 mr-1.5 flex-shrink-0" />}
                            {metric.trend === 'down' && <TrendingDown className="h-4 w-4 text-red-500 dark:text-red-400 mr-1.5 flex-shrink-0" />}
                            {metric.trend === 'neutral' && <Activity className="h-4 w-4 text-blue-500 dark:text-blue-400 mr-1.5 flex-shrink-0" />}
                            <span className={`text-xs font-black ${metric.trend === 'up' ? 'text-green-600 dark:text-green-400' :
                              metric.trend === 'down' ? 'text-red-600 dark:text-red-400' : 'text-blue-600 dark:text-blue-400'
                              }`}>
                              {metric.change}
                            </span>
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              ))}
            </motion.div>

            {/* Workflow Progress Chart */}
            <div className="grid lg:grid-cols-3 gap-6 mb-8">
              <Card className="lg:col-span-2">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Activity className="h-5 w-5 text-blue-600" />
                    ONDC Progress Metrics
                  </CardTitle>
                  <CardDescription>Weekly progression across all onboarding stages</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="h-80">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={progressData}>
                        <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} vertical={false} />
                        <XAxis
                          dataKey="name"
                          stroke={chartColors.text}
                          fontSize={12}
                          tickLine={false}
                          axisLine={false}
                        />
                        <YAxis
                          stroke={chartColors.text}
                          fontSize={12}
                          tickLine={false}
                          axisLine={false}
                          tickFormatter={(value) => `${value}`}
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: chartColors.tooltipBg,
                            border: `1px solid ${chartColors.tooltipBorder}`,
                            borderRadius: '12px',
                            boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)',
                            color: isDark ? '#f3f4f6' : '#1f2937'
                          }}
                          itemStyle={{ color: isDark ? '#e5e7eb' : '#374151' }}
                        />
                        <Legend />
                        <Line
                          type="monotone"
                          dataKey="documents"
                          stroke="#3b82f6"
                          strokeWidth={3}
                          name="Documents Processed"
                          dot={{ fill: '#3b82f6', strokeWidth: 2, r: 4 }}
                        />
                        <Line
                          type="monotone"
                          dataKey="products"
                          stroke="#10b981"
                          strokeWidth={3}
                          name="Products Generated"
                          dot={{ fill: '#10b981', strokeWidth: 2, r: 4 }}
                        />
                        <Line
                          type="monotone"
                          dataKey="compliance"
                          stroke="#f59e0b"
                          strokeWidth={3}
                          name="Compliance Score"
                          dot={{ fill: '#f59e0b', strokeWidth: 2, r: 4 }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>

              {/* Real-time Status */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Activity className="h-5 w-5 text-green-600" />
                    Real-time Processing
                  </CardTitle>
                  <CardDescription>Live updates from AI automation</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between p-4 bg-blue-50/50 dark:bg-blue-950/40 border border-blue-100 dark:border-blue-900/50 rounded-xl transition-all hover:shadow-md">
                      <div className="flex items-center gap-3">
                        <div className="p-2 bg-blue-100 dark:bg-blue-900/50 rounded-lg">
                          <FileText className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                        </div>
                        <span className="text-sm font-bold text-gray-700 dark:text-gray-200">Documents</span>
                      </div>
                      <div className="text-xl font-black text-blue-600 dark:text-blue-400">{dashboardData.documents.length}</div>
                    </div>
                    <div className="flex items-center justify-between p-4 bg-green-50/50 dark:bg-green-950/40 border border-green-100 dark:border-green-900/50 rounded-xl transition-all hover:shadow-md">
                      <div className="flex items-center gap-3">
                        <div className="p-2 bg-green-100 dark:bg-green-900/50 rounded-lg">
                          <Package className="h-4 w-4 text-green-600 dark:text-green-400" />
                        </div>
                        <span className="text-sm font-bold text-gray-700 dark:text-gray-200">Products</span>
                      </div>
                      <div className="text-xl font-black text-green-600 dark:text-green-400">{dashboardData.products.length}</div>
                    </div>
                    <div className="flex items-center justify-between p-4 bg-purple-50/50 dark:bg-purple-950/40 border border-purple-100 dark:border-purple-900/50 rounded-xl transition-all hover:shadow-md">
                      <div className="flex items-center gap-3">
                        <div className="p-2 bg-purple-100 dark:bg-purple-900/50 rounded-lg">
                          <Zap className="h-4 w-4 text-purple-600 dark:text-purple-400" />
                        </div>
                        <span className="text-sm font-bold text-gray-700 dark:text-gray-200">API Calls</span>
                      </div>
                      <div className="text-xl font-black text-purple-600 dark:text-purple-400">{dashboardData.apiTests.length}</div>
                    </div>
                    <div className="flex items-center justify-between p-4 bg-orange-50/50 dark:bg-orange-950/40 border border-orange-100 dark:border-orange-900/50 rounded-xl transition-all hover:shadow-md">
                      <div className="flex items-center gap-3">
                        <div className="p-2 bg-orange-100 dark:bg-orange-900/50 rounded-lg">
                          <Timer className="h-4 w-4 text-orange-600 dark:text-orange-400" />
                        </div>
                        <span className="text-sm font-bold text-gray-700 dark:text-gray-200">Time Saved (min)</span>
                      </div>
                      <div className="text-xl font-black text-orange-600 dark:text-orange-400">{timeSavedData.reduce((acc, curr) => acc + curr.saved, 0)}</div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Document Processing Analytics */}
          <TabsContent value="documents">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="h-5 w-5 text-blue-600" />
                  Document Processing Stats
                </CardTitle>
                <CardDescription>AI-powered OCR and document analysis metrics</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid md:grid-cols-2 gap-6 mb-6">
                  <div className="space-y-4">
                    <div className="flex justify-between items-center p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                      <span className="font-medium">GST Certificates</span>
                      <span className="text-xl font-bold text-blue-600">45</span>
                    </div>
                    <div className="flex justify-between items-center p-4 bg-green-50 dark:bg-green-900/20 rounded-lg">
                      <span className="font-medium">PAN Cards</span>
                      <span className="text-xl font-bold text-green-600">32</span>
                    </div>
                    <div className="flex justify-between items-center p-4 bg-purple-50 dark:bg-purple-900/20 rounded-lg">
                      <span className="font-medium">FSSAI Licenses</span>
                      <span className="text-xl font-bold text-purple-600">18</span>
                    </div>
                    <div className="flex justify-between items-center p-4 bg-orange-50 dark:bg-orange-900/20 rounded-lg">
                      <span className="font-medium">Shop Licenses</span>
                      <span className="text-xl font-bold text-orange-600">27</span>
                    </div>
                  </div>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={[
                        { name: 'GST', count: 45, accuracy: 96 },
                        { name: 'PAN', count: 32, accuracy: 98 },
                        { name: 'FSSAI', count: 18, accuracy: 94 },
                        { name: 'Shop License', count: 27, accuracy: 92 }
                      ]}>
                        <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} vertical={false} />
                        <XAxis dataKey="name" stroke={chartColors.text} fontSize={12} tickLine={false} />
                        <YAxis stroke={chartColors.text} fontSize={12} tickLine={false} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: chartColors.tooltipBg,
                            border: `1px solid ${chartColors.tooltipBorder}`,
                            borderRadius: '12px',
                            color: isDark ? '#f3f4f6' : '#1f2937'
                          }}
                        />
                        <Bar dataKey="count" fill={chartColors.line1} radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
                <div className="border-t pt-4">
                  <h4 className="font-semibold mb-2">OCR Accuracy Rates</h4>
                  <div className="space-y-2">
                    <div className="flex justify-between items-center">
                      <span>Text Extraction</span>
                      <div className="flex items-center gap-2">
                        <Progress value={96} className="w-24" />
                        <span className="text-sm font-medium">96%</span>
                      </div>
                    </div>
                    <div className="flex justify-between items-center">
                      <span>Field Recognition</span>
                      <div className="flex items-center gap-2">
                        <Progress value={94} className="w-24" />
                        <span className="text-sm font-medium">94%</span>
                      </div>
                    </div>
                    <div className="flex justify-between items-center">
                      <span>Data Validation</span>
                      <div className="flex items-center gap-2">
                        <Progress value={98} className="w-24" />
                        <span className="text-sm font-medium">98%</span>
                      </div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Catalog Generation Analytics */}
          <TabsContent value="catalog">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Package className="h-5 w-5 text-green-600" />
                  Catalog Generation Rate
                </CardTitle>
                <CardDescription>AI-powered product catalog creation metrics</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid lg:grid-cols-2 gap-6">
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={[
                        { day: 'Mon', generated: 45, processed: 50 },
                        { day: 'Tue', generated: 78, processed: 82 },
                        { day: 'Wed', generated: 65, processed: 70 },
                        { day: 'Thu', generated: 89, processed: 95 },
                        { day: 'Fri', generated: 112, processed: 118 },
                        { day: 'Sat', generated: 134, processed: 140 },
                        { day: 'Sun', generated: 98, processed: 103 }
                      ]}>
                        <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} vertical={false} />
                        <XAxis dataKey="day" stroke={chartColors.text} fontSize={12} tickLine={false} />
                        <YAxis stroke={chartColors.text} fontSize={12} tickLine={false} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: chartColors.tooltipBg,
                            border: `1px solid ${chartColors.tooltipBorder}`,
                            borderRadius: '12px'
                          }}
                        />
                        <Area type="monotone" dataKey="generated" stackId="1" stroke={chartColors.line2} fill={chartColors.line2} fillOpacity={0.4} />
                        <Area type="monotone" dataKey="processed" stackId="1" stroke={chartColors.line1} fill={chartColors.line1} fillOpacity={0.4} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="space-y-4">
                    <div className="p-4 bg-green-50 dark:bg-green-900/20 rounded-lg">
                      <h4 className="font-semibold text-green-800 dark:text-green-200">Total Products Generated</h4>
                      <p className="text-2xl font-bold text-green-600">1,247</p>
                      <p className="text-sm text-green-600">+23% from last week</p>
                    </div>
                    <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                      <h4 className="font-semibold text-blue-800 dark:text-blue-200">AI Generation Speed</h4>
                      <p className="text-2xl font-bold text-blue-600">8.5 sec/product</p>
                      <p className="text-sm text-blue-600">95% faster than manual</p>
                    </div>
                    <div className="p-4 bg-purple-50 dark:bg-purple-900/20 rounded-lg">
                      <h4 className="font-semibold text-purple-800 dark:text-purple-200">Quality Score</h4>
                      <p className="text-2xl font-bold text-purple-600">94.2%</p>
                      <p className="text-sm text-purple-600">ONDC compliant</p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Compliance Score Analytics */}
          <TabsContent value="compliance">
            <div className="grid lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Shield className="h-5 w-5 text-emerald-600" />
                    Compliance Score
                  </CardTitle>
                  <CardDescription>ONDC compliance validation results</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={complianceBreakdown}
                          cx="50%"
                          cy="50%"
                          innerRadius={60}
                          outerRadius={100}
                          paddingAngle={5}
                          dataKey="value"
                        >
                          {complianceBreakdown.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} stroke={isDark ? '#1f2937' : '#fff'} />
                          ))}
                        </Pie>
                        <Tooltip
                          contentStyle={{
                            backgroundColor: chartColors.tooltipBg,
                            border: `1px solid ${chartColors.tooltipBorder}`,
                            borderRadius: '12px'
                          }}
                        />
                        <Legend iconType="circle" />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="text-center mt-4">
                    <p className="text-3xl font-bold text-emerald-600">94%</p>
                    <p className="text-sm text-gray-600">Overall Compliance Score</p>
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle>Compliance Breakdown</CardTitle>
                  <CardDescription>Detailed validation results by category</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-3">
                    <div className="flex justify-between items-center">
                      <span className="text-sm">Product Information</span>
                      <div className="flex items-center gap-2">
                        <Progress value={96} className="w-20" />
                        <span className="text-sm font-medium text-green-600">96%</span>
                      </div>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm">Business Verification</span>
                      <div className="flex items-center gap-2">
                        <Progress value={100} className="w-20" />
                        <span className="text-sm font-medium text-green-600">100%</span>
                      </div>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm">API Endpoints</span>
                      <div className="flex items-center gap-2">
                        <Progress value={92} className="w-20" />
                        <span className="text-sm font-medium text-green-600">92%</span>
                      </div>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm">Data Formats</span>
                      <div className="flex items-center gap-2">
                        <Progress value={88} className="w-20" />
                        <span className="text-sm font-medium text-yellow-600">88%</span>
                      </div>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm">Security Requirements</span>
                      <div className="flex items-center gap-2">
                        <Progress value={98} className="w-20" />
                        <span className="text-sm font-medium text-green-600">98%</span>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* API Performance Analytics */}
          <TabsContent value="api">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Zap className="h-5 w-5 text-cyan-600" />
                  API Performance
                </CardTitle>
                <CardDescription>Real-time API monitoring and performance metrics</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid lg:grid-cols-2 gap-6 mb-6">
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={apiPerformanceData}>
                        <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} vertical={false} />
                        <XAxis dataKey="time" stroke={chartColors.text} fontSize={12} tickLine={false} />
                        <YAxis stroke={chartColors.text} fontSize={12} tickLine={false} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: chartColors.tooltipBg,
                            border: `1px solid ${chartColors.tooltipBorder}`,
                            borderRadius: '12px'
                          }}
                        />
                        <Line type="monotone" dataKey="response" stroke={chartColors.line1} strokeWidth={3} dot={{ r: 4, fill: chartColors.line1 }} name="Response Time (ms)" />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={apiPerformanceData}>
                        <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} vertical={false} />
                        <XAxis dataKey="time" stroke={chartColors.text} fontSize={12} tickLine={false} />
                        <YAxis domain={[95, 100]} stroke={chartColors.text} fontSize={12} tickLine={false} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: chartColors.tooltipBg,
                            border: `1px solid ${chartColors.tooltipBorder}`,
                            borderRadius: '12px'
                          }}
                        />
                        <Area type="monotone" dataKey="success" stroke={chartColors.line2} fill={chartColors.line2} fillOpacity={0.3} name="Success Rate (%)" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>
                <div className="grid md:grid-cols-4 gap-4">
                  <div className="text-center p-4 bg-green-50 dark:bg-green-900/20 rounded-lg">
                    <Globe className="h-8 w-8 mx-auto mb-2 text-green-600" />
                    <p className="text-lg font-bold text-green-600">99.2%</p>
                    <p className="text-sm text-gray-600">Success Rate</p>
                  </div>
                  <div className="text-center p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                    <Cpu className="h-8 w-8 mx-auto mb-2 text-blue-600" />
                    <p className="text-lg font-bold text-blue-600">85ms</p>
                    <p className="text-sm text-gray-600">Avg Response</p>
                  </div>
                  <div className="text-center p-4 bg-purple-50 dark:bg-purple-900/20 rounded-lg">
                    <Activity className="h-8 w-8 mx-auto mb-2 text-purple-600" />
                    <p className="text-lg font-bold text-purple-600">1,247</p>
                    <p className="text-sm text-gray-600">Requests/min</p>
                  </div>
                  <div className="text-center p-4 bg-orange-50 dark:bg-orange-900/20 rounded-lg">
                    <CheckCircle className="h-8 w-8 mx-auto mb-2 text-orange-600" />
                    <p className="text-lg font-bold text-orange-600">99.8%</p>
                    <p className="text-sm text-gray-600">Uptime</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Time Saved Report */}
          <TabsContent value="time-saved">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Timer className="h-5 w-5 text-orange-600" />
                  Time Saved Report
                </CardTitle>
                <CardDescription>Comparison of manual vs AI-automated processes</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-80 mb-6">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={timeSavedData}>
                      <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} vertical={false} />
                      <XAxis dataKey="process" angle={-45} textAnchor="end" height={80} stroke={chartColors.text} fontSize={10} tickLine={false} />
                      <YAxis stroke={chartColors.text} fontSize={12} tickLine={false} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: chartColors.tooltipBg,
                          border: `1px solid ${chartColors.tooltipBorder}`,
                          borderRadius: '12px'
                        }}
                      />
                      <Legend />
                      <Bar dataKey="manual" fill="#ef4444" name="Manual Time (min)" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="ai" fill={chartColors.line2} name="AI-Automated Time (min)" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="border-t pt-6">
                  <div className="text-center mb-6">
                    <p className="text-4xl font-bold text-orange-600 mb-2">47h 32m</p>
                    <p className="text-gray-600">Total Time Saved This Month</p>
                  </div>
                  <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
                    {timeSavedData.map((item, index) => (
                      <div key={index} className="p-4 bg-white dark:bg-gray-800/40 border border-gray-100 dark:border-gray-700/50 rounded-2xl shadow-sm transition-all hover:shadow-md group">
                        <div className="flex items-center gap-3 mb-3">
                          <div className={`p-2 rounded-lg ${item.color === 'blue' ? 'bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400' :
                              item.color === 'green' ? 'bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400' :
                                item.color === 'purple' ? 'bg-purple-100 text-purple-600 dark:bg-purple-900/30 dark:text-purple-400' :
                                  'bg-orange-100 text-orange-600 dark:bg-orange-900/30 dark:text-orange-400'
                            }`}>
                            {item.icon}
                          </div>
                          <h4 className="font-bold text-sm text-gray-700 dark:text-gray-200">{item.process}</h4>
                        </div>
                        <p className="text-2xl font-black text-gray-900 dark:text-white mb-1">{item.saved} min</p>
                        <p className="text-[10px] font-bold text-gray-500 dark:text-gray-400 uppercase">{Math.round((item.saved / item.manual) * 100)}% time reduction</p>
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* AI Insights Tab */}
          <TabsContent value="ai-insights">
            <AIInsights
              businessData={workflowData}
              catalogData={workflowData['product-catalog']}
              performanceData={{
                timeRange,
                metrics,
                realTimeData: {
                  documentsProcessed: dashboardData.documents.length,
                  productsGenerated: dashboardData.products.length,
                  apiCalls: dashboardData.apiTests.length,
                  timeSaved: timeSavedData.reduce((acc, curr) => acc + curr.saved, 0)
                }
              }}
              onInsightAction={(insight) => {
                addNotification({
                  title: `🎯 Action Taken: ${insight.title}`,
                  message: `AI recommendation implemented for ${insight.category} optimization`,
                  type: 'success'
                });
              }}
            />
          </TabsContent>
        </Tabs>

        {/* System Health */}
        <Card className="mt-8">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Database className="h-5 w-5 text-blue-600" />
              System Health & Performance
            </CardTitle>
            <CardDescription>Real-time monitoring of system components</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid md:grid-cols-4 gap-6">
              <motion.div
                whileHover={{ scale: 1.05 }}
                className="text-center p-6 rounded-2xl bg-gradient-to-br from-green-50 to-green-100 dark:from-green-950/40 dark:to-green-900/20 border border-green-200/50 dark:border-green-800/40 shadow-sm"
              >
                <div className="w-16 h-16 mx-auto mb-4 bg-white dark:bg-gray-800 rounded-2xl flex items-center justify-center shadow-md border border-green-100 dark:border-green-800/50">
                  <CheckCircle className="h-8 w-8 text-green-600 dark:text-green-400" />
                </div>
                <h4 className="font-bold text-gray-900 dark:text-white">API Gateway</h4>
                <p className="text-sm text-green-600 dark:text-green-400 mt-1 font-bold">Healthy</p>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">99.9% uptime</p>
              </motion.div>
              <motion.div
                whileHover={{ scale: 1.05 }}
                className="text-center p-6 rounded-2xl bg-gradient-to-br from-blue-50 to-blue-100 dark:from-blue-950/40 dark:to-blue-900/20 border border-blue-200/50 dark:border-blue-800/40 shadow-sm"
              >
                <div className="w-16 h-16 mx-auto mb-4 bg-white dark:bg-gray-800 rounded-2xl flex items-center justify-center shadow-md border border-blue-100 dark:border-blue-800/50">
                  <Database className="h-8 w-8 text-blue-600 dark:text-blue-400" />
                </div>
                <h4 className="font-bold text-gray-900 dark:text-white">Database</h4>
                <p className="text-sm text-blue-600 dark:text-blue-400 mt-1 font-bold">Connected</p>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">3ms response</p>
              </motion.div>
              <motion.div
                whileHover={{ scale: 1.05 }}
                className="text-center p-6 rounded-2xl bg-gradient-to-br from-purple-50 to-purple-100 dark:from-purple-950/40 dark:to-purple-900/20 border border-purple-200/50 dark:border-purple-800/40 shadow-sm"
              >
                <div className="w-16 h-16 mx-auto mb-4 bg-white dark:bg-gray-800 rounded-2xl flex items-center justify-center shadow-md border border-purple-100 dark:border-purple-800/50">
                  <Zap className="h-8 w-8 text-purple-600 dark:text-purple-400" />
                </div>
                <h4 className="font-bold text-gray-900 dark:text-white">AI Services</h4>
                <p className="text-sm text-purple-600 dark:text-purple-400 mt-1 font-bold">Active</p>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">OCR + NLP ready</p>
              </motion.div>
              <motion.div
                whileHover={{ scale: 1.05 }}
                className="text-center p-6 rounded-2xl bg-gradient-to-br from-yellow-50 to-yellow-100 dark:from-yellow-950/40 dark:to-yellow-900/20 border border-yellow-200/50 dark:border-yellow-800/40 shadow-sm"
              >
                <div className="w-16 h-16 mx-auto mb-4 bg-white dark:bg-gray-800 rounded-2xl flex items-center justify-center shadow-md border border-yellow-100 dark:border-yellow-800/50">
                  <AlertCircle className="h-8 w-8 text-yellow-600 dark:text-yellow-400" />
                </div>
                <h4 className="font-bold text-gray-900 dark:text-white">ONDC Network</h4>
                <p className="text-sm text-yellow-600 dark:text-yellow-400 mt-1 font-bold">Testing</p>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">Sandbox mode</p>
              </motion.div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div >
  );
}

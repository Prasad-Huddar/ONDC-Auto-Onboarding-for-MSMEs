import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { 
  ArrowLeft, 
  TrendingUp, 
  Users, 
  Package, 
  ShoppingCart, 
  DollarSign, 
  Activity,
  Calendar,
  Download,
  RefreshCw,
  BarChart3,
  PieChart,
  LineChart,
  Target,
  AlertTriangle,
  CheckCircle,
  Clock
} from 'lucide-react';

interface MetricData {
  title: string;
  value: string | number;
  change: string;
  trend: 'up' | 'down' | 'neutral';
  icon: React.ReactNode;
  color: string;
}

interface ChartDataPoint {
  name: string;
  value: number;
  date?: string;
}

const Analytics: React.FC = () => {
  const [timeRange, setTimeRange] = useState<'7d' | '30d' | '90d' | '1y'>('30d');
  const [isLoading, setIsLoading] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(new Date());

  // Mock data - in production, this would come from APIs
  const [metrics, setMetrics] = useState<MetricData[]>([
    {
      title: 'Total Revenue',
      value: '₹12,45,678',
      change: '+12.5%',
      trend: 'up',
      icon: <DollarSign className="w-6 h-6" />,
      color: 'bg-green-500'
    },
    {
      title: 'Active Orders',
      value: 1247,
      change: '+8.3%',
      trend: 'up',
      icon: <ShoppingCart className="w-6 h-6" />,
      color: 'bg-blue-500'
    },
    {
      title: 'Product Listings',
      value: 3542,
      change: '+15.2%',
      trend: 'up',
      icon: <Package className="w-6 h-6" />,
      color: 'bg-purple-500'
    },
    {
      title: 'Customer Base',
      value: 8965,
      change: '+23.1%',
      trend: 'up',
      icon: <Users className="w-6 h-6" />,
      color: 'bg-orange-500'
    },
    {
      title: 'API Success Rate',
      value: '99.2%',
      change: '+0.3%',
      trend: 'up',
      icon: <Activity className="w-6 h-6" />,
      color: 'bg-emerald-500'
    },
    {
      title: 'Avg Response Time',
      value: '145ms',
      change: '-12.5%',
      trend: 'up',
      icon: <Clock className="w-6 h-6" />,
      color: 'bg-cyan-500'
    }
  ]);

  const [revenueData] = useState<ChartDataPoint[]>([
    { name: 'Jan', value: 85000 },
    { name: 'Feb', value: 92000 },
    { name: 'Mar', value: 108000 },
    { name: 'Apr', value: 125000 },
    { name: 'May', value: 142000 },
    { name: 'Jun', value: 168000 }
  ]);

  const [categoryData] = useState<ChartDataPoint[]>([
    { name: 'Electronics', value: 35 },
    { name: 'Fashion', value: 28 },
    { name: 'Home & Garden', value: 18 },
    { name: 'Books', value: 12 },
    { name: 'Sports', value: 7 }
  ]);

  const [orderStatusData] = useState<ChartDataPoint[]>([
    { name: 'Completed', value: 1247 },
    { name: 'Processing', value: 324 },
    { name: 'Pending', value: 89 },
    { name: 'Cancelled', value: 45 }
  ]);

  const [complianceData] = useState({
    passed: 94,
    failed: 6,
    totalChecks: 156,
    criticalIssues: 2,
    warnings: 8
  });

  const handleRefresh = async () => {
    setIsLoading(true);
    // Simulate API call
    await new Promise(resolve => setTimeout(resolve, 2000));
    setLastUpdated(new Date());
    setIsLoading(false);
  };

  const handleExport = () => {
    // Export analytics data as CSV
    const csvData = [
      ['Metric', 'Value', 'Change', 'Trend'],
      ...metrics.map(m => [m.title, m.value.toString(), m.change, m.trend])
    ];

    const csvContent = csvData.map(row => row.join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');

    if (link.download !== undefined) {
      const url = URL.createObjectURL(blob);
      link.setAttribute('href', url);
      link.setAttribute('download', `analytics-report-${new Date().toISOString().split('T')[0]}.csv`);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  const getTrendIcon = (trend: 'up' | 'down' | 'neutral') => {
    if (trend === 'up') return <TrendingUp className="w-4 h-4 text-green-500" />;
    if (trend === 'down') return <TrendingUp className="w-4 h-4 text-red-500 rotate-180" />;
    return <TrendingUp className="w-4 h-4 text-gray-500" />;
  };

  const getChangeColor = (trend: 'up' | 'down' | 'neutral') => {
    if (trend === 'up') return 'text-green-500';
    if (trend === 'down') return 'text-red-500';
    return 'text-gray-500';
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
            ONDC Analytics Dashboard
          </h1>
        </div>

        <div className="flex items-center gap-4">
          {/* Time Range Selector */}
          <select
            value={timeRange}
            onChange={(e) => setTimeRange(e.target.value as any)}
            className="px-4 py-2 rounded-xl bg-white/20 backdrop-blur-md border border-white/30 text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
            <option value="90d">Last 90 Days</option>
            <option value="1y">Last Year</option>
          </select>

          {/* Refresh Button */}
          <button
            onClick={handleRefresh}
            disabled={isLoading}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white/20 backdrop-blur-md border border-white/30 hover:bg-white/30 transition-all duration-300 text-gray-700 disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </button>

          {/* Export Button */}
          <button
            onClick={handleExport}
            className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-blue-500 to-purple-500 text-white rounded-xl hover:from-blue-600 hover:to-purple-600 transition-all duration-300"
          >
            <Download className="w-4 h-4" />
            Export
          </button>
        </div>
      </div>

      <div className="max-w-7xl mx-auto space-y-6">
        {/* Last Updated Info */}
        <div className="flex items-center justify-between text-sm text-gray-600 mb-4">
          <span>Last updated: {lastUpdated.toLocaleString()}</span>
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-green-500" />
            <span className="text-green-500 font-medium">Live Data</span>
          </div>
        </div>

        {/* Key Metrics Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-6">
          {metrics.map((metric, index) => (
            <div key={index} className="bg-white/20 backdrop-blur-md border border-white/30 rounded-2xl p-6 hover:bg-white/30 transition-all duration-300">
              <div className="flex items-center justify-between mb-4">
                <div className={`p-3 rounded-xl ${metric.color} text-white`}>
                  {metric.icon}
                </div>
                {getTrendIcon(metric.trend)}
              </div>
              
              <div className="space-y-2">
                <p className="text-sm font-medium text-gray-600">{metric.title}</p>
                <p className="text-2xl font-bold text-gray-900">{metric.value}</p>
                <p className={`text-sm font-medium flex items-center gap-1 ${getChangeColor(metric.trend)}`}>
                  {metric.change}
                  <span className="text-gray-500">vs last period</span>
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* Charts Section */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Revenue Trend Chart */}
          <div className="bg-white/20 backdrop-blur-md border border-white/30 rounded-2xl p-6">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-bold text-gray-800 flex items-center gap-2">
                <LineChart className="w-5 h-5 text-blue-500" />
                Revenue Trend
              </h3>
              <div className="text-sm text-gray-600">Monthly Growth</div>
            </div>
            
            <div className="h-64 flex items-end justify-between gap-2">
              {revenueData.map((item, index) => (
                <div key={index} className="flex flex-col items-center flex-1">
                  <div 
                    className="w-full bg-gradient-to-t from-blue-500 to-purple-500 rounded-t-lg transition-all duration-500 hover:from-blue-600 hover:to-purple-600"
                    style={{ height: `${(item.value / Math.max(...revenueData.map(d => d.value))) * 200}px` }}
                  />
                  <span className="text-xs text-gray-600 mt-2">{item.name}</span>
                  <span className="text-xs font-medium text-gray-800">₹{(item.value / 1000).toFixed(0)}K</span>
                </div>
              ))}
            </div>
          </div>

          {/* Category Distribution */}
          <div className="bg-white/20 backdrop-blur-md border border-white/30 rounded-2xl p-6">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-bold text-gray-800 flex items-center gap-2">
                <PieChart className="w-5 h-5 text-green-500" />
                Category Distribution
              </h3>
              <div className="text-sm text-gray-600">By Revenue %</div>
            </div>
            
            <div className="space-y-4">
              {categoryData.map((item, index) => (
                <div key={index} className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div 
                      className="w-4 h-4 rounded-full"
                      style={{ backgroundColor: `hsl(${index * 60}, 70%, 50%)` }}
                    />
                    <span className="text-sm font-medium text-gray-700">{item.name}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="w-24 bg-gray-200 rounded-full h-2">
                      <div
                        className="h-2 rounded-full transition-all duration-500"
                        style={{
                          width: `${item.value * 2}%`,
                          backgroundColor: `hsl(${index * 60}, 70%, 50%)`
                        }}
                      />
                    </div>
                    <span className="text-sm font-bold text-gray-800 w-8">{item.value}%</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Order Status & Compliance */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Order Status */}
          <div className="bg-white/20 backdrop-blur-md border border-white/30 rounded-2xl p-6">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-bold text-gray-800 flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-orange-500" />
                Order Status Distribution
              </h3>
              <div className="text-sm text-gray-600">Current Status</div>
            </div>
            
            <div className="space-y-4">
              {orderStatusData.map((item, index) => (
                <div key={index} className="flex items-center justify-between p-3 rounded-xl bg-white/10 backdrop-blur-md border border-white/20">
                  <div className="flex items-center gap-3">
                    <div className={`w-3 h-3 rounded-full ${
                      item.name === 'Completed' ? 'bg-green-500' :
                      item.name === 'Processing' ? 'bg-blue-500' :
                      item.name === 'Pending' ? 'bg-yellow-500' : 'bg-red-500'
                    }`} />
                    <span className="text-sm font-medium text-gray-700">{item.name}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-lg font-bold text-gray-800">{item.value}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Compliance Dashboard */}
          <div className="bg-white/20 backdrop-blur-md border border-white/30 rounded-2xl p-6">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-bold text-gray-800 flex items-center gap-2">
                <Target className="w-5 h-5 text-purple-500" />
                Compliance Overview
              </h3>
              <div className="text-sm text-gray-600">ONDC Standards</div>
            </div>
            
            <div className="space-y-4">
              {/* Overall Score */}
              <div className="text-center p-4 rounded-xl bg-white/10 backdrop-blur-md border border-white/20">
                <div className="text-3xl font-bold text-green-500 mb-1">{complianceData.passed}%</div>
                <div className="text-sm text-gray-600">Overall Compliance Score</div>
              </div>
              
              {/* Detailed Metrics */}
              <div className="grid grid-cols-2 gap-4">
                <div className="text-center p-3 rounded-xl bg-green-50 border border-green-200">
                  <CheckCircle className="w-6 h-6 text-green-500 mx-auto mb-2" />
                  <div className="text-lg font-bold text-green-700">{complianceData.totalChecks - complianceData.criticalIssues - complianceData.warnings}</div>
                  <div className="text-xs text-green-600">Passed</div>
                </div>
                
                <div className="text-center p-3 rounded-xl bg-red-50 border border-red-200">
                  <AlertTriangle className="w-6 h-6 text-red-500 mx-auto mb-2" />
                  <div className="text-lg font-bold text-red-700">{complianceData.criticalIssues}</div>
                  <div className="text-xs text-red-600">Critical Issues</div>
                </div>
              </div>
              
              <div className="text-center p-3 rounded-xl bg-yellow-50 border border-yellow-200">
                <Clock className="w-6 h-6 text-yellow-500 mx-auto mb-2" />
                <div className="text-lg font-bold text-yellow-700">{complianceData.warnings}</div>
                <div className="text-xs text-yellow-600">Warnings</div>
              </div>
            </div>
          </div>
        </div>

        {/* Recent Activity Timeline */}
        <div className="bg-white/20 backdrop-blur-md border border-white/30 rounded-2xl p-6">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-xl font-bold text-gray-800 flex items-center gap-2">
              <Calendar className="w-5 h-5 text-indigo-500" />
              Recent Activity Timeline
            </h3>
            <Link 
              to="/api-testing"
              className="text-sm text-blue-500 hover:text-blue-700 font-medium"
            >
              View All Logs →
            </Link>
          </div>
          
          <div className="space-y-4">
            {[
              { time: '2 hours ago', event: 'New product catalog uploaded', type: 'success', details: '245 products added successfully' },
              { time: '4 hours ago', event: 'API compliance check completed', type: 'success', details: '99.2% success rate maintained' },
              { time: '6 hours ago', event: 'Order fulfillment milestone reached', type: 'info', details: '1000+ orders processed this month' },
              { time: '8 hours ago', event: 'Business document verification', type: 'warning', details: 'GST certificate needs renewal' },
              { time: '1 day ago', event: 'System performance optimization', type: 'info', details: 'Response time improved by 15%' }
            ].map((activity, index) => (
              <div key={index} className="flex items-start gap-4 p-4 rounded-xl bg-white/10 backdrop-blur-md border border-white/20 hover:bg-white/20 transition-all duration-300">
                <div className={`w-3 h-3 rounded-full mt-2 ${
                  activity.type === 'success' ? 'bg-green-500' :
                  activity.type === 'warning' ? 'bg-yellow-500' :
                  activity.type === 'error' ? 'bg-red-500' : 'bg-blue-500'
                }`} />
                <div className="flex-1">
                  <div className="flex items-center justify-between mb-1">
                    <h4 className="text-sm font-medium text-gray-800">{activity.event}</h4>
                    <span className="text-xs text-gray-500">{activity.time}</span>
                  </div>
                  <p className="text-sm text-gray-600">{activity.details}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Quick Actions */}
        <div className="bg-white/20 backdrop-blur-md border border-white/30 rounded-2xl p-6">
          <h3 className="text-xl font-bold text-gray-800 mb-6">Quick Actions</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <Link
              to="/business-documents"
              className="flex items-center gap-3 p-4 rounded-xl bg-blue-500 text-white hover:bg-blue-600 transition-all duration-300"
            >
              <Package className="w-5 h-5" />
              <span className="font-medium">Update Documents</span>
            </Link>
            
            <Link
              to="/product-catalog"
              className="flex items-center gap-3 p-4 rounded-xl bg-green-500 text-white hover:bg-green-600 transition-all duration-300"
            >
              <ShoppingCart className="w-5 h-5" />
              <span className="font-medium">Manage Catalog</span>
            </Link>
            
            <Link
              to="/compliance-check"
              className="flex items-center gap-3 p-4 rounded-xl bg-purple-500 text-white hover:bg-purple-600 transition-all duration-300"
            >
              <CheckCircle className="w-5 h-5" />
              <span className="font-medium">Run Compliance</span>
            </Link>
            
            <Link
              to="/api-testing"
              className="flex items-center gap-3 p-4 rounded-xl bg-orange-500 text-white hover:bg-orange-600 transition-all duration-300"
            >
              <Activity className="w-5 h-5" />
              <span className="font-medium">Test APIs</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Analytics;
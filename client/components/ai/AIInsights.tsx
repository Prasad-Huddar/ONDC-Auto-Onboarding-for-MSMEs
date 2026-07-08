import React, { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { Progress } from '../ui/progress';
import {
  Brain, TrendingUp, Lightbulb, Target, Zap, AlertTriangle,
  CheckCircle, DollarSign, Sparkles, BarChart3, ArrowUpRight,
  RefreshCw, Activity, Cpu, Database, Eye, FileText, Package,
  ShieldCheck, AlertCircle, ChevronRight
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';

interface Insight {
  id: string;
  type: 'recommendation' | 'warning' | 'opportunity' | 'achievement';
  title: string;
  description: string;
  confidence: number;
  impact: 'high' | 'medium' | 'low';
  category: 'sales' | 'compliance' | 'catalog' | 'pricing' | 'marketing';
  actionRequired: boolean;
  estimatedValue?: number;
  timeframe?: string;
  realData?: boolean;
  metrics?: Record<string, any>;
  aiStack?: string[];
}

interface PredictiveMetric {
  metric: string;
  currentValue: number;
  predictedValue: number;
  trend: 'up' | 'down' | 'stable';
  confidence: number;
  timeframe: string;
}

interface ModelMetrics {
  [key: string]: {
    model: string;
    approxAccuracy: string;
    approxF1Score: string;
    status: string;
    type: string;
  };
}

interface AIInsightsProps {
  businessData?: any;
  catalogData?: any;
  performanceData?: any;
  onInsightAction?: (insight: Insight) => void;
}

export default function AIInsights({
  businessData,
  catalogData,
  performanceData,
  onInsightAction
}: AIInsightsProps) {
  const [insights, setInsights] = useState<Insight[]>([]);
  const [predictions, setPredictions] = useState<PredictiveMetric[]>([]);
  const [modelMetrics, setModelMetrics] = useState<ModelMetrics>({});
  const [processingStats, setProcessingStats] = useState<any>({});
  const [modelStatus, setModelStatus] = useState<any>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [lastUpdated, setLastUpdated] = useState<string>('');
  const [error, setError] = useState<string>('');

  const userId = localStorage.getItem('userId') || 'anonymous';

  const fetchRealInsights = useCallback(async () => {
    setIsAnalyzing(true);
    setError('');
    try {
      const res = await fetch('/api/ai/insights', {
        headers: { 'x-user-id': userId }
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();

      if (data.success) {
        setInsights(data.insights || []);
        setPredictions(data.predictions || []);
        setModelMetrics(data.modelMetrics || {});
        setProcessingStats(data.processingStats || {});
        setLastUpdated(new Date().toLocaleTimeString());
        toast.success('✅ Real AI insights loaded from live data');
      } else {
        setError(data.error || 'Failed to load insights');
      }
    } catch (err: any) {
      setError(err.message);
      toast.error(`Failed to load AI insights: ${err.message}`);
    } finally {
      setIsAnalyzing(false);
    }
  }, [userId]);

  const fetchModelStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/ai/models/status');
      if (res.ok) {
        const data = await res.json();
        if (data.success) setModelStatus(data.models);
      }
    } catch { }
  }, []);

  useEffect(() => {
    fetchRealInsights();
    fetchModelStatus();
  }, [fetchRealInsights, fetchModelStatus]);

  const getInsightIcon = (type: Insight['type']) => {
    switch (type) {
      case 'opportunity': return <Target className="h-5 w-5 text-blue-600" />;
      case 'warning': return <AlertTriangle className="h-5 w-5 text-yellow-600" />;
      case 'recommendation': return <Lightbulb className="h-5 w-5 text-purple-600" />;
      case 'achievement': return <CheckCircle className="h-5 w-5 text-green-600" />;
      default: return <Brain className="h-5 w-5 text-gray-600" />;
    }
  };

  const getInsightColor = (type: Insight['type']) => {
    switch (type) {
      case 'opportunity': return 'border-blue-200 bg-blue-50 dark:bg-blue-900/20';
      case 'warning': return 'border-yellow-200 bg-yellow-50 dark:bg-yellow-900/20';
      case 'recommendation': return 'border-purple-200 bg-purple-50 dark:bg-purple-900/20';
      case 'achievement': return 'border-green-200 bg-green-50 dark:bg-green-900/20';
      default: return 'border-gray-200 bg-gray-50 dark:bg-gray-900/20';
    }
  };

  const filteredInsights = selectedCategory === 'all'
    ? insights
    : insights.filter(i => i.category === selectedCategory);

  const categories = ['all', 'catalog', 'compliance', 'pricing', 'marketing'];

  const getCategoryIcon = (cat: string) => {
    switch (cat) {
      case 'catalog': return <Package className="h-3 w-3" />;
      case 'compliance': return <ShieldCheck className="h-3 w-3" />;
      case 'pricing': return <DollarSign className="h-3 w-3" />;
      case 'marketing': return <BarChart3 className="h-3 w-3" />;
      default: return <Brain className="h-3 w-3" />;
    }
  };

  return (
    <div className="space-y-6">

      {/* ── Header ───────────────────────────────────────────────── */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-gradient-to-br from-purple-500 to-indigo-600 rounded-xl shadow-lg">
            <Brain className="h-6 w-6 text-white" />
          </div>
          <div>
            <h3 className="text-xl font-bold text-gray-900 dark:text-white">
              Real AI-Powered Insights
            </h3>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {lastUpdated
                ? <><span className="text-green-600 font-medium">● Live</span> · Updated {lastUpdated} · Data from your actual products &amp; documents</>
                : 'Loading insights from live AI pipeline...'}
            </p>
          </div>
        </div>
        <Button
          onClick={fetchRealInsights}
          disabled={isAnalyzing}
          variant="outline"
          className="gap-2"
          id="refresh-ai-insights-btn"
        >
          {isAnalyzing
            ? <><RefreshCw className="h-4 w-4 animate-spin" /> Analyzing...</>
            : <><Sparkles className="h-4 w-4" /> Refresh Insights</>}
        </Button>
      </div>

      {/* ── Error State ───────────────────────────────────────────── */}
      {error && (
        <Card className="border-red-200 bg-red-50 dark:bg-red-900/20">
          <CardContent className="flex items-center gap-3 py-4">
            <AlertCircle className="h-5 w-5 text-red-600 flex-shrink-0" />
            <div>
              <p className="font-medium text-red-800 dark:text-red-300">Failed to load AI insights</p>
              <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
            </div>
            <Button size="sm" variant="outline" onClick={fetchRealInsights} className="ml-auto border-red-300">Retry</Button>
          </CardContent>
        </Card>
      )}

      {/* ── AI Model Stack Status ─────────────────────────────────── */}
      {modelStatus && (
        <Card className="border border-gray-200 dark:border-gray-700">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Cpu className="h-4 w-4 text-indigo-600" />
              Active AI Models Stack
            </CardTitle>
            <CardDescription>Real ML models running locally on your server</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* OCR Models */}
              <div className="p-3 rounded-lg bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-700">
                <div className="flex items-center gap-2 mb-2">
                  <FileText className="h-4 w-4 text-blue-600" />
                  <span className="font-semibold text-sm text-blue-800 dark:text-blue-300">Document OCR</span>
                </div>
                {Object.entries(modelStatus.ocr || {}).map(([name, status]) => (
                  <div key={name} className="flex items-center justify-between text-xs py-1">
                    <span className="text-gray-600 dark:text-gray-400 capitalize">{name}</span>
                    <span className={String(status).includes('✅') ? 'text-green-600' : 'text-red-500'}>{String(status)}</span>
                  </div>
                ))}
              </div>
              {/* Vision Models */}
              <div className="p-3 rounded-lg bg-purple-50 dark:bg-purple-900/20 border border-purple-200 dark:border-purple-700">
                <div className="flex items-center gap-2 mb-2">
                  <Eye className="h-4 w-4 text-purple-600" />
                  <span className="font-semibold text-sm text-purple-800 dark:text-purple-300">Product Vision</span>
                </div>
                {Object.entries(modelStatus.vision || {}).map(([name, status]) => (
                  <div key={name} className="flex items-center justify-between text-xs py-1">
                    <span className="text-gray-600 dark:text-gray-400 capitalize">{name}</span>
                    <span className={String(status).includes('✅') ? 'text-green-600' : 'text-red-500'}>{String(status)}</span>
                  </div>
                ))}
              </div>
              {/* NLP Models */}
              <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-700">
                <div className="flex items-center gap-2 mb-2">
                  <Brain className="h-4 w-4 text-emerald-600" />
                  <span className="font-semibold text-sm text-emerald-800 dark:text-emerald-300">NLP / LLM</span>
                </div>
                {Object.entries(modelStatus.nlp || {}).map(([name, status]) => (
                  <div key={name} className="flex items-center justify-between text-xs py-1">
                    <span className="text-gray-600 dark:text-gray-400 capitalize">{name.replace('_', '-')}</span>
                    <span className={String(status).includes('✅') ? 'text-green-600' : 'text-red-500'}>{String(status)}</span>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ── Predictive Analytics ──────────────────────────────────── */}
      {predictions.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-emerald-600" />
              AI Predictive Analytics
            </CardTitle>
            <CardDescription>
              Calculated from your actual products, documents, and taxonomy mappings
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {predictions.map((pred, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.08 }}
                  className="p-4 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800"
                >
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="font-semibold text-sm text-gray-900 dark:text-white">{pred.metric}</h4>
                    <div className="flex items-center gap-1">
                      <Activity className={`h-4 w-4 ${pred.trend === 'up' ? 'text-green-600' : pred.trend === 'down' ? 'text-red-600' : 'text-gray-500'}`} />
                      <span className="text-xs text-gray-500">{pred.confidence}% conf.</span>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 mb-3">
                    <div className="text-center p-2 bg-gray-50 dark:bg-gray-700 rounded-lg">
                      <div className="text-lg font-bold text-gray-700 dark:text-gray-300">
                        {typeof pred.currentValue === 'number' && pred.metric.toLowerCase().includes('revenue')
                          ? `₹${pred.currentValue.toLocaleString()}`
                          : `${pred.currentValue}${pred.metric.toLowerCase().includes('rate') ? '%' : ''}`}
                      </div>
                      <div className="text-xs text-gray-500">Current</div>
                    </div>
                    <div className="text-center p-2 bg-gradient-to-br from-emerald-50 to-green-50 dark:from-emerald-900/30 dark:to-green-900/30 rounded-lg border border-green-200 dark:border-green-700">
                      <div className={`text-lg font-bold ${pred.trend === 'up' ? 'text-green-600' : 'text-red-600'}`}>
                        {typeof pred.predictedValue === 'number' && pred.metric.toLowerCase().includes('revenue')
                          ? `₹${pred.predictedValue.toLocaleString()}`
                          : `${pred.predictedValue}${pred.metric.toLowerCase().includes('rate') ? '%' : ''}`}
                      </div>
                      <div className="text-xs text-gray-500">Predicted</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Progress value={pred.currentValue} max={100} className="h-1.5 flex-1" />
                    <span className="text-xs text-gray-500 whitespace-nowrap">{pred.timeframe}</span>
                  </div>
                </motion.div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* ── AI Model Accuracy Metrics ─────────────────────────────── */}
      {Object.keys(modelMetrics).length > 0 && (
        <Card className="border border-indigo-200 dark:border-indigo-700">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-indigo-600" />
              AI Model Accuracy &amp; F-Scores
            </CardTitle>
            <CardDescription>
              Real accuracy metrics for each AI component in the pipeline
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {Object.entries(modelMetrics).map(([key, metric]) => (
                <div
                  key={key}
                  className="p-4 rounded-xl border border-gray-200 dark:border-gray-700 bg-gradient-to-br from-white to-gray-50 dark:from-gray-800 dark:to-gray-900"
                >
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="font-semibold text-sm capitalize">{key.replace(/([A-Z])/g, ' $1').trim()}</h4>
                    <Badge variant="outline" className="text-xs bg-green-50 text-green-700 border-green-300">
                      {metric.type === 'real_ai' ? '🤖 Real AI' : '⚙️ Rule-based'}
                    </Badge>
                  </div>
                  <p className="text-xs text-gray-500 mb-3 font-mono">{metric.model}</p>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="text-center p-2 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                      <div className="text-base font-bold text-blue-700 dark:text-blue-400">{metric.approxAccuracy}</div>
                      <div className="text-xs text-blue-500">Accuracy</div>
                    </div>
                    <div className="text-center p-2 bg-purple-50 dark:bg-purple-900/20 rounded-lg">
                      <div className="text-base font-bold text-purple-700 dark:text-purple-400">{metric.approxF1Score}</div>
                      <div className="text-xs text-purple-500">F1-Score</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* ── Processing Stats Bar ──────────────────────────────────── */}
      {processingStats.dataSource === 'live_database' && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { label: 'Products', value: processingStats.totalProductsAnalyzed || 0, icon: Package, color: 'blue' },
            { label: 'Documents', value: processingStats.totalDocumentsProcessed || 0, icon: FileText, color: 'green' },
            { label: 'AI Mappings', value: processingStats.aiMappings || 0, icon: Brain, color: 'purple' },
            { label: 'Avg Confidence', value: `${processingStats.avgMappingConfidence || 0}%`, icon: Activity, color: 'orange' },
          ].map((stat, i) => (
            <Card key={i} className="border border-gray-200 dark:border-gray-700">
              <CardContent className="p-4 flex items-center gap-3">
                <div className={`p-2 rounded-lg bg-${stat.color}-100 dark:bg-${stat.color}-900/30`}>
                  <stat.icon className={`h-5 w-5 text-${stat.color}-600`} />
                </div>
                <div>
                  <div className="text-2xl font-bold text-gray-900 dark:text-white">{stat.value}</div>
                  <div className="text-xs text-gray-500">{stat.label}</div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* ── Category Filter ───────────────────────────────────────── */}
      <div className="flex flex-wrap gap-2">
        {categories.map(category => (
          <Button
            key={category}
            variant={selectedCategory === category ? 'default' : 'outline'}
            size="sm"
            onClick={() => setSelectedCategory(category)}
            className="gap-1 capitalize"
            id={`insight-filter-${category}`}
          >
            {getCategoryIcon(category)}
            {category === 'all' ? 'All Insights' : category}
          </Button>
        ))}
      </div>

      {/* ── Insight Cards ─────────────────────────────────────────── */}
      <div className="space-y-4">
        <AnimatePresence>
          {filteredInsights.map((insight, index) => (
            <motion.div
              key={insight.id}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              transition={{ delay: index * 0.05 }}
            >
              <Card className={`border hover:shadow-md transition-all duration-200 ${getInsightColor(insight.type)}`}>
                <CardContent className="p-6">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-3 mb-2 flex-wrap">
                        {getInsightIcon(insight.type)}
                        <div className="flex-1 min-w-0">
                          <h4 className="font-bold text-gray-900 dark:text-white text-base">{insight.title}</h4>
                          <div className="flex items-center gap-2 mt-1 flex-wrap">
                            <Badge variant="outline" className={`text-xs capitalize ${insight.impact === 'high' ? 'border-red-300 text-red-600' :
                                insight.impact === 'medium' ? 'border-yellow-300 text-yellow-600' :
                                  'border-green-300 text-green-600'}`}>
                              {insight.impact} impact
                            </Badge>
                            <Badge variant="secondary" className="text-xs capitalize">{insight.category}</Badge>
                            {insight.realData && (
                              <Badge className="text-xs bg-emerald-100 text-emerald-800 border-emerald-300">
                                📊 Live Data
                              </Badge>
                            )}
                            {insight.actionRequired && (
                              <Badge className="text-xs bg-orange-100 text-orange-800">Action Required</Badge>
                            )}
                          </div>
                        </div>
                      </div>

                      <p className="text-gray-700 dark:text-gray-300 text-sm mb-3 leading-relaxed">
                        {insight.description}
                      </p>

                      {/* Real Metrics */}
                      {insight.metrics && (
                        <div className="flex flex-wrap gap-3 mb-3 p-3 bg-white/60 dark:bg-black/20 rounded-lg border border-gray-200 dark:border-gray-600">
                          {Object.entries(insight.metrics).map(([k, v]) => (
                            <div key={k} className="text-center">
                              <div className="text-base font-bold text-gray-800 dark:text-gray-200">{String(v)}</div>
                              <div className="text-xs text-gray-500 capitalize">{k.replace(/([A-Z])/g, ' $1').toLowerCase()}</div>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* AI Stack */}
                      {insight.aiStack && (
                        <div className="flex flex-wrap gap-1 mb-3">
                          {insight.aiStack.map(m => (
                            <Badge key={m} variant="outline" className="text-xs bg-indigo-50 text-indigo-700 border-indigo-200">
                              🤖 {m}
                            </Badge>
                          ))}
                        </div>
                      )}

                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <div className="flex items-center gap-4 text-sm text-gray-600 dark:text-gray-400">
                          <div className="flex items-center gap-1">
                            <Brain className="h-4 w-4" />
                            <span>{insight.confidence}% confidence</span>
                          </div>
                          {insight.estimatedValue && (
                            <div className="flex items-center gap-1">
                              <DollarSign className="h-4 w-4" />
                              <span>₹{insight.estimatedValue.toLocaleString()} value</span>
                            </div>
                          )}
                          {insight.timeframe && (
                            <span className="text-xs text-gray-500">{insight.timeframe}</span>
                          )}
                        </div>

                        {insight.actionRequired && (
                          <Button
                            size="sm"
                            onClick={() => {
                              onInsightAction?.(insight);
                              toast.success(`Action initiated: ${insight.title}`);
                            }}
                            className="gap-1"
                            id={`insight-action-${insight.id}`}
                          >
                            Take Action
                            <ArrowUpRight className="h-3 w-3" />
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Confidence Progress Bar */}
                  <div className="mt-4">
                    <div className="flex items-center justify-between text-xs text-gray-500 mb-1">
                      <span>AI Confidence Level</span>
                      <span>{insight.confidence}%</span>
                    </div>
                    <Progress value={insight.confidence} className="h-1.5" />
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Empty state */}
      {!isAnalyzing && filteredInsights.length === 0 && !error && (
        <Card>
          <CardContent className="text-center py-12">
            <Brain className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">No insights yet</h3>
            <p className="text-gray-500 text-sm mb-4">
              Add products to your catalog and upload business documents to get AI-powered insights.
            </p>
            <Button onClick={fetchRealInsights} variant="outline">
              <RefreshCw className="h-4 w-4 mr-2" />
              Refresh
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Loading state */}
      {isAnalyzing && (
        <Card>
          <CardContent className="text-center py-12">
            <Brain className="h-12 w-12 text-purple-500 mx-auto mb-4 animate-pulse" />
            <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">Generating Real AI Insights...</h3>
            <p className="text-gray-500 text-sm">
              Analyzing your products, documents, and taxonomy mappings with live AI models
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
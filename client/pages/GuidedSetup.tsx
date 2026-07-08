import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import {
  CheckCircle,
  ArrowRight,
  ArrowLeft,
  Play,
  Clock,
  Sparkles,
  FileText,
  Package,
  Shield,
  Zap,
  Brain,
  Settings,
  Upload,
  Eye,
  Target
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';
import { useLanguage } from '../context/LanguageContext';

interface SetupStep {
  id: string;
  title: string;
  description: string;
  estimatedTime: string;
  completed: boolean;
  icon: React.ReactNode;
  color: string;
  tasks: {
    id: string;
    title: string;
    description: string;
    completed: boolean;
    action?: string;
    tech?: string;
  }[];
}

const setupSteps: SetupStep[] = [
  {
    id: 'business-verification',
    title: 'guide.step1',
    description: 'guide.step1.desc',
    estimatedTime: '10-15 minutes',
    completed: false,
    icon: <FileText className="h-6 w-6" />,
    color: 'bg-blue-500',
    tasks: [
      {
        id: 'document-upload',
        title: 'guide.step1.t1',
        description: 'guide.step1.t1.desc',
        completed: false,
        action: 'business-documents',
        tech: 'OCR + Document Processing'
      },
      {
        id: 'ai-extraction',
        title: 'guide.step1.t2',
        description: 'guide.step1.t2.desc',
        completed: false,
        tech: 'PaddleOCR + Google Vision API'
      },
      {
        id: 'business-profile',
        title: 'guide.step1.t3',
        description: 'guide.step1.t3.desc',
        completed: false,
        tech: 'NLP Processing'
      }
    ]
  },
  {
    id: 'catalog-creation',
    title: 'guide.step2',
    description: 'guide.step2.desc',
    estimatedTime: '20-30 minutes',
    completed: false,
    icon: <Package className="h-6 w-6" />,
    color: 'bg-purple-500',
    tasks: [
      {
        id: 'business-description',
        title: 'guide.step2.t1',
        description: 'guide.step2.t1.desc',
        completed: false,
        action: 'product-catalog',
        tech: 'NLP Analysis'
      },
      {
        id: 'sample-products',
        title: 'guide.step2.t2',
        description: 'guide.step2.t2.desc',
        completed: false,
        action: 'product-catalog',
        tech: 'Computer Vision'
      },
      {
        id: 'pricing-structure',
        title: 'guide.step2.t3',
        description: 'guide.step2.t3.desc',
        completed: false,
        action: 'product-catalog',
        tech: 'AI Pricing Engine'
      },
      {
        id: 'ai-generation',
        title: 'guide.step2.t4',
        description: 'guide.step2.t4.desc',
        completed: false,
        action: 'product-catalog',
        tech: 'ML + NLP Pipeline'
      },
      {
        id: 'catalog-review',
        title: 'guide.step2.t5',
        description: 'guide.step2.t5.desc',
        completed: false,
        action: 'product-catalog',
        tech: 'Manual Verification'
      }
    ]
  },
  {
    id: 'taxonomy-mapping',
    title: 'guide.step3',
    description: 'guide.step3.desc',
    estimatedTime: '10-15 minutes',
    completed: false,
    icon: <Brain className="h-6 w-6" />,
    color: 'bg-indigo-500',
    tasks: [
      {
        id: 'taxonomy-overview',
        title: 'guide.step3.t1',
        description: 'guide.step3.t1.desc',
        completed: false,
        action: 'taxonomy-mapping',
        tech: 'Dashboard View'
      },
      {
        id: 'auto-mapping',
        title: 'guide.step3.t2',
        description: 'guide.step3.t2.desc',
        completed: false,
        action: 'taxonomy-mapping',
        tech: 'AI Classification'
      },
      {
        id: 'manual-mapping',
        title: 'guide.step3.t3',
        description: 'guide.step3.t3.desc',
        completed: false,
        action: 'taxonomy-mapping',
        tech: 'Manual Review'
      },
      {
        id: 'confirm-mapping',
        title: 'guide.step3.t4',
        description: 'guide.step3.t4.desc',
        completed: false,
        action: 'taxonomy-mapping',
        tech: 'Confirmation'
      }
    ]
  },
  {
    id: 'compliance-validation',
    title: 'guide.step4',
    description: 'guide.step4.desc',
    estimatedTime: '5-10 minutes',
    completed: false,
    icon: <Shield className="h-6 w-6" />,
    color: 'bg-green-500',
    tasks: [
      {
        id: 'schema-validation',
        title: 'guide.step4.t1',
        description: 'guide.step4.t1.desc',
        completed: false,
        action: 'compliance-check',
        tech: 'Schema Validation'
      },
      {
        id: 'business-compliance',
        title: 'guide.step4.t2',
        description: 'guide.step4.t2.desc',
        completed: false,
        action: 'compliance-check',
        tech: 'Regulatory Compliance'
      },
      {
        id: 'api-compliance',
        title: 'guide.step4.t3',
        description: 'guide.step4.t3.desc',
        completed: false,
        action: 'compliance-check',
        tech: 'API Validation'
      },
      {
        id: 'auto-remediation',
        title: 'guide.step4.t4',
        description: 'guide.step4.t4.desc',
        completed: false,
        action: 'compliance-check',
        tech: 'Auto-Remediation AI'
      }
    ]
  },
  {
    id: 'bpp-configuration',
    title: 'guide.step5',
    description: 'guide.step5.desc',
    estimatedTime: '10-15 minutes',
    completed: false,
    icon: <Settings className="h-6 w-6" />,
    color: 'bg-teal-500',
    tasks: [
      {
        id: 'bpp-business-info',
        title: 'guide.step5.t1',
        description: 'guide.step5.t1.desc',
        completed: false,
        action: 'bpp-config',
        tech: 'Auto-filled Form'
      },
      {
        id: 'bpp-technical-setup',
        title: 'guide.step5.t2',
        description: 'guide.step5.t2.desc',
        completed: false,
        action: 'bpp-config',
        tech: 'API Configuration'
      },
      {
        id: 'bpp-advanced',
        title: 'guide.step5.t3',
        description: 'guide.step5.t3.desc',
        completed: false,
        action: 'bpp-config',
        tech: 'Security Setup'
      },
      {
        id: 'bpp-generate',
        title: 'guide.step5.t4',
        description: 'guide.step5.t4.desc',
        completed: false,
        action: 'bpp-config',
        tech: 'Config Generation'
      }
    ]
  },
  {
    id: 'api-integration',
    title: 'guide.step6',
    description: 'guide.step6.desc',
    estimatedTime: '15-20 minutes',
    completed: false,
    icon: <Zap className="h-6 w-6" />,
    color: 'bg-orange-500',
    tasks: [
      {
        id: 'sandbox-setup',
        title: 'guide.step6.t1',
        description: 'guide.step6.t1.desc',
        completed: false,
        action: 'api-testing',
        tech: 'Sandbox Configuration'
      },
      {
        id: 'search-testing',
        title: 'guide.step6.t2',
        description: 'guide.step6.t2.desc',
        completed: false,
        action: 'api-testing',
        tech: 'Search API Testing'
      },
      {
        id: 'order-flow',
        title: 'guide.step6.t3',
        description: 'guide.step6.t3.desc',
        completed: false,
        action: 'api-testing',
        tech: 'Order Flow Testing'
      },
      {
        id: 'webhook-config',
        title: 'guide.step6.t4',
        description: 'guide.step6.t4.desc',
        completed: false,
        action: 'api-testing',
        tech: 'Webhook Setup'
      },
      {
        id: 'performance-test',
        title: 'guide.step6.t5',
        description: 'guide.step6.t5.desc',
        completed: false,
        action: 'api-testing',
        tech: 'Performance Testing'
      }
    ]
  },
  {
    id: 'production-launch',
    title: 'guide.step7',
    description: 'guide.step7.desc',
    estimatedTime: '5-10 minutes',
    completed: false,
    icon: <Target className="h-6 w-6" />,
    color: 'bg-indigo-500',
    tasks: [
      {
        id: 'final-review',
        title: 'guide.step7.t1',
        description: 'guide.step7.t1.desc',
        completed: false,
        tech: 'Final Validation'
      },
      {
        id: 'production-migration',
        title: 'guide.step7.t2',
        description: 'guide.step7.t2.desc',
        completed: false,
        tech: 'Production Migration'
      },
      {
        id: 'application-submission',
        title: 'guide.step7.t3',
        description: 'guide.step7.t3.desc',
        completed: false,
        tech: 'Application Submission'
      },
      {
        id: 'approval-monitoring',
        title: 'guide.step7.t4',
        description: 'guide.step7.t4.desc',
        completed: false,
        tech: 'Live Operations'
      }
    ]
  }
];

export default function GuidedSetup() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { addNotification } = useNotifications();
  const { t } = useLanguage();
  const [currentStep, setCurrentStep] = useState(0);
  const [steps, setSteps] = useState(setupSteps);
  const [isLoading, setIsLoading] = useState(false);
  const [isResetting, setIsResetting] = useState(false);

  // Reset all data and start fresh
  const handleReset = async () => {
    const confirmed = window.confirm(
      t('guide.reset.warning') + '\n\n' +
      t('guide.reset.confirm')
    );

    if (!confirmed) return;

    setIsResetting(true);
    try {
      const userId = user?.id || 'anonymous';
      const response = await fetch('/api/admin/clear-data', {
        method: 'DELETE',
        headers: { 'X-User-Id': userId }
      });

      const result = await response.json();

      if (result.success) {
        // Reset steps to initial state
        setSteps(setupSteps);
        setCurrentStep(0);

        // Show success
        addNotification({
          title: 'Data Reset Complete',
          message: 'All your data has been cleared. You can start fresh now!',
          type: 'success'
        });

        // Refresh the page
        window.location.reload();
      } else {
        alert('Failed to reset data: ' + result.error);
      }
    } catch (error) {
      console.error('Reset error:', error);
      alert('Failed to reset data. Please try again.');
    } finally {
      setIsResetting(false);
    }
  };

  // Load saved progress on component mount
  useEffect(() => {
    if (user?.id) {
      loadProgress();
    }
  }, [user?.id]);

  // Save progress whenever steps change
  useEffect(() => {
    if (user?.id) {
      saveProgress();
    }
  }, [steps, user?.id]);

  // Warn user before leaving during onboarding
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      // Check if user has started any progress
      const hasProgress = steps.some(step =>
        step.tasks.some(task => task.completed)
      );

      if (hasProgress) {
        e.preventDefault();
        e.returnValue = 'You have unsaved progress in your ONDC onboarding. If you leave now, your progress will be lost. Do you want to continue?';
        return e.returnValue;
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [steps]);

  const totalProgress = (steps.reduce((acc, step) =>
    acc + step.tasks.filter(task => task.completed).length, 0
  ) / steps.reduce((acc, step) => acc + step.tasks.length, 0)) * 100;

  const loadProgress = async () => {
    try {
      const response = await fetch('/api/onboarding/progress');
      if (response.ok) {
        const progressData = await response.json();
        if (progressData.length > 0) {
          setSteps(prev => prev.map(step => {
            const savedStep = progressData.find((p: any) => p.step === step.id);
            if (savedStep) {
              return {
                ...step,
                completed: savedStep.status === 'completed',
                tasks: step.tasks.map(task => ({
                  ...task,
                  completed: savedStep.data?.completedTasks?.includes(task.id) || false
                }))
              };
            }
            return step;
          }));
        }
      }
    } catch (error) {
      console.warn('Failed to load progress:', error);
    }
  };

  const saveProgress = async () => {
    if (!user?.id) return;

    try {
      const progressData = steps.map(step => ({
        step: step.id,
        status: step.completed ? 'completed' : 'in_progress',
        progress: (step.tasks.filter(t => t.completed).length / step.tasks.length) * 100,
        data: {
          completedTasks: step.tasks.filter(t => t.completed).map(t => t.id)
        }
      }));

      await fetch('/api/onboarding/progress', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ progress: progressData })
      });
    } catch (error) {
      console.warn('Failed to save progress:', error);
    }
  };

  const handleTaskComplete = (stepId: string, taskId: string) => {
    setSteps(prev => prev.map(step => {
      if (step.id === stepId) {
        const updatedTasks = step.tasks.map(task =>
          task.id === taskId ? { ...task, completed: !task.completed } : task
        );
        const allCompleted = updatedTasks.every(task => task.completed);
        return { ...step, tasks: updatedTasks, completed: allCompleted };
      }
      return step;
    }));

    addNotification({
      title: 'Task Completed! 🎉',
      message: `You've completed a task in the ${stepId.replace('-', ' ')} step.`,
      type: 'success',
      actionUrl: `/guided-setup#${stepId}`
    });
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <div className="container mx-auto py-8 px-4 max-w-5xl">
        {/* Header */}
        <div className="text-center mb-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-100 dark:bg-blue-900/30 rounded-full mb-4"
          >
            <Sparkles className="h-4 w-4 text-blue-600" />
            <span className="text-sm font-medium text-blue-700 dark:text-blue-300">ONDC Auto-Onboarder</span>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="text-3xl md:text-4xl font-bold text-gray-900 dark:text-white mb-2"
          >
            {t('guide.title')}
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="text-muted-foreground max-w-2xl mx-auto"
          >
            {t('guide.subtitle')}
          </motion.p>




        </div>

        {/* Progress Overview */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="mb-8"
        >
          <Card className="backdrop-blur-xl bg-white/90 dark:bg-gray-800/90 border-0 shadow-2xl">
            <CardContent className="pt-6">
              <div className="flex justify-between items-center mb-4">
                <span className="text-sm font-medium">{t('guide.progress.overall')}</span>
                <span className="text-sm text-muted-foreground">{Math.round(totalProgress)}% {t('guide.progress.complete')}</span>
              </div>
              <Progress value={totalProgress} className="h-3 mb-4" />

              {/* Step Indicators */}
              <div className="grid grid-cols-7 gap-2 mb-4">
                {steps.map((step, index) => (
                  <button
                    key={step.id}
                    onClick={() => setCurrentStep(index)}
                    className={`p-3 rounded-lg border-2 text-center transition-all duration-300 ${step.completed
                      ? 'bg-green-50 border-green-300 dark:bg-green-900/20 dark:border-green-700'
                      : index === currentStep
                        ? 'bg-blue-50 border-blue-300 dark:bg-blue-900/20 dark:border-blue-600 shadow-md'
                        : 'bg-gray-50 border-gray-200 hover:border-gray-300 dark:bg-gray-800/50 dark:border-gray-700'
                      }`}
                  >
                    <div className={`w-8 h-8 rounded-full mx-auto mb-2 flex items-center justify-center text-sm font-bold ${step.completed
                      ? 'bg-green-500 text-white'
                      : index === currentStep
                        ? 'bg-blue-500 text-white'
                        : 'bg-gray-300 text-gray-600'
                      }`}
                    >
                      {step.completed ? <CheckCircle className="h-4 w-4" /> : index + 1}
                    </div>
                    <div className="text-xs font-medium leading-tight">{t(step.title)}</div>
                  </button>
                ))}
              </div>

              {/* KPI Stats */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
                <div className="p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                  <div className="text-lg font-bold text-blue-600">80%</div>
                  <div className="text-xs text-blue-600">{t('dashboard.activityComplianceChecked')}</div>
                </div>
                <div className="p-3 bg-green-50 dark:bg-green-900/20 rounded-lg">
                  <div className="text-lg font-bold text-green-600">90%+</div>
                  <div className="text-xs text-green-600">Accuracy</div>
                </div>
                <div className="p-3 bg-purple-50 dark:bg-purple-900/20 rounded-lg">
                  <div className="text-lg font-bold text-purple-600">1000+</div>
                  <div className="text-xs text-purple-600">Products</div>
                </div>
                <div className="p-3 bg-orange-50 dark:bg-orange-900/20 rounded-lg">
                  <div className="text-lg font-bold text-orange-600">70%</div>
                  <div className="text-xs text-orange-600">{t('nav.analytics')}</div>
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Current Step */}
        <AnimatePresence mode="wait">
          <motion.div
            key={currentStep}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.3 }}
          >
            <Card className="backdrop-blur-xl bg-white/90 dark:bg-gray-800/90 border-0 shadow-2xl">
              <CardHeader className="text-center pb-6">
                <div className="flex items-center justify-center gap-4 mb-4">
                  <div className={`w-16 h-16 rounded-full ${steps[currentStep].color} flex items-center justify-center text-white shadow-lg`}>
                    {steps[currentStep].icon}
                  </div>
                  <div>
                    <CardTitle className="text-2xl mb-2">{t(steps[currentStep].title)}</CardTitle>
                    <CardDescription className="text-base max-w-2xl">{t(steps[currentStep].description)}</CardDescription>
                  </div>
                </div>
                <Badge variant="outline" className="text-sm">
                  <Clock className="h-3 w-3 mr-1" />
                  {steps[currentStep].estimatedTime}
                </Badge>
              </CardHeader>

              <CardContent className="space-y-4">
                {steps[currentStep].tasks.map((task, index) => (
                  <motion.div
                    key={task.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.1 }}
                    className={`p-4 rounded-lg border-2 transition-all duration-300 ${task.completed
                      ? 'border-green-200 bg-green-50/50 dark:bg-green-900/10 dark:border-green-700'
                      : 'border-gray-200 hover:border-blue-300 dark:border-gray-700'
                      }`}
                  >
                    <div className="flex items-start gap-4">
                      <button
                        onClick={() => handleTaskComplete(steps[currentStep].id, task.id)}
                        className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all duration-200 flex-shrink-0 mt-0.5 ${task.completed
                          ? 'bg-green-500 border-green-500 text-white'
                          : 'border-gray-300 hover:border-blue-500'
                          }`}
                      >
                        {task.completed && <CheckCircle className="h-4 w-4" />}
                      </button>

                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <h3 className={`font-semibold transition-colors ${task.completed ? 'text-green-800 dark:text-green-200' : 'text-gray-900 dark:text-white'
                            }`}>
                            {t(task.title)}
                          </h3>
                          {task.tech && (
                            <Badge variant="secondary" className="text-xs">
                              {task.tech}
                            </Badge>
                          )}
                        </div>
                        <p className="text-sm text-gray-600 dark:text-gray-400 mb-3">{t(task.description)}</p>

                        {task.action && (
                          <div className="flex gap-2">
                            <Button
                              onClick={() => {
                                // Store current step context for return navigation
                                sessionStorage.setItem('guidedSetupStep', currentStep.toString());
                                sessionStorage.setItem('guidedSetupTask', task.id);
                                navigate(`/${task.action}`);
                              }}
                              size="sm"
                              className={`${task.completed
                                ? 'bg-green-600 hover:bg-green-700'
                                : 'bg-blue-600 hover:bg-blue-700'
                                } text-white shadow-md hover:shadow-lg transform hover:scale-105 transition-all duration-300`}
                            >
                              <Play className="h-3 w-3 mr-2" />
                              {task.completed ? t('guide.btn.review') : t('guide.btn.start')}
                            </Button>

                            {task.completed && (
                              <Button
                                onClick={() => {
                                  // Mark next task as active or move to next step
                                  const currentTaskIndex = steps[currentStep].tasks.findIndex(t => t.id === task.id);
                                  const nextTask = steps[currentStep].tasks[currentTaskIndex + 1];

                                  if (nextTask) {
                                    // Start next task in same step
                                    handleTaskComplete(steps[currentStep].id, nextTask.id);
                                  } else {
                                    // Move to next step
                                    if (currentStep < steps.length - 1) {
                                      setCurrentStep(currentStep + 1);
                                      toast.success(`Step ${currentStep + 1} completed! Moving to next step.`);
                                    } else {
                                      toast.success('🎉 All steps completed! Ready for production launch.');
                                    }
                                  }
                                }}
                                size="sm"
                                variant="outline"
                                className="border-green-300 text-green-700 hover:bg-green-50"
                              >
                                <ArrowRight className="h-3 w-3 mr-2" />
                                {t('guide.btn.nextTask')}
                              </Button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </motion.div>
                ))}

                {/* Navigation */}
                <div className="flex items-center justify-between pt-6 border-t border-gray-200 dark:border-gray-700">
                  <Button
                    variant="outline"
                    onClick={() => setCurrentStep(Math.max(0, currentStep - 1))}
                    disabled={currentStep === 0}
                    className="px-6"
                  >
                    <ArrowLeft className="h-4 w-4 mr-2" />
                    {t('guide.btn.prev')}
                  </Button>

                  <div className="text-center">
                    <div className="text-sm text-gray-600 dark:text-gray-400 mb-1">
                      Step {currentStep + 1} of {steps.length}
                    </div>
                    <div className="text-xs text-gray-500">
                      {steps[currentStep].tasks.filter(t => t.completed).length} of {steps[currentStep].tasks.length} tasks completed
                    </div>
                  </div>

                  <Button
                    onClick={() => setCurrentStep(Math.min(steps.length - 1, currentStep + 1))}
                    disabled={currentStep === steps.length - 1}
                    className="bg-blue-600 hover:bg-blue-700 px-6 text-white"
                  >
                    {t('guide.btn.next')}
                    <ArrowRight className="h-4 w-4 ml-2" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </AnimatePresence>

        {/* Quick Start */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="mt-8"
        >
          <Card className="backdrop-blur-xl bg-blue-600 border-0 shadow-2xl">
            <CardContent className="p-8 text-white text-center">
              <h2 className="text-2xl font-bold mb-4">{t('guide.ready.title')}</h2>
              <p className="mb-6 opacity-90">
                {t('guide.ready.desc')}
              </p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <Button
                  onClick={() => navigate('/business-documents')}
                  className="bg-white text-blue-600 hover:bg-gray-100 shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-300"
                  size="lg"
                >
                  <Upload className="h-5 w-5 mr-2" />
                  {t('guide.ready.btn')}
                  <ArrowRight className="h-5 w-5 ml-2" />
                </Button>
                <Button
                  variant="outline"
                  onClick={() => navigate('/product-catalog')}
                  className="border-white text-white hover:bg-white hover:text-blue-600"
                  size="lg"
                >
                  <Package className="h-5 w-5 mr-2" />
                  Try AI Catalog
                </Button>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div >
  );
}
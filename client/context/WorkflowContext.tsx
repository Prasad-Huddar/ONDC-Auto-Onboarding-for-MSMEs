import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';

interface WorkflowStep {
  id: string;
  name: string;
  description: string;
  completed: boolean;
  progress: number; // 0-100
  data?: any;
  completedAt?: Date;
}

interface WorkflowContextType {
   steps: WorkflowStep[];
   currentStep: string;
   overallProgress: number;
   updateStepProgress: (stepId: string, progress: number, data?: any) => void;
   completeStep: (stepId: string, data?: any) => void;
   setCurrentStep: (stepId: string) => void;
   getStepData: (stepId: string) => any;
   getAllStepData: () => Record<string, any>;
   getWorkflowProgress: () => number;
   isStepCompleted: (stepId: string) => boolean;
   canProceedToStep: (stepId: string) => boolean;
   resetWorkflow: () => void;
}

const initialSteps: WorkflowStep[] = [
  {
    id: 'business-documents',
    name: 'Business Documents',
    description: 'Upload and verify business registration documents',
    completed: false,
    progress: 0
  },
  {
    id: 'product-catalog',
    name: 'Product Catalog',
    description: 'Add and configure your product inventory',
    completed: false,
    progress: 0
  },
  {
    id: 'compliance-check',
    name: 'Compliance Check',
    description: 'Verify ONDC compliance requirements',
    completed: false,
    progress: 0
  },
  {
    id: 'api-testing',
    name: 'API Testing',
    description: 'Test ONDC API integration',
    completed: false,
    progress: 0
  }
];

const WorkflowContext = createContext<WorkflowContextType | undefined>(undefined);

export const useWorkflow = () => {
  const context = useContext(WorkflowContext);
  if (!context) {
    throw new Error('useWorkflow must be used within a WorkflowProvider');
  }
  return context;
};

export const WorkflowProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [steps, setSteps] = useState<WorkflowStep[]>(initialSteps);
  const [currentStep, setCurrentStepState] = useState<string>('business-documents');

  // Load workflow state from localStorage on mount
  useEffect(() => {
    const saved = localStorage.getItem('ondc_workflow_progress');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setSteps(parsed.steps.map((step: any) => ({
          ...step,
          completedAt: step.completedAt ? new Date(step.completedAt) : undefined
        })));
        setCurrentStepState(parsed.currentStep || 'business-documents');
      } catch (error) {
        console.error('Failed to load workflow progress:', error);
      }
    }
  }, []);

  // Save workflow state to localStorage whenever it changes
  useEffect(() => {
    localStorage.setItem('ondc_workflow_progress', JSON.stringify({
      steps,
      currentStep
    }));
  }, [steps, currentStep]);

  const overallProgress = Math.round(
    steps.reduce((sum, step) => sum + step.progress, 0) / steps.length
  );

  const updateStepProgress = (stepId: string, progress: number, data?: any) => {
    setSteps(prev => prev.map(step => 
      step.id === stepId 
        ? { 
            ...step, 
            progress: Math.min(100, Math.max(0, progress)),
            data: data ? { ...step.data, ...data } : step.data
          }
        : step
    ));
  };

  const completeStep = (stepId: string, data?: any) => {
    setSteps(prev => prev.map(step => 
      step.id === stepId 
        ? { 
            ...step, 
            completed: true,
            progress: 100,
            completedAt: new Date(),
            data: data ? { ...step.data, ...data } : step.data
          }
        : step
    ));

    // Auto-advance to next step
    const stepIndex = steps.findIndex(s => s.id === stepId);
    if (stepIndex !== -1 && stepIndex < steps.length - 1) {
      setCurrentStepState(steps[stepIndex + 1].id);
    }
  };

  const setCurrentStep = (stepId: string) => {
    if (canProceedToStep(stepId)) {
      setCurrentStepState(stepId);
    }
  };

  const getStepData = (stepId: string) => {
    const step = steps.find(s => s.id === stepId);
    return step?.data;
  };

  const getAllStepData = () => {
    return steps.reduce((acc, step) => {
      acc[step.id] = step.data;
      return acc;
    }, {} as Record<string, any>);
  };

  const getWorkflowProgress = () => {
    return overallProgress;
  };

  const isStepCompleted = (stepId: string) => {
    const step = steps.find(s => s.id === stepId);
    return step?.completed || false;
  };

  const canProceedToStep = (stepId: string) => {
    const stepIndex = steps.findIndex(s => s.id === stepId);
    if (stepIndex === 0) return true; // First step is always accessible
    
    // Check if previous step is completed
    const previousStep = steps[stepIndex - 1];
    return previousStep?.completed || false;
  };

  const resetWorkflow = () => {
    setSteps(initialSteps);
    setCurrentStepState('business-documents');
    localStorage.removeItem('ondc_workflow_progress');
  };

  return (
    <WorkflowContext.Provider value={{
      steps,
      currentStep,
      overallProgress,
      updateStepProgress,
      completeStep,
      setCurrentStep,
      getStepData,
      getAllStepData,
      getWorkflowProgress,
      isStepCompleted,
      canProceedToStep,
      resetWorkflow
    }}>
      {children}
    </WorkflowContext.Provider>
  );
};
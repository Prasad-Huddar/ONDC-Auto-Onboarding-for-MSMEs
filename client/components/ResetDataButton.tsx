import React, { useState } from 'react';
import { Button } from './ui/button';
import { toast } from 'sonner';
import { RefreshCw } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface ResetDataButtonProps {
  className?: string;
}

export default function ResetDataButton({ className = '' }: ResetDataButtonProps) {
  const { user } = useAuth();
  const [isResetting, setIsResetting] = useState(false);

  const handleReset = async () => {
    const confirmed = window.confirm(
      '⚠️ WARNING: This will delete ALL your onboarding data!\n\n' +
      'This includes:\n' +
      '• Business documents\n' +
      '• Product catalog\n' +
      '• Taxonomy mapping\n' +
      '• Compliance results\n' +
      '• BPP configuration\n\n' +
      'Are you sure you want to start fresh?'
    );

    if (!confirmed) return;

    setIsResetting(true);
    try {
      const response = await fetch('/api/admin/clear-data', {
        method: 'DELETE',
        headers: { 'X-User-Id': user?.id || 'anonymous' }
      });

      const result = await response.json();

      if (result.success) {
        toast.success('All data cleared! You can start fresh now.');
        // Refresh the page
        window.location.reload();
      } else {
        toast.error('Failed to reset data: ' + result.error);
      }
    } catch (error) {
      console.error('Reset error:', error);
      toast.error('Failed to reset data. Please try again.');
    } finally {
      setIsResetting(false);
    }
  };

  // Only show for authenticated users
  if (!user) return null;

  return (
    <div className={`fixed top-[calc(50%+48px)] left-4 z-50 group ${className}`}>
      {/* Floating Button Container with subtle pulse animation */}
      <div className="relative">
        {/* Pulsing background effect */}
        <div className="absolute inset-0 bg-red-500 rounded-full animate-ping opacity-20"></div>

        {/* Main button */}
        <Button
          onClick={handleReset}
          disabled={isResetting}
          className="relative h-12 w-12 rounded-xl bg-gradient-to-br from-red-500 to-red-600 hover:from-red-600 hover:to-red-700 text-white shadow-xl hover:shadow-red-500/30 transition-all duration-300 transform hover:scale-110 hover:-rotate-6 border border-white/30"
          title="Start Fresh - Clear all onboarding data"
        >
          {isResetting ? (
            <RefreshCw className="h-5 w-5 animate-spin" />
          ) : (
            <RefreshCw className="h-5 w-5" />
          )}
        </Button>

        {/* Subtle floating dots for reset style */}
        <div className="absolute -bottom-1 -left-1 w-2 h-2 bg-red-400 rounded-full animate-ping opacity-75"></div>

        {/* Floating Tooltip text that slides up on hover */}
        <div className="absolute top-[calc(100%+8px)] left-1/2 transform -translate-x-1/2 translate-y-3 text-[8px] font-bold tracking-tight text-red-600 dark:text-red-400 bg-white/95 dark:bg-gray-900/95 backdrop-blur-md px-1.5 py-1.5 rounded-md shadow-[0_4px_12px_rgba(239,68,68,0.2)] border border-red-200 dark:border-red-900/50 text-center leading-[1.2] w-[86px] pointer-events-none transition-all duration-300 ease-out opacity-0 group-hover:opacity-100 group-hover:translate-y-0">
          Clear Data &<br/>Re-Upload once again
        </div>
      </div>
    </div>
  );
}
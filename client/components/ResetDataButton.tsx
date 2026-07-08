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

        {/* Tooltip - Now showing on the right since button is on the left */}
        <div className="absolute left-full ml-3 top-1/2 transform -translate-y-1/2 bg-gray-900 text-white text-xs font-medium px-3 py-2 rounded-lg shadow-lg opacity-0 group-hover:opacity-100 transition-all duration-300 whitespace-nowrap">
          Clear All Data (Start Fresh)
          <div className="absolute right-full top-1/2 transform -translate-y-1/2 w-0 h-0 border-t-4 border-b-4 border-r-4 border-transparent border-r-gray-900"></div>
        </div>

        {/* Subtle floating dots for reset style */}
        <div className="absolute -bottom-1 -left-1 w-2 h-2 bg-red-400 rounded-full animate-ping opacity-75"></div>
      </div>
    </div>
  );
}
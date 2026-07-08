import React, { useState, useRef, useEffect } from 'react';
import { useSettings } from '../context/SettingsContext';

interface VideoBackgroundProps {
  src: string;
  darkSrc?: string; // Optional different video for dark mode
  children?: React.ReactNode;
  className?: string;
}

const VideoBackground: React.FC<VideoBackgroundProps> = ({ src, darkSrc, children, className = '' }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isVideoLoaded, setIsVideoLoaded] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const { settings } = useSettings();

  // Determine if dark mode is active
  const isDark = settings.theme === 'dark' ||
    (settings.theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);

  // Use dark video source if provided, otherwise use the same video
  const videoSrc = isDark && darkSrc ? darkSrc : src;

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const handleLoad = () => {
      setIsVideoLoaded(true);
    };

    video.addEventListener('loadeddata', handleLoad);

    // Cleanup event listener
    return () => {
      video.removeEventListener('loadeddata', handleLoad);
    };
  }, []);

  // Reset video loaded state when source changes
  useEffect(() => {
    setIsVideoLoaded(false);
  }, [videoSrc]);

  return (
    <div className={`relative w-full h-full overflow-hidden ${className}`}>
      {/* Video Background */}
      <div className={`absolute inset-0 transition-opacity duration-1000 ${isVideoLoaded ? 'opacity-100' : 'opacity-0'}`}>
        <video
          ref={videoRef}
          autoPlay
          muted={isMuted}
          loop
          playsInline
          preload="metadata"
          className="w-full h-full object-cover object-center"
          style={{ filter: 'brightness(0.5)' }}
          key={videoSrc} // Force re-render when source changes
        >
          <source src={videoSrc} type="video/mp4" />
          Your browser does not support the video tag.
        </video>
        {!isVideoLoaded && (
          <div className={`absolute inset-0 flex items-center justify-center ${isDark
            ? 'bg-gradient-to-br from-gray-950 to-slate-900'
            : 'bg-gradient-to-br from-gray-100 to-gray-200'
            }`}>
            <div className={`text-center ${isDark ? 'text-white' : 'text-gray-700'}`}>
              <div className={`animate-spin rounded-full h-12 w-12 border-b-2 mx-auto mb-4 ${isDark ? 'border-white' : 'border-gray-700'
                }`}></div>
              <p>Loading video...</p>
            </div>
          </div>
        )}
      </div>

      {/* Dark Overlay Always */}
      <div className="absolute inset-0 transition-all duration-500 bg-gradient-to-b from-black/40 via-black/30 to-black/60"></div>

      {/* Content */}
      <div className="relative z-10 h-full">
        {children}
      </div>
    </div>
  );
};

export default VideoBackground;
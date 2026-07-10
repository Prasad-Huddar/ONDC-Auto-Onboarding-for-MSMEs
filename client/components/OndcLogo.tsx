import { useSettings } from '../context/SettingsContext';
import { cn } from '../lib/utils';
import ondcLight from '../../public/ONDC_light.png';
import ondcDark from '../../public/ONDC_Logo (1).png';

interface OndcLogoProps {
  className?: string;
  alt?: string;
}

export default function OndcLogo({ className = "h-8 w-auto object-contain", alt = "ONDC Logo" }: OndcLogoProps) {
  const { settings } = useSettings();
  const isDark = settings.theme === 'dark' ||
    (settings.theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  const logoSrc = isDark ? ondcLight : ondcDark;

  // Make logo 35% bigger in dark theme
  const themeClass = isDark ? "scale-[1.35]" : "";

  return (
    <img
      src={logoSrc}
      alt={alt}
      className={cn(className, themeClass, "transition-transform duration-300")}
    />
  );
}
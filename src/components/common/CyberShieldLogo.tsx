import React from 'react';
import { Shield } from 'lucide-react';

interface CyberShieldLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'hero';
  showText?: boolean;
  className?: string;
}

const FRAME_SIZE_MAP = {
  sm: 'h-8 w-8',
  md: 'h-10 w-10',
  lg: 'h-14 w-14',
  xl: 'h-20 w-20',
  hero: 'h-24 w-24 sm:h-28 sm:w-28',
};

const ICON_SIZE_MAP = {
  sm: 'h-3.5 w-3.5',
  md: 'h-4 w-4',
  lg: 'h-5 w-5',
  xl: 'h-7 w-7',
  hero: 'h-9 w-9',
};

/**
 * Reusable CyberShield Emblem Placeholder.
 * Structured around orbital concentric rings (matching our space telemetry identity)
 * with a clearly marked inner slot where the final SVG emblem can replace <Shield /> later.
 */
export const CyberShieldLogo: React.FC<CyberShieldLogoProps> = ({
  size = 'md',
  showText = false,
  className = '',
}) => {
  return (
    <div className={`inline-flex items-center gap-3 select-none ${className}`}>
      {/* EMBLEM PLACEHOLDER SLOT — Drop final SVG asset inside this container */}
      <div
        role="img"
        aria-label="CyberShield emblem placeholder"
        className={`relative flex items-center justify-center shrink-0 ${FRAME_SIZE_MAP[size]}`}
      >
        <svg viewBox="0 0 64 64" fill="none" className="absolute inset-0 w-full h-full" aria-hidden="true">
          <circle
            cx="32"
            cy="32"
            r="28"
            stroke="#F2F2F3"
            strokeOpacity="0.65"
            strokeWidth="1.6"
            strokeDasharray="28 10 18 10"
          />
          <circle
            cx="32"
            cy="32"
            r="21"
            stroke="#A8A0C8"
            strokeOpacity="0.65"
            strokeWidth="1.2"
            strokeDasharray="16 8"
          />
        </svg>

        <Shield
          className={`relative z-10 text-[#F2F2F3] stroke-[1.6] ${ICON_SIZE_MAP[size]}`}
          aria-hidden="true"
        />
      </div>

      {showText && (
        <span className="font-display font-bold tracking-[0.16em] uppercase text-[#F2F2F3] text-sm sm:text-base leading-none">
          Cyber<span className="text-[#A8A0C8]">Shield</span>
        </span>
      )}
    </div>
  );
};

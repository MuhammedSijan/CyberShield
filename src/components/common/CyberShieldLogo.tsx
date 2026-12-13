import React from 'react';
import { Shield } from 'lucide-react';

interface CyberShieldLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'hero';
  showText?: boolean;
  className?: string;
}

const FRAME_SIZE_MAP = {
  sm: 'h-9 w-9 rounded-lg text-xs',
  md: 'h-10 w-10 rounded-xl text-sm',
  lg: 'h-14 w-14 rounded-2xl text-base',
  xl: 'h-20 w-20 rounded-2xl text-xl',
  hero: 'h-28 w-28 sm:h-32 sm:w-32 rounded-3xl text-2xl',
};

const ICON_SIZE_MAP = {
  sm: 'h-4 w-4',
  md: 'h-5 w-5',
  lg: 'h-6 w-6',
  xl: 'h-9 w-9',
  hero: 'h-12 w-12',
};

/**
 * Shared CyberShield brand placeholder component.
 * Replace the emblem slot container below with the final custom SVG or <img> emblem
 * when ready—all header, sidebar, landing, auth, loading, and ShieldAI surfaces consume this component.
 */
export const CyberShieldLogo: React.FC<CyberShieldLogoProps> = ({
  size = 'md',
  showText = false,
  className = '',
}) => {
  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      {/* Emblem Placeholder Slot: Swap this block for the final SVG/Image asset later */}
      <div
        role="img"
        aria-label="CyberShield emblem placeholder"
        className={`relative flex items-center justify-center shrink-0 bg-[#EFF6F0] border border-dashed border-[#477B60]/45 text-[#477B60] ${FRAME_SIZE_MAP[size]}`}
      >
        <Shield className={`${ICON_SIZE_MAP[size]} stroke-[1.75]`} aria-hidden="true" />
      </div>

      {showText && (
        <span className="font-display font-bold tracking-tight text-[#202A24] text-lg leading-none">
          Cyber<span className="text-[#477B60]">Shield</span>
        </span>
      )}
    </div>
  );
};

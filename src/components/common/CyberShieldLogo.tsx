import React from 'react';

interface CyberShieldLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'hero';
  showText?: boolean;
  className?: string;
}

const SIZE_MAP = {
  sm: 'h-8 w-8',
  md: 'h-10 w-10',
  lg: 'h-14 w-14',
  xl: 'h-24 w-24',
  hero: 'h-32 w-32 sm:h-36 sm:w-36',
};

export const CyberShieldLogo: React.FC<CyberShieldLogoProps> = ({
  size = 'md',
  showText = false,
  className = '',
}) => {
  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <div className="relative flex items-center justify-center shrink-0">
        <svg
          viewBox="0 0 80 80"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={SIZE_MAP[size]}
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="csEmblemRim" x1="12" y1="8" x2="68" y2="72" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#356AE6" />
              <stop offset="65%" stopColor="#2A54C2" />
              <stop offset="100%" stopColor="#55B8A5" />
            </linearGradient>
          </defs>

          {/* Soft dimensional offset plate */}
          <path
            d="M42 7L69 17.5V37.8C69 54.8 56.8 68.5 42 73C27.2 68.5 15 54.8 15 37.8V17.5L42 7Z"
            fill="#202735"
            fillOpacity="0.12"
          />

          {/* Outer Shield Silhouette */}
          <path
            d="M39 5L66 15.5V35.8C66 52.8 53.8 66.5 39 71C24.2 66.5 12 52.8 12 35.8V15.5L39 5Z"
            fill="url(#csEmblemRim)"
          />

          {/* Inner Recessed Deep Ink Crest */}
          <path
            d="M39 11.5L59.8 19.6V35.6C59.8 49 50.2 59.9 39 63.8C27.8 59.9 18.2 49 18.2 35.6V19.6L39 11.5Z"
            fill="#202735"
          />

          {/* Left Light Facet for Subtle Dimensionality */}
          <path
            d="M39 11.5V63.8C27.8 59.9 18.2 49 18.2 35.6V19.6L39 11.5Z"
            fill="#E8E5F7"
            fillOpacity="0.09"
          />

          {/* Central Keyhole-Prism Security Core */}
          <circle cx="39" cy="32" r="8.2" fill="#55B8A5" />
          <path d="M35.4 37.5H42.6L44.5 50.5H33.5L35.4 37.5Z" fill="#E8E5F7" />
          <circle cx="39" cy="32" r="3.4" fill="#202735" />

          {/* Expressive Coral & Lavender Corner Accent Dots */}
          <circle cx="39" cy="18.2" r="2.1" fill="#F18B72" />
        </svg>
      </div>

      {showText && (
        <span className="font-display font-extrabold tracking-tight text-cs-ink text-lg leading-none">
          Cyber<span className="text-cs-cobalt">Shield</span>
        </span>
      )}
    </div>
  );
};

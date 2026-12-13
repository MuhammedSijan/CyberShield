import React from 'react';

export const UrlIllustration: React.FC<{ className?: string }> = ({ className = 'w-14 h-14' }) => (
  <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
    <rect x="8" y="14" width="64" height="46" rx="10" fill="#EFF6F0" stroke="#202A24" strokeWidth="2.2" />
    <path d="M8 26H72" stroke="#202A24" strokeWidth="2.2" />
    <circle cx="17" cy="20" r="2.2" fill="#D65C5C" />
    <circle cx="24" cy="20" r="2.2" fill="#31845B" />
    <rect x="16" y="33" width="34" height="9" rx="4.5" fill="#FFFFFF" stroke="#477B60" strokeWidth="2" />
    <circle cx="56" cy="48" r="11" fill="#31845B" stroke="#202A24" strokeWidth="2.2" />
    <path d="M64 56L72 64" stroke="#202A24" strokeWidth="3" strokeLinecap="round" />
    <path d="M51.5 48L54.8 51.3L61 44.5" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const PhishingIllustration: React.FC<{ className?: string }> = ({ className = 'w-14 h-14' }) => (
  <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
    <rect x="10" y="20" width="54" height="38" rx="9" fill="#FFFFFF" stroke="#202A24" strokeWidth="2.2" />
    <path d="M12 24L37 42L62 24" stroke="#477B60" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="58" cy="52" r="13" fill="#D65C5C" stroke="#202A24" strokeWidth="2.2" />
    <path d="M58 45V53" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" />
    <circle cx="58" cy="58" r="1.8" fill="#FFFFFF" />
  </svg>
);

export const QrIllustration: React.FC<{ className?: string }> = ({ className = 'w-14 h-14' }) => (
  <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
    <rect x="14" y="14" width="52" height="52" rx="11" fill="#FFFFFF" stroke="#202A24" strokeWidth="2.2" />
    <rect x="22" y="22" width="14" height="14" rx="3" fill="#477B60" />
    <rect x="44" y="22" width="14" height="14" rx="3" fill="#202A24" />
    <rect x="22" y="44" width="14" height="14" rx="3" fill="#202A24" />
    <rect x="44" y="44" width="6" height="6" rx="1.5" fill="#31845B" />
    <rect x="52" y="52" width="6" height="6" rx="1.5" fill="#C58A35" />
    <path d="M10 40H70" stroke="#477B60" strokeWidth="2.6" strokeLinecap="round" />
  </svg>
);

export const FileIllustration: React.FC<{ className?: string }> = ({ className = 'w-14 h-14' }) => (
  <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
    <path d="M18 12H46L60 26V66C60 68.2 58.2 70 56 70H18C15.8 70 14 68.2 14 66V16C14 13.8 15.8 12 18 12Z" fill="#EFF6F0" stroke="#202A24" strokeWidth="2.2" />
    <path d="M46 12V26H60" fill="#FFFFFF" stroke="#202A24" strokeWidth="2.2" strokeLinejoin="round" />
    <rect x="22" y="34" width="24" height="5" rx="2.5" fill="#477B60" />
    <rect x="22" y="44" width="18" height="5" rx="2.5" fill="#68736C" fillOpacity="0.4" />
    <circle cx="56" cy="56" r="12" fill="#31845B" stroke="#202A24" strokeWidth="2.2" />
    <path d="M51 56H61M56 51V61" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
  </svg>
);

export const PasswordCheckIllustration: React.FC<{ className?: string }> = ({ className = 'w-14 h-14' }) => (
  <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
    <rect x="12" y="24" width="56" height="24" rx="12" fill="#FFFFFF" stroke="#202A24" strokeWidth="2.2" />
    <circle cx="25" cy="36" r="4" fill="#477B60" />
    <circle cx="37" cy="36" r="4" fill="#477B60" />
    <circle cx="49" cy="36" r="4" fill="#31845B" />
    <rect x="16" y="55" width="48" height="8" rx="4" fill="#DDECE1" stroke="#202A24" strokeWidth="2" />
    <rect x="16" y="55" width="34" height="8" rx="4" fill="#31845B" />
  </svg>
);

export const PasswordGenIllustration: React.FC<{ className?: string }> = ({ className = 'w-14 h-14' }) => (
  <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
    <rect x="18" y="32" width="44" height="34" rx="10" fill="#477B60" stroke="#202A24" strokeWidth="2.2" />
    <path d="M28 32V24C28 17.4 33.4 12 40 12C46.6 12 52 17.4 52 24V32" stroke="#202A24" strokeWidth="2.8" strokeLinecap="round" />
    <circle cx="40" cy="48" r="5" fill="#EFF6F0" />
    <rect x="38" y="51" width="4" height="7" rx="2" fill="#EFF6F0" />
    <circle cx="62" cy="20" r="6" fill="#C58A35" stroke="#202A24" strokeWidth="2" />
  </svg>
);

export const SecretDetectorIllustration: React.FC<{ className?: string }> = ({ className = 'w-14 h-14' }) => (
  <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
    <rect x="10" y="14" width="60" height="52" rx="11" fill="#F0F5F0" stroke="#202A24" strokeWidth="2.2" />
    <path d="M24 34L17 40L24 46" stroke="#477B60" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M56 34L63 40L56 46" stroke="#477B60" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    <rect x="29" y="34" width="22" height="12" rx="6" fill="#D65C5C" />
    <circle cx="35" cy="40" r="2" fill="#FFFFFF" />
    <circle cx="40" cy="40" r="2" fill="#FFFFFF" />
    <circle cx="45" cy="40" r="2" fill="#FFFFFF" />
  </svg>
);

export const ShieldAiIllustration: React.FC<{ className?: string }> = ({ className = 'w-14 h-14' }) => (
  <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
    <rect x="14" y="18" width="52" height="40" rx="16" fill="#EFF6F0" stroke="#202A24" strokeWidth="2.2" />
    <path d="M28 58L22 68L38 58" fill="#EFF6F0" stroke="#202A24" strokeWidth="2.2" strokeLinejoin="round" />
    <circle cx="31" cy="38" r="4.5" fill="#477B60" />
    <circle cx="49" cy="38" r="4.5" fill="#31845B" />
    <path d="M35 47C37 49 43 49 45 47" stroke="#202A24" strokeWidth="2.2" strokeLinecap="round" />
    <path d="M62 10L64 15L69 17L64 19L62 24L60 19L55 17L60 15L62 10Z" fill="#477B60" />
  </svg>
);

export const HubIllustration: React.FC<{ className?: string }> = ({ className = 'w-14 h-14' }) => (
  <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
    <rect x="10" y="14" width="28" height="24" rx="7" fill="#477B60" stroke="#202A24" strokeWidth="2.2" />
    <rect x="42" y="14" width="28" height="24" rx="7" fill="#EFF6F0" stroke="#202A24" strokeWidth="2.2" />
    <rect x="10" y="42" width="28" height="24" rx="7" fill="#FFFFFF" stroke="#202A24" strokeWidth="2.2" />
    <rect x="42" y="42" width="28" height="24" rx="7" fill="#DDECE1" stroke="#202A24" strokeWidth="2.2" />
    <circle cx="56" cy="54" r="5" fill="#477B60" />
  </svg>
);

export const ReportsIllustration: React.FC<{ className?: string }> = ({ className = 'w-14 h-14' }) => (
  <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
    <rect x="16" y="14" width="48" height="54" rx="10" fill="#FFFFFF" stroke="#202A24" strokeWidth="2.2" />
    <rect x="28" y="8" width="24" height="11" rx="5.5" fill="#DDECE1" stroke="#202A24" strokeWidth="2.2" />
    <rect x="25" y="30" width="30" height="5" rx="2.5" fill="#477B60" />
    <rect x="25" y="41" width="22" height="5" rx="2.5" fill="#C58A35" />
    <rect x="25" y="52" width="26" height="5" rx="2.5" fill="#D65C5C" />
  </svg>
);

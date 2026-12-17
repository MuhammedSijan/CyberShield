import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';

// Deterministic star coordinates to avoid layout shift or flicker across renders
const STARS = [
  { x: 6, y: 12, r: 1, o: 0.55 },
  { x: 14, y: 28, r: 1.2, o: 0.7 },
  { x: 22, y: 9, r: 0.9, o: 0.45 },
  { x: 31, y: 21, r: 1.4, o: 0.65 },
  { x: 39, y: 14, r: 0.8, o: 0.4 },
  { x: 47, y: 7, r: 1.1, o: 0.6 },
  { x: 54, y: 25, r: 1.3, o: 0.75 },
  { x: 63, y: 11, r: 0.9, o: 0.5 },
  { x: 71, y: 20, r: 1.5, o: 0.8 },
  { x: 79, y: 8, r: 1, o: 0.5 },
  { x: 88, y: 24, r: 1.2, o: 0.65 },
  { x: 94, y: 15, r: 0.9, o: 0.45 },
  { x: 11, y: 42, r: 1, o: 0.4 },
  { x: 25, y: 37, r: 1.2, o: 0.55 },
  { x: 42, y: 34, r: 0.8, o: 0.35 },
  { x: 66, y: 39, r: 1.1, o: 0.5 },
  { x: 83, y: 43, r: 1.3, o: 0.6 },
  { x: 18, y: 55, r: 0.9, o: 0.3 },
  { x: 51, y: 48, r: 1, o: 0.35 },
  { x: 76, y: 52, r: 0.9, o: 0.4 },
  { x: 91, y: 35, r: 1.1, o: 0.55 },
  { x: 4, y: 31, r: 1.1, o: 0.5 },
  { x: 59, y: 16, r: 0.8, o: 0.4 },
  { x: 35, y: 48, r: 1, o: 0.35 },
];

export const StarfieldLayer: React.FC<{ subtle?: boolean; className?: string }> = ({
  subtle = false,
  className = '',
}) => {
  const prefersReducedMotion = useReducedMotion();

  return (
    <div className={`pointer-events-none select-none overflow-hidden ${className}`} aria-hidden="true">
      <svg viewBox="0 0 100 60" preserveAspectRatio="xMidYMid slice" className="w-full h-full">
        {STARS.map((star, idx) => (
          <circle
            key={idx}
            cx={star.x}
            cy={star.y}
            r={star.r * 0.14}
            fill="#F2F2F3"
            fillOpacity={subtle ? star.o * 0.45 : star.o}
          />
        ))}
      </svg>

      {!prefersReducedMotion && !subtle && (
        <motion.div
          animate={{ opacity: [0.18, 0.36, 0.18] }}
          transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute top-[12%] right-[18%] h-1 w-1 rounded-full bg-[#A8A0C8] shadow-[0_0_12px_3px_rgba(168,160,200,0.45)]"
        />
      )}
    </div>
  );
};

/**
 * Reference 1 inspired planetary/lunar horizon curvature with monochrome cloud surface glow.
 */
export const PlanetaryHorizonVisual: React.FC<{ className?: string }> = ({ className = '' }) => {
  const prefersReducedMotion = useReducedMotion();

  return (
    <div className={`pointer-events-none select-none overflow-hidden ${className}`} aria-hidden="true">
      <svg
        viewBox="0 0 1440 520"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        preserveAspectRatio="xMidYMax slice"
        className="w-full h-full"
      >
        <defs>
          <radialGradient id="planetRimGlow" cx="50%" cy="100%" r="72%" fx="50%" fy="86%">
            <stop offset="0%" stopColor="#F2F2F3" stopOpacity="0.9" />
            <stop offset="16%" stopColor="#B8BCC4" stopOpacity="0.5" />
            <stop offset="34%" stopColor="#A8A0C8" stopOpacity="0.16" />
            <stop offset="68%" stopColor="#17191D" stopOpacity="0" />
          </radialGradient>

          <radialGradient id="planetBody" cx="50%" cy="18%" r="78%">
            <stop offset="0%" stopColor="#6D727B" />
            <stop offset="18%" stopColor="#353942" />
            <stop offset="48%" stopColor="#1B1E24" />
            <stop offset="100%" stopColor="#101114" />
          </radialGradient>

          <linearGradient id="horizonArcStroke" x1="120" y1="260" x2="1320" y2="260" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F2F2F3" stopOpacity="0.02" />
            <stop offset="28%" stopColor="#D6D9DF" stopOpacity="0.45" />
            <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.95" />
            <stop offset="72%" stopColor="#A8A0C8" stopOpacity="0.48" />
            <stop offset="100%" stopColor="#F2F2F3" stopOpacity="0.02" />
          </linearGradient>

          <filter id="cloudNoise" x="-5%" y="-5%" width="110%" height="110%">
            <feTurbulence type="fractalNoise" baseFrequency="0.012 0.045" numOctaves="4" seed="17" result="noise" />
            <feColorMatrix
              type="matrix"
              values="0 0 0 0 0.85  0 0 0 0 0.87  0 0 0 0 0.9  0 0 0 0.34 0"
              result="clouds"
            />
          </filter>

          <clipPath id="planetClip">
            <ellipse cx="720" cy="860" rx="1120" ry="675" />
          </clipPath>
        </defs>

        {/* Outer atmospheric halo */}
        <ellipse cx="720" cy="495" rx="920" ry="380" fill="url(#planetRimGlow)" />

        {/* Faint orbital trajectory arcs in deep space */}
        <ellipse
          cx="720"
          cy="860"
          rx="1210"
          ry="745"
          stroke="#343840"
          strokeWidth="1"
          strokeDasharray="4 8"
          opacity="0.7"
        />
        <ellipse
          cx="720"
          cy="860"
          rx="1165"
          ry="710"
          stroke="#A8A0C8"
          strokeOpacity="0.22"
          strokeWidth="1"
        />

        {/* Planetary Sphere Body + Atmospheric Cloud Strata */}
        <g clipPath="url(#planetClip)">
          <ellipse cx="720" cy="860" rx="1120" ry="675" fill="url(#planetBody)" />
          {/* Procedural monochrome cloud turbulence clipped inside planet curvature */}
          <rect x="0" y="170" width="1440" height="360" filter="url(#cloudNoise)" opacity="0.65" />
          {/* Atmospheric curved shadow strata */}
          <path
            d="M120 270C380 215 620 205 900 228C1120 245 1290 275 1380 315V520H120V270Z"
            fill="#101114"
            fillOpacity="0.45"
          />
          <path
            d="M0 320C320 250 670 255 1020 285C1220 302 1360 330 1440 360V520H0V320Z"
            fill="#101114"
            fillOpacity="0.68"
          />
        </g>

        {/* Crisp Luminous Horizon Rim */}
        <ellipse
          cx="720"
          cy="860"
          rx="1120"
          ry="675"
          stroke="url(#horizonArcStroke)"
          strokeWidth="2.2"
        />

        {/* Subtle telemetry coordinate tick marks along upper orbital ring */}
        <motion.g
          animate={prefersReducedMotion ? undefined : { opacity: [0.45, 0.85, 0.45] }}
          transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
        >
          <circle cx="420" cy="212" r="2.5" fill="#F2F2F3" />
          <circle cx="1012" cy="216" r="2.5" fill="#A8A0C8" />
        </motion.g>
      </svg>
    </div>
  );
};

/**
 * Stylized orbital reconnaissance telemetry illustration.
 * Seamless full-bleed schematic SVG artwork designed to integrate directly into the About
 * section background with a diagonal satellite light beam, comic-inspired hatch strata,
 * and smooth radial/edge fading into #101114.
 */
export const OrbitalReconVisual: React.FC<{
  className?: string;
  reducedMotion?: boolean;
  fitMode?: 'slice' | 'meet';
}> = ({
  className = '',
  reducedMotion = false,
  fitMode = 'slice',
}) => {
  const prefersReduced = useReducedMotion() || reducedMotion;

  return (
    <div
      className={`relative w-full h-full pointer-events-none select-none overflow-hidden ${className}`}
      aria-hidden="true"
      style={
        fitMode === 'meet'
          ? undefined
          : {
              WebkitMaskImage:
                'linear-gradient(to right, rgba(0,0,0,0.08) 0%, rgba(0,0,0,0.65) 24%, rgba(0,0,0,1) 50%, rgba(0,0,0,0.96) 94%, rgba(0,0,0,0) 100%)',
              maskImage:
                'linear-gradient(to right, rgba(0,0,0,0.08) 0%, rgba(0,0,0,0.65) 24%, rgba(0,0,0,1) 50%, rgba(0,0,0,0.96) 94%, rgba(0,0,0,0) 100%)',
            }
      }
    >
      <StarfieldLayer className="absolute inset-0 opacity-70" />

      <svg
        viewBox={fitMode === 'meet' ? '310 65 650 455' : '0 0 1120 560'}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        preserveAspectRatio={fitMode === 'meet' ? 'xMidYMid meet' : 'xMidYMid slice'}
        className="relative z-10 w-full h-full block"
      >
        <defs>
          {/* Subtle comic-book / technical schematic tonal hatching */}
          <pattern id="comicHatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(32)">
            <line x1="0" y1="0" x2="0" y2="8" stroke="#A3A6AD" strokeOpacity="0.1" strokeWidth="1" />
          </pattern>

          {/* Subtle diagonal satellite beam locked to spacecraft dish origin (0,14) */}
          <linearGradient id="satelliteSweepBeam" x1="0" y1="14" x2="-520" y2="335" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#A8A0C8" stopOpacity="0.34" />
            <stop offset="35%" stopColor="#A8A0C8" stopOpacity="0.16" />
            <stop offset="72%" stopColor="#8B9DB4" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#101114" stopOpacity="0" />
          </linearGradient>

          <linearGradient id="scanConeGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#A8A0C8" stopOpacity="0.42" />
            <stop offset="100%" stopColor="#A8A0C8" stopOpacity="0.02" />
          </linearGradient>

          <linearGradient id="reconHorizon" x1="160" y1="360" x2="1100" y2="520" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#14161A" />
            <stop offset="52%" stopColor="#2A2E38" />
            <stop offset="100%" stopColor="#16181E" />
          </linearGradient>

          <linearGradient id="reconEdgeFadeTop" x1="0" y1="0" x2="0" y2="76" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#101114" stopOpacity="1" />
            <stop offset="100%" stopColor="#101114" stopOpacity="0" />
          </linearGradient>

          <linearGradient id="reconEdgeFadeBottom" x1="0" y1="465" x2="0" y2="560" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#101114" stopOpacity="0" />
            <stop offset="100%" stopColor="#101114" stopOpacity="1" />
          </linearGradient>
        </defs>

        {/* Stylized Orbital Arc Trajectories */}
        <path d="M60 220 Q 590 68 1090 218" stroke="#343840" strokeWidth="1" />
        <path d="M20 285 Q 600 132 1105 288" stroke="#343840" strokeWidth="1" strokeDasharray="3 6" />
        <path d="M120 355 Q 620 205 1085 352" stroke="#A8A0C8" strokeOpacity="0.28" strokeWidth="1" />

        {/* Stylized Planetary Limb with Schematic Comic Hatch Shading */}
        <path
          d="M110 432 C 340 345, 620 336, 900 375 C 1005 390, 1075 412, 1120 435 L 1120 560 L 110 560 Z"
          fill="url(#reconHorizon)"
        />
        <path
          d="M110 432 C 340 345, 620 336, 900 375 C 1005 390, 1075 412, 1120 435 L 1120 560 L 110 560 Z"
          fill="url(#comicHatch)"
        />
        <path
          d="M110 432 C 340 345, 620 336, 900 375 C 1005 390, 1075 412, 1120 435"
          stroke="#A3A6AD"
          strokeOpacity="0.52"
          strokeWidth="1.6"
        />
        <path
          d="M190 462 C 420 388, 690 388, 975 430"
          stroke="#A8A0C8"
          strokeOpacity="0.24"
          strokeWidth="1"
          strokeDasharray="4 7"
        />

        {/* Vertical Verification Beam at Orbital Relay Node */}
        <motion.polygon
          points="795,252 742,438 848,438"
          fill="url(#scanConeGrad)"
          animate={prefersReduced ? undefined : { opacity: [0.55, 0.9, 0.55] }}
          transition={{ duration: 5.5, repeat: Infinity, ease: 'easeInOut' }}
        />
        <ellipse
          cx="795"
          cy="438"
          rx="48"
          ry="9"
          fill="#A8A0C8"
          fillOpacity="0.16"
          stroke="#A8A0C8"
          strokeOpacity="0.5"
          strokeWidth="1"
        />
        <circle cx="795" cy="438" r="2.8" fill="#F2F2F3" />

        {/* Restored Orbital Reconnaissance Satellite + Co-Moving Connected Scanning Beam */}
        <g transform="translate(835, 128)" data-testid="orbital-satellite-group">
          <motion.g
            animate={prefersReduced ? undefined : { y: [0, -5, 0] }}
            transition={{ duration: 7.5, repeat: Infinity, ease: 'easeInOut' }}
          >
            {/* Diagonal Scanning Beam anchored strictly at dish emitter tip (0, 18) */}
            <motion.polygon
              data-testid="orbital-satellite-beam"
              points="-4,16 -565,318 -365,404 6,19"
              fill="url(#satelliteSweepBeam)"
              animate={prefersReduced ? undefined : { opacity: [0.78, 1, 0.78] }}
              transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
            />

            {/* Tilted Spacecraft Assembly centered over (0, 0) */}
            <g transform="rotate(-18)">
              {/* Connecting Solar Array Struts */}
              <line x1="-22" y1="0" x2="22" y2="0" stroke="#A3A6AD" strokeWidth="1.6" />

              {/* Port Solar Wing Panel */}
              <g>
                <rect x="-56" y="-8" width="38" height="16" rx="1.5" fill="#1D2025" stroke="#B8BCC4" strokeWidth="1.2" />
                <line x1="-47" y1="-8" x2="-47" y2="8" stroke="#8B9DB4" strokeOpacity="0.65" strokeWidth="0.9" />
                <line x1="-38" y1="-8" x2="-38" y2="8" stroke="#8B9DB4" strokeOpacity="0.65" strokeWidth="0.9" />
                <line x1="-29" y1="-8" x2="-29" y2="8" stroke="#8B9DB4" strokeOpacity="0.65" strokeWidth="0.9" />
                <line x1="-56" y1="0" x2="-18" y2="0" stroke="#8B9DB4" strokeOpacity="0.45" strokeWidth="0.8" />
              </g>

              {/* Starboard Solar Wing Panel */}
              <g>
                <rect x="18" y="-8" width="38" height="16" rx="1.5" fill="#1D2025" stroke="#B8BCC4" strokeWidth="1.2" />
                <line x1="27" y1="-8" x2="27" y2="8" stroke="#8B9DB4" strokeOpacity="0.65" strokeWidth="0.9" />
                <line x1="36" y1="-8" x2="36" y2="8" stroke="#8B9DB4" strokeOpacity="0.65" strokeWidth="0.9" />
                <line x1="45" y1="-8" x2="45" y2="8" stroke="#8B9DB4" strokeOpacity="0.65" strokeWidth="0.9" />
                <line x1="18" y1="0" x2="56" y2="0" stroke="#8B9DB4" strokeOpacity="0.45" strokeWidth="0.8" />
              </g>

              {/* Central Spacecraft Bus */}
              <rect x="-14" y="-11" width="28" height="22" rx="2" fill="#E4E6EB" stroke="#101114" strokeWidth="1.3" />
              <rect x="-9" y="-6" width="18" height="6" rx="1" fill="#17191D" />
              <rect x="-9" y="3" width="18" height="3" fill="#8B9DB4" fillOpacity="0.6" />
              {/* Antenna mast */}
              <line x1="0" y1="-11" x2="0" y2="-19" stroke="#B8BCC4" strokeWidth="1.2" />
              <circle cx="0" cy="-20" r="1.8" fill="#A8A0C8" />

              {/* Observation Module + Parabolic Scanner Dish */}
              <path d="M-8 11 L0 19 L8 11 Z" fill="#24272D" stroke="#A8A0C8" strokeWidth="1.3" />
              <circle cx="0" cy="19" r="3" fill="#A8A0C8" />
              <circle cx="0" cy="19" r="1.4" fill="#F2F2F3" />
            </g>
          </motion.g>
        </g>

        {/* Connected Waypoint Telemetry Trace */}
        <line x1="460" y1="418" x2="588" y2="290" stroke="#747982" strokeWidth="0.9" strokeDasharray="2 4" />
        <line x1="588" y1="290" x2="695" y2="236" stroke="#A8A0C8" strokeOpacity="0.45" strokeWidth="0.9" strokeDasharray="2 4" />
        <line x1="695" y1="236" x2="795" y2="252" stroke="#A8A0C8" strokeOpacity="0.55" strokeWidth="0.9" strokeDasharray="2 4" />

        {/* Node 1: Local Rules */}
        <g transform="translate(460, 418)">
          <circle cx="0" cy="0" r="14" stroke="#747982" strokeWidth="0.8" strokeDasharray="2 3" />
          <circle cx="0" cy="0" r="3.8" fill="#F2F2F3" />
          <text x="18" y="-5" fill="#F2F2F3" fontSize="10" fontFamily="IBM Plex Mono, monospace" fontWeight="500">
            01 // LOCAL PARSER
          </text>
          <text x="18" y="8" fill="#A3A6AD" fontSize="9" fontFamily="IBM Plex Mono, monospace">
            IN-BROWSER RULES
          </text>
        </g>

        {/* Node 2: Signal Matrix */}
        <g transform="translate(588, 290)">
          <circle cx="0" cy="0" r="5" fill="#1D2025" stroke="#F2F2F3" strokeWidth="1.4" />
          <text x="-118" y="-8" fill="#F2F2F3" fontSize="10" fontFamily="IBM Plex Mono, monospace" fontWeight="500">
            02 // SIGNALS
          </text>
          <text x="-118" y="5" fill="#A3A6AD" fontSize="9" fontFamily="IBM Plex Mono, monospace">
            HASHES &amp; TOKENS
          </text>
        </g>

        {/* Node 3: Reputation */}
        <g transform="translate(695, 236)">
          <circle cx="0" cy="0" r="5" fill="#1D2025" stroke="#8B9DB4" strokeWidth="1.4" />
          <text x="-46" y="-18" fill="#F2F2F3" fontSize="10" fontFamily="IBM Plex Mono, monospace" fontWeight="500">
            03 // THREAT INTEL
          </text>
          <text x="-46" y="-5" fill="#8B9DB4" fontSize="9" fontFamily="IBM Plex Mono, monospace">
            MULTI-PROVIDER CHECK
          </text>
        </g>

        {/* Node 4: Risk Engine */}
        <g transform="translate(795, 252)">
          <circle cx="0" cy="0" r="7" fill="#A8A0C8" fillOpacity="0.22" stroke="#A8A0C8" strokeWidth="1.4" />
          <circle cx="0" cy="0" r="3" fill="#F2F2F3" />
          <text x="16" y="-5" fill="#F2F2F3" fontSize="10" fontFamily="IBM Plex Mono, monospace" fontWeight="600">
            04 // RISK ENGINE
          </text>
          <text x="16" y="8" fill="#A8A0C8" fontSize="9" fontFamily="IBM Plex Mono, monospace">
            EVIDENCE + AI ASSIST
          </text>
        </g>

        {/* Soft Top & Bottom Boundary Fades into #101114 (kept shallow above satellite) */}
        <rect x="0" y="0" width="1120" height="76" fill="url(#reconEdgeFadeTop)" />
        <rect x="0" y="430" width="1120" height="130" fill="url(#reconEdgeFadeBottom)" />
      </svg>
    </div>
  );
};

/**
 * Independently animated orbital shield centerpiece for Capabilities Matrix.
 * Keeps the central shield outline stable while rotating surrounding outer,
 * inner, and dotted rings at staggered velocities + subtle scan pulse.
 */
export const CapabilitiesOrbitalCore: React.FC<{
  children: React.ReactNode;
  reducedMotion?: boolean;
}> = ({ children, reducedMotion = false }) => {
  const prefersReduced = useReducedMotion() || reducedMotion;

  return (
    <div className="relative z-10 w-64 h-64 sm:w-72 sm:h-72 rounded-full border border-[#343840] bg-[#101114] flex flex-col items-center justify-center text-center p-6 shadow-space-panel overflow-visible">
      {/* Subtle Outward Scan Signal Propagation */}
      {!prefersReduced && (
        <motion.div
          animate={{ scale: [0.72, 1.12], opacity: [0.34, 0] }}
          transition={{ duration: 4.6, repeat: Infinity, ease: 'easeOut' }}
          className="absolute inset-0 rounded-full border border-[#A8A0C8]/50 pointer-events-none"
          aria-hidden="true"
        />
      )}

      {/* Outer Orbital Ring — Slow Clockwise Rotation + Sweeping Nodes */}
      <motion.svg
        viewBox="0 0 288 288"
        fill="none"
        animate={prefersReduced ? undefined : { rotate: 360 }}
        transition={{ duration: 46, repeat: Infinity, ease: 'linear' }}
        className="absolute inset-0 w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        <circle
          cx="144"
          cy="144"
          r="138"
          stroke="#A8A0C8"
          strokeOpacity="0.32"
          strokeWidth="1"
          strokeDasharray="64 26 32 22"
        />
        <circle cx="144" cy="6" r="2.6" fill="#F2F2F3" fillOpacity="0.85" />
        <circle cx="282" cy="144" r="2.2" fill="#A8A0C8" fillOpacity="0.8" />
      </motion.svg>

      {/* Middle Dotted Ring — Independent Medium Counter-Clockwise Drift */}
      <motion.svg
        viewBox="0 0 288 288"
        fill="none"
        animate={prefersReduced ? undefined : { rotate: -360 }}
        transition={{ duration: 34, repeat: Infinity, ease: 'linear' }}
        className="absolute inset-0 w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        <circle
          cx="144"
          cy="144"
          r="124"
          stroke="#A8A0C8"
          strokeOpacity="0.4"
          strokeWidth="1.15"
          strokeDasharray="3 7"
        />
        <motion.circle
          cx="144"
          cy="20"
          r="2.4"
          fill="#8B9DB4"
          animate={prefersReduced ? undefined : { opacity: [0.35, 0.95, 0.35] }}
          transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.circle
          cx="20"
          cy="144"
          r="2.4"
          fill="#A8A0C8"
          animate={prefersReduced ? undefined : { opacity: [0.85, 0.3, 0.85] }}
          transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
        />
      </motion.svg>

      {/* Inner Orbital Ring — Independent Gentle Clockwise Spin */}
      <motion.svg
        viewBox="0 0 288 288"
        fill="none"
        animate={prefersReduced ? undefined : { rotate: 360 }}
        transition={{ duration: 24, repeat: Infinity, ease: 'linear' }}
        className="absolute inset-0 w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        <circle
          cx="144"
          cy="144"
          r="109"
          stroke="#343840"
          strokeOpacity="0.95"
          strokeWidth="1"
          strokeDasharray="24 14"
        />
        <circle cx="144" cy="253" r="2" fill="#A8A0C8" fillOpacity="0.7" />
      </motion.svg>

      {/* Stationary Center Content with Gentle Breathing Emblem */}
      <motion.div
        animate={prefersReduced ? undefined : { scale: [1, 1.025, 1] }}
        transition={{ duration: 4.2, repeat: Infinity, ease: 'easeInOut' }}
        className="relative z-10 flex flex-col items-center"
      >
        {children}
      </motion.div>
    </div>
  );
};

/**
 * Restrained atmospheric deep-space canvas used behind authenticated workspaces.
 */
export const WorkspaceStarfield: React.FC = () => {
  const prefersReducedMotion = useReducedMotion();

  return (
    <div
      className="fixed inset-0 pointer-events-none z-0 overflow-hidden bg-[#101114]"
      aria-hidden="true"
    >
      {/* Faint top ambient illumination */}
      <div
        className="absolute -top-48 left-1/3 w-[680px] h-[380px] rounded-full opacity-[0.07]"
        style={{
          background: 'radial-gradient(circle, #A8A0C8 0%, rgba(16,17,20,0) 70%)',
        }}
      />

      {/* Restrained Starfield */}
      <StarfieldLayer subtle className="absolute inset-0 opacity-65" />

      {/* Subtle Orbital Ring Curves & Horizon Glow at Bottom */}
      <svg
        viewBox="0 0 1440 900"
        fill="none"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 w-full h-full opacity-45"
      >
        <circle
          cx="1180"
          cy="820"
          r="540"
          stroke="#343840"
          strokeOpacity="0.45"
          strokeWidth="1"
          strokeDasharray="4 10"
        />
        <circle cx="1180" cy="820" r="410" stroke="#343840" strokeOpacity="0.3" strokeWidth="1" />
        <ellipse
          cx="720"
          cy="1180"
          rx="1050"
          ry="380"
          fill="#17191D"
          fillOpacity="0.7"
          stroke="#343840"
          strokeOpacity="0.4"
          strokeWidth="1"
        />
      </svg>

      {/* Ultra-slow orbital drift accent */}
      {!prefersReducedMotion && (
        <motion.div
          animate={{ y: [0, -10, 0], opacity: [0.15, 0.28, 0.15] }}
          transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute bottom-[18%] left-[12%] h-1 w-1 rounded-full bg-[#8B9DB4]"
        />
      )}
    </div>
  );
};

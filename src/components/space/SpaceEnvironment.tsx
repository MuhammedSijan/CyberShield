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
 * Reference 2 & 4 inspired orbital reconnaissance telemetry visual.
 * Maps orbital satellite scans, dotted trajectories, and violet scan beam to security telemetry.
 */
export const OrbitalReconVisual: React.FC<{ className?: string }> = ({ className = '' }) => {
  const prefersReducedMotion = useReducedMotion();

  return (
    <div className={`relative w-full overflow-hidden cs-panel-deep ${className}`}>
      <StarfieldLayer className="absolute inset-0 opacity-75" />

      <svg
        viewBox="0 0 960 440"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="relative z-10 w-full h-auto block"
        aria-label="Orbital security inspection layers illustration"
      >
        <defs>
          <linearGradient id="scanConeGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#A8A0C8" stopOpacity="0.58" />
            <stop offset="100%" stopColor="#A8A0C8" stopOpacity="0.03" />
          </linearGradient>
          <linearGradient id="reconHorizon" x1="0" y1="290" x2="960" y2="390" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#262930" />
            <stop offset="50%" stopColor="#464B56" />
            <stop offset="100%" stopColor="#1B1E24" />
          </linearGradient>
          <linearGradient id="reconFog" x1="0" y1="260" x2="0" y2="440" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#D6D9DF" stopOpacity="0.14" />
            <stop offset="45%" stopColor="#24272D" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#101114" stopOpacity="1" />
          </linearGradient>
        </defs>

        {/* Orbital Arc Trajectories */}
        <path d="M40 165 Q 480 45 920 190" stroke="#343840" strokeWidth="1" />
        <path d="M20 225 Q 480 95 940 245" stroke="#343840" strokeWidth="1" strokeDasharray="3 5" />
        <path d="M80 280 Q 490 165 910 295" stroke="#A8A0C8" strokeOpacity="0.35" strokeWidth="1" />

        {/* Atmospheric Cloud Strata Horizon */}
        <path
          d="M0 315 C 180 265, 390 258, 600 282 C 760 298, 870 322, 960 348 L 960 440 L 0 440 Z"
          fill="url(#reconHorizon)"
        />
        <path
          d="M0 315 C 180 265, 390 258, 600 282 C 760 298, 870 322, 960 348"
          stroke="#A3A6AD"
          strokeOpacity="0.45"
          strokeWidth="1.5"
        />
        <path
          d="M0 350 C 210 308, 430 310, 680 335 C 800 348, 895 365, 960 385 L 960 440 L 0 440 Z"
          fill="url(#reconFog)"
        />

        {/* Restrained Violet Scan Cone from Orbital Relay Node */}
        <motion.polygon
          points="706,192 652,368 760,368"
          fill="url(#scanConeGrad)"
          animate={prefersReducedMotion ? undefined : { opacity: [0.65, 0.95, 0.65] }}
          transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
        />
        <ellipse cx="706" cy="368" rx="46" ry="9" fill="#A8A0C8" fillOpacity="0.22" stroke="#A8A0C8" strokeOpacity="0.55" strokeWidth="1" />
        <circle cx="706" cy="368" r="3" fill="#F2F2F3" />

        {/* Satellite Silhouette in Upper Right Orbit */}
        <g transform="translate(745, 72) rotate(-14)">
          <rect x="14" y="8" width="18" height="12" fill="#F2F2F3" stroke="#101114" strokeWidth="1" />
          <rect x="-12" y="10" width="22" height="8" fill="#8B9DB4" fillOpacity="0.7" stroke="#A3A6AD" strokeWidth="0.8" />
          <rect x="36" y="10" width="22" height="8" fill="#8B9DB4" fillOpacity="0.7" stroke="#A3A6AD" strokeWidth="0.8" />
          <line x1="23" y1="20" x2="23" y2="28" stroke="#F2F2F3" strokeWidth="1.2" />
        </g>

        {/* Trajectory Lines & Floating Security Waypoint Nodes */}
        <line x1="275" y1="355" x2="465" y2="215" stroke="#747982" strokeWidth="0.9" strokeDasharray="2 4" />
        <line x1="465" y1="215" x2="590" y2="175" stroke="#A8A0C8" strokeOpacity="0.5" strokeWidth="0.9" strokeDasharray="2 4" />
        <line x1="590" y1="175" x2="706" y2="192" stroke="#A8A0C8" strokeOpacity="0.6" strokeWidth="0.9" strokeDasharray="2 4" />

        {/* Telemetry Node 1: Input Probe */}
        <g transform="translate(275, 355)">
          <circle cx="0" cy="0" r="14" stroke="#747982" strokeWidth="0.8" strokeDasharray="2 3" />
          <circle cx="0" cy="0" r="4" fill="#F2F2F3" />
          <text x="16" y="-8" fill="#F2F2F3" fontSize="10" fontFamily="IBM Plex Mono, monospace" fontWeight="500">
            01 // LOCAL PARSER
          </text>
          <text x="16" y="6" fill="#747982" fontSize="9" fontFamily="IBM Plex Mono, monospace">
            IN-BROWSER RULES
          </text>
        </g>

        {/* Telemetry Node 2: Evidence */}
        <g transform="translate(465, 215)">
          <circle cx="0" cy="0" r="5" fill="#1D2025" stroke="#F2F2F3" strokeWidth="1.5" />
          <line x1="-18" y1="0" x2="-92" y2="0" stroke="#343840" strokeWidth="1" />
          <text x="-200" y="-4" fill="#F2F2F3" fontSize="10" fontFamily="IBM Plex Mono, monospace" fontWeight="500">
            02 // SIGNAL MATRIX
          </text>
          <text x="-200" y="9" fill="#A3A6AD" fontSize="9" fontFamily="IBM Plex Mono, monospace">
            HASHES &amp; HEADERS
          </text>
        </g>

        {/* Telemetry Node 3: Reputation */}
        <g transform="translate(590, 175)">
          <circle cx="0" cy="0" r="5" fill="#1D2025" stroke="#8B9DB4" strokeWidth="1.5" />
          <text x="-38" y="-16" fill="#F2F2F3" fontSize="10" fontFamily="IBM Plex Mono, monospace" fontWeight="500">
            03 // VIRUSTOTAL
          </text>
          <text x="-38" y="-4" fill="#8B9DB4" fontSize="9" fontFamily="IBM Plex Mono, monospace">
            EXTERNAL CHECK
          </text>
        </g>

        {/* Telemetry Node 4: Risk + ShieldAI */}
        <g transform="translate(706, 192)">
          <circle cx="0" cy="0" r="7" fill="#A8A0C8" fillOpacity="0.25" stroke="#A8A0C8" strokeWidth="1.5" />
          <circle cx="0" cy="0" r="3" fill="#F2F2F3" />
          <text x="16" y="-6" fill="#F2F2F3" fontSize="10" fontFamily="IBM Plex Mono, monospace" fontWeight="600">
            04 // RISK ENGINE
          </text>
          <text x="16" y="8" fill="#A8A0C8" fontSize="9" fontFamily="IBM Plex Mono, monospace">
            WEIGHTED SCORING + AI
          </text>
        </g>

        {/* Bottom Scale Legend */}
        <text x="28" y="422" fill="#747982" fontSize="9" fontFamily="IBM Plex Mono, monospace">
          LAYER: DETERMINISTIC + OPTIONAL GEMINI ASSIST
        </text>
        <text x="790" y="422" fill="#747982" fontSize="9" fontFamily="IBM Plex Mono, monospace">
          ALTITUDE // VERIFIED TELEMETRY
        </text>
      </svg>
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

import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  ShieldCheck,
  ShieldAlert,
  Lock,
  Unlock,
  KeyRound,
  Globe,
  Cpu,
  QrCode,
  FileSearch,
  MailWarning,
} from 'lucide-react';
import type {
  PasswordStrengthMetrics,
  SecretExposureMetrics,
} from '../../services/securityEngine/types';

export const HudSectionLabel: React.FC<{ code: string; status?: string }> = ({
  code,
  status = 'READY',
}) => (
  <div className="flex items-center justify-between border-b border-[#343840] pb-2 mb-3">
    <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-[#A3A6AD]">
      <span className="inline-block h-2 w-0.5 bg-[#F2F2F3]" />
      <span>{code}</span>
    </div>
    <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#747982]">
      {status}
    </span>
  </div>
);

interface UrlAnatomyHudProps {
  protocol?: string;
  subdomain?: string;
  apexDomain?: string;
  pathname?: string;
  domainIntel?: {
    status?: string;
    registrationDate?: string;
    registrar?: string;
    resolvedIps?: string[];
    ssrfBlocked?: boolean;
  };
  isScanning?: boolean;
}

export const UrlAnatomyHudVisual: React.FC<UrlAnatomyHudProps> = ({
  protocol = 'https:',
  subdomain = '',
  apexDomain = 'target.domain',
  pathname = '/',
  domainIntel,
  isScanning = false,
}) => {
  const prefersReduced = useReducedMotion();

  return (
    <div className="cs-hud-frame rounded p-4 bg-[#14161A]">
      <HudSectionLabel
        code="URL_ANATOMY // NODE_TRACE"
        status={isScanning ? 'SCANNING...' : domainIntel?.ssrfBlocked ? 'SSRF_BLOCKED' : 'ACTIVE'}
      />

      {/* Callout Leader Pipeline (Inspired by Reference 2) */}
      <div className="relative py-2">
        <svg viewBox="0 0 640 92" className="w-full h-24 text-[#A3A6AD]" aria-hidden="true">
          <line x1="60" y1="46" x2="580" y2="46" stroke="#343840" strokeWidth="1.2" strokeDasharray="3 4" />
          {!prefersReduced && isScanning && (
            <motion.circle
              cx="60"
              cy="46"
              r="3.5"
              fill="#A8A0C8"
              animate={{ cx: [60, 580] }}
              transition={{ duration: 1.4, repeat: Infinity, ease: 'linear' }}
            />
          )}

          {/* Nodes */}
          {[
            { x: 75, tag: '01 SCHEME', val: protocol.replace(':', '').toUpperCase() || 'HTTPS', accent: '#8B9DB4' },
            { x: 235, tag: '02 SUBDOMAIN', val: subdomain ? subdomain.slice(0, 14) : 'NONE', accent: subdomain ? '#D9B16F' : '#747982' },
            { x: 405, tag: '03 APEX (PSL)', val: apexDomain.slice(0, 18), accent: '#F2F2F3' },
            { x: 565, tag: '04 PATH', val: pathname.length > 12 ? `${pathname.slice(0, 11)}…` : pathname, accent: '#8B9DB4' },
          ].map((node) => (
            <g key={node.tag}>
              <circle cx={node.x} cy="46" r="16" fill="#17191D" stroke={node.accent} strokeWidth="1.3" />
              <circle cx={node.x} cy="46" r="5" fill={node.accent} />
              <text
                x={node.x}
                y="18"
                textAnchor="middle"
                className="fill-[#747982] font-mono text-[9px]"
              >
                {node.tag}
              </text>
              <text
                x={node.x}
                y="82"
                textAnchor="middle"
                className="fill-[#F2F2F3] font-mono text-[10px]"
              >
                {node.val}
              </text>
            </g>
          ))}
        </svg>
      </div>

      {/* Domain Intelligence Telemetry Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-2 border-t border-[#2A2E35] font-mono text-[11px]">
        <div className="flex items-center gap-1.5 text-[#A3A6AD]">
          <Globe className="h-3.5 w-3.5 text-[#8B9DB4]" />
          <span>DNS: {domainIntel?.resolvedIps?.[0] || (domainIntel?.ssrfBlocked ? 'Blocked (Private)' : 'Local parse')}</span>
        </div>
        <div className="text-[#A3A6AD] truncate">
          RDAP Reg: {domainIntel?.registrationDate || 'Unavailable'}
        </div>
        <div className="text-[#A3A6AD] truncate col-span-2 sm:col-span-1">
          Registrar: {domainIntel?.registrar || 'Unqueried'}
        </div>
      </div>
    </div>
  );
};

interface PasswordStrengthVisualProps {
  metrics?: PasswordStrengthMetrics;
  hasInput: boolean;
}

export const PasswordStrengthVisual: React.FC<PasswordStrengthVisualProps> = ({
  metrics,
  hasInput,
}) => {
  const score = metrics?.zxcvbnScore ?? 0;
  const label = metrics?.strengthLabel ?? 'Awaiting Input';
  const color =
    !hasInput
      ? '#747982'
      : score <= 1
        ? '#D97878'
        : score === 2
          ? '#D9B16F'
          : '#78B69A';

  return (
    <div className="cs-hud-frame rounded p-4 bg-[#14161A] space-y-4">
      <HudSectionLabel
        code="KEYSPACE // GUESSABILITY_METER"
        status={hasInput ? label.toUpperCase() : 'IDLE'}
      />

      <div className="flex flex-col sm:flex-row items-center gap-4">
        {/* Radial Shield Lock Insignia */}
        <div className="relative h-24 w-24 shrink-0 flex items-center justify-center">
          <svg viewBox="0 0 100 100" className="w-full h-full" aria-hidden="true">
            <circle cx="50" cy="50" r="44" fill="none" stroke="#343840" strokeWidth="1" strokeDasharray="3 4" />
            <circle
              cx="50"
              cy="50"
              r="36"
              fill="none"
              stroke={color}
              strokeWidth="3"
              strokeDasharray={`${Math.max(12, ((metrics?.strengthScore || 0) / 100) * 226)} 226`}
              transform="rotate(-90 50 50)"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            {score >= 3 ? (
              <Lock className="h-5 w-5" style={{ color }} />
            ) : hasInput ? (
              <Unlock className="h-5 w-5" style={{ color }} />
            ) : (
              <KeyRound className="h-5 w-5 text-[#747982]" />
            )}
            <span className="font-mono text-[10px] font-semibold mt-1" style={{ color }}>
              {hasInput ? `${metrics?.strengthScore ?? 0}/100` : '--'}
            </span>
          </div>
        </div>

        {/* 5-Stage Strength Bars & Entropy Scale */}
        <div className="flex-1 w-full space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="font-display text-lg font-bold" style={{ color }}>
              {label}
            </span>
            {hasInput && metrics && (
              <span className="font-mono text-xs text-[#A3A6AD]">
                ~{metrics.entropyBits} bits ({metrics.length} chars)
              </span>
            )}
          </div>

          <div className="grid grid-cols-5 gap-1.5">
            {([0, 1, 2, 3, 4] as const).map((tier) => {
              const active = hasInput && score >= tier;
              const barColor =
                tier <= 1 ? 'bg-[#D97878]' : tier === 2 ? 'bg-[#D9B16F]' : 'bg-[#78B69A]';
              return (
                <div
                  key={tier}
                  className={`h-2 rounded-sm border border-[#343840] transition-colors ${
                    active ? barColor : 'bg-[#101114]'
                  }`}
                />
              );
            })}
          </div>

          <div className="flex flex-wrap gap-2 font-mono text-[10px] text-[#747982]">
            <span className="px-2 py-0.5 rounded bg-[#17191D] border border-[#343840]">
              NIST SP 800-63B: {metrics?.nistCompliantLength ? 'PASS (>=8)' : hasInput ? 'SHORT (<8)' : 'READY'}
            </span>
            {metrics?.isPassphraseCandidate && (
              <span className="px-2 py-0.5 rounded bg-[#78B69A]/12 border border-[#78B69A]/35 text-[#78B69A]">
                PASSPHRASE RECOGNIZED
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export const KeyspaceGeneratorVisual: React.FC<{
  length: number;
  entropyBits: number;
  strengthLabel: string;
}> = ({ length, entropyBits, strengthLabel }) => {
  const pct = Math.min(100, Math.round((entropyBits / 128) * 100));
  const normalizedLabel = strengthLabel.toLowerCase();
  const color =
    normalizedLabel === 'very strong' || normalizedLabel === 'strong' || entropyBits >= 75
      ? '#78B69A'
      : normalizedLabel === 'fair' || entropyBits >= 50
        ? '#D9B16F'
        : '#D97878';

  return (
    <div className="cs-hud-frame rounded p-4 bg-[#14161A] space-y-3">
      <HudSectionLabel code="MEASUREMENT_SCALE // KEYSPACE" status={strengthLabel.toUpperCase()} />
      <div className="space-y-2">
        <div className="flex items-center justify-between font-mono text-xs text-[#A3A6AD]">
          <span>LENGTH: {length} CHARS</span>
          <span style={{ color }}>KEYSPACE: ~{entropyBits} BITS</span>
        </div>
        {/* Ruler tick gauge inspired by Reference 2 */}
        <div className="relative pt-2 pb-1">
          <div className="h-2.5 w-full rounded-sm bg-[#101114] border border-[#343840] overflow-hidden">
            <div
              className="h-full transition-all duration-300"
              style={{ width: `${Math.max(8, pct)}%`, backgroundColor: color }}
            />
          </div>
          <div className="flex justify-between mt-1.5 font-mono text-[9px] text-[#747982]">
            <span>32b</span>
            <span>64b</span>
            <span>96b</span>
            <span>128b+</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export const SecretExposureMapVisual: React.FC<{
  metrics?: SecretExposureMetrics;
  hasScanned: boolean;
}> = ({ metrics, hasScanned }) => (
  <div className="cs-hud-frame rounded p-4 bg-[#14161A] space-y-3">
    <HudSectionLabel
      code="SECRET_DETECTION // CREDENTIAL_MAP"
      status={hasScanned ? (metrics?.exposureLevel || 'SCANNED').toUpperCase() : 'BROWSER_LOCAL'}
    />
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 font-mono text-xs">
      <div className="p-2.5 rounded bg-[#17191D] border border-[#343840]">
        <span className="text-[10px] text-[#747982] block">TOTAL MATCHES</span>
        <span className="text-lg font-bold text-[#F2F2F3]">{metrics?.totalMatches ?? 0}</span>
      </div>
      <div className="p-2.5 rounded bg-[#17191D] border border-[#343840]">
        <span className="text-[10px] text-[#747982] block">CREDENTIAL PAIRS</span>
        <span className="text-lg font-bold text-[#D97878]">{metrics?.pairedCredentialsCount ?? 0}</span>
      </div>
      <div className="p-2.5 rounded bg-[#17191D] border border-[#343840]">
        <span className="text-[10px] text-[#747982] block">PUBLIC CONFIG</span>
        <span className="text-lg font-bold text-[#8B9DB4]">{metrics?.publicConfigCount ?? 0}</span>
      </div>
      <div className="p-2.5 rounded bg-[#17191D] border border-[#343840]">
        <span className="text-[10px] text-[#747982] block">LIVE VALIDITY</span>
        <span className="text-[11px] font-semibold text-[#D9B16F] block mt-1">UNVERIFIED</span>
      </div>
    </div>
  </div>
);

export const PhishingInvestigationVisual: React.FC<{
  isEml?: boolean;
  linkCount?: number;
  isAwareness?: boolean;
  findingCount?: number;
}> = ({ isEml = false, linkCount = 0, isAwareness = false, findingCount = 0 }) => (
  <div className="cs-hud-frame rounded p-4 bg-[#14161A] space-y-3">
    <HudSectionLabel
      code="SIGNAL_TRACE // LURE_TELEMETRY"
      status={isAwareness ? 'AWARENESS_CONTEXT' : findingCount > 0 ? `${findingCount}_INDICATORS` : 'STANDBY'}
    />
    <div className="flex flex-wrap items-center gap-3 text-xs font-mono">
      <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-[#17191D] border border-[#343840] text-[#A3A6AD]">
        <MailWarning className="h-3.5 w-3.5 text-[#8B9DB4]" />
        <span>FORMAT: {isEml ? 'RAW .EML HEADERS' : 'SMS / CHAT / TEXT'}</span>
      </div>
      <div className="px-2.5 py-1.5 rounded bg-[#17191D] border border-[#343840] text-[#A3A6AD]">
        EXTRACTED LINKS: {linkCount}
      </div>
      <div className="px-2.5 py-1.5 rounded bg-[#17191D] border border-[#343840] text-[#747982]">
        SPF/DKIM/DMARC: UNVERIFIED_LOCAL
      </div>
    </div>
  </div>
);

export const QrReticleHudVisual: React.FC<{
  active?: boolean;
  payloadType?: string;
}> = ({ active = false, payloadType = 'IDLE' }) => {
  const prefersReduced = useReducedMotion();

  return (
    <div className="cs-hud-frame rounded p-4 bg-[#14161A] flex items-center justify-between gap-4">
      <div className="space-y-1">
        <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#A8A0C8] block">
          OPTICAL_RETICLE // SANDBOXED
        </span>
        <p className="font-mono text-xs text-[#F2F2F3]">
          PAYLOAD: {payloadType.toUpperCase()}
        </p>
        <p className="text-[11px] text-[#747982]">
          Zero auto-redirects. Decoded payload never leaves sandbox before review.
        </p>
      </div>

      {/* Symmetrical Reticle inspired by Reference 3 */}
      <div className="relative h-16 w-16 shrink-0 border border-[#343840] rounded bg-[#101114] flex items-center justify-center overflow-hidden">
        <QrCode className="h-8 w-8 text-[#A3A6AD]" />
        {!prefersReduced && active && (
          <motion.div
            className="absolute inset-x-0 h-0.5 bg-[#A8A0C8]"
            animate={{ top: ['10%', '88%', '10%'] }}
            transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
          />
        )}
      </div>
    </div>
  );
};

export const FileContainerHudVisual: React.FC<{
  sha256?: string;
  magicFormat?: string;
  archiveInspected?: boolean;
  archiveEntryCount?: number;
}> = ({ sha256, magicFormat = 'Awaiting File', archiveInspected = false, archiveEntryCount = 0 }) => (
  <div className="cs-hud-frame rounded p-4 bg-[#14161A] space-y-2.5">
    <HudSectionLabel
      code="CONTAINER_INSPECT // STATIC_ONLY"
      status={sha256 ? 'HASH_COMPUTED' : 'IDLE'}
    />
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 font-mono text-[11px] text-[#A3A6AD]">
      <div className="flex items-center gap-1.5 p-2 rounded bg-[#17191D] border border-[#343840] truncate">
        <FileSearch className="h-3.5 w-3.5 text-[#78B69A] shrink-0" />
        <span className="truncate">{magicFormat}</span>
      </div>
      <div className="flex items-center gap-1.5 p-2 rounded bg-[#17191D] border border-[#343840] truncate">
        <Cpu className="h-3.5 w-3.5 text-[#A8A0C8] shrink-0" />
        <span className="truncate">
          {archiveInspected ? `Container: ${archiveEntryCount} entries` : 'Non-archive stream'}
        </span>
      </div>
      <div className="p-2 rounded bg-[#17191D] border border-[#343840] truncate">
        SHA-256: {sha256 ? `${sha256.slice(0, 14)}...` : 'Pending'}
      </div>
    </div>
  </div>
);

export const ShieldStatusBadge: React.FC<{ strong: boolean; text: string }> = ({ strong, text }) => (
  <span
    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded border font-mono text-[11px] ${
      strong
        ? 'bg-[#78B69A]/12 border-[#78B69A]/40 text-[#78B69A]'
        : 'bg-[#D97878]/12 border-[#D97878]/40 text-[#D97878]'
    }`}
  >
    {strong ? <ShieldCheck className="h-3.5 w-3.5" /> : <ShieldAlert className="h-3.5 w-3.5" />}
    <span>{text}</span>
  </span>
);

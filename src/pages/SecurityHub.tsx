import React, { useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  AlertTriangle,
  ShieldAlert,
  CheckCircle2,
  Clock,
  TrendingUp,
  Globe,
  MessageSquare,
  QrCode,
  FileSearch,
  KeyRound,
  Lock,
  Code2,
  FileBarChart2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSecurity } from '../context/SecurityContext';
import { generateLocalSecurityAdvisory } from '../services/securityEngine/advisoryEngine';
import { CyberShieldLogo } from '../components/common/CyberShieldLogo';
import { getScanDisplayClassification, isThreatScan } from '../utils/scanClassification';

export const SecurityHub: React.FC = () => {
  const { user, guestMode } = useAuth();
  const {
    scans,
    historyLoading,
    historyError,
    totalScans,
    riskDistribution,
    passwordStats,
    secretStats,
    setIsAiDrawerOpen,
  } = useSecurity();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  const overview = useMemo(() => generateLocalSecurityAdvisory(scans), [scans]);

  const highRiskFindings = useMemo(() => {
    const items: Array<{
      scanId: string;
      toolName: string;
      title: string;
      severity: string;
      target: string;
    }> = [];
    for (const scan of scans.filter(isThreatScan)) {
      for (const f of scan.findings) {
        if (f.severity === 'critical' || f.severity === 'high') {
          items.push({
            scanId: scan.id,
            toolName: scan.toolName,
            title: f.title,
            severity: f.severity,
            target: scan.inputSummary,
          });
        }
        if (items.length >= 5) break;
      }
      if (items.length >= 5) break;
    }
    return items;
  }, [scans]);

  const trendNote = useMemo(() => {
    if (scans.length < 4) return null;
    const recentHalf = scans.slice(0, Math.floor(scans.length / 2));
    const earlierHalf = scans.slice(Math.floor(scans.length / 2));
    const avgRecent = Math.round(
      recentHalf.reduce((acc, s) => acc + s.riskScore, 0) / recentHalf.length
    );
    const avgEarlier = Math.round(
      earlierHalf.reduce((acc, s) => acc + s.riskScore, 0) / earlierHalf.length
    );
    const diff = avgRecent - avgEarlier;
    if (Math.abs(diff) < 5) {
      return `Recent mean risk (${avgRecent}/100) aligns with earlier scans (${avgEarlier}/100).`;
    }
    return diff < 0
      ? `Recent scans indicate lower risk (${avgRecent}/100 vs ${avgEarlier}/100 earlier).`
      : `Recent scans show elevated risk (${avgRecent}/100 vs ${avgEarlier}/100 earlier)—inspect flagged items.`;
  }, [scans]);

  const tools = [
    {
      code: '02',
      name: 'URL Safety Analyzer',
      path: '/url-analyzer',
      subtitle: 'Host parse, redirects & VirusTotal',
      icon: <Globe className="h-4 w-4 text-[#A8A0C8]" />,
    },
    {
      code: '03',
      name: 'Phishing & Scam Detector',
      path: '/phishing-detector',
      subtitle: 'SMS, email, payment & job lures',
      icon: <MessageSquare className="h-4 w-4 text-[#8B9DB4]" />,
    },
    {
      code: '04',
      name: 'QR Code Safety Checker',
      path: '/qr-scanner',
      subtitle: 'Local decode prior to visiting',
      icon: <QrCode className="h-4 w-4 text-[#A8A0C8]" />,
    },
    {
      code: '05',
      name: 'File Safety Analyzer',
      path: '/file-analyzer',
      subtitle: 'SHA-256, magic bytes & PDF tokens',
      icon: <FileSearch className="h-4 w-4 text-[#78B69A]" />,
    },
    {
      code: '06',
      name: 'Password Health Checker',
      path: '/password-checker',
      subtitle: 'Local entropy & guessability audit',
      icon: <KeyRound className="h-4 w-4 text-[#D9B16F]" />,
    },
    {
      code: '07',
      name: 'Secure Password Generator',
      path: '/password-generator',
      subtitle: 'Cryptographic PRNG generator',
      icon: <Lock className="h-4 w-4 text-[#78B69A]" />,
    },
    {
      code: '08',
      name: 'API Key & Secret Detector',
      path: '/secret-detector',
      subtitle: 'Local code & .env credential scan',
      icon: <Code2 className="h-4 w-4 text-[#D97878]" />,
    },
    {
      code: '09',
      name: 'Security Reports & Archive',
      path: '/reports',
      subtitle: 'Forensic history & PDF export',
      icon: <FileBarChart2 className="h-4 w-4 text-[#A8A0C8]" />,
    },
  ];

  const getGreeting = () => {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 18) return 'Good afternoon';
    return 'Good evening';
  };

  const firstName = guestMode ? 'Guest' : user?.firstName || 'Analyst';

  // Orbital Risk Ring calculations (real Firestore telemetry only)
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const lowPct = totalScans > 0 ? riskDistribution.cleanOrLow / totalScans : 0;
  const suspPct = totalScans > 0 ? riskDistribution.suspicious / totalScans : 0;
  const highPct = totalScans > 0 ? riskDistribution.highOrMalicious / totalScans : 0;

  const lowLen = lowPct * circumference;
  const suspLen = suspPct * circumference;
  const highLen = highPct * circumference;

  const getRiskBadgeStyle = (riskLevel: string) => {
    if (riskLevel === 'High risk' || riskLevel === 'Confirmed malicious') {
      return 'bg-[#D97878]/12 text-[#D97878] border-[#D97878]/40';
    }
    if (riskLevel === 'Suspicious') {
      return 'bg-[#D9B16F]/12 text-[#D9B16F] border-[#D9B16F]/40';
    }
    if (riskLevel === 'Inconclusive' || riskLevel === 'Analysis failed') {
      return 'bg-[#17191D] text-[#A3A6AD] border-[#343840]';
    }
    return 'bg-[#78B69A]/12 text-[#78B69A] border-[#78B69A]/40';
  };

  return (
    <div className="space-y-6 text-left">
      {/* TOP COMMAND HEADER */}
      <section className="cs-hud-frame rounded p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-1.5 max-w-2xl">
          <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.18em] text-[#A8A0C8]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#78B69A]" />
            <span>SECURITY HUB // OPERATIONS CONSOLE</span>
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F2F2F3]">
            {getGreeting()}, {firstName}
          </h2>
          <p className="text-sm text-[#A3A6AD] leading-relaxed">
            Execute deterministic inspections across links, messages, QR codes, files, credentials, and configuration snippets.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Link
            to="/url-analyzer"
            className="h-10 px-4 rounded bg-[#F2F2F3] hover:bg-white text-[#101114] text-xs sm:text-sm font-semibold transition-colors inline-flex items-center gap-2"
          >
            <span>Inspect URL</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            to="/phishing-detector"
            className="h-10 px-4 rounded border border-[#343840] bg-[#1D2025] hover:bg-[#24272D] text-[#F2F2F3] text-xs sm:text-sm font-medium transition-colors inline-flex items-center"
          >
            Analyze Message
          </Link>
          <button
            type="button"
            onClick={() => setIsAiDrawerOpen(true)}
            className="h-10 px-4 rounded border border-[#A8A0C8]/45 bg-[#1D2025] hover:bg-[#24272D] text-[#F2F2F3] text-xs sm:text-sm font-medium transition-colors inline-flex items-center gap-2 cursor-pointer"
          >
            <CyberShieldLogo size="sm" className="[&>div]:!h-5 [&>div]:!w-5" />
            <span>Open ShieldAI</span>
          </button>
        </div>
      </section>

      {historyError && (
        <div className="p-4 rounded bg-[#D97878]/10 border border-[#D97878]/40 text-sm text-[#F2F2F3] flex items-center gap-2.5">
          <AlertTriangle className="h-4 w-4 text-[#D97878] shrink-0" />
          <span>{historyError}</span>
        </div>
      )}

      {/* REFERENCE 3 TELEMETRY HUD MATRIX (CONNECTED COUNTERS + ORBITAL RING + ADVISORY) */}
      <section className="cs-panel rounded p-5 sm:p-6">
        <div className="flex items-center justify-between border-b border-[#343840] pb-3.5 mb-6">
          <span className="font-mono text-xs uppercase tracking-[0.16em] text-[#A3A6AD]">
            SYS_METRICS // LOADED FIRESTORE TELEMETRY (UP TO LATEST 100)
          </span>
          <span className="font-mono text-[11px] text-[#747982]">
            {historyLoading ? 'SYNCING...' : scans.length >= 100 ? 'WINDOW: LATEST 100' : 'LIVE SYNC'}
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          {/* Left 4 Cols: Structured Readout Matrix */}
          <div className="lg:col-span-4 grid grid-cols-2 gap-3">
            <div className="p-4 rounded bg-[#17191D] border border-[#343840] space-y-1">
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#747982] block">
                TOTAL SCANS
              </span>
              <p className="font-display text-3xl font-bold text-[#F2F2F3]">
                {historyLoading ? '—' : totalScans}
              </p>
              <span className="text-[11px] text-[#747982] block">Recorded audits</span>
            </div>

            <div className="p-4 rounded bg-[#17191D] border border-[#343840] space-y-1">
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#747982] block">
                LOW / NO RISK
              </span>
              <p className="font-display text-3xl font-bold text-[#78B69A]">
                {historyLoading ? '—' : riskDistribution.cleanOrLow}
              </p>
              <span className="text-[11px] text-[#747982] block">No flags triggered</span>
            </div>

            <div className="p-4 rounded bg-[#17191D] border border-[#343840] space-y-1">
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#747982] block">
                SUSPICIOUS
              </span>
              <p className="font-display text-3xl font-bold text-[#D9B16F]">
                {historyLoading ? '—' : riskDistribution.suspicious}
              </p>
              <span className="text-[11px] text-[#747982] block">Review recommended</span>
            </div>

            <div className="p-4 rounded bg-[#17191D] border border-[#343840] space-y-1">
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#747982] block">
                HIGH RISK
              </span>
              <p className="font-display text-3xl font-bold text-[#D97878]">
                {historyLoading ? '—' : riskDistribution.highOrMalicious}
              </p>
              <span className="text-[11px] text-[#747982] block">Elevated / malicious</span>
            </div>
          </div>

          {/* Center 4 Cols: Orbital Risk Distribution Dial */}
          <div className="lg:col-span-4 flex flex-col items-center justify-center py-2 relative">
            <div className="relative h-44 w-44 flex items-center justify-center">
              <svg viewBox="0 0 150 150" className="w-full h-full -rotate-90">
                <circle
                  cx="75"
                  cy="75"
                  r={radius + 10}
                  fill="none"
                  stroke="#343840"
                  strokeWidth="1"
                  strokeDasharray="3 5"
                />
                <circle
                  cx="75"
                  cy="75"
                  r={radius}
                  fill="none"
                  stroke="#24272D"
                  strokeWidth="10"
                />
                {totalScans > 0 && lowLen > 0 && (
                  <circle
                    cx="75"
                    cy="75"
                    r={radius}
                    fill="none"
                    stroke="#78B69A"
                    strokeWidth="10"
                    strokeDasharray={`${lowLen} ${circumference}`}
                    strokeDashoffset={0}
                  />
                )}
                {totalScans > 0 && suspLen > 0 && (
                  <circle
                    cx="75"
                    cy="75"
                    r={radius}
                    fill="none"
                    stroke="#D9B16F"
                    strokeWidth="10"
                    strokeDasharray={`${suspLen} ${circumference}`}
                    strokeDashoffset={-lowLen}
                  />
                )}
                {totalScans > 0 && highLen > 0 && (
                  <circle
                    cx="75"
                    cy="75"
                    r={radius}
                    fill="none"
                    stroke="#D97878"
                    strokeWidth="10"
                    strokeDasharray={`${highLen} ${circumference}`}
                    strokeDashoffset={-(lowLen + suspLen)}
                  />
                )}
              </svg>

              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#747982]">
                  SCANS
                </span>
                <span className="font-display text-3xl font-bold text-[#F2F2F3]">
                  {historyLoading ? '—' : totalScans}
                </span>
                <span className="font-mono text-[10px] text-[#A8A0C8]">
                  {totalScans > 0 ? 'DISTRIBUTED' : 'NO TELEMETRY'}
                </span>
              </div>
            </div>

            {totalScans > 0 && (
              <div className="flex flex-wrap justify-center gap-3 mt-2 font-mono text-[11px] text-[#A3A6AD]">
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[#78B69A]" /> LOW ({riskDistribution.cleanOrLow})
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[#D9B16F]" /> SUSP ({riskDistribution.suspicious})
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[#D97878]" /> HIGH ({riskDistribution.highOrMalicious})
                </span>
              </div>
            )}
          </div>

          {/* Right 4 Cols: Overview Summary & Next Steps */}
          <div className="lg:col-span-4 space-y-3">
            <div className="p-4 rounded bg-[#17191D] border border-[#343840] space-y-1.5">
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#A8A0C8] block">
                SECURITY OVERVIEW
              </span>
              {historyLoading ? (
                <div className="space-y-2 py-1">
                  <div className="h-4 bg-[#24272D] rounded animate-pulse w-3/4" />
                  <div className="h-3 bg-[#24272D] rounded animate-pulse w-full" />
                </div>
              ) : (
                <>
                  <p className="text-sm font-semibold text-[#F2F2F3]">{overview.summary}</p>
                  <p className="text-xs text-[#A3A6AD] leading-relaxed">{overview.explanation}</p>
                </>
              )}
            </div>

            {trendNote && (
              <div className="p-3 rounded bg-[#17191D] border border-[#343840] flex items-start gap-2 text-xs text-[#A3A6AD]">
                <TrendingUp className="h-4 w-4 text-[#A8A0C8] shrink-0 mt-0.5" />
                <span>{trendNote}</span>
              </div>
            )}

            <div className="p-4 rounded bg-[#17191D] border border-[#343840] space-y-2">
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#747982] block">
                NEXT ACTIONS
              </span>
              {overview.recommendedActions.map((r, i) => (
                <p key={i} className="text-xs text-[#A3A6AD] flex items-start gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#78B69A] shrink-0 mt-0.5" />
                  <span>{r}</span>
                </p>
              ))}
            </div>
          </div>
        </div>

        {!historyLoading && (passwordStats.total > 0 || secretStats.total > 0 || riskDistribution.inconclusiveOrFailed > 0) && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-5 pt-4 border-t border-[#2A2E35] font-mono text-[11px]">
            <div className="p-3 rounded bg-[#17191D] border border-[#343840] flex items-center justify-between">
              <span className="text-[#747982]">PASSWORD HYGIENE</span>
              <span className="text-[#F2F2F3]">
                {passwordStats.strongCount} Strong • {passwordStats.weakOrFairCount} Weak/Fair
              </span>
            </div>
            <div className="p-3 rounded bg-[#17191D] border border-[#343840] flex items-center justify-between">
              <span className="text-[#747982]">SECRET EXPOSURE</span>
              <span className="text-[#F2F2F3]">
                {secretStats.cleanCount} Clear • {secretStats.exposedCount} Flagged
              </span>
            </div>
            <div className="p-3 rounded bg-[#17191D] border border-[#343840] flex items-center justify-between">
              <span className="text-[#747982]">INCONCLUSIVE / FAILED</span>
              <span className="text-[#A3A6AD]">
                {riskDistribution.inconclusiveOrFailed} scans excluded from clean count
              </span>
            </div>
          </div>
        )}
      </section>

      {/* LOWER OPERATIONS SPLIT: TOOL LAUNCH MATRIX + RECENT AUDIT STREAM */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 7 Cols: Security Module Launch Matrix */}
        <div className="lg:col-span-7 cs-panel rounded p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-[#343840] pb-3">
            <h3 className="font-display text-base font-semibold text-[#F2F2F3]">
              Inspection Modules
            </h3>
            <span className="font-mono text-[11px] uppercase text-[#747982]">
              DIRECT LAUNCH
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {tools.map((tool) => (
              <Link
                key={tool.path}
                to={tool.path}
                className="group p-3.5 rounded border border-[#343840] bg-[#17191D] hover:bg-[#24272D] hover:border-[#A8A0C8]/50 transition-all flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-9 w-9 rounded border border-[#343840] bg-[#1D2025] flex items-center justify-center shrink-0">
                    {tool.icon}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10px] text-[#747982]">{tool.code}</span>
                      <p className="font-display text-sm font-semibold text-[#F2F2F3] group-hover:text-[#A8A0C8] truncate transition-colors">
                        {tool.name}
                      </p>
                    </div>
                    <p className="text-xs text-[#747982] truncate mt-0.5">{tool.subtitle}</p>
                  </div>
                </div>
                <ArrowRight className="h-3.5 w-3.5 text-[#747982] group-hover:text-[#F2F2F3] shrink-0 transition-transform group-hover:translate-x-0.5" />
              </Link>
            ))}
          </div>
        </div>

        {/* Right 5 Cols: Recent Scan Telemetry + Flagged Alerts */}
        <div className="lg:col-span-5 space-y-6">
          <div className="cs-panel rounded p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#343840] pb-3">
              <h3 className="font-display text-base font-semibold text-[#F2F2F3]">
                Recent Scan Activity
              </h3>
              <Link to="/reports" className="font-mono text-xs text-[#A8A0C8] hover:text-[#F2F2F3]">
                VIEW ALL →
              </Link>
            </div>

            {historyLoading ? (
              <div className="space-y-2.5">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="h-16 rounded bg-[#17191D] animate-pulse" />
                ))}
              </div>
            ) : scans.length === 0 ? (
              <div className="py-8 px-4 rounded border border-dashed border-[#343840] bg-[#17191D] text-center space-y-3">
                <Clock className="h-6 w-6 text-[#747982] mx-auto" />
                <p className="font-display text-sm font-semibold text-[#F2F2F3]">No Scan History Recorded</p>
                <p className="text-xs text-[#A3A6AD] max-w-xs mx-auto leading-relaxed">
                  Execute your first URL, phishing, QR, file, password, or secret inspection to record telemetry.
                </p>
                <Link
                  to="/url-analyzer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-[#F2F2F3] hover:bg-white text-[#101114] text-xs font-semibold transition-colors"
                >
                  Launch First Check <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            ) : (
              <div className="divide-y divide-[#343840]">
                {scans.slice(0, 6).map((scan) => (
                  <Link
                    key={scan.id}
                    to={`/reports?reportId=${encodeURIComponent(scan.id)}`}
                    className="block py-3.5 first:pt-1 last:pb-1 hover:bg-[#17191D] -mx-2 px-2 rounded transition-colors space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[#F2F2F3] truncate">
                        {scan.toolName}
                      </span>
                      <span
                        className={`font-mono text-[10px] font-semibold px-2 py-0.5 rounded border shrink-0 uppercase ${getRiskBadgeStyle(
                          scan.riskLevel
                        )}`}
                      >
                        {getScanDisplayClassification(scan)}
                      </span>
                    </div>
                    <p className="text-xs font-mono text-[#A3A6AD] truncate">{scan.inputSummary}</p>
                    <div className="flex items-center justify-between font-mono text-[11px] text-[#747982]">
                      <span>{new Date(scan.timestamp).toLocaleString()}</span>
                      <span className="text-[#A8A0C8]">OPEN →</span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {highRiskFindings.length > 0 && (
            <div className="cs-panel rounded p-5 space-y-3 border-[#D97878]/35">
              <h3 className="font-mono text-xs uppercase tracking-[0.16em] text-[#D97878] flex items-center gap-2">
                <ShieldAlert className="h-4 w-4" />
                <span>High-Risk Telemetry Alerts</span>
              </h3>
              <div className="space-y-2">
                {highRiskFindings.map((item, idx) => (
                  <Link
                    key={`${item.scanId}-hr-${idx}`}
                    to={`/reports?reportId=${encodeURIComponent(item.scanId)}`}
                    className="block p-3 rounded bg-[#D97878]/10 border border-[#D97878]/30 hover:border-[#D97878] transition-colors space-y-0.5"
                  >
                    <p className="text-xs sm:text-sm font-semibold text-[#F2F2F3] truncate">
                      {item.title}
                    </p>
                    <p className="font-mono text-[11px] text-[#A3A6AD] truncate">
                      {item.toolName} // {item.target}
                    </p>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default SecurityHub;

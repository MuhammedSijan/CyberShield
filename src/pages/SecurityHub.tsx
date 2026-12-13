import React, { useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  AlertTriangle,
  ShieldAlert,
  CheckCircle2,
  Clock,
  TrendingUp,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSecurity } from '../context/SecurityContext';
import { generateLocalSecurityAdvisory } from '../services/securityEngine/advisoryEngine';
import { CyberShieldLogo } from '../components/common/CyberShieldLogo';
import {
  UrlIllustration,
  PhishingIllustration,
  QrIllustration,
  FileIllustration,
  PasswordCheckIllustration,
  PasswordGenIllustration,
  SecretDetectorIllustration,
  ReportsIllustration,
} from '../components/illustrations/CyberIllustrations';

export const SecurityHub: React.FC = () => {
  const { user, guestMode } = useAuth();
  const {
    scans,
    historyLoading,
    historyError,
    totalScans,
    riskDistribution,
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
    for (const scan of scans) {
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

  // Real trend comparison only when >= 4 scans exist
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
      return `Recent average risk score (${avgRecent}/100) is steady compared to earlier scans (${avgEarlier}/100).`;
    }
    return diff < 0
      ? `Recent scans show lower average risk (${avgRecent}/100 vs ${avgEarlier}/100 earlier).`
      : `Recent scans show higher average risk (${avgRecent}/100 vs ${avgEarlier}/100 earlier)—review flagged findings below.`;
  }, [scans]);

  const tools = [
    {
      name: 'URL Safety Analyzer',
      path: '/url-analyzer',
      subtitle: 'Domain parsing, redirects & VirusTotal',
      illustration: <UrlIllustration className="w-10 h-10" />,
    },
    {
      name: 'Phishing & Scam Detector',
      path: '/phishing-detector',
      subtitle: 'SMS, email, payment & job lures',
      illustration: <PhishingIllustration className="w-10 h-10" />,
    },
    {
      name: 'QR Code Safety Checker',
      path: '/qr-scanner',
      subtitle: 'Local decode before visiting',
      illustration: <QrIllustration className="w-10 h-10" />,
    },
    {
      name: 'File Safety Analyzer',
      path: '/file-analyzer',
      subtitle: 'SHA-256, magic bytes & PDF tokens',
      illustration: <FileIllustration className="w-10 h-10" />,
    },
    {
      name: 'Password Health Checker',
      path: '/password-checker',
      subtitle: 'Local entropy & pattern audit',
      illustration: <PasswordCheckIllustration className="w-10 h-10" />,
    },
    {
      name: 'Secure Password Generator',
      path: '/password-generator',
      subtitle: 'Web Crypto PRNG passwords',
      illustration: <PasswordGenIllustration className="w-10 h-10" />,
    },
    {
      name: 'API Key & Secret Detector',
      path: '/secret-detector',
      subtitle: 'Local code & config secret scan',
      illustration: <SecretDetectorIllustration className="w-10 h-10" />,
    },
    {
      name: 'Security Reports',
      path: '/reports',
      subtitle: 'Detailed history & PDF export',
      illustration: <ReportsIllustration className="w-10 h-10" />,
    },
  ];

  const getGreeting = () => {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 18) return 'Good afternoon';
    return 'Good evening';
  };

  const firstName = guestMode ? 'Guest' : user?.firstName || 'Analyst';

  return (
    <div className="space-y-8 text-left">
      {/* Welcome Area */}
      <section className="rounded-3xl bg-cs-lavender border border-cs-border p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6 cs-paper-dots">
        <div className="space-y-2 max-w-2xl">
          <span className="inline-block px-3 py-0.5 rounded-full bg-cs-surface border border-cs-border text-[11px] font-bold uppercase tracking-wider text-cs-cobalt">
            Security Hub Workspace
          </span>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-cs-ink">
            {getGreeting()}, {firstName}
          </h2>
          <p className="text-xs sm:text-sm text-cs-inkMuted leading-relaxed">
            Run quick inspections across links, messages, QR codes, files, passwords, and configuration snippets—all powered by local deterministic checks first.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Link
            to="/url-analyzer"
            className="px-4 py-2.5 rounded-xl bg-cs-cobalt hover:bg-cs-cobaltHover text-white text-xs font-bold transition-colors shadow-cs-tactile flex items-center gap-1.5"
          >
            <span>Analyze a URL</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          <Link
            to="/phishing-detector"
            className="px-4 py-2.5 rounded-xl bg-cs-surface hover:bg-cs-surfaceAlt text-cs-ink border border-cs-border text-xs font-bold transition-colors"
          >
            Check a Message
          </Link>
          <button
            type="button"
            onClick={() => setIsAiDrawerOpen(true)}
            className="px-4 py-2.5 rounded-xl bg-cs-ink dark:bg-cs-surface text-white dark:text-cs-ink border border-cs-border text-xs font-bold transition-colors flex items-center gap-2 cursor-pointer"
          >
            <CyberShieldLogo size="sm" className="!h-4 !w-4" />
            <span>Open ShieldAI</span>
          </button>
        </div>
      </section>

      {historyError && (
        <div className="p-4 rounded-2xl bg-cs-coral/15 border border-cs-coral/40 text-xs text-cs-ink flex items-center gap-2.5">
          <AlertTriangle className="h-4 w-4 text-cs-coral shrink-0" />
          <span>{historyError}</span>
        </div>
      )}

      {/* Real Firestore Statistics */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="cs-card rounded-2xl p-4 space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-cs-inkMuted">
            Total Completed Scans
          </span>
          <p className="font-display text-2xl sm:text-3xl font-extrabold text-cs-ink">
            {historyLoading ? '—' : totalScans}
          </p>
          <p className="text-[11px] text-cs-inkMuted">Recorded in Firestore</p>
        </div>

        <div className="cs-card rounded-2xl p-4 space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-cs-inkMuted">
            Low / No Obvious Risk
          </span>
          <p className="font-display text-2xl sm:text-3xl font-extrabold text-cs-teal">
            {historyLoading ? '—' : riskDistribution.cleanOrLow}
          </p>
          <p className="text-[11px] text-cs-inkMuted">Clean or low severity</p>
        </div>

        <div className="cs-card rounded-2xl p-4 space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-cs-inkMuted">
            Suspicious Findings
          </span>
          <p className="font-display text-2xl sm:text-3xl font-extrabold text-amber-600 dark:text-amber-400">
            {historyLoading ? '—' : riskDistribution.suspicious}
          </p>
          <p className="text-[11px] text-cs-inkMuted">Require verification</p>
        </div>

        <div className="cs-card rounded-2xl p-4 space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-cs-inkMuted">
            High-Risk Findings
          </span>
          <p className="font-display text-2xl sm:text-3xl font-extrabold text-cs-coral">
            {historyLoading ? '—' : riskDistribution.highOrMalicious}
          </p>
          <p className="text-[11px] text-cs-inkMuted">High risk or confirmed</p>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 7 Cols: Security Overview + Quick Tool Launcher */}
        <div className="lg:col-span-7 space-y-6">
          {/* Security Overview */}
          <div className="cs-card rounded-3xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-cs-border pb-3">
              <h3 className="font-display text-sm font-bold text-cs-ink">Security Overview</h3>
              <span className="text-[11px] font-medium text-cs-inkMuted">Real scan telemetry</span>
            </div>

            {historyLoading ? (
              <div className="space-y-2 py-2">
                <div className="h-4 bg-cs-surfaceAlt rounded animate-pulse w-2/3" />
                <div className="h-3.5 bg-cs-surfaceAlt rounded animate-pulse w-5/6" />
              </div>
            ) : (
              <div className="space-y-4">
                <div className="space-y-1">
                  <p className="text-sm font-bold text-cs-ink">{overview.summary}</p>
                  <p className="text-xs text-cs-inkMuted leading-relaxed">{overview.explanation}</p>
                </div>

                {/* Risk Distribution */}
                {totalScans > 0 && (
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-[11px] font-medium text-cs-inkMuted">
                      <span>Risk Distribution ({totalScans} scans)</span>
                      {riskDistribution.inconclusiveOrFailed > 0 && (
                        <span>{riskDistribution.inconclusiveOrFailed} inconclusive/failed</span>
                      )}
                    </div>
                    <div className="h-3 w-full rounded-full bg-cs-surfaceAlt overflow-hidden flex">
                      {riskDistribution.cleanOrLow > 0 && (
                        <div
                          className="bg-cs-teal h-full"
                          style={{ width: `${(riskDistribution.cleanOrLow / totalScans) * 100}%` }}
                          title={`Low/No obvious risk: ${riskDistribution.cleanOrLow}`}
                        />
                      )}
                      {riskDistribution.suspicious > 0 && (
                        <div
                          className="bg-amber-500 h-full"
                          style={{ width: `${(riskDistribution.suspicious / totalScans) * 100}%` }}
                          title={`Suspicious: ${riskDistribution.suspicious}`}
                        />
                      )}
                      {riskDistribution.highOrMalicious > 0 && (
                        <div
                          className="bg-cs-coral h-full"
                          style={{ width: `${(riskDistribution.highOrMalicious / totalScans) * 100}%` }}
                          title={`High risk/Malicious: ${riskDistribution.highOrMalicious}`}
                        />
                      )}
                      {riskDistribution.inconclusiveOrFailed > 0 && (
                        <div
                          className="bg-cs-inkMuted h-full"
                          style={{ width: `${(riskDistribution.inconclusiveOrFailed / totalScans) * 100}%` }}
                          title={`Inconclusive/Failed: ${riskDistribution.inconclusiveOrFailed}`}
                        />
                      )}
                    </div>
                  </div>
                )}

                {trendNote && (
                  <div className="p-3 rounded-2xl bg-cs-bg border border-cs-border flex items-start gap-2 text-xs text-cs-ink">
                    <TrendingUp className="h-4 w-4 text-cs-cobalt shrink-0 mt-0.5" />
                    <span>{trendNote}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-2xl bg-cs-bg border border-cs-border space-y-1.5">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-cs-inkMuted">
                      High-Risk &amp; Key Signals
                    </span>
                    {highRiskFindings.length > 0 ? (
                      highRiskFindings.slice(0, 3).map((item, idx) => (
                        <Link
                          key={`${item.scanId}-${idx}`}
                          to={`/reports?reportId=${encodeURIComponent(item.scanId)}`}
                          className="block text-xs text-cs-ink hover:text-cs-cobalt truncate"
                        >
                          • {item.title}
                        </Link>
                      ))
                    ) : (
                      <p className="text-xs text-cs-inkMuted">No high-risk findings recorded.</p>
                    )}
                  </div>

                  <div className="p-3.5 rounded-2xl bg-cs-bg border border-cs-border space-y-1.5">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-cs-inkMuted">
                      Suggested Next Steps
                    </span>
                    {overview.recommendedActions.map((r, i) => (
                      <p key={i} className="text-xs text-cs-ink flex items-start gap-1.5">
                        <CheckCircle2 className="h-3.5 w-3.5 text-cs-teal shrink-0 mt-0.5" />
                        <span>{r}</span>
                      </p>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Illustrated Tool Launcher */}
          <div className="cs-card rounded-3xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-cs-ink">Security Tools</h3>
              <span className="text-[11px] text-cs-inkMuted">Launch an analyzer</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {tools.map((tool) => (
                <Link
                  key={tool.path}
                  to={tool.path}
                  className="group p-3.5 rounded-2xl border border-cs-border bg-cs-bg hover:bg-cs-lavender/50 hover:border-cs-cobalt/40 transition-all flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="shrink-0">{tool.illustration}</div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-cs-ink group-hover:text-cs-cobalt truncate">
                        {tool.name}
                      </p>
                      <p className="text-[11px] text-cs-inkMuted truncate">{tool.subtitle}</p>
                    </div>
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 text-cs-inkMuted group-hover:text-cs-cobalt shrink-0 transition-transform group-hover:translate-x-0.5" />
                </Link>
              ))}
            </div>
          </div>
        </div>

        {/* Right 5 Cols: Recent Scan Activity & High-Risk Alerts */}
        <div className="lg:col-span-5 space-y-6">
          <div className="cs-card rounded-3xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-cs-ink">Recent Scan Activity</h3>
              <Link to="/reports" className="text-xs font-bold text-cs-cobalt hover:underline">
                View all
              </Link>
            </div>

            {historyLoading ? (
              <div className="space-y-2.5">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="h-14 rounded-2xl bg-cs-surfaceAlt animate-pulse" />
                ))}
              </div>
            ) : scans.length === 0 ? (
              <div className="py-6 px-4 rounded-2xl border border-dashed border-cs-border bg-cs-bg text-center space-y-2.5">
                <Clock className="h-6 w-6 text-cs-inkMuted mx-auto" />
                <p className="text-xs font-bold text-cs-ink">No scan activity yet</p>
                <p className="text-[11px] text-cs-inkMuted max-w-xs mx-auto leading-relaxed">
                  Run your first URL, message, QR, file, password, or secret inspection to populate your history.
                </p>
                <Link
                  to="/url-analyzer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-cs-cobalt hover:bg-cs-cobaltHover text-white text-xs font-bold transition-colors"
                >
                  Run First Check <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            ) : (
              <div className="space-y-2.5">
                {scans.slice(0, 6).map((scan) => (
                  <Link
                    key={scan.id}
                    to={`/reports?reportId=${encodeURIComponent(scan.id)}`}
                    className="block p-3.5 rounded-2xl bg-cs-bg border border-cs-border hover:border-cs-cobalt/40 transition-colors space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-cs-ink truncate">{scan.toolName}</span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full border shrink-0 ${
                          scan.riskLevel === 'High risk' || scan.riskLevel === 'Confirmed malicious'
                            ? 'text-rose-800 dark:text-cs-coral bg-cs-coral/15 border-cs-coral/40'
                            : scan.riskLevel === 'Suspicious'
                            ? 'text-amber-800 dark:text-amber-300 bg-amber-500/12 border-amber-400/40'
                            : 'text-teal-800 dark:text-cs-teal bg-cs-teal/15 border-cs-teal/40'
                        }`}
                      >
                        {scan.riskLevel}
                      </span>
                    </div>
                    <p className="text-[11px] font-mono text-cs-inkMuted truncate">
                      {scan.inputSummary}
                    </p>
                    <div className="flex items-center justify-between text-[10px] text-cs-inkMuted pt-0.5">
                      <span>{new Date(scan.timestamp).toLocaleString()}</span>
                      <span className="font-bold text-cs-cobalt">Open Report →</span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {highRiskFindings.length > 0 && (
            <div className="cs-card rounded-3xl p-6 space-y-3">
              <h3 className="font-display text-sm font-bold text-cs-ink flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-cs-coral" />
                <span>Recent High-Risk Findings</span>
              </h3>
              <div className="space-y-2">
                {highRiskFindings.map((item, idx) => (
                  <Link
                    key={`${item.scanId}-hr-${idx}`}
                    to={`/reports?reportId=${encodeURIComponent(item.scanId)}`}
                    className="block p-3 rounded-2xl bg-cs-coral/10 border border-cs-coral/30 hover:border-cs-coral transition-colors"
                  >
                    <p className="text-xs font-bold text-cs-ink truncate">{item.title}</p>
                    <p className="text-[11px] text-cs-inkMuted truncate">
                      {item.toolName} • {item.target}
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

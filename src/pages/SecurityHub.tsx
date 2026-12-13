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

  const getRiskPillStyle = (riskLevel: string) => {
    if (riskLevel === 'High risk' || riskLevel === 'Confirmed malicious') {
      return 'bg-[#FDF0F0] text-[#B83B3B] border-[#D65C5C]/35';
    }
    if (riskLevel === 'Suspicious') {
      return 'bg-[#FDF6EA] text-[#9A681E] border-[#C58A35]/35';
    }
    if (riskLevel === 'Inconclusive' || riskLevel === 'Analysis failed') {
      return 'bg-[#F0F5F0] text-[#68736C] border-[#E3E9E3]';
    }
    return 'bg-[#EFF6F0] text-[#246646] border-[#DDECE1]';
  };

  return (
    <div className="space-y-8 text-left">
      {/* Welcome Area (Subtle Soft Green Tint) */}
      <section className="rounded-2xl bg-[#EFF6F0] border border-[#DDECE1] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <span className="inline-block px-3 py-1 rounded-full bg-white border border-[#DDECE1] text-xs font-semibold uppercase tracking-wider text-[#477B60]">
            Security Hub Workspace
          </span>
          <h2 className="font-display text-3xl font-bold tracking-tight text-[#202A24]">
            {getGreeting()}, {firstName}
          </h2>
          <p className="text-sm sm:text-base text-[#68736C] leading-relaxed">
            Run quick inspections across links, messages, QR codes, files, passwords, and configuration snippets—all powered by local deterministic checks first.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <Link
            to="/url-analyzer"
            className="h-11 px-5 rounded-xl bg-[#477B60] hover:bg-[#3A664F] text-white text-sm font-semibold transition-colors shadow-cs-tactile inline-flex items-center gap-2"
          >
            <span>Analyze a URL</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            to="/phishing-detector"
            className="h-11 px-4 rounded-xl bg-white hover:bg-[#F0F5F0] text-[#202A24] border border-[#E3E9E3] text-sm font-semibold transition-colors inline-flex items-center"
          >
            Check a Message
          </Link>
          <button
            type="button"
            onClick={() => setIsAiDrawerOpen(true)}
            className="h-11 px-4 rounded-xl bg-white hover:bg-[#F0F5F0] text-[#202A24] border border-[#DDECE1] text-sm font-semibold transition-colors inline-flex items-center gap-2 cursor-pointer"
          >
            <CyberShieldLogo size="sm" className="[&>div]:!h-6 [&>div]:!w-6 [&>div]:!rounded-md" />
            <span>Open ShieldAI</span>
          </button>
        </div>
      </section>

      {historyError && (
        <div className="p-4 rounded-xl bg-[#FDF0F0] border border-[#D65C5C]/35 text-sm text-[#202A24] flex items-center gap-2.5">
          <AlertTriangle className="h-4 w-4 text-[#D65C5C] shrink-0" />
          <span>{historyError}</span>
        </div>
      )}

      {/* Unified Scan Statistics Strip (avoids four heavy identical boxes) */}
      <section className="cs-card rounded-2xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#E3E9E3]">
        <div className="p-5 space-y-1">
          <span className="text-xs font-medium uppercase tracking-wider text-[#68736C]">
            Total Completed Scans
          </span>
          <p className="font-display text-3xl font-bold text-[#202A24]">
            {historyLoading ? '—' : totalScans}
          </p>
          <p className="text-xs text-[#68736C]">Recorded in Firestore</p>
        </div>

        <div className="p-5 space-y-1">
          <span className="text-xs font-medium uppercase tracking-wider text-[#68736C]">
            Low / No Obvious Risk
          </span>
          <p className="font-display text-3xl font-bold text-[#31845B]">
            {historyLoading ? '—' : riskDistribution.cleanOrLow}
          </p>
          <p className="text-xs text-[#68736C]">Clean or low severity</p>
        </div>

        <div className="p-5 space-y-1">
          <span className="text-xs font-medium uppercase tracking-wider text-[#68736C]">
            Suspicious Findings
          </span>
          <p className="font-display text-3xl font-bold text-[#C58A35]">
            {historyLoading ? '—' : riskDistribution.suspicious}
          </p>
          <p className="text-xs text-[#68736C]">Require verification</p>
        </div>

        <div className="p-5 space-y-1">
          <span className="text-xs font-medium uppercase tracking-wider text-[#68736C]">
            High-Risk Findings
          </span>
          <p className="font-display text-3xl font-bold text-[#D65C5C]">
            {historyLoading ? '—' : riskDistribution.highOrMalicious}
          </p>
          <p className="text-xs text-[#68736C]">High risk or confirmed</p>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 7 Cols: Security Overview + Quick Tool Launcher */}
        <div className="lg:col-span-7 space-y-6">
          {/* Security Overview */}
          <div className="cs-card rounded-2xl p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-[#E3E9E3] pb-3.5">
              <h3 className="font-display text-lg font-bold text-[#202A24]">Security Overview</h3>
              <span className="text-xs font-medium text-[#68736C]">Real scan telemetry</span>
            </div>

            {historyLoading ? (
              <div className="space-y-2.5 py-2">
                <div className="h-4 bg-[#F0F5F0] rounded animate-pulse w-2/3" />
                <div className="h-3.5 bg-[#F0F5F0] rounded animate-pulse w-5/6" />
              </div>
            ) : (
              <div className="space-y-5">
                <div className="space-y-1.5">
                  <p className="text-base font-semibold text-[#202A24]">{overview.summary}</p>
                  <p className="text-sm text-[#68736C] leading-relaxed">{overview.explanation}</p>
                </div>

                {/* Risk Distribution Bar */}
                {totalScans > 0 && (
                  <div className="space-y-2">
                    <div className="flex flex-wrap justify-between gap-2 text-xs font-medium text-[#68736C]">
                      <span>Risk Distribution ({totalScans} scans)</span>
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="inline-flex items-center gap-1.5">
                          <span className="h-2.5 w-2.5 rounded-full bg-[#31845B]" /> Low ({riskDistribution.cleanOrLow})
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="h-2.5 w-2.5 rounded-full bg-[#C58A35]" /> Suspicious ({riskDistribution.suspicious})
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="h-2.5 w-2.5 rounded-full bg-[#D65C5C]" /> High ({riskDistribution.highOrMalicious})
                        </span>
                        {riskDistribution.inconclusiveOrFailed > 0 && (
                          <span className="inline-flex items-center gap-1.5">
                            <span className="h-2.5 w-2.5 rounded-full bg-[#68736C]" /> Other ({riskDistribution.inconclusiveOrFailed})
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="h-3 w-full rounded-full bg-[#F0F5F0] border border-[#E3E9E3] overflow-hidden flex">
                      {riskDistribution.cleanOrLow > 0 && (
                        <div
                          className="bg-[#31845B] h-full transition-all"
                          style={{ width: `${(riskDistribution.cleanOrLow / totalScans) * 100}%` }}
                          title={`Low/No obvious risk: ${riskDistribution.cleanOrLow}`}
                        />
                      )}
                      {riskDistribution.suspicious > 0 && (
                        <div
                          className="bg-[#C58A35] h-full transition-all"
                          style={{ width: `${(riskDistribution.suspicious / totalScans) * 100}%` }}
                          title={`Suspicious: ${riskDistribution.suspicious}`}
                        />
                      )}
                      {riskDistribution.highOrMalicious > 0 && (
                        <div
                          className="bg-[#D65C5C] h-full transition-all"
                          style={{ width: `${(riskDistribution.highOrMalicious / totalScans) * 100}%` }}
                          title={`High risk/Malicious: ${riskDistribution.highOrMalicious}`}
                        />
                      )}
                      {riskDistribution.inconclusiveOrFailed > 0 && (
                        <div
                          className="bg-[#68736C] h-full transition-all"
                          style={{ width: `${(riskDistribution.inconclusiveOrFailed / totalScans) * 100}%` }}
                          title={`Inconclusive/Failed: ${riskDistribution.inconclusiveOrFailed}`}
                        />
                      )}
                    </div>
                  </div>
                )}

                {trendNote && (
                  <div className="p-3.5 rounded-xl bg-[#F8FAF8] border border-[#E3E9E3] flex items-start gap-2.5 text-sm text-[#202A24]">
                    <TrendingUp className="h-4 w-4 text-[#477B60] shrink-0 mt-0.5" />
                    <span>{trendNote}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-4 rounded-xl bg-[#F8FAF8] border border-[#E3E9E3] space-y-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-[#68736C]">
                      High-Risk Signals
                    </span>
                    {highRiskFindings.length > 0 ? (
                      <div className="space-y-1.5">
                        {highRiskFindings.slice(0, 3).map((item, idx) => (
                          <Link
                            key={`${item.scanId}-${idx}`}
                            to={`/reports?reportId=${encodeURIComponent(item.scanId)}`}
                            className="block text-xs sm:text-sm text-[#202A24] hover:text-[#477B60] truncate font-medium"
                          >
                            • {item.title}
                          </Link>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs sm:text-sm text-[#68736C]">No high-risk findings recorded.</p>
                    )}
                  </div>

                  <div className="p-4 rounded-xl bg-[#EFF6F0] border border-[#DDECE1] space-y-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-[#477B60]">
                      Recommended Next Steps
                    </span>
                    <div className="space-y-1.5">
                      {overview.recommendedActions.map((r, i) => (
                        <p key={i} className="text-xs sm:text-sm text-[#202A24] flex items-start gap-2">
                          <CheckCircle2 className="h-4 w-4 text-[#31845B] shrink-0 mt-0.5" />
                          <span>{r}</span>
                        </p>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Quick Tool Launcher */}
          <div className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <h3 className="font-display text-lg font-bold text-[#202A24]">Security Tools</h3>
              <span className="text-xs text-[#68736C]">Launch an analyzer</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {tools.map((tool) => (
                <Link
                  key={tool.path}
                  to={tool.path}
                  className="group p-4 rounded-2xl border border-[#E3E9E3] bg-white hover:bg-[#EFF6F0]/65 hover:border-[#477B60]/45 transition-all flex items-center justify-between gap-3 shadow-cs-sm"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="shrink-0">{tool.illustration}</div>
                    <div className="min-w-0">
                      <p className="font-display text-sm font-bold text-[#202A24] group-hover:text-[#477B60] truncate">
                        {tool.name}
                      </p>
                      <p className="text-xs text-[#68736C] truncate mt-0.5">{tool.subtitle}</p>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-[#68736C] group-hover:text-[#477B60] shrink-0 transition-transform group-hover:translate-x-0.5" />
                </Link>
              ))}
            </div>
          </div>
        </div>

        {/* Right 5 Cols: Recent Scan Activity & High-Risk Alerts */}
        <div className="lg:col-span-5 space-y-6">
          <div className="cs-card rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E3E9E3] pb-3.5">
              <h3 className="font-display text-lg font-bold text-[#202A24]">Recent Scan Activity</h3>
              <Link to="/reports" className="text-xs sm:text-sm font-semibold text-[#477B60] hover:underline">
                View all
              </Link>
            </div>

            {historyLoading ? (
              <div className="space-y-2.5">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="h-16 rounded-xl bg-[#F0F5F0] animate-pulse" />
                ))}
              </div>
            ) : scans.length === 0 ? (
              <div className="py-8 px-4 rounded-xl border border-dashed border-[#E3E9E3] bg-[#F8FAF8] text-center space-y-3">
                <Clock className="h-6 w-6 text-[#68736C] mx-auto" />
                <p className="font-display text-sm font-bold text-[#202A24]">No scan activity yet</p>
                <p className="text-xs sm:text-sm text-[#68736C] max-w-xs mx-auto leading-relaxed">
                  Run your first URL, message, QR, file, password, or secret inspection to populate your history.
                </p>
                <Link
                  to="/url-analyzer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#477B60] hover:bg-[#3A664F] text-white text-xs sm:text-sm font-semibold transition-colors"
                >
                  Run First Check <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            ) : (
              <div className="divide-y divide-[#E3E9E3]">
                {scans.slice(0, 6).map((scan) => (
                  <Link
                    key={scan.id}
                    to={`/reports?reportId=${encodeURIComponent(scan.id)}`}
                    className="block py-3.5 first:pt-1 last:pb-1 hover:bg-[#F8FAF8] -mx-2 px-2 rounded-xl transition-colors space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[#202A24] truncate">
                        {scan.toolName}
                      </span>
                      <span
                        className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border shrink-0 ${getRiskPillStyle(
                          scan.riskLevel
                        )}`}
                      >
                        {scan.riskLevel}
                      </span>
                    </div>
                    <p className="text-xs font-mono text-[#68736C] truncate">
                      {scan.inputSummary}
                    </p>
                    <div className="flex items-center justify-between text-xs text-[#68736C]">
                      <span>{new Date(scan.timestamp).toLocaleString()}</span>
                      <span className="font-semibold text-[#477B60]">Open Report →</span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {highRiskFindings.length > 0 && (
            <div className="cs-card rounded-2xl p-6 space-y-3.5">
              <h3 className="font-display text-base font-bold text-[#202A24] flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-[#D65C5C]" />
                <span>Recent High-Risk Findings</span>
              </h3>
              <div className="space-y-2.5">
                {highRiskFindings.map((item, idx) => (
                  <Link
                    key={`${item.scanId}-hr-${idx}`}
                    to={`/reports?reportId=${encodeURIComponent(item.scanId)}`}
                    className="block p-3.5 rounded-xl bg-[#FDF0F0] border border-[#D65C5C]/30 hover:border-[#D65C5C] transition-colors space-y-1"
                  >
                    <p className="text-xs sm:text-sm font-semibold text-[#202A24] truncate">
                      {item.title}
                    </p>
                    <p className="text-xs text-[#68736C] truncate">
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

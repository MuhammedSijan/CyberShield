import React, { useMemo, useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Search,
  Download,
  Trash2,
  Globe,
  Info,
  AlertTriangle,
  ChevronRight,
  ShieldAlert,
} from 'lucide-react';
import { useSecurity, type ScanRecord } from '../context/SecurityContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../hooks/useToast';
import { generatePDFReport } from '../utils/pdfReport';
import { ReportsIllustration } from '../components/illustrations/CyberIllustrations';
import { CyberShieldLogo } from '../components/common/CyberShieldLogo';

export const SecurityReports: React.FC = () => {
  const {
    scans,
    historyLoading,
    historyError,
    clearScans,
    deleteScan,
    openAiWithScan,
  } = useSecurity();
  const { user } = useAuth();
  const { showToast } = useToast();
  const [searchParams] = useSearchParams();

  const [searchQuery, setSearchQuery] = useState('');
  const [toolFilter, setToolFilter] = useState<string>('all');
  const [riskFilter, setRiskFilter] = useState<string>('all');
  const [selectedReport, setSelectedReport] = useState<ScanRecord | null>(null);

  useEffect(() => {
    const requestedId = searchParams.get('reportId');
    if (requestedId && scans.length > 0) {
      const match = scans.find((s) => s.id === requestedId);
      if (match) {
        setSelectedReport(match);
      }
    }
  }, [searchParams, scans]);

  const filteredScans = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scans.filter((scan) => {
      if (toolFilter !== 'all' && scan.toolId !== toolFilter) return false;
      if (riskFilter !== 'all' && scan.riskLevel !== riskFilter) return false;
      if (!q) return true;
      return (
        scan.toolName.toLowerCase().includes(q) ||
        scan.inputSummary.toLowerCase().includes(q) ||
        scan.riskLevel.toLowerCase().includes(q) ||
        scan.findings.some((f) => f.title.toLowerCase().includes(q))
      );
    });
  }, [scans, searchQuery, toolFilter, riskFilter]);

  const activeReport =
    selectedReport && scans.some((s) => s.id === selectedReport.id)
      ? selectedReport
      : filteredScans[0] || null;

  const getRiskBadgeClass = (level: ScanRecord['riskLevel']) => {
    switch (level) {
      case 'Confirmed malicious':
      case 'High risk':
        return 'text-rose-800 dark:text-cs-coral bg-cs-coral/15 border-cs-coral/40';
      case 'Suspicious':
        return 'text-amber-800 dark:text-amber-300 bg-amber-500/12 border-amber-400/40';
      case 'Inconclusive':
      case 'Analysis failed':
        return 'text-cs-inkMuted bg-cs-surfaceAlt border-cs-border';
      default:
        return 'text-teal-800 dark:text-cs-teal bg-cs-teal/15 border-cs-teal/40';
    }
  };

  const handleClearAll = async () => {
    if (!window.confirm('Clear all saved security reports from your Firestore history?')) return;
    try {
      await clearScans();
      setSelectedReport(null);
      showToast('History Cleared', 'All saved reports were removed.', 'info');
    } catch {
      showToast('Clear Failed', 'Could not delete scan history.', 'danger');
    }
  };

  const handleDeleteOne = async (id: string) => {
    try {
      await deleteScan(id);
      if (selectedReport?.id === id) setSelectedReport(null);
      showToast('Report Deleted', 'Removed scan record from history.', 'info');
    } catch {
      showToast('Delete Failed', 'Could not delete this report.', 'danger');
    }
  };

  const handleExplainWithAi = (scan: ScanRecord) => {
    if (scan.toolId === 'secret-detector' || scan.toolId === 'password-checker') {
      showToast(
        'Privacy Isolation',
        'Password and secret scans stay strictly local and are not sent to ShieldAI.',
        'info'
      );
      return;
    }
    openAiWithScan(scan);
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6 text-left">
      <div className="cs-card rounded-3xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="flex flex-col sm:flex-row sm:items-center gap-5">
          <div className="p-3 rounded-2xl bg-cs-lavender border border-cs-border w-fit shrink-0">
            <ReportsIllustration className="w-14 h-14" />
          </div>
          <div className="space-y-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-cs-cobalt">
              Audit History &amp; Export
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-cs-ink tracking-tight">
              Security Reports &amp; History
            </h2>
            <p className="text-xs sm:text-sm text-cs-inkMuted max-w-2xl">
              Search, filter, inspect findings and limitations, or export PDF reports. Raw passwords and API secrets are never stored.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            disabled={filteredScans.length === 0}
            onClick={() => generatePDFReport(filteredScans, user)}
            className="px-4 py-2.5 rounded-xl bg-cs-cobalt hover:bg-cs-cobaltHover disabled:opacity-50 text-white text-xs font-bold shadow-cs-tactile flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export PDF ({filteredScans.length})</span>
          </button>

          {scans.length > 0 && (
            <button
              type="button"
              onClick={handleClearAll}
              className="px-3.5 py-2.5 rounded-xl border border-cs-coral/40 text-cs-coral hover:bg-cs-coral/10 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Clear History</span>
            </button>
          )}
        </div>
      </div>

      {historyError && (
        <div className="p-4 rounded-2xl bg-cs-coral/15 border border-cs-coral/40 text-xs text-cs-ink flex items-center gap-2.5">
          <AlertTriangle className="h-4 w-4 text-cs-coral shrink-0" />
          <span>{historyError}</span>
        </div>
      )}

      {/* Search & Filters */}
      <div className="cs-card rounded-2xl p-4 grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="md:col-span-6 relative">
          <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-cs-inkMuted" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search target summary, tool, or finding..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-cs-border bg-cs-bg text-xs sm:text-sm text-cs-ink"
          />
        </div>

        <div className="md:col-span-3">
          <select
            aria-label="Filter by tool"
            value={toolFilter}
            onChange={(e) => setToolFilter(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-cs-border bg-cs-bg text-xs sm:text-sm text-cs-ink cursor-pointer"
          >
            <option value="all">All Security Tools</option>
            <option value="url-analyzer">URL Safety Analyzer</option>
            <option value="phishing-detector">Phishing &amp; Scam Detector</option>
            <option value="qr-scanner">QR Code Safety Checker</option>
            <option value="file-analyzer">File Safety Analyzer</option>
            <option value="password-checker">Password Health Checker</option>
            <option value="secret-detector">API Key &amp; Secret Detector</option>
          </select>
        </div>

        <div className="md:col-span-3">
          <select
            aria-label="Filter by risk category"
            value={riskFilter}
            onChange={(e) => setRiskFilter(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-cs-border bg-cs-bg text-xs sm:text-sm text-cs-ink cursor-pointer"
          >
            <option value="all">All Risk Categories</option>
            <option value="Confirmed malicious">Confirmed malicious</option>
            <option value="High risk">High risk</option>
            <option value="Suspicious">Suspicious</option>
            <option value="Low risk">Low risk</option>
            <option value="No obvious risk detected">No obvious risk detected</option>
            <option value="Inconclusive">Inconclusive</option>
            <option value="Analysis failed">Analysis failed</option>
          </select>
        </div>
      </div>

      {historyLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-20 rounded-2xl cs-card animate-pulse" />
          ))}
        </div>
      ) : filteredScans.length === 0 ? (
        <div className="cs-card border-dashed rounded-3xl p-12 text-center space-y-3">
          <ReportsIllustration className="w-14 h-14 mx-auto" />
          <h3 className="font-display text-sm font-bold text-cs-ink">
            {scans.length === 0 ? 'No Security Reports Yet' : 'No Reports Match Current Filters'}
          </h3>
          <p className="text-xs text-cs-inkMuted max-w-md mx-auto">
            {scans.length === 0
              ? 'Run an analysis in any tool from the Security Hub to generate your first persisted audit report.'
              : 'Adjust your search query or filter criteria.'}
          </p>
          {scans.length === 0 && (
            <Link
              to="/hub"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-cs-cobalt hover:bg-cs-cobaltHover text-white text-xs font-bold"
            >
              Go to Security Hub
            </Link>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* History List */}
          <div className="lg:col-span-5 space-y-2.5 max-h-[680px] overflow-y-auto pr-1">
            {filteredScans.map((scan) => {
              const isSelected = activeReport?.id === scan.id;
              return (
                <button
                  key={scan.id}
                  type="button"
                  onClick={() => setSelectedReport(scan)}
                  className={`w-full p-4 rounded-2xl border text-left transition-all cursor-pointer space-y-1.5 ${
                    isSelected
                      ? 'bg-cs-lavender/70 border-cs-cobalt'
                      : 'cs-card hover:border-cs-cobalt/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-cs-ink truncate">{scan.toolName}</span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full border shrink-0 ${getRiskBadgeClass(
                        scan.riskLevel
                      )}`}
                    >
                      {scan.riskLevel}
                    </span>
                  </div>
                  <p className="text-[11px] font-mono text-cs-inkMuted truncate">
                    {scan.inputSummary}
                  </p>
                  <div className="flex items-center justify-between text-[10px] text-cs-inkMuted">
                    <span>{new Date(scan.timestamp).toLocaleString()}</span>
                    <span>Score: {scan.riskScore}/100</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Report Inspector */}
          {activeReport && (
            <div className="lg:col-span-7 cs-card rounded-3xl p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-cs-border pb-4">
                <div className="space-y-1">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-cs-inkMuted">
                    Report ID: {activeReport.id}
                  </span>
                  <h3 className="font-display text-lg font-extrabold text-cs-ink">
                    {activeReport.toolName}
                  </h3>
                  <p className="text-xs text-cs-inkMuted">
                    {new Date(activeReport.timestamp).toLocaleString()}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <span
                    className={`text-xs font-bold px-3 py-1 rounded-full border ${getRiskBadgeClass(
                      activeReport.riskLevel
                    )}`}
                  >
                    {activeReport.riskLevel} ({activeReport.riskScore}/100)
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleDeleteOne(activeReport.id)}
                    aria-label="Delete this report"
                    className="p-2 rounded-xl border border-cs-border hover:bg-cs-coral/10 text-cs-inkMuted hover:text-cs-coral cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-cs-inkMuted">
                  Redacted Input Summary
                </span>
                <p className="p-3 rounded-xl bg-cs-bg border border-cs-border font-mono text-xs text-cs-ink break-all">
                  {activeReport.inputSummary}
                </p>
              </div>

              <div className="p-3.5 rounded-2xl bg-cs-surfaceAlt/70 border border-cs-border flex items-start gap-2.5 text-xs">
                <Globe className="h-4 w-4 text-cs-cobalt shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold text-cs-ink block">External Lookup Status</span>
                  <span className="text-[11px] text-cs-inkMuted">
                    {activeReport.externalVerificationStatus}
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-cs-inkMuted">
                  Findings &amp; Evidence ({activeReport.findings.length})
                </h4>
                {activeReport.findings.length === 0 ? (
                  <p className="text-xs text-cs-inkMuted">
                    No findings flagged during this inspection.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {activeReport.findings.map((f, idx) => (
                      <div
                        key={`${f.id}-${idx}`}
                        className="p-3.5 rounded-2xl bg-cs-bg border border-cs-border space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-cs-ink flex items-center gap-1.5">
                            <ShieldAlert className="h-3.5 w-3.5 text-cs-cobalt shrink-0" />
                            {f.title}
                          </span>
                          <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-cs-surface border border-cs-border text-cs-inkMuted">
                            {f.severity}
                          </span>
                        </div>
                        <p className="text-xs text-cs-inkMuted">{f.description}</p>
                        {f.evidence && (
                          <p className="text-[11px] font-mono text-cs-inkMuted break-all">
                            Evidence: <span className="text-cs-cobalt">{f.evidence}</span>
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {activeReport.recommendedActions.length > 0 && (
                <div className="space-y-1.5">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-cs-inkMuted">
                    Recommendations
                  </h4>
                  {activeReport.recommendedActions.map((rec, i) => (
                    <p key={i} className="text-xs text-cs-ink flex items-start gap-1.5">
                      <ChevronRight className="h-3.5 w-3.5 text-cs-cobalt shrink-0 mt-0.5" />
                      <span>{rec}</span>
                    </p>
                  ))}
                </div>
              )}

              {activeReport.analysisLimitations.length > 0 && (
                <div className="p-3.5 rounded-2xl bg-cs-surfaceAlt/60 border border-cs-border space-y-1">
                  <span className="text-[11px] font-bold text-cs-inkMuted flex items-center gap-1.5">
                    <Info className="h-3.5 w-3.5" /> Analysis Limitations
                  </span>
                  <ul className="list-disc list-inside text-[11px] text-cs-inkMuted space-y-0.5">
                    {activeReport.analysisLimitations.map((l, i) => (
                      <li key={i}>{l}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="pt-3 border-t border-cs-border flex flex-wrap justify-between items-center gap-2">
                <button
                  type="button"
                  onClick={() => generatePDFReport([activeReport], user)}
                  className="px-3.5 py-2 rounded-xl border border-cs-border hover:bg-cs-surfaceAlt text-xs font-bold text-cs-ink flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" /> Export Single PDF
                </button>

                {activeReport.toolId !== 'secret-detector' && activeReport.toolId !== 'password-checker' && (
                  <button
                    type="button"
                    onClick={() => handleExplainWithAi(activeReport)}
                    className="px-4 py-2 rounded-xl bg-cs-cobalt hover:bg-cs-cobaltHover text-white text-xs font-bold flex items-center gap-2 cursor-pointer"
                  >
                    <CyberShieldLogo size="sm" className="!h-4 !w-4" />
                    <span>Explain in ShieldAI</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default SecurityReports;

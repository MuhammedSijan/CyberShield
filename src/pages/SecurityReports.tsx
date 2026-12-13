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
  FileBarChart2,
} from 'lucide-react';
import { useSecurity, type ScanRecord } from '../context/SecurityContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../hooks/useToast';
import { generatePDFReport } from '../utils/pdfReport';
import { CyberShieldLogo } from '../components/common/CyberShieldLogo';
import { SelectMenu } from '../components/common/SelectMenu';
import { ToolHeader } from '../components/common/ToolHeader';
import { getScanDisplayClassification } from '../utils/scanClassification';

const TOOL_FILTER_OPTIONS = [
  { value: 'all', label: 'All Security Tools' },
  { value: 'url-analyzer', label: 'URL Safety Analyzer' },
  { value: 'phishing-detector', label: 'Phishing & Scam Detector' },
  { value: 'qr-scanner', label: 'QR Code Safety Checker' },
  { value: 'file-analyzer', label: 'File Safety Analyzer' },
  { value: 'password-checker', label: 'Password Health Checker' },
  { value: 'secret-detector', label: 'API Key & Secret Detector' },
];

const RISK_FILTER_OPTIONS = [
  { value: 'all', label: 'All Risk Categories' },
  { value: 'Confirmed malicious', label: 'Confirmed malicious' },
  { value: 'High risk', label: 'High risk' },
  { value: 'Suspicious', label: 'Suspicious' },
  { value: 'Low risk', label: 'Low risk' },
  { value: 'No obvious risk detected', label: 'No obvious risk detected' },
  { value: 'Inconclusive', label: 'Inconclusive' },
  { value: 'Analysis failed', label: 'Analysis failed' },
];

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
        return 'text-[#D97878] bg-[#D97878]/12 border-[#D97878]/40';
      case 'Suspicious':
        return 'text-[#D9B16F] bg-[#D9B16F]/12 border-[#D9B16F]/40';
      case 'Inconclusive':
      case 'Analysis failed':
        return 'text-[#A3A6AD] bg-[#17191D] border-[#343840]';
      default:
        return 'text-[#78B69A] bg-[#78B69A]/12 border-[#78B69A]/40';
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
      <ToolHeader
        code="MOD_09 // FORENSIC ARCHIVE"
        title="Security Reports & History"
        subtitle="Audit recorded inspections, inspect findings and analysis limitations, or export redacted PDF dossiers. Raw passwords and secrets are never persisted."
        icon={<FileBarChart2 className="h-5 w-5" />}
        rightSlot={
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={filteredScans.length === 0}
              onClick={() => generatePDFReport(filteredScans, user)}
              className="h-10 px-4 rounded bg-[#F2F2F3] hover:bg-white disabled:opacity-50 text-[#101114] text-xs sm:text-sm font-semibold flex items-center gap-2 cursor-pointer disabled:cursor-not-allowed"
            >
              <Download className="h-4 w-4" />
              <span>Export PDF ({filteredScans.length})</span>
            </button>

            {scans.length > 0 && (
              <button
                type="button"
                onClick={handleClearAll}
                className="h-10 px-4 rounded border border-[#D97878]/40 bg-[#17191D] text-[#D97878] hover:bg-[#D97878]/10 text-xs sm:text-sm font-semibold flex items-center gap-2 cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
                <span>Clear History</span>
              </button>
            )}
          </div>
        }
      />

      {historyError && (
        <div className="p-4 rounded bg-[#D97878]/10 border border-[#D97878]/40 text-sm text-[#F2F2F3] flex items-center gap-2.5">
          <AlertTriangle className="h-4 w-4 text-[#D97878] shrink-0" />
          <span>{historyError}</span>
        </div>
      )}

      {/* Search & Custom Filter Bar */}
      <div className="cs-panel rounded p-4 grid grid-cols-1 md:grid-cols-12 gap-3 relative z-20">
        <div className="md:col-span-6 relative">
          <label htmlFor="report-search" className="block font-mono text-[11px] uppercase tracking-wider text-[#747982] mb-1.5">
            Search Archive
          </label>
          <div className="relative">
            <Search className="absolute left-3.5 top-3.5 h-4 w-4 text-[#747982]" />
            <input
              id="report-search"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search target summary, tool, or finding..."
              className="w-full h-11 pl-10 pr-3.5 rounded border border-[#343840] bg-[#101114] text-sm text-[#F2F2F3] placeholder:text-[#747982]"
            />
          </div>
        </div>

        <div className="md:col-span-3">
          <SelectMenu
            id="tool-filter-menu"
            label="Filter by Tool"
            ariaLabel="Filter by security tool"
            value={toolFilter}
            options={TOOL_FILTER_OPTIONS}
            onChange={setToolFilter}
          />
        </div>

        <div className="md:col-span-3">
          <SelectMenu
            id="risk-filter-menu"
            label="Filter by Risk Category"
            ariaLabel="Filter by risk category"
            value={riskFilter}
            options={RISK_FILTER_OPTIONS}
            onChange={setRiskFilter}
          />
        </div>
      </div>

      {historyLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-20 rounded cs-panel animate-pulse" />
          ))}
        </div>
      ) : filteredScans.length === 0 ? (
        <div className="cs-panel-deep border-dashed rounded p-12 text-center space-y-3">
          <FileBarChart2 className="h-8 w-8 text-[#747982] mx-auto" />
          <h3 className="font-display text-base font-semibold text-[#F2F2F3]">
            {scans.length === 0 ? 'No Security Reports Recorded' : 'No Reports Match Current Filters'}
          </h3>
          <p className="text-sm text-[#A3A6AD] max-w-md mx-auto leading-relaxed">
            {scans.length === 0
              ? 'Run an analysis in any tool from the Security Hub to generate your first persisted audit dossier.'
              : 'Adjust your search query or filter criteria.'}
          </p>
          {scans.length === 0 && (
            <Link
              to="/hub"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-[#F2F2F3] hover:bg-white text-[#101114] text-sm font-semibold"
            >
              Go to Security Hub
            </Link>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Investigation Log */}
          <div className="lg:col-span-5 space-y-2 max-h-[720px] overflow-y-auto pr-1">
            {filteredScans.map((scan) => {
              const isSelected = activeReport?.id === scan.id;
              return (
                <button
                  key={scan.id}
                  type="button"
                  onClick={() => setSelectedReport(scan)}
                  className={`w-full p-4 rounded border text-left transition-all cursor-pointer space-y-2 ${isSelected
                    ? 'bg-[#24272D] border-[#A8A0C8] shadow-space-panel'
                    : 'bg-[#17191D] border-[#343840] hover:border-[#A8A0C8]/45 hover:bg-[#1D2025]'
                    }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-sm font-semibold text-[#F2F2F3] truncate">
                      {scan.toolName}
                    </span>
                    <span
                      className={`font-mono text-[10px] font-semibold px-2 py-0.5 rounded border uppercase shrink-0 ${getRiskBadgeClass(
                        scan.riskLevel
                      )}`}
                    >
                      {getScanDisplayClassification(scan)}
                    </span>
                  </div>
                  <p className="text-xs font-mono text-[#A3A6AD] truncate">{scan.inputSummary}</p>
                  <div className="flex items-center justify-between font-mono text-[11px] text-[#747982]">
                    <span>{new Date(scan.timestamp).toLocaleString()}</span>
                    <span className="text-[#F2F2F3]">SCORE {scan.riskScore}/100</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right Forensic Report Inspector */}
          {activeReport && (
            <div className="lg:col-span-7 cs-hud-frame rounded p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#343840] pb-4">
                <div className="space-y-1">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-[#747982]">
                    AUDIT_ID // {activeReport.id}
                  </span>
                  <h3 className="font-display text-xl font-bold text-[#F2F2F3]">
                    {activeReport.toolName}
                  </h3>
                  <p className="font-mono text-xs text-[#747982]">
                    {new Date(activeReport.timestamp).toLocaleString()}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <span
                    className={`font-mono text-xs font-semibold px-3 py-1 rounded border uppercase ${getRiskBadgeClass(
                      activeReport.riskLevel
                    )}`}
                  >
                    {getScanDisplayClassification(activeReport)} ({activeReport.riskScore}/100)
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleDeleteOne(activeReport.id)}
                    aria-label="Delete this report"
                    title="Delete report"
                    className="p-2 rounded border border-[#343840] bg-[#1D2025] hover:bg-[#D97878]/15 text-[#747982] hover:text-[#D97878] cursor-pointer transition-colors"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="font-mono text-[11px] uppercase tracking-wider text-[#747982]">
                  Redacted Input Summary
                </span>
                <p className="p-3.5 rounded bg-[#101114] border border-[#343840] font-mono text-xs text-[#F2F2F3] break-all">
                  {activeReport.inputSummary}
                </p>
              </div>

              <div className="p-4 rounded bg-[#1D2025] border border-[#343840] flex items-start gap-3 text-sm">
                <Globe className="h-4 w-4 text-[#8B9DB4] shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-[#747982] block">
                    External Lookup Status
                  </span>
                  <span className="text-xs sm:text-sm text-[#A3A6AD]">
                    {activeReport.externalVerificationStatus}
                  </span>
                </div>
              </div>

              <div className="space-y-2.5">
                <h4 className="font-mono text-xs uppercase tracking-[0.14em] text-[#747982]">
                  Findings &amp; Evidence ({activeReport.findings.length})
                </h4>
                {activeReport.findings.length === 0 ? (
                  <p className="text-sm text-[#A3A6AD]">
                    No findings flagged during this inspection.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {activeReport.findings.map((f, idx) => (
                      <div
                        key={`${f.id}-${idx}`}
                        className="p-4 rounded bg-[#101114] border border-[#343840] space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-[#F2F2F3] flex items-center gap-2">
                            <ShieldAlert className="h-4 w-4 text-[#A8A0C8] shrink-0" />
                            {f.title}
                          </span>
                          <span className="font-mono text-[10px] font-semibold uppercase px-2.5 py-0.5 rounded bg-[#1D2025] border border-[#343840] text-[#A3A6AD]">
                            {f.severity}
                          </span>
                        </div>
                        <p className="text-xs sm:text-sm text-[#A3A6AD] leading-relaxed">
                          {f.description}
                        </p>
                        {f.evidence && (
                          <p className="text-xs font-mono text-[#747982] break-all pt-0.5">
                            EVIDENCE: <span className="text-[#A8A0C8]">{f.evidence}</span>
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {activeReport.recommendedActions.length > 0 && (
                <div className="space-y-2">
                  <h4 className="font-mono text-xs uppercase tracking-[0.14em] text-[#747982]">
                    Recommendations
                  </h4>
                  <div className="space-y-1.5">
                    {activeReport.recommendedActions.map((rec, i) => (
                      <p key={i} className="text-xs sm:text-sm text-[#F2F2F3] flex items-start gap-2">
                        <ChevronRight className="h-4 w-4 text-[#A8A0C8] shrink-0 mt-0.5" />
                        <span>{rec}</span>
                      </p>
                    ))}
                  </div>
                </div>
              )}

              {activeReport.analysisLimitations.length > 0 && (
                <div className="p-4 rounded bg-[#1D2025] border border-[#343840] space-y-1.5">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-[#747982] flex items-center gap-1.5">
                    <Info className="h-3.5 w-3.5 text-[#8B9DB4]" /> Analysis Limitations
                  </span>
                  <ul className="list-disc list-inside text-xs text-[#A3A6AD] space-y-1">
                    {activeReport.analysisLimitations.map((l, i) => (
                      <li key={i}>{l}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="pt-4 border-t border-[#343840] flex flex-wrap justify-between items-center gap-3">
                <button
                  type="button"
                  onClick={() => generatePDFReport([activeReport], user)}
                  className="h-10 px-4 rounded border border-[#343840] bg-[#1D2025] hover:bg-[#24272D] text-xs sm:text-sm font-medium text-[#F2F2F3] flex items-center gap-2 cursor-pointer"
                >
                  <Download className="h-4 w-4" /> Export Single PDF
                </button>

                {activeReport.toolId !== 'secret-detector' && activeReport.toolId !== 'password-checker' && (
                  <button
                    type="button"
                    onClick={() => handleExplainWithAi(activeReport)}
                    className="h-10 px-4 rounded bg-[#F2F2F3] hover:bg-white text-[#101114] text-xs sm:text-sm font-semibold flex items-center gap-2 cursor-pointer"
                  >
                    <CyberShieldLogo size="sm" className="[&>div]:!h-5 [&>div]:!w-5 [&>div_svg]:text-[#101114]" />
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

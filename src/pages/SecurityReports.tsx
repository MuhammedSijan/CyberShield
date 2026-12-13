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
import { SelectMenu } from '../components/common/SelectMenu';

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
        return 'text-[#B83B3B] bg-[#FDF0F0] border-[#D65C5C]/35';
      case 'Suspicious':
        return 'text-[#9A681E] bg-[#FDF6EA] border-[#C58A35]/35';
      case 'Inconclusive':
      case 'Analysis failed':
        return 'text-[#68736C] bg-[#F0F5F0] border-[#E3E9E3]';
      default:
        return 'text-[#246646] bg-[#EFF6F0] border-[#DDECE1]';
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
      <div className="cs-card rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="flex flex-col sm:flex-row sm:items-center gap-5">
          <div className="p-3 rounded-2xl bg-[#EFF6F0] border border-[#DDECE1] w-fit shrink-0">
            <ReportsIllustration className="w-12 h-12" />
          </div>
          <div className="space-y-1">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#477B60]">
              Audit History &amp; Export
            </span>
            <h2 className="font-display text-3xl font-bold text-[#202A24] tracking-tight">
              Security Reports &amp; History
            </h2>
            <p className="text-sm text-[#68736C] max-w-2xl leading-relaxed">
              Search, filter, inspect findings and limitations, or export PDF reports. Raw passwords and API secrets are never stored.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            disabled={filteredScans.length === 0}
            onClick={() => generatePDFReport(filteredScans, user)}
            className="h-11 px-4 rounded-xl bg-[#477B60] hover:bg-[#3A664F] disabled:opacity-50 text-white text-sm font-semibold shadow-cs-tactile flex items-center gap-2 cursor-pointer disabled:cursor-not-allowed"
          >
            <Download className="h-4 w-4" />
            <span>Export PDF ({filteredScans.length})</span>
          </button>

          {scans.length > 0 && (
            <button
              type="button"
              onClick={handleClearAll}
              className="h-11 px-4 rounded-xl border border-[#D65C5C]/40 bg-white text-[#D65C5C] hover:bg-[#FDF0F0] text-sm font-semibold flex items-center gap-2 cursor-pointer"
            >
              <Trash2 className="h-4 w-4" />
              <span>Clear History</span>
            </button>
          )}
        </div>
      </div>

      {historyError && (
        <div className="p-4 rounded-xl bg-[#FDF0F0] border border-[#D65C5C]/35 text-sm text-[#202A24] flex items-center gap-2.5">
          <AlertTriangle className="h-4 w-4 text-[#D65C5C] shrink-0" />
          <span>{historyError}</span>
        </div>
      )}

      {/* Search & Custom Accessible Dropdown Filters */}
      <div className="cs-card rounded-2xl p-4 grid grid-cols-1 md:grid-cols-12 gap-3 relative z-20">
        <div className="md:col-span-6 relative">
          <label htmlFor="report-search" className="block text-xs font-medium text-[#68736C] mb-1.5">
            Search Reports
          </label>
          <div className="relative">
            <Search className="absolute left-3.5 top-3.5 h-4 w-4 text-[#68736C]" />
            <input
              id="report-search"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search target summary, tool, or finding..."
              className="w-full h-11 pl-10 pr-3.5 rounded-xl border border-[#E3E9E3] bg-white text-sm text-[#202A24] placeholder:text-[#68736C]/70"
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
            <div key={n} className="h-20 rounded-2xl cs-card animate-pulse" />
          ))}
        </div>
      ) : filteredScans.length === 0 ? (
        <div className="cs-card border-dashed rounded-2xl p-12 text-center space-y-3">
          <ReportsIllustration className="w-14 h-14 mx-auto" />
          <h3 className="font-display text-base font-bold text-[#202A24]">
            {scans.length === 0 ? 'No Security Reports Yet' : 'No Reports Match Current Filters'}
          </h3>
          <p className="text-sm text-[#68736C] max-w-md mx-auto leading-relaxed">
            {scans.length === 0
              ? 'Run an analysis in any tool from the Security Hub to generate your first persisted audit report.'
              : 'Adjust your search query or filter criteria.'}
          </p>
          {scans.length === 0 && (
            <Link
              to="/hub"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#477B60] hover:bg-[#3A664F] text-white text-sm font-semibold"
            >
              Go to Security Hub
            </Link>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* History List */}
          <div className="lg:col-span-5 space-y-2.5 max-h-[700px] overflow-y-auto pr-1">
            {filteredScans.map((scan) => {
              const isSelected = activeReport?.id === scan.id;
              return (
                <button
                  key={scan.id}
                  type="button"
                  onClick={() => setSelectedReport(scan)}
                  className={`w-full p-4 rounded-2xl border text-left transition-all cursor-pointer space-y-2 ${
                    isSelected
                      ? 'bg-[#EFF6F0] border-[#477B60] shadow-cs-sm'
                      : 'bg-white border-[#E3E9E3] hover:border-[#477B60]/45 hover:bg-[#F8FAF8]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-sm font-bold text-[#202A24] truncate">
                      {scan.toolName}
                    </span>
                    <span
                      className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border shrink-0 ${getRiskBadgeClass(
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
                    <span className="font-medium text-[#202A24]">Score: {scan.riskScore}/100</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Report Inspector */}
          {activeReport && (
            <div className="lg:col-span-7 cs-card rounded-2xl p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E3E9E3] pb-4">
                <div className="space-y-1">
                  <span className="text-xs font-mono font-medium uppercase tracking-wider text-[#68736C]">
                    Report ID: {activeReport.id}
                  </span>
                  <h3 className="font-display text-xl font-bold text-[#202A24]">
                    {activeReport.toolName}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#68736C]">
                    {new Date(activeReport.timestamp).toLocaleString()}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <span
                    className={`text-xs sm:text-sm font-semibold px-3 py-1 rounded-full border ${getRiskBadgeClass(
                      activeReport.riskLevel
                    )}`}
                  >
                    {activeReport.riskLevel} ({activeReport.riskScore}/100)
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleDeleteOne(activeReport.id)}
                    aria-label="Delete this report"
                    title="Delete report"
                    className="p-2 rounded-xl border border-[#E3E9E3] bg-white hover:bg-[#FDF0F0] text-[#68736C] hover:text-[#D65C5C] cursor-pointer transition-colors"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#68736C]">
                  Redacted Input Summary
                </span>
                <p className="p-3.5 rounded-xl bg-[#F8FAF8] border border-[#E3E9E3] font-mono text-xs text-[#202A24] break-all">
                  {activeReport.inputSummary}
                </p>
              </div>

              <div className="p-4 rounded-xl bg-[#F0F5F0] border border-[#E3E9E3] flex items-start gap-3 text-sm">
                <Globe className="h-4 w-4 text-[#477B60] shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <span className="font-semibold text-[#202A24] block">External Lookup Status</span>
                  <span className="text-xs sm:text-sm text-[#68736C]">
                    {activeReport.externalVerificationStatus}
                  </span>
                </div>
              </div>

              <div className="space-y-2.5">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#68736C]">
                  Findings &amp; Evidence ({activeReport.findings.length})
                </h4>
                {activeReport.findings.length === 0 ? (
                  <p className="text-sm text-[#68736C]">
                    No findings flagged during this inspection.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {activeReport.findings.map((f, idx) => (
                      <div
                        key={`${f.id}-${idx}`}
                        className="p-4 rounded-xl bg-[#F8FAF8] border border-[#E3E9E3] space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-[#202A24] flex items-center gap-2">
                            <ShieldAlert className="h-4 w-4 text-[#477B60] shrink-0" />
                            {f.title}
                          </span>
                          <span className="text-xs font-semibold uppercase px-2.5 py-0.5 rounded-full bg-white border border-[#E3E9E3] text-[#68736C]">
                            {f.severity}
                          </span>
                        </div>
                        <p className="text-xs sm:text-sm text-[#68736C] leading-relaxed">
                          {f.description}
                        </p>
                        {f.evidence && (
                          <p className="text-xs font-mono text-[#68736C] break-all pt-0.5">
                            Evidence: <span className="text-[#477B60]">{f.evidence}</span>
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {activeReport.recommendedActions.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[#68736C]">
                    Recommendations
                  </h4>
                  <div className="space-y-1.5">
                    {activeReport.recommendedActions.map((rec, i) => (
                      <p key={i} className="text-sm text-[#202A24] flex items-start gap-2">
                        <ChevronRight className="h-4 w-4 text-[#477B60] shrink-0 mt-0.5" />
                        <span>{rec}</span>
                      </p>
                    ))}
                  </div>
                </div>
              )}

              {activeReport.analysisLimitations.length > 0 && (
                <div className="p-4 rounded-xl bg-[#F0F5F0] border border-[#E3E9E3] space-y-1.5">
                  <span className="text-xs font-semibold text-[#68736C] flex items-center gap-1.5">
                    <Info className="h-4 w-4 text-[#477B9E]" /> Analysis Limitations
                  </span>
                  <ul className="list-disc list-inside text-xs sm:text-sm text-[#68736C] space-y-1">
                    {activeReport.analysisLimitations.map((l, i) => (
                      <li key={i}>{l}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="pt-4 border-t border-[#E3E9E3] flex flex-wrap justify-between items-center gap-3">
                <button
                  type="button"
                  onClick={() => generatePDFReport([activeReport], user)}
                  className="h-10 px-4 rounded-xl border border-[#E3E9E3] bg-white hover:bg-[#F0F5F0] text-sm font-semibold text-[#202A24] flex items-center gap-2 cursor-pointer"
                >
                  <Download className="h-4 w-4" /> Export Single PDF
                </button>

                {activeReport.toolId !== 'secret-detector' && activeReport.toolId !== 'password-checker' && (
                  <button
                    type="button"
                    onClick={() => handleExplainWithAi(activeReport)}
                    className="h-10 px-4 rounded-xl bg-[#477B60] hover:bg-[#3A664F] text-white text-sm font-semibold flex items-center gap-2 cursor-pointer"
                  >
                    <CyberShieldLogo size="sm" className="[&>div]:!h-5 [&>div]:!w-5 [&>div]:!rounded-md" />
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

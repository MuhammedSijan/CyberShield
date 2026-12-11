import React from 'react';
import {
  ShieldCheck, AlertTriangle, ShieldAlert,
  Info, CheckCircle2, ChevronRight, Copy, HelpCircle
} from 'lucide-react';
import type { SecurityAuditResult, RiskLevel } from '../../services/securityEngine/types';
import { useToast } from '../../hooks/useToast';

interface SecurityResultCardProps {
  result: SecurityAuditResult;
  onReset?: () => void;
}

export const SecurityResultCard: React.FC<SecurityResultCardProps> = ({ result }) => {
  const { showToast } = useToast();

  const getRiskTheme = (riskLevel: RiskLevel) => {
    switch (riskLevel) {
      case 'Confirmed malicious':
      case 'High risk':
        return {
          icon: <ShieldAlert className="h-5 w-5 text-rose-500 dark:text-[#F87171]" />,
          border: 'border-rose-200 dark:border-rose-900/50',
          bg: 'bg-rose-50/70 dark:bg-rose-950/20',
          badgeText: 'text-rose-700 dark:text-[#F87171]',
          barColor: 'bg-rose-500'
        };
      case 'Suspicious':
        return {
          icon: <AlertTriangle className="h-5 w-5 text-amber-500 dark:text-[#FBBF24]" />,
          border: 'border-amber-200 dark:border-amber-900/50',
          bg: 'bg-amber-50/70 dark:bg-amber-950/20',
          badgeText: 'text-amber-700 dark:text-[#FBBF24]',
          barColor: 'bg-amber-500'
        };
      case 'Inconclusive':
      case 'Analysis failed':
        return {
          icon: <HelpCircle className="h-5 w-5 text-slate-500 dark:text-slate-400" />,
          border: 'border-slate-200 dark:border-[#27354D]',
          bg: 'bg-slate-50 dark:bg-[#172238]',
          badgeText: 'text-slate-700 dark:text-[#A7B3C8]',
          barColor: 'bg-slate-500'
        };
      case 'Low risk':
      case 'No obvious risk detected':
      default:
        return {
          icon: <ShieldCheck className="h-5 w-5 text-emerald-500 dark:text-[#34D399]" />,
          border: 'border-emerald-200 dark:border-emerald-900/50',
          bg: 'bg-emerald-50/70 dark:bg-emerald-950/20',
          badgeText: 'text-emerald-700 dark:text-[#34D399]',
          barColor: 'bg-emerald-500'
        };
    }
  };

  const getSeverityBadge = (sev: string) => {
    switch (sev) {
      case 'critical':
        return 'bg-rose-100 dark:bg-rose-950/40 text-rose-800 dark:text-[#F87171] border-rose-200 dark:border-rose-900/60';
      case 'high':
        return 'bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-[#F87171] border-rose-200 dark:border-rose-900/40';
      case 'medium':
        return 'bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-[#FBBF24] border-amber-200 dark:border-amber-900/40';
      case 'low':
        return 'bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-[#76B4FF] border-blue-200 dark:border-blue-900/40';
      default:
        return 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-[#A7B3C8] border-slate-200 dark:border-[#27354D]';
    }
  };

  const theme = getRiskTheme(result.riskLevel);

  const handleCopySummary = () => {
    const textToCopy = `[CyberShield ${result.toolName}]
Target: ${result.inputSummary}
Status: ${result.riskLevel} (Risk Index: ${result.riskScore}/100)
Findings:
${result.findings.map(f => `- [${f.severity.toUpperCase()}] ${f.title}: ${f.description}`).join('\n')}
Recommendations:
${result.recommendedActions.map(r => `* ${r}`).join('\n')}`;

    navigator.clipboard.writeText(textToCopy);
    showToast('Copied', 'Audit results copied to clipboard.', 'success');
  };

  return (
    <div className="bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#27354D] rounded-2xl p-5 sm:p-6 shadow-sm space-y-5 text-left">
      {/* Top Banner Status */}
      <div className={`p-4 rounded-xl border ${theme.border} ${theme.bg} flex items-start gap-3`}>
        <div className="mt-0.5">{theme.icon}</div>
        <div className="min-w-0 flex-1">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-[#A7B3C8] block">
            Assessment Status
          </span>
          <h3 className={`text-sm sm:text-base font-bold ${theme.badgeText}`}>
            {result.riskLevel}
          </h3>
          <p className="text-xs text-slate-600 dark:text-[#A7B3C8] mt-0.5 truncate">
            {result.inputSummary}
          </p>
        </div>
      </div>

      {/* Risk Score Progress Bar */}
      <div className="space-y-1.5">
        <div className="flex justify-between text-xs font-semibold">
          <span className="text-slate-500 dark:text-[#A7B3C8]">Calculated Risk Index</span>
          <span className={`font-bold ${theme.badgeText}`}>
            {result.riskScore}/100
          </span>
        </div>
        <div className="w-full bg-slate-100 dark:bg-[#172238] h-2 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${theme.barColor}`}
            style={{ width: `${Math.max(result.riskScore, 2)}%` }}
          />
        </div>
      </div>

      {/* Evidence-Based Diagnostic Findings */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-[#A7B3C8]">
            Evidence & Findings ({result.findings.length})
          </h4>
          <span className="text-[10px] font-mono text-slate-400">
            Confidence: {result.confidence}%
          </span>
        </div>

        {result.findings.length > 0 ? (
          <div className="space-y-2">
            {result.findings.map((finding) => (
              <div
                key={finding.id}
                className="p-3 bg-slate-50 dark:bg-[#172238]/60 rounded-xl border border-slate-100 dark:border-[#27354D] space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900 dark:text-[#F5F7FC]">
                    {finding.title}
                  </span>
                  <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border uppercase shrink-0 ${getSeverityBadge(finding.severity)}`}>
                    {finding.severity}
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-[#A7B3C8] leading-relaxed">
                  {finding.description}
                </p>
                {finding.evidence && (
                  <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 pt-0.5 break-all">
                    Evidence: <span className="text-primary">{finding.evidence}</span>
                  </p>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="p-3 bg-emerald-50/60 dark:bg-emerald-950/20 rounded-xl border border-emerald-100 dark:border-emerald-900/40 text-xs text-emerald-800 dark:text-[#34D399] flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>No threat signatures or structural anomalies were identified during evaluation.</span>
          </div>
        )}
      </div>

      {/* Recommended Actions */}
      {result.recommendedActions.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-[#A7B3C8]">
            Recommended Actions
          </h4>
          <div className="space-y-1.5">
            {result.recommendedActions.map((action, idx) => (
              <div
                key={idx}
                className="p-2.5 bg-slate-50 dark:bg-[#172238]/40 border border-slate-100 dark:border-[#27354D] rounded-xl text-xs text-slate-700 dark:text-[#F5F7FC] flex items-start gap-2"
              >
                <ChevronRight className="h-3.5 w-3.5 text-primary shrink-0 mt-0.5" />
                <span>{action}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Analysis Limitations & Disclaimer */}
      {result.analysisLimitations.length > 0 && (
        <div className="p-3 bg-slate-50 dark:bg-[#0B1020]/60 border border-slate-200 dark:border-[#27354D] rounded-xl space-y-1">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500 dark:text-[#A7B3C8]">
            <Info className="h-3.5 w-3.5" />
            <span>Analysis Limitations</span>
          </div>
          <ul className="list-disc list-inside text-[11px] text-slate-500 dark:text-[#A7B3C8] space-y-0.5 leading-relaxed">
            {result.analysisLimitations.map((lim, idx) => (
              <li key={idx}>{lim}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Action Footer */}
      <div className="pt-2 border-t border-slate-100 dark:border-[#27354D] flex items-center justify-between text-xs text-slate-500 dark:text-[#A7B3C8]">
        <span>Verified locally • {new Date(result.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
        <button
          onClick={handleCopySummary}
          className="text-xs text-primary hover:text-primary-hover font-semibold flex items-center gap-1 cursor-pointer"
        >
          <Copy className="h-3 w-3" /> Copy findings
        </button>
      </div>
    </div>
  );
};

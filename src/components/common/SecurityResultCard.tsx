import React from 'react';
import {
  ShieldCheck,
  AlertTriangle,
  ShieldAlert,
  Info,
  CheckCircle2,
  ChevronRight,
  Copy,
  HelpCircle,
  Globe,
  MapPin,
} from 'lucide-react';
import type { RiskLevel, SecurityAuditResult } from '../../services/securityEngine/types';
import type { AiExplanationResult } from '../../services/ai/aiTypes';
import type { ScanRecord } from '../../firebase/scanService';
import { useSecurity } from '../../context/SecurityContext';
import { useToast } from '../../hooks/useToast';
import { CyberShieldLogo } from './CyberShieldLogo';

interface SecurityResultCardProps {
  result: SecurityAuditResult;
  aiExplanation?: AiExplanationResult | null;
  aiLoading?: boolean;
  savedRecord?: ScanRecord | null;
  allowAiExplain?: boolean;
}

export const SecurityResultCard: React.FC<SecurityResultCardProps> = ({
  result,
  aiExplanation,
  aiLoading = false,
  savedRecord,
  allowAiExplain = true,
}) => {
  const { showToast } = useToast();
  const { openAiWithScan } = useSecurity();

  const getRiskTheme = (riskLevel: RiskLevel) => {
    switch (riskLevel) {
      case 'Confirmed malicious':
      case 'High risk':
        return {
          icon: <ShieldAlert className="h-5 w-5 text-cs-coral" />,
          border: 'border-cs-coral/50',
          bg: 'bg-cs-coral/12',
          badgeText: 'text-rose-800 dark:text-cs-coral',
          barColor: 'bg-cs-coral',
        };
      case 'Suspicious':
        return {
          icon: <AlertTriangle className="h-5 w-5 text-amber-600 dark:text-amber-400" />,
          border: 'border-amber-400/50',
          bg: 'bg-amber-500/10',
          badgeText: 'text-amber-800 dark:text-amber-300',
          barColor: 'bg-amber-500',
        };
      case 'Inconclusive':
      case 'Analysis failed':
        return {
          icon: <HelpCircle className="h-5 w-5 text-cs-inkMuted" />,
          border: 'border-cs-border',
          bg: 'bg-cs-surfaceAlt',
          badgeText: 'text-cs-ink',
          barColor: 'bg-cs-inkMuted',
        };
      case 'Low risk':
      case 'No obvious risk detected':
      default:
        return {
          icon: <ShieldCheck className="h-5 w-5 text-cs-teal" />,
          border: 'border-cs-teal/50',
          bg: 'bg-cs-teal/12',
          badgeText: 'text-teal-800 dark:text-cs-teal',
          barColor: 'bg-cs-teal',
        };
    }
  };

  const getSeverityBadge = (sev: string) => {
    switch (sev) {
      case 'critical':
      case 'high':
        return 'bg-cs-coral/15 text-rose-800 dark:text-cs-coral border-cs-coral/40';
      case 'medium':
        return 'bg-amber-500/12 text-amber-800 dark:text-amber-300 border-amber-400/40';
      case 'low':
        return 'bg-cs-lavender text-cs-cobalt border-cs-border';
      default:
        return 'bg-cs-surfaceAlt text-cs-inkMuted border-cs-border';
    }
  };

  const theme = getRiskTheme(result.riskLevel);

  const handleCopySummary = () => {
    const textToCopy = `[CyberShield ${result.toolName}]
Target: ${result.inputSummary}
Risk Level: ${result.riskLevel} (Risk Score: ${result.riskScore}/100)
External Verification: ${result.externalVerificationStatus || 'Local analysis'}
Findings:
${result.findings.map((f) => `- [${f.severity.toUpperCase()}] ${f.title}: ${f.description}`).join('\n')}
Recommendations:
${result.recommendedActions.map((r) => `* ${r}`).join('\n')}`;

    navigator.clipboard.writeText(textToCopy);
    showToast('Copied', 'Audit summary copied to clipboard.', 'success');
  };

  const handleAskShieldAi = () => {
    const record: ScanRecord = savedRecord || {
      id: `session-${Date.now()}`,
      toolId: result.toolId,
      toolName: result.toolName,
      inputType: result.inputType,
      inputSummary: result.inputSummary,
      overallStatus: result.overallStatus,
      riskLevel: result.riskLevel,
      riskScore: result.riskScore,
      confidence: result.confidence,
      findings: result.findings,
      recommendedActions: result.recommendedActions,
      analysisLimitations: result.analysisLimitations,
      externalVerificationPerformed: result.externalVerificationPerformed,
      externalVerificationStatus:
        result.externalVerificationStatus || 'Local deterministic analysis',
      aiSummary: aiExplanation?.summary,
      timestamp: result.timestamp,
    };
    openAiWithScan(record);
  };

  return (
    <div className="cs-card rounded-3xl p-5 sm:p-6 space-y-5 text-left">
      {/* Status Banner */}
      <div className={`p-4 rounded-2xl border ${theme.border} ${theme.bg} flex items-start gap-3`}>
        <div className="mt-0.5 shrink-0">{theme.icon}</div>
        <div className="min-w-0 flex-1">
          <span className="text-[10px] font-bold uppercase tracking-wider text-cs-inkMuted block">
            Assessment Result
          </span>
          <h3 className={`font-display text-base font-bold ${theme.badgeText}`}>
            {result.riskLevel}
          </h3>
          <p className="text-xs text-cs-inkMuted mt-0.5 break-all">{result.inputSummary}</p>
        </div>
      </div>

      {/* Risk Score Progress */}
      <div className="space-y-1.5">
        <div className="flex justify-between text-xs font-semibold">
          <span className="text-cs-inkMuted">Deterministic Risk Score</span>
          <span className={`font-bold ${theme.badgeText}`}>{result.riskScore}/100</span>
        </div>
        <div className="w-full bg-cs-surfaceAlt h-2.5 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${theme.barColor}`}
            style={{ width: `${Math.max(result.riskScore, 3)}%` }}
          />
        </div>
      </div>

      {/* External Reputation Status */}
      {result.externalVerificationStatus && (
        <div className="p-3.5 rounded-2xl bg-cs-surfaceAlt/70 border border-cs-border flex items-start gap-2.5 text-xs">
          <Globe className="h-4 w-4 text-cs-cobalt shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <span className="font-bold text-cs-ink block">External Verification Status</span>
            <p className="text-[11px] text-cs-inkMuted">{result.externalVerificationStatus}</p>
          </div>
        </div>
      )}

      {/* Findings & Evidence */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-bold uppercase tracking-wider text-cs-inkMuted">
            Findings &amp; Evidence ({result.findings.length})
          </h4>
          <span className="text-[11px] font-mono text-cs-inkMuted">
            Confidence: {result.confidence}%
          </span>
        </div>

        {result.findings.length > 0 ? (
          <div className="space-y-2">
            {result.findings.map((finding) => (
              <div
                key={finding.id}
                className="p-3.5 bg-cs-bg rounded-2xl border border-cs-border space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-cs-ink">{finding.title}</span>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full border uppercase shrink-0 ${getSeverityBadge(
                      finding.severity
                    )}`}
                  >
                    {finding.severity}
                  </span>
                </div>
                <p className="text-xs text-cs-inkMuted leading-relaxed">{finding.description}</p>
                {finding.location && (
                  <p className="text-[11px] font-mono text-cs-inkMuted flex items-center gap-1">
                    <MapPin className="h-3 w-3 text-cs-cobalt" />
                    <span>{finding.location}</span>
                  </p>
                )}
                {finding.evidence && (
                  <p className="text-[11px] font-mono text-cs-inkMuted break-all">
                    Evidence: <span className="text-cs-cobalt">{finding.evidence}</span>
                  </p>
                )}
                {finding.remediation && (
                  <p className="text-[11px] font-medium text-cs-teal pt-0.5">
                    Remediation: {finding.remediation}
                  </p>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="p-3.5 bg-cs-teal/12 rounded-2xl border border-cs-teal/40 text-xs text-cs-ink flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-cs-teal shrink-0" />
            <span>No suspicious indicators matched local rules.</span>
          </div>
        )}
      </div>

      {/* Optional AI Explanation */}
      {(aiLoading || aiExplanation) && (
        <div className="p-4 rounded-2xl bg-cs-lavender/65 dark:bg-cs-lavender border border-cs-border space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-cs-ink flex items-center gap-2">
              <CyberShieldLogo size="sm" className="!h-4 !w-4" />
              <span>ShieldAI Explanation</span>
            </span>
            <span className="text-[10px] font-mono text-cs-inkMuted">
              {aiLoading
                ? 'Generating...'
                : aiExplanation?.source === 'gemini'
                ? 'Gemini'
                : 'Rule-Based Fallback'}
            </span>
          </div>
          {aiLoading ? (
            <div className="space-y-1.5">
              <div className="h-3 bg-cs-surfaceAlt rounded animate-pulse w-4/5" />
              <div className="h-3 bg-cs-surfaceAlt rounded animate-pulse w-3/5" />
            </div>
          ) : (
            aiExplanation && (
              <p className="text-xs text-cs-inkMuted leading-relaxed">{aiExplanation.explanation}</p>
            )
          )}
        </div>
      )}

      {/* Recommended Actions */}
      {result.recommendedActions.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-cs-inkMuted">
            Recommended Actions
          </h4>
          <div className="space-y-1.5">
            {result.recommendedActions.map((action, idx) => (
              <div
                key={idx}
                className="p-2.5 bg-cs-bg border border-cs-border rounded-xl text-xs text-cs-ink flex items-start gap-2"
              >
                <ChevronRight className="h-3.5 w-3.5 text-cs-cobalt shrink-0 mt-0.5" />
                <span>{action}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Analysis Limitations */}
      {result.analysisLimitations.length > 0 && (
        <div className="p-3.5 bg-cs-surfaceAlt/60 border border-cs-border rounded-2xl space-y-1">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-cs-inkMuted">
            <Info className="h-3.5 w-3.5" />
            <span>Analysis Limitations</span>
          </div>
          <ul className="list-disc list-inside text-[11px] text-cs-inkMuted space-y-0.5 leading-relaxed">
            {result.analysisLimitations.map((lim, idx) => (
              <li key={idx}>{lim}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Footer Actions */}
      <div className="pt-2 border-t border-cs-border flex flex-wrap items-center justify-between gap-2 text-xs text-cs-inkMuted">
        <span>
          {new Date(result.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </span>
        <div className="flex items-center gap-3.5">
          {allowAiExplain && result.toolId !== 'secret-detector' && result.toolId !== 'password-checker' && (
            <button
              type="button"
              onClick={handleAskShieldAi}
              className="text-xs text-cs-cobalt hover:underline font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <CyberShieldLogo size="sm" className="!h-4 !w-4" />
              <span>Ask ShieldAI About This</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleCopySummary}
            className="text-xs text-cs-ink hover:text-cs-cobalt font-semibold flex items-center gap-1 cursor-pointer"
          >
            <Copy className="h-3.5 w-3.5" /> Copy summary
          </button>
        </div>
      </div>
    </div>
  );
};

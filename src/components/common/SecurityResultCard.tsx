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
          icon: <ShieldAlert className="h-5 w-5 text-[#D65C5C]" />,
          border: 'border-[#D65C5C]/40',
          bg: 'bg-[#FDF0F0]',
          badgeText: 'text-[#B83B3B]',
          barColor: 'bg-[#D65C5C]',
        };
      case 'Suspicious':
        return {
          icon: <AlertTriangle className="h-5 w-5 text-[#C58A35]" />,
          border: 'border-[#C58A35]/40',
          bg: 'bg-[#FDF6EA]',
          badgeText: 'text-[#9A681E]',
          barColor: 'bg-[#C58A35]',
        };
      case 'Inconclusive':
      case 'Analysis failed':
        return {
          icon: <HelpCircle className="h-5 w-5 text-[#68736C]" />,
          border: 'border-[#E3E9E3]',
          bg: 'bg-[#F0F5F0]',
          badgeText: 'text-[#202A24]',
          barColor: 'bg-[#68736C]',
        };
      case 'Low risk':
      case 'No obvious risk detected':
      default:
        return {
          icon: <ShieldCheck className="h-5 w-5 text-[#31845B]" />,
          border: 'border-[#DDECE1]',
          bg: 'bg-[#EFF6F0]',
          badgeText: 'text-[#246646]',
          barColor: 'bg-[#31845B]',
        };
    }
  };

  const getSeverityBadge = (sev: string) => {
    switch (sev) {
      case 'critical':
      case 'high':
        return 'bg-[#FDF0F0] text-[#B83B3B] border-[#D65C5C]/35';
      case 'medium':
        return 'bg-[#FDF6EA] text-[#9A681E] border-[#C58A35]/35';
      case 'low':
        return 'bg-[#EFF6F0] text-[#477B60] border-[#DDECE1]';
      default:
        return 'bg-[#F0F5F0] text-[#68736C] border-[#E3E9E3]';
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
    <div className="cs-card rounded-2xl p-5 sm:p-6 space-y-5 text-left">
      {/* Status Banner */}
      <div className={`p-4 rounded-xl border ${theme.border} ${theme.bg} flex items-start gap-3`}>
        <div className="mt-0.5 shrink-0">{theme.icon}</div>
        <div className="min-w-0 flex-1">
          <span className="text-xs font-medium uppercase tracking-wider text-[#68736C] block">
            Assessment Result
          </span>
          <h3 className={`font-display text-lg font-bold ${theme.badgeText}`}>
            {result.riskLevel}
          </h3>
          <p className="text-xs font-mono text-[#68736C] mt-1 break-all">{result.inputSummary}</p>
        </div>
      </div>

      {/* Risk Score Progress */}
      <div className="space-y-2">
        <div className="flex justify-between text-xs sm:text-sm font-medium">
          <span className="text-[#68736C]">Deterministic Risk Score</span>
          <span className={`font-bold ${theme.badgeText}`}>{result.riskScore}/100</span>
        </div>
        <div className="w-full bg-[#F0F5F0] border border-[#E3E9E3] h-2.5 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${theme.barColor}`}
            style={{ width: `${Math.max(result.riskScore, 3)}%` }}
          />
        </div>
      </div>

      {/* External Reputation Status */}
      {result.externalVerificationStatus && (
        <div className="p-3.5 rounded-xl bg-[#F0F5F0] border border-[#E3E9E3] flex items-start gap-2.5 text-sm">
          <Globe className="h-4 w-4 text-[#477B9E] shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <span className="font-semibold text-[#202A24] block">External Verification Status</span>
            <p className="text-xs sm:text-sm text-[#68736C]">{result.externalVerificationStatus}</p>
          </div>
        </div>
      )}

      {/* Findings & Evidence */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-[#68736C]">
            Findings &amp; Evidence ({result.findings.length})
          </h4>
          <span className="text-xs font-medium text-[#68736C]">
            Confidence: {result.confidence}%
          </span>
        </div>

        {result.findings.length > 0 ? (
          <div className="space-y-2.5">
            {result.findings.map((finding) => (
              <div
                key={finding.id}
                className="p-4 bg-[#F8FAF8] rounded-xl border border-[#E3E9E3] space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[#202A24]">{finding.title}</span>
                  <span
                    className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border uppercase shrink-0 ${getSeverityBadge(
                      finding.severity
                    )}`}
                  >
                    {finding.severity}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-[#68736C] leading-relaxed">
                  {finding.description}
                </p>
                {finding.location && (
                  <p className="text-xs font-mono text-[#68736C] flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-[#477B60]" />
                    <span>{finding.location}</span>
                  </p>
                )}
                {finding.evidence && (
                  <p className="text-xs font-mono text-[#68736C] break-all">
                    Evidence: <span className="text-[#477B60]">{finding.evidence}</span>
                  </p>
                )}
                {finding.remediation && (
                  <p className="text-xs font-medium text-[#31845B] pt-0.5">
                    Remediation: {finding.remediation}
                  </p>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="p-4 bg-[#EFF6F0] rounded-xl border border-[#DDECE1] text-sm text-[#202A24] flex items-center gap-2.5">
            <CheckCircle2 className="h-4 w-4 text-[#31845B] shrink-0" />
            <span>No suspicious indicators matched local rules.</span>
          </div>
        )}
      </div>

      {/* Optional AI Explanation */}
      {(aiLoading || aiExplanation) && (
        <div className="p-4 rounded-xl bg-[#EFF6F0] border border-[#DDECE1] space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-[#202A24] flex items-center gap-2">
              <CyberShieldLogo size="sm" className="[&>div]:!h-5 [&>div]:!w-5 [&>div]:!rounded-md" />
              <span>ShieldAI Explanation</span>
            </span>
            <span className="text-xs font-medium text-[#68736C]">
              {aiLoading
                ? 'Generating...'
                : aiExplanation?.source === 'gemini'
                ? 'Gemini'
                : 'Rule-Based Fallback'}
            </span>
          </div>
          {aiLoading ? (
            <div className="space-y-1.5">
              <div className="h-3 bg-[#DDECE1] rounded animate-pulse w-4/5" />
              <div className="h-3 bg-[#DDECE1] rounded animate-pulse w-3/5" />
            </div>
          ) : (
            aiExplanation && (
              <p className="text-xs sm:text-sm text-[#202A24] leading-relaxed">
                {aiExplanation.explanation}
              </p>
            )
          )}
        </div>
      )}

      {/* Recommended Actions */}
      {result.recommendedActions.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-[#68736C]">
            Recommended Actions
          </h4>
          <div className="space-y-1.5">
            {result.recommendedActions.map((action, idx) => (
              <div
                key={idx}
                className="p-3 bg-[#F8FAF8] border border-[#E3E9E3] rounded-xl text-xs sm:text-sm text-[#202A24] flex items-start gap-2"
              >
                <ChevronRight className="h-4 w-4 text-[#477B60] shrink-0 mt-0.5" />
                <span>{action}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Analysis Limitations */}
      {result.analysisLimitations.length > 0 && (
        <div className="p-4 bg-[#F0F5F0] border border-[#E3E9E3] rounded-xl space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#68736C]">
            <Info className="h-4 w-4 text-[#477B9E]" />
            <span>Analysis Limitations</span>
          </div>
          <ul className="list-disc list-inside text-xs text-[#68736C] space-y-1 leading-relaxed">
            {result.analysisLimitations.map((lim, idx) => (
              <li key={idx}>{lim}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Footer Actions */}
      <div className="pt-3 border-t border-[#E3E9E3] flex flex-wrap items-center justify-between gap-3 text-xs text-[#68736C]">
        <span>
          {new Date(result.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </span>
        <div className="flex items-center gap-4">
          {allowAiExplain && result.toolId !== 'secret-detector' && result.toolId !== 'password-checker' && (
            <button
              type="button"
              onClick={handleAskShieldAi}
              className="text-xs sm:text-sm text-[#477B60] hover:underline font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <CyberShieldLogo size="sm" className="[&>div]:!h-5 [&>div]:!w-5 [&>div]:!rounded-md" />
              <span>Ask ShieldAI About This</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleCopySummary}
            className="text-xs sm:text-sm text-[#202A24] hover:text-[#477B60] font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Copy className="h-3.5 w-3.5" /> Copy summary
          </button>
        </div>
      </div>
    </div>
  );
};

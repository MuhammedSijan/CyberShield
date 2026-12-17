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
  Lock,
  Check,
  Clock,
  MinusCircle,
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
          icon: <ShieldAlert className="h-5 w-5 text-[#D97878]" />,
          border: 'border-[#D97878]/45',
          bg: 'bg-[#D97878]/10',
          badgeText: 'text-[#D97878]',
          barColor: 'bg-[#D97878]',
        };
      case 'Suspicious':
        return {
          icon: <AlertTriangle className="h-5 w-5 text-[#D9B16F]" />,
          border: 'border-[#D9B16F]/45',
          bg: 'bg-[#D9B16F]/10',
          badgeText: 'text-[#D9B16F]',
          barColor: 'bg-[#D9B16F]',
        };
      case 'Inconclusive':
      case 'Analysis failed':
        return {
          icon: <HelpCircle className="h-5 w-5 text-[#A3A6AD]" />,
          border: 'border-[#343840]',
          bg: 'bg-[#17191D]',
          badgeText: 'text-[#A3A6AD]',
          barColor: 'bg-[#747982]',
        };
      case 'Low risk':
      case 'No obvious risk detected':
      default:
        return {
          icon: <ShieldCheck className="h-5 w-5 text-[#78B69A]" />,
          border: 'border-[#78B69A]/45',
          bg: 'bg-[#78B69A]/10',
          badgeText: 'text-[#78B69A]',
          barColor: 'bg-[#78B69A]',
        };
    }
  };

  const getSeverityBadge = (sev: string) => {
    switch (sev) {
      case 'critical':
      case 'high':
        return 'bg-[#D97878]/12 text-[#D97878] border-[#D97878]/40';
      case 'medium':
        return 'bg-[#D9B16F]/12 text-[#D9B16F] border-[#D9B16F]/40';
      case 'low':
        return 'bg-[#A8A0C8]/12 text-[#A8A0C8] border-[#A8A0C8]/40';
      default:
        return 'bg-[#17191D] text-[#A3A6AD] border-[#343840]';
    }
  };

  const isPasswordAudit = result.assessmentKind === 'password-health';
  const isSecretAudit = result.assessmentKind === 'secret-exposure';

  const getStrengthTheme = (score0to4?: number) => {
    if (score0to4 !== undefined && score0to4 >= 3) {
      return {
        icon: <Lock className="h-5 w-5 text-[#78B69A]" />,
        border: 'border-[#78B69A]/45',
        bg: 'bg-[#78B69A]/10',
        badgeText: 'text-[#78B69A]',
        barColor: 'bg-[#78B69A]',
      };
    }
    if (score0to4 === 2) {
      return {
        icon: <AlertTriangle className="h-5 w-5 text-[#D9B16F]" />,
        border: 'border-[#D9B16F]/45',
        bg: 'bg-[#D9B16F]/10',
        badgeText: 'text-[#D9B16F]',
        barColor: 'bg-[#D9B16F]',
      };
    }
    return {
      icon: <ShieldAlert className="h-5 w-5 text-[#D97878]" />,
      border: 'border-[#D97878]/45',
      bg: 'bg-[#D97878]/10',
      badgeText: 'text-[#D97878]',
      barColor: 'bg-[#D97878]',
    };
  };

  const theme = isPasswordAudit
    ? getStrengthTheme(result.passwordMetrics?.zxcvbnScore)
    : getRiskTheme(result.riskLevel);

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
    showToast('Copied', 'Telemetry audit summary copied to clipboard.', 'success');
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
    <div className="cs-panel rounded p-5 sm:p-6 space-y-5 text-left">
      {/* Telemetry Result Header */}
      <div className={`p-4 rounded border ${theme.border} ${theme.bg} flex items-start gap-3`}>
        <div className="mt-0.5 shrink-0">{theme.icon}</div>
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#747982]">
              {isPasswordAudit
                ? 'PASSWORD_HYGIENE // STRENGTH_EVALUATION'
                : isSecretAudit
                  ? 'SECRET_SCAN // POTENTIAL_EXPOSURE'
                  : 'AUDIT_RESULT // CLASSIFICATION'}
            </span>
            <span className="font-mono text-xs text-[#A3A6AD]">
              {isPasswordAudit && result.passwordMetrics
                ? `STRENGTH ${result.passwordMetrics.strengthScore}/100`
                : result.ruleEngineVersion
                  ? `RULES v${result.ruleEngineVersion}`
                  : `CONFIDENCE ${result.confidence}%`}
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className={`font-display text-lg font-bold ${theme.badgeText}`}>
              {result.displayClassification || result.riskLevel}
            </h3>
            {result.unifiedVerdict && !isPasswordAudit && !isSecretAudit && (
              <span className="font-mono text-[10px] uppercase tracking-wider px-2 py-0.5 rounded bg-[#101114] border border-[#343840] text-[#F2F2F3]">
                {result.unifiedVerdict}
              </span>
            )}
          </div>
          <p className="font-mono text-xs text-[#A3A6AD] break-all">{result.inputSummary}</p>
        </div>
      </div>

      {/* Password Metrics & Scenario Crack Times OR Secret Severity Breakdown OR Deterministic Risk Gauge */}
      {isPasswordAudit && result.passwordMetrics ? (
        <div className="space-y-3 p-4 rounded bg-[#17191D] border border-[#2A2E35]">
          <div className="flex flex-wrap justify-between items-center gap-2 text-xs">
            <span className="font-mono uppercase tracking-wider text-[#747982]">
              Strength Meter (Higher = Stronger)
            </span>
            <span className={`font-mono font-semibold ${theme.badgeText}`}>
              {result.passwordMetrics.strengthLabel} ({result.passwordMetrics.strengthScore}/100) • ~
              {result.passwordMetrics.entropyBits} bits
            </span>
          </div>
          <div className="w-full bg-[#101114] border border-[#343840] h-2 rounded-sm overflow-hidden">
            <div
              className={`h-full transition-all duration-500 ${theme.barColor}`}
              style={{ width: `${Math.max(result.passwordMetrics.strengthScore, 5)}%` }}
            />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-[11px] font-mono">
            <div className="p-2 rounded bg-[#101114] border border-[#2A2E35]">
              <span className="text-[#747982] block">LENGTH</span>
              <span className="text-[#F2F2F3] font-semibold">{result.passwordMetrics.length} chars</span>
            </div>
            <div className="p-2 rounded bg-[#101114] border border-[#2A2E35]">
              <span className="text-[#747982] block">GUESSABILITY</span>
              <span className="text-[#F2F2F3] font-semibold">10^{result.passwordMetrics.guessesLog10.toFixed(1)}</span>
            </div>
            <div className="p-2 rounded bg-[#101114] border border-[#2A2E35]">
              <span className="text-[#747982] block">PASSPHRASE</span>
              <span className="text-[#F2F2F3] font-semibold">
                {result.passwordMetrics.isPassphraseCandidate ? 'Yes' : 'No'}
              </span>
            </div>
            <div className="p-2 rounded bg-[#101114] border border-[#2A2E35]">
              <span className="text-[#747982] block">NIST LENGTH</span>
              <span className="text-[#F2F2F3] font-semibold">
                {result.passwordMetrics.nistCompliantLength ? 'Met (>=8)' : 'Below min'}
              </span>
            </div>
          </div>
          {result.passwordMetrics.attackScenarios.length > 0 && (
            <div className="space-y-1.5 pt-2 border-t border-[#2A2E35]">
              <span className="font-mono text-[10px] uppercase tracking-wider text-[#747982] block">
                Scenario-Based Cracking Time Estimates
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {result.passwordMetrics.attackScenarios.map((sc) => (
                  <div key={sc.scenario} className="p-2.5 rounded bg-[#101114] border border-[#2A2E35] text-xs">
                    <div className="flex justify-between font-medium text-[#F2F2F3]">
                      <span>{sc.scenario}</span>
                      <span className="font-mono text-[#A8A0C8]">{sc.estimatedTime}</span>
                    </div>
                    <p className="text-[11px] text-[#747982] mt-0.5">{sc.rateLabel}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : isSecretAudit && result.secretMetrics ? (
        <div className="space-y-3 p-4 rounded bg-[#17191D] border border-[#2A2E35]">
          <div className="flex flex-wrap justify-between items-center gap-2 text-xs">
            <span className="font-mono uppercase tracking-wider text-[#747982]">
              Credential Exposure Assessment
            </span>
            <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-[#D9B16F]/10 border border-[#D9B16F]/35 text-[#D9B16F]">
              {result.secretMetrics.validityStatus}
            </span>
          </div>
          <div className="w-full bg-[#101114] border border-[#343840] h-2 rounded-sm overflow-hidden">
            <div
              className={`h-full transition-all duration-500 ${theme.barColor}`}
              style={{ width: `${Math.max(result.secretMetrics.exposureScore, 3)}%` }}
            />
          </div>
        </div>
      ) : (
        <div className="space-y-2 p-3.5 rounded bg-[#17191D] border border-[#2A2E35]">
          <div className="flex justify-between items-center text-xs">
            <span className="font-mono uppercase tracking-wider text-[#747982]">
              Deterministic Risk Index
            </span>
            <span className={`font-mono font-semibold ${theme.badgeText}`}>
              {result.riskScore} / 100
            </span>
          </div>
          <div className="w-full bg-[#101114] border border-[#343840] h-2 rounded-sm overflow-hidden">
            <div
              className={`h-full transition-all duration-500 ${theme.barColor}`}
              style={{ width: `${Math.max(result.riskScore, 3)}%` }}
            />
          </div>
        </div>
      )}

      {/* Check Coverage Telemetry */}
      {result.checkCoverage && (
        <div className="p-3.5 rounded bg-[#17191D] border border-[#343840] space-y-2 text-xs">
          <span className="font-mono text-[10px] uppercase tracking-wider text-[#747982] block">
            Check Coverage Matrix
          </span>
          <div className="flex flex-wrap gap-1.5">
            {result.checkCoverage.completed.map((item) => (
              <span
                key={`done-${item}`}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#78B69A]/10 border border-[#78B69A]/35 text-[#78B69A] font-mono text-[10px]"
              >
                <Check className="h-3 w-3" /> {item}
              </span>
            ))}
            {result.checkCoverage.unavailable.map((item) => (
              <span
                key={`unavail-${item}`}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#D9B16F]/10 border border-[#D9B16F]/35 text-[#D9B16F] font-mono text-[10px]"
              >
                <Clock className="h-3 w-3" /> {item}
              </span>
            ))}
            {result.checkCoverage.notApplicable.map((item) => (
              <span
                key={`na-${item}`}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#101114] border border-[#343840] text-[#747982] font-mono text-[10px]"
              >
                <MinusCircle className="h-3 w-3" /> N/A: {item}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Conflicting Signals Warning */}
      {result.conflictingSignals && result.conflictingSignals.length > 0 && (
        <div className="p-3.5 rounded bg-[#D9B16F]/10 border border-[#D9B16F]/40 space-y-1">
          <div className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-[#D9B16F]">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span>Conflicting Evidence Notice</span>
          </div>
          <ul className="list-disc list-inside text-xs text-[#F2F2F3] space-y-0.5 leading-relaxed">
            {result.conflictingSignals.map((msg, idx) => (
              <li key={idx}>{msg}</li>
            ))}
          </ul>
        </div>
      )}

      {/* External Reputation Status */}
      {result.externalVerificationStatus && (
        <div className="p-3.5 rounded bg-[#17191D] border border-[#343840] flex items-start gap-2.5 text-sm">
          <Globe className="h-4 w-4 text-[#8B9DB4] shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <span className="font-mono text-[11px] uppercase tracking-wider text-[#747982] block">
              External Reputation Telemetry
            </span>
            <p className="text-xs sm:text-sm text-[#A3A6AD]">{result.externalVerificationStatus}</p>
          </div>
        </div>
      )}

      {/* Expandable Multi-Provider Evidence Breakdown */}
      {result.providerSignals && result.providerSignals.length > 0 && (
        <details className="rounded bg-[#17191D] border border-[#343840] p-3.5 group">
          <summary className="cursor-pointer font-mono text-[11px] uppercase tracking-wider text-[#A8A0C8] flex items-center justify-between list-none">
            <span>Multi-Provider Intelligence Details ({result.providerSignals.length} sources)</span>
            <span className="text-[#747982] group-open:rotate-90 transition-transform">▸</span>
          </summary>
          <div className="mt-3 pt-3 border-t border-[#343840] space-y-2">
            {result.providerSignals.map((sig) => (
              <div
                key={`${sig.evidenceId}-${sig.observedValue || ''}`}
                className="p-2.5 rounded bg-[#101114] border border-[#2A2E35] space-y-1 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-[#F2F2F3]">{sig.providerName}</span>
                  <span
                    className={`font-mono text-[10px] uppercase px-1.5 py-0.5 rounded border ${
                      sig.status === 'known_malicious'
                        ? 'bg-[#D97878]/15 border-[#D97878]/40 text-[#D97878]'
                        : sig.status === 'suspicious'
                          ? 'bg-[#D9B16F]/15 border-[#D9B16F]/40 text-[#D9B16F]'
                          : sig.status === 'no_known_threat'
                            ? 'bg-[#78B69A]/15 border-[#78B69A]/40 text-[#78B69A]'
                            : 'bg-[#17191D] border-[#343840] text-[#747982]'
                    }`}
                  >
                    {sig.status.replace(/_/g, ' ')}
                  </span>
                </div>
                <p className="text-[#A3A6AD]">{sig.summary}</p>
                {sig.limitations?.[0] && (
                  <p className="font-mono text-[10px] text-[#747982]">{sig.limitations[0]}</p>
                )}
              </div>
            ))}
          </div>
        </details>
      )}

      {/* Findings & Evidence */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between border-b border-[#343840] pb-2">
          <h4 className="font-mono text-xs uppercase tracking-[0.14em] text-[#A3A6AD]">
            Findings &amp; Evidence ({result.findings.length})
          </h4>
        </div>

        {result.findings.length > 0 ? (
          <div className="space-y-2.5">
            {result.findings.map((finding) => (
              <div
                key={finding.id}
                className="p-4 bg-[#17191D] rounded border border-[#343840] space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[#F2F2F3]">{finding.title}</span>
                  <span
                    className={`font-mono text-[10px] font-semibold px-2 py-0.5 rounded border uppercase shrink-0 ${getSeverityBadge(
                      finding.severity
                    )}`}
                  >
                    {finding.severity}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-[#A3A6AD] leading-relaxed">
                  {finding.description}
                </p>
                {(finding.ruleId || finding.matchConfidence || finding.credentialContext || finding.credentialValidity) && (
                  <div className="flex flex-wrap gap-1.5 pt-0.5 font-mono text-[10px]">
                    {finding.ruleId && (
                      <span className="px-1.5 py-0.5 rounded bg-[#101114] border border-[#2A2E35] text-[#747982]">
                        {finding.ruleId}
                      </span>
                    )}
                    {finding.matchConfidence && (
                      <span className="px-1.5 py-0.5 rounded bg-[#101114] border border-[#2A2E35] text-[#8B9DB4] uppercase">
                        Conf: {finding.matchConfidence}
                      </span>
                    )}
                    {finding.credentialContext && (
                      <span className="px-1.5 py-0.5 rounded bg-[#101114] border border-[#2A2E35] text-[#A8A0C8]">
                        {finding.credentialContext}
                      </span>
                    )}
                    {finding.credentialValidity && (
                      <span className="px-1.5 py-0.5 rounded bg-[#D9B16F]/10 border border-[#D9B16F]/30 text-[#D9B16F]">
                        {finding.credentialValidity}
                      </span>
                    )}
                  </div>
                )}
                {finding.location && (
                  <p className="text-xs font-mono text-[#747982] flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-[#A8A0C8]" />
                    <span>{finding.location}</span>
                  </p>
                )}
                {finding.evidence && (
                  <p className="text-xs font-mono text-[#747982] break-all">
                    EVIDENCE: <span className="text-[#A8A0C8]">{finding.evidence}</span>
                  </p>
                )}
                {finding.remediation && (
                  <p className="text-xs text-[#78B69A] pt-0.5">
                    Remediation: {finding.remediation}
                  </p>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="p-4 bg-[#78B69A]/10 rounded border border-[#78B69A]/35 text-sm text-[#F2F2F3] flex items-center gap-2.5">
            <CheckCircle2 className="h-4 w-4 text-[#78B69A] shrink-0" />
            <span>No suspicious indicators matched local rules.</span>
          </div>
        )}
      </div>

      {/* Optional AI Explanation */}
      {(aiLoading || aiExplanation) && (
        <div className="p-4 rounded bg-[#24272D] border border-[#A8A0C8]/35 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-[#F2F2F3] flex items-center gap-2">
              <CyberShieldLogo size="sm" className="[&>div]:!h-5 [&>div]:!w-5" />
              <span>ShieldAI Explanation</span>
            </span>
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#A8A0C8]">
              {aiLoading
                ? 'ANALYZING...'
                : aiExplanation?.source === 'gemini'
                  ? 'AI_ASSISTED_EXPLANATION'
                  : 'LOCAL_GUIDANCE'}
            </span>
          </div>
          {aiLoading ? (
            <div className="space-y-1.5">
              <div className="h-3 bg-[#343840] rounded animate-pulse w-4/5" />
              <div className="h-3 bg-[#343840] rounded animate-pulse w-3/5" />
            </div>
          ) : (
            aiExplanation && (
              <p className="text-xs sm:text-sm text-[#A3A6AD] leading-relaxed">
                {aiExplanation.explanation}
              </p>
            )
          )}
        </div>
      )}

      {/* Recommended Actions */}
      {result.recommendedActions.length > 0 && (
        <div className="space-y-2">
          <h4 className="font-mono text-xs uppercase tracking-[0.14em] text-[#747982]">
            Recommended Actions
          </h4>
          <div className="space-y-1.5">
            {result.recommendedActions.map((action, idx) => (
              <div
                key={idx}
                className="p-3 bg-[#17191D] border border-[#2A2E35] rounded text-xs sm:text-sm text-[#F2F2F3] flex items-start gap-2"
              >
                <ChevronRight className="h-4 w-4 text-[#A8A0C8] shrink-0 mt-0.5" />
                <span>{action}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Analysis Limitations */}
      {result.analysisLimitations.length > 0 && (
        <div className="p-4 bg-[#17191D] border border-[#343840] rounded space-y-1.5">
          <div className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-[#747982]">
            <Info className="h-3.5 w-3.5 text-[#8B9DB4]" />
            <span>Analysis Limitations</span>
          </div>
          <ul className="list-disc list-inside text-xs text-[#A3A6AD] space-y-1 leading-relaxed">
            {result.analysisLimitations.map((lim, idx) => (
              <li key={idx}>{lim}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Footer Actions */}
      <div className="pt-3 border-t border-[#343840] flex flex-wrap items-center justify-between gap-3 text-xs text-[#747982]">
        <span className="font-mono">
          {new Date(result.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </span>
        <div className="flex items-center gap-4">
          {allowAiExplain && result.toolId !== 'secret-detector' && result.toolId !== 'password-checker' && (
            <button
              type="button"
              onClick={handleAskShieldAi}
              className="text-xs sm:text-sm text-[#A8A0C8] hover:text-[#F2F2F3] font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <CyberShieldLogo size="sm" className="[&>div]:!h-5 [&>div]:!w-5" />
              <span>Ask ShieldAI About This</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleCopySummary}
            className="text-xs sm:text-sm text-[#A3A6AD] hover:text-[#F2F2F3] font-medium flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Copy className="h-3.5 w-3.5" /> Copy summary
          </button>
        </div>
      </div>
    </div>
  );
};

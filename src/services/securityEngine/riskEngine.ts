import type {
  CheckCoverage,
  ExternalVerificationInfo,
  FindingSeverity,
  RiskLevel,
  SecurityAuditResult,
  SecurityFinding,
} from './types';

export const SEVERITY_WEIGHTS: Record<FindingSeverity, number> = {
  info: 0,
  low: 7,
  medium: 18,
  high: 38,
  critical: 75,
};

export interface RiskAssessmentInput {
  findings: SecurityFinding[];
  externalVerification?: ExternalVerificationInfo;
  isInconclusive?: boolean;
  isFailed?: boolean;
  confirmedMalicious?: boolean;
  completedChecks?: string[];
  unavailableChecks?: string[];
  notApplicableChecks?: string[];
}

export interface RiskAssessmentOutput {
  riskScore: number;
  riskLevel: RiskLevel;
  displayClassification: string;
  overallStatus: SecurityAuditResult['overallStatus'];
  confidence: number;
  scoreBreakdown: string;
  checkCoverage: CheckCoverage;
}

/**
 * Shared explainable weighted risk assessment engine with duplicate-signal suppression
 * and explicit conflict/availability tracking.
 */
export function assessRisk(input: RiskAssessmentInput): RiskAssessmentOutput {
  const {
    findings,
    externalVerification,
    isInconclusive = false,
    isFailed = false,
    confirmedMalicious = false,
    completedChecks = ['Local deterministic rules'],
    unavailableChecks = [],
    notApplicableChecks = [],
  } = input;

  const coverage: CheckCoverage = {
    completed: [...completedChecks],
    unavailable: [...unavailableChecks],
    notApplicable: [...notApplicableChecks],
  };

  if (externalVerification) {
    if (externalVerification.status === 'completed') {
      coverage.completed.push(`${externalVerification.provider} reputation lookup`);
    } else if (
      externalVerification.status === 'unavailable' ||
      externalVerification.status === 'timeout' ||
      externalVerification.status === 'error'
    ) {
      coverage.unavailable.push(`${externalVerification.provider} (${externalVerification.status})`);
    } else if (externalVerification.status === 'not-found') {
      coverage.completed.push(`${externalVerification.provider} query (no prior record)`);
    } else if (externalVerification.status === 'not-applicable') {
      coverage.notApplicable.push(`${externalVerification.provider} lookup`);
    }
  }

  if (isFailed) {
    return {
      riskScore: 0,
      riskLevel: 'Analysis failed',
      displayClassification: 'Analysis failed',
      overallStatus: 'failed',
      confidence: 0,
      scoreBreakdown: 'Analysis could not complete due to invalid or unreadable input.',
      checkCoverage: coverage,
    };
  }

  const counts: Record<FindingSeverity, number> = {
    critical: 0,
    high: 0,
    medium: 0,
    low: 0,
    info: 0,
  };

  // Duplicate/correlated signal suppression by ruleId or category:
  // First signal contributes 100% weight; repeated instances in same ruleId contribute
  // diminishing marginal weight (35%, 15%, 0%) so repetitive weak patterns don't inflate score.
  const ruleOccurrenceMap = new Map<string, number>();
  let rawScore = 0;

  for (const f of findings) {
    counts[f.severity] += 1;
    const baseWeight = typeof f.weight === 'number' ? f.weight : SEVERITY_WEIGHTS[f.severity];
    const groupKey = f.ruleId || f.id.replace(/_\d+(_\d+)?$/, '');
    const seenCount = ruleOccurrenceMap.get(groupKey) ?? 0;
    ruleOccurrenceMap.set(groupKey, seenCount + 1);

    const factor = seenCount === 0 ? 1 : seenCount === 1 ? 0.35 : seenCount === 2 ? 0.15 : 0;
    rawScore += baseWeight * factor;
  }

  // Cap low-only signals cleanly so stacked info/low heuristics never masquerade as high risk
  const hasMediumOrHigher = counts.critical > 0 || counts.high > 0 || counts.medium > 0;
  let riskScore = Math.min(100, hasMediumOrHigher ? rawScore : Math.min(24, rawScore));

  const hasCritical = counts.critical > 0;
  const hasHigh = counts.high > 0;
  const vtMalicious = externalVerification?.maliciousCount ?? 0;
  const vtSuspicious = externalVerification?.suspiciousCount ?? 0;

  // Authoritative reputation thresholds (confirmed malicious strictly requires authoritative evidence)
  const isAuthoritativeMalicious = confirmedMalicious || vtMalicious >= 2;

  if (isAuthoritativeMalicious) {
    riskScore = Math.max(riskScore, 90);
  } else if (hasCritical || vtMalicious >= 1) {
    riskScore = Math.max(riskScore, 75);
  } else if (hasHigh || vtSuspicious >= 2) {
    riskScore = Math.max(riskScore, 45);
  }

  riskScore = Math.min(100, Math.max(0, Math.round(riskScore)));

  let riskLevel: RiskLevel;
  let displayClassification: string;
  let overallStatus: SecurityAuditResult['overallStatus'];

  if (isAuthoritativeMalicious) {
    riskLevel = 'Confirmed malicious';
    displayClassification = 'Confirmed malicious';
    overallStatus = 'malicious';
  } else if (hasCritical || riskScore >= 65) {
    riskLevel = 'High risk';
    displayClassification = 'High risk';
    overallStatus = 'malicious';
  } else if (hasHigh || riskScore >= 40) {
    riskLevel = 'High risk';
    displayClassification = 'High risk';
    overallStatus = 'suspicious';
  } else if (riskScore >= 18) {
    riskLevel = 'Suspicious';
    displayClassification = 'Suspicious';
    overallStatus = 'suspicious';
  } else if (isInconclusive && riskScore === 0) {
    riskLevel = 'Inconclusive';
    displayClassification = 'Inconclusive';
    overallStatus = 'inconclusive';
  } else if (riskScore > 0) {
    riskLevel = 'Low risk';
    displayClassification = 'Suspicious';
    overallStatus = 'clean';
  } else {
    // Persisted as 'No obvious risk detected' for existing Firestore rules,
    // displayed accurately as 'No obvious indicators detected' in UI.
    riskLevel = 'No obvious risk detected';
    displayClassification = 'No obvious indicators detected';
    overallStatus = 'clean';
  }

  // Honest completeness index (not a statistically calibrated probability)
  const totalChecksTracked = coverage.completed.length + coverage.unavailable.length;
  const completenessIndex =
    totalChecksTracked > 0
      ? Math.round((coverage.completed.length / totalChecksTracked) * 100)
      : 80;

  const parts: string[] = [];
  if (counts.critical) parts.push(`${counts.critical} critical`);
  if (counts.high) parts.push(`${counts.high} high`);
  if (counts.medium) parts.push(`${counts.medium} medium`);
  if (counts.low) parts.push(`${counts.low} low`);
  if (counts.info) parts.push(`${counts.info} info`);

  const conflictNote =
    externalVerification?.status === 'completed' &&
    vtMalicious === 0 &&
    (hasHigh || hasCritical)
      ? ' Conflicting signals: external reputation has 0 detections, but strong local risk indicators remain active.'
      : '';

  const scoreBreakdown =
    (parts.length > 0
      ? `Suppressed weighted signals: ${parts.join(', ')} (risk score ${riskScore}/100).`
      : `No risk indicators matched local rules (risk score ${riskScore}/100).`) + conflictNote;

  return {
    riskScore,
    riskLevel,
    displayClassification,
    overallStatus,
    confidence: completenessIndex,
    scoreBreakdown,
    checkCoverage: coverage,
  };
}

/**
 * Merges external VirusTotal reputation results into an existing local SecurityAuditResult
 * without erasing local deterministic findings or treating failed lookups as clean.
 */
export function mergeExternalVerification(
  baseResult: SecurityAuditResult,
  vtInfo: ExternalVerificationInfo
): SecurityAuditResult {
  const updatedFindings = [...baseResult.findings];
  const updatedLimitations = [...baseResult.analysisLimitations];
  const updatedActions = [...baseResult.recommendedActions];

  const malicious = vtInfo.maliciousCount ?? 0;
  const suspicious = vtInfo.suspiciousCount ?? 0;
  const harmless = vtInfo.harmlessCount ?? 0;
  const total = vtInfo.totalEngines ?? 0;

  let confirmedMalicious = false;

  if (vtInfo.status === 'completed') {
    if (malicious >= 2) {
      confirmedMalicious = true;
      updatedFindings.unshift({
        id: 'vt_confirmed_malicious',
        ruleId: 'reputation.vt_multi_engine',
        ruleVersion: '2.0',
        category: 'reputation',
        title: `VirusTotal Threat Detection (${malicious}/${total} engines)`,
        description: `${malicious} independent security engines flagged this target as malicious${suspicious > 0 ? ` and ${suspicious} flagged it as suspicious` : ''}.`,
        severity: 'critical',
        source: 'reputation',
        weight: 85,
        evidence: `Malicious: ${malicious}, Suspicious: ${suspicious}, Harmless: ${harmless}, Total: ${total}`,
        remediation: 'Block and avoid interacting with this target immediately.',
      });
    } else if (malicious === 1 || suspicious >= 2) {
      updatedFindings.unshift({
        id: 'vt_flagged_suspicious',
        ruleId: 'reputation.vt_partial_flag',
        ruleVersion: '2.0',
        category: 'reputation',
        title: `VirusTotal Reputation Warning (${malicious} malicious, ${suspicious} suspicious)`,
        description: `External threat engines reported potential risk (${malicious} malicious, ${suspicious} suspicious out of ${total} engines).`,
        severity: 'high',
        source: 'reputation',
        weight: 42,
        evidence: `Malicious: ${malicious}, Suspicious: ${suspicious}, Harmless: ${harmless}, Total: ${total}`,
      });
    } else {
      updatedFindings.push({
        id: 'vt_no_detections',
        ruleId: 'reputation.vt_zero_detections',
        ruleVersion: '2.0',
        category: 'reputation',
        title: `External Reputation Check: 0/${total} Engines Flagged`,
        description: `Queried ${total} engines with 0 malicious detections. New or targeted threats may not appear in reputation feeds.`,
        severity: 'info',
        source: 'reputation',
        weight: 0,
        evidence: `Harmless: ${harmless}, Undetected: ${vtInfo.undetectedCount ?? 0}, Total: ${total}`,
      });
    }
  } else if (vtInfo.status === 'not-found') {
    updatedLimitations.push(
      'Target has no prior external reputation record. Absence from feeds does not imply safety.'
    );
  } else if (
    vtInfo.status === 'unavailable' ||
    vtInfo.status === 'timeout' ||
    vtInfo.status === 'error'
  ) {
    updatedLimitations.push(
      `External reputation lookup did not complete (${vtInfo.summary}). Risk assessment reflects local deterministic checks only.`
    );
  }

  const assessed = assessRisk({
    findings: updatedFindings,
    externalVerification: vtInfo,
    isInconclusive: baseResult.overallStatus === 'inconclusive',
    isFailed: baseResult.overallStatus === 'failed',
    confirmedMalicious,
    completedChecks: baseResult.checkCoverage?.completed,
    unavailableChecks: baseResult.checkCoverage?.unavailable,
    notApplicableChecks: baseResult.checkCoverage?.notApplicable,
  });

  if (confirmedMalicious && !updatedActions.some((a) => a.includes('reputation') || a.includes('VirusTotal'))) {
    updatedActions.unshift('Confirmed malicious by multiple external security engines. Do not visit, open, or trust this target.');
  }

  return {
    ...baseResult,
    overallStatus: assessed.overallStatus,
    riskLevel: assessed.riskLevel,
    displayClassification: assessed.displayClassification,
    riskScore: assessed.riskScore,
    confidence: assessed.confidence,
    checkCoverage: assessed.checkCoverage,
    findings: updatedFindings,
    recommendedActions: updatedActions,
    analysisLimitations: updatedLimitations,
    externalVerificationPerformed: vtInfo.status === 'completed' || vtInfo.status === 'not-found',
    externalVerificationStatus: vtInfo.summary,
    externalVerification: vtInfo,
    rawDetails: {
      ...(baseResult.rawDetails || {}),
      scoreBreakdown: assessed.scoreBreakdown,
    },
  };
}

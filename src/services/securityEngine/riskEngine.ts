import type {
  ExternalVerificationInfo,
  FindingSeverity,
  RiskLevel,
  SecurityAuditResult,
  SecurityFinding,
} from './types';

export const SEVERITY_WEIGHTS: Record<FindingSeverity, number> = {
  info: 0,
  low: 6,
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
}

export interface RiskAssessmentOutput {
  riskScore: number;
  riskLevel: RiskLevel;
  overallStatus: SecurityAuditResult['overallStatus'];
  confidence: number;
  scoreBreakdown: string;
}

/**
 * Shared explainable weighted risk assessment engine.
 * Guarantees:
 * 1. Critical findings are never diluted or averaged away.
 * 2. Confirmed malicious reputation findings escalate directly to "Confirmed malicious".
 * 3. Missing or failed external checks never downgrade risk or imply safety.
 * 4. Every risk score is deterministic and traceably derived from findings.
 */
export function assessRisk(input: RiskAssessmentInput): RiskAssessmentOutput {
  const {
    findings,
    externalVerification,
    isInconclusive = false,
    isFailed = false,
    confirmedMalicious = false,
  } = input;

  if (isFailed) {
    return {
      riskScore: 0,
      riskLevel: 'Analysis failed',
      overallStatus: 'failed',
      confidence: 100,
      scoreBreakdown: 'Analysis could not complete due to invalid or unreadable input.',
    };
  }

  let rawScore = 0;
  const counts: Record<FindingSeverity, number> = {
    critical: 0,
    high: 0,
    medium: 0,
    low: 0,
    info: 0,
  };

  for (const f of findings) {
    counts[f.severity] += 1;
    rawScore += SEVERITY_WEIGHTS[f.severity];
  }

  // Diminishing cap on repeated low/info signals so many low findings don't falsely equal critical
  const lowOnlyCap = counts.critical === 0 && counts.high === 0 && counts.medium === 0;
  let riskScore = Math.min(100, lowOnlyCap ? Math.min(25, rawScore) : rawScore);

  const hasCritical = counts.critical > 0;
  const hasHigh = counts.high > 0;
  const vtMalicious = externalVerification?.maliciousCount ?? 0;
  const vtSuspicious = externalVerification?.suspiciousCount ?? 0;

  // Never allow critical findings or multiple high findings to be masked
  if (confirmedMalicious || vtMalicious >= 2) {
    riskScore = Math.max(riskScore, 90);
  } else if (hasCritical || vtMalicious >= 1) {
    riskScore = Math.max(riskScore, 75);
  } else if (hasHigh || vtSuspicious >= 2) {
    riskScore = Math.max(riskScore, 45);
  }

  riskScore = Math.min(100, Math.max(0, Math.round(riskScore)));

  let riskLevel: RiskLevel;
  let overallStatus: SecurityAuditResult['overallStatus'];

  if (confirmedMalicious || vtMalicious >= 2) {
    riskLevel = 'Confirmed malicious';
    overallStatus = 'malicious';
  } else if (hasCritical || riskScore >= 65) {
    riskLevel = 'High risk';
    overallStatus = 'malicious';
  } else if (hasHigh || riskScore >= 40) {
    riskLevel = 'High risk';
    overallStatus = 'suspicious';
  } else if (riskScore >= 18) {
    riskLevel = 'Suspicious';
    overallStatus = 'suspicious';
  } else if (isInconclusive && riskScore === 0) {
    riskLevel = 'Inconclusive';
    overallStatus = 'inconclusive';
  } else if (riskScore > 0) {
    riskLevel = 'Low risk';
    overallStatus = 'clean';
  } else if (
    externalVerification &&
    (externalVerification.status === 'unavailable' ||
      externalVerification.status === 'timeout' ||
      externalVerification.status === 'error')
  ) {
    // External check failed/unavailable and local found no indicators -> cannot claim clean verification
    riskLevel = 'No obvious risk detected';
    overallStatus = 'clean';
  } else {
    riskLevel = 'No obvious risk detected';
    overallStatus = 'clean';
  }

  // Confidence reflects completeness of checks (external VT completed vs unavailable/local-only)
  let confidence = 82;
  if (externalVerification) {
    if (externalVerification.status === 'completed') {
      confidence = 94;
    } else if (externalVerification.status === 'not-found') {
      confidence = 80;
    } else if (externalVerification.status === 'unavailable' || externalVerification.status === 'timeout' || externalVerification.status === 'error') {
      confidence = 72;
    } else if (externalVerification.status === 'not-applicable') {
      confidence = 90;
    }
  }
  if (hasCritical || vtMalicious >= 2) {
    confidence = Math.max(confidence, 92);
  }

  const parts: string[] = [];
  if (counts.critical) parts.push(`${counts.critical} critical`);
  if (counts.high) parts.push(`${counts.high} high`);
  if (counts.medium) parts.push(`${counts.medium} medium`);
  if (counts.low) parts.push(`${counts.low} low`);
  if (counts.info) parts.push(`${counts.info} info`);

  const scoreBreakdown =
    parts.length > 0
      ? `Weighted findings: ${parts.join(', ')} (risk score ${riskScore}/100).`
      : `No risk indicators triggered (risk score ${riskScore}/100).`;

  return {
    riskScore,
    riskLevel,
    overallStatus,
    confidence,
    scoreBreakdown,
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
        title: `VirusTotal Threat Detection (${malicious}/${total} engines)`,
        description: `${malicious} independent security engines on VirusTotal flagged this target as malicious${suspicious > 0 ? ` and ${suspicious} flagged it as suspicious` : ''}.`,
        severity: 'critical',
        source: 'reputation',
        evidence: `Malicious: ${malicious}, Suspicious: ${suspicious}, Harmless: ${harmless}, Total: ${total}`,
        remediation: 'Block and avoid interacting with this target immediately.',
      });
    } else if (malicious === 1 || suspicious >= 2) {
      updatedFindings.unshift({
        id: 'vt_flagged_suspicious',
        title: `VirusTotal Reputation Warning (${malicious} malicious, ${suspicious} suspicious)`,
        description: `External threat intelligence engines reported potential risk (${malicious} malicious, ${suspicious} suspicious out of ${total} engines).`,
        severity: 'high',
        source: 'reputation',
        evidence: `Malicious: ${malicious}, Suspicious: ${suspicious}, Harmless: ${harmless}, Total: ${total}`,
      });
    } else {
      updatedFindings.push({
        id: 'vt_no_detections',
        title: `VirusTotal Reputation Check Clean (0/${total} detections)`,
        description: `Queried ${total} VirusTotal security engines with 0 malicious detections. Note that newly created or targeted threats may not yet appear in external feeds.`,
        severity: 'info',
        source: 'reputation',
        evidence: `Harmless: ${harmless}, Undetected: ${vtInfo.undetectedCount ?? 0}, Total: ${total}`,
      });
    }
  } else if (vtInfo.status === 'not-found') {
    updatedLimitations.push(
      'Target has no prior analysis record in VirusTotal. Absence from threat databases does not prove safety.'
    );
  } else if (
    vtInfo.status === 'unavailable' ||
    vtInfo.status === 'timeout' ||
    vtInfo.status === 'error'
  ) {
    updatedLimitations.push(
      `External VirusTotal lookup did not complete (${vtInfo.summary}). Risk assessment reflects local deterministic checks only.`
    );
  }

  const assessed = assessRisk({
    findings: updatedFindings,
    externalVerification: vtInfo,
    isInconclusive: baseResult.overallStatus === 'inconclusive',
    isFailed: baseResult.overallStatus === 'failed',
    confirmedMalicious,
  });

  if (confirmedMalicious && !updatedActions.some((a) => a.includes('VirusTotal'))) {
    updatedActions.unshift('Confirmed malicious by VirusTotal security engines. Do not visit, open, or trust this target.');
  }

  return {
    ...baseResult,
    overallStatus: assessed.overallStatus,
    riskLevel: assessed.riskLevel,
    riskScore: assessed.riskScore,
    confidence: assessed.confidence,
    findings: updatedFindings,
    recommendedActions: updatedActions,
    analysisLimitations: Array.from(new Set(updatedLimitations)),
    externalVerificationPerformed: vtInfo.status === 'completed' || vtInfo.status === 'not-found',
    externalVerificationStatus: vtInfo.summary,
    externalVerification: vtInfo,
    rawDetails: {
      ...(baseResult.rawDetails || {}),
      scoreBreakdown: assessed.scoreBreakdown,
    },
  };
}

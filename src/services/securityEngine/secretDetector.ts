import type {
  FindingSeverity,
  RiskLevel,
  SecretExposureLevel,
  SecretExposureMetrics,
  SecurityAuditResult,
  SecurityFinding,
} from './types';
import {
  SECRET_RULES_VERSION,
  runSecretDetectionRules,
} from './rules/secrets/secretRules';

/**
 * Local API Key & Secret Detector (v2.1).
 * Supports quoted & unquoted .env assignments, YAML/JSON/JS/TS configs, provider patterns,
 * AWS key-pair correlation, public Firebase config distinction, and high-entropy value scanning.
 * Strictly masks secrets locally and never attempts external authentication/probing.
 */
export function analyzeSecretsInText(rawText: string): SecurityAuditResult {
  const limitations: string[] = [
    'Pattern and entropy inspection runs 100% locally in browser memory; raw secrets never leave your device.',
    'Credential validity is NEVER tested or probed against third-party APIs; matches indicate format/context exposure only.',
    'Public client SDK identifiers (such as Firebase browser Web API keys) are distinguished from private backend secrets.',
  ];

  const text = rawText;
  if (!text.trim()) {
    return {
      toolId: 'secret-detector',
      toolName: 'API Key & Secret Detector',
      inputType: 'secret',
      assessmentKind: 'secret-exposure',
      inputSummary: 'Empty snippet',
      overallStatus: 'failed',
      riskLevel: 'Analysis failed',
      displayClassification: 'Analysis failed',
      riskScore: 0,
      confidence: 0,
      ruleEngineVersion: SECRET_RULES_VERSION,
      checkCoverage: {
        completed: [],
        unavailable: [],
        notApplicable: ['Live credential validation (prohibited by safety policy)'],
      },
      findings: [
        {
          id: 'secret.empty_input',
          ruleId: 'secret.empty_input',
          ruleVersion: SECRET_RULES_VERSION,
          category: 'secrets',
          title: 'Empty Code or Configuration Input',
          description: 'Paste .env content, JSON/YAML config, or source code—or load a local config file—to inspect.',
          severity: 'info',
          source: 'deterministic',
        },
      ],
      recommendedActions: ['Provide configuration text or a file snippet to check locally.'],
      analysisLimitations: limitations,
      externalVerificationPerformed: false,
      externalVerificationStatus: 'Not applicable (local-only detector)',
      timestamp: new Date().toISOString(),
      errorReason: 'Empty input text',
    };
  }

  const lineCount = text.split(/\r\n|\r|\n/).length;
  const rawMatches = runSecretDetectionRules(text);

  const severityCounts: Record<FindingSeverity, number> = {
    critical: 0,
    high: 0,
    medium: 0,
    low: 0,
    info: 0,
  };

  const uniqueFingerprints = new Set<string>();
  let pairedCredentialsCount = 0;
  let publicConfigCount = 0;

  const findings: SecurityFinding[] = rawMatches.slice(0, 30).map((m, idx) => {
    severityCounts[m.severity] += 1;
    uniqueFingerprints.add(m.normalizedValueHashKey);
    if (m.credentialContext === 'credential-pair') pairedCredentialsCount += 1;
    if (m.credentialContext === 'public-client-config') publicConfigCount += 1;

    return {
      id: `${m.ruleId}_${m.line}_${m.column}_${idx + 1}`,
      ruleId: m.ruleId,
      ruleVersion: m.ruleVersion,
      category: 'secrets',
      title: m.isDuplicateValue ? `${m.name} (Duplicate Value)` : m.name,
      description: m.description,
      severity: m.severity,
      source: m.ruleId === 'secret.high_entropy_assignment' ? 'heuristic' : 'deterministic',
      weight: m.isDuplicateValue ? 0 : m.weight,
      matchConfidence: m.matchConfidence,
      credentialContext: m.credentialContext,
      credentialValidity: 'unverified',
      location: `Line ${m.line}, Col ${m.column}`,
      evidence: `Masked: ${m.maskedEvidence}`,
      remediation: m.remediation,
    };
  });

  // Compute exposure score suppressing duplicate copies of the exact same secret string
  // and preventing public client config entries from elevating risk unnecessarily.
  const privateMatches = rawMatches.filter((m) => m.credentialContext !== 'public-client-config');
  const seenScoreKeys = new Set<string>();
  let exposureScore = 0;

  for (const m of privateMatches) {
    if (m.isDuplicateValue) continue;
    const key = `${m.ruleId}:${m.normalizedValueHashKey}`;
    if (seenScoreKeys.has(key)) continue;
    seenScoreKeys.add(key);
    exposureScore += m.weight;
  }

  const hasCriticalPrivate = privateMatches.some((m) => m.severity === 'critical');
  const hasHighPrivate = privateMatches.some((m) => m.severity === 'high');
  if (hasCriticalPrivate) exposureScore = Math.max(exposureScore, 80);
  else if (hasHighPrivate) exposureScore = Math.max(exposureScore, 50);

  exposureScore = Math.min(100, Math.round(exposureScore));

  let exposureLevel: SecretExposureLevel;
  let compatRiskLevel: RiskLevel;
  let overallStatus: SecurityAuditResult['overallStatus'];

  if (privateMatches.length === 0 && publicConfigCount > 0) {
    exposureLevel = 'Public Client Config Only';
    compatRiskLevel = 'Low risk';
    overallStatus = 'clean';
    exposureScore = Math.min(12, publicConfigCount * 5);
  } else if (privateMatches.length === 0) {
    exposureLevel = 'No Exposed Secrets Detected';
    compatRiskLevel = 'No obvious risk detected';
    overallStatus = 'clean';
  } else if (hasCriticalPrivate || exposureScore >= 75) {
    exposureLevel = 'Critical Exposure Risk';
    compatRiskLevel = 'High risk';
    overallStatus = 'malicious';
  } else if (hasHighPrivate || exposureScore >= 40) {
    exposureLevel = 'Elevated Exposure Risk';
    compatRiskLevel = 'High risk';
    overallStatus = 'suspicious';
  } else {
    exposureLevel = 'Moderate Exposure Risk';
    compatRiskLevel = 'Suspicious';
    overallStatus = 'suspicious';
  }

  const secretMetrics: SecretExposureMetrics = {
    exposureLevel,
    exposureScore,
    totalMatches: findings.length,
    uniqueSecretValues: uniqueFingerprints.size,
    pairedCredentialsCount,
    publicConfigCount,
    validityStatus: 'Unverified (Pattern Match Only — Never Probed)',
    severityCounts,
  };

  const recommendedActions: string[] = [];
  if (privateMatches.length > 0) {
    recommendedActions.push(
      'Treat matched private keys, tokens, and database URIs as potentially exposed: revoke and rotate them at the issuing provider.'
    );
    recommendedActions.push(
      'Move credentials out of source files and client-bundled environment prefixes (such as VITE_*) into backend secret managers or unversioned server environments.'
    );
    recommendedActions.push(
      'Check version control history (git log) if this snippet was previously committed; rewriting local files alone does not invalidate historical commits.'
    );
  } else if (publicConfigCount > 0) {
    recommendedActions.push(
      'Only public client SDK configuration was detected. Verify HTTP referrer/API restrictions and backend/Firestore security rules are enabled.'
    );
  } else {
    recommendedActions.push(
      'No known private key signatures, unquoted/quoted credential assignments, or high-entropy secret literals matched.'
    );
  }

  return {
    toolId: 'secret-detector',
    toolName: 'API Key & Secret Detector',
    inputType: 'secret',
    assessmentKind: 'secret-exposure',
    inputSummary: `Code/Config snippet (${lineCount} ${lineCount === 1 ? 'line' : 'lines'}, ${text.length} chars, ${findings.length} masked match${findings.length === 1 ? '' : 'es'})`,
    overallStatus,
    riskLevel: compatRiskLevel,
    displayClassification: exposureLevel,
    riskScore: exposureScore,
    confidence: 100,
    ruleEngineVersion: SECRET_RULES_VERSION,
    secretMetrics,
    checkCoverage: {
      completed: [
        'Provider token & key signatures',
        'Quoted & unquoted .env / YAML / JSON / JS / TS assignments',
        'Placeholder filtering & duplicate suppression',
        'Credential-pair & public-config context correlation',
        'Shannon entropy literal inspection',
      ],
      unavailable: [],
      notApplicable: ['Active credential authentication test (prohibited for safety)'],
    },
    findings,
    recommendedActions,
    analysisLimitations: limitations,
    externalVerificationPerformed: false,
    externalVerificationStatus: 'Local-only masked scan (raw secrets never transmitted or stored)',
    timestamp: new Date().toISOString(),
    rawDetails: {
      lineCount,
      charCount: text.length,
      detectedCount: findings.length,
      uniqueSecretValues: uniqueFingerprints.size,
      publicConfigCount,
      exposureLevel,
      validityStatus: secretMetrics.validityStatus,
    },
  };
}

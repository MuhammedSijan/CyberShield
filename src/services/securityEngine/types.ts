import type { NormalizedThreatSignal } from '../ai/aiTypes';

export type SecurityToolId =
  | 'url-analyzer'
  | 'phishing-detector'
  | 'qr-scanner'
  | 'file-analyzer'
  | 'password-checker'
  | 'password-generator'
  | 'secret-detector';

export type SecurityInputType =
  | 'url'
  | 'message'
  | 'qr'
  | 'file'
  | 'password'
  | 'secret';

export type AssessmentKind = 'threat' | 'password-health' | 'secret-exposure';

/**
 * Persisted/canonical risk labels (remains compatible with existing Firestore security rules).
 */
export type RiskLevel =
  | 'No obvious risk detected'
  | 'No obvious indicators detected'
  | 'Low risk'
  | 'Suspicious'
  | 'High risk'
  | 'Confirmed malicious'
  | 'Inconclusive'
  | 'Analysis failed';

export type PasswordStrengthLabel =
  | 'Very Weak'
  | 'Weak'
  | 'Fair'
  | 'Strong'
  | 'Very Strong';

export type SecretExposureLevel =
  | 'No Exposed Secrets Detected'
  | 'Public Client Config Only'
  | 'Moderate Exposure Risk'
  | 'Elevated Exposure Risk'
  | 'Critical Exposure Risk';

export type FindingSeverity = 'info' | 'low' | 'medium' | 'high' | 'critical';

export type FindingSource = 'deterministic' | 'heuristic' | 'reputation' | 'ai';

export type ExternalLookupState =
  | 'not-applicable'
  | 'pending'
  | 'completed'
  | 'not-found'
  | 'unavailable'
  | 'timeout'
  | 'error';

export interface ExternalVerificationInfo {
  provider: 'VirusTotal' | 'RDAP/DNS' | 'None';
  status: ExternalLookupState;
  summary: string;
  maliciousCount?: number;
  suspiciousCount?: number;
  harmlessCount?: number;
  undetectedCount?: number;
  totalEngines?: number;
  scanDate?: string;
  checkedAt?: string;
  metadata?: Record<string, unknown>;
}

export interface CheckCoverage {
  completed: string[];
  unavailable: string[];
  notApplicable: string[];
}

export interface AttackScenarioEstimate {
  scenario: string;
  rateLabel: string;
  estimatedTime: string;
  assumptions: string;
}

export interface PasswordStrengthMetrics {
  strengthLabel: PasswordStrengthLabel;
  strengthScore: number; // 0-100 where higher = stronger
  zxcvbnScore: 0 | 1 | 2 | 3 | 4;
  guessesLog10: number;
  entropyBits: number;
  entropyNote: string;
  length: number;
  isPassphraseCandidate: boolean;
  nistCompliantLength: boolean;
  detectedPatterns: Array<{
    pattern: string;
    tokenPreview: string;
    detail: string;
  }>;
  attackScenarios: AttackScenarioEstimate[];
  feedbackWarning?: string;
  feedbackSuggestions: string[];
}

export interface SecretExposureMetrics {
  exposureLevel: SecretExposureLevel;
  exposureScore: number; // 0-100 exposure risk index
  totalMatches: number;
  uniqueSecretValues: number;
  pairedCredentialsCount: number;
  publicConfigCount: number;
  validityStatus: 'Unverified (Pattern Match Only — Never Probed)';
  severityCounts: Record<FindingSeverity, number>;
}

export interface SecurityFinding {
  id: string;
  ruleId?: string;
  ruleVersion?: string;
  category?: string;
  title: string;
  description: string;
  severity: FindingSeverity;
  source: FindingSource;
  weight?: number;
  matchConfidence?: 'high' | 'medium' | 'low';
  credentialContext?: 'private-credential' | 'credential-pair' | 'public-client-config' | 'generic-assignment' | 'high-entropy-literal';
  credentialValidity?: 'unverified';
  evidence?: string;
  location?: string;
  remediation?: string;
  reference?: string;
}

export type UnifiedVerdictLabel =
  | 'Known threat detected'
  | 'Suspicious indicators detected'
  | 'No known threat detected'
  | 'Inconclusive analysis';

export interface SecurityAuditResult {
  toolId: SecurityToolId;
  toolName: string;
  inputType: SecurityInputType;
  assessmentKind?: AssessmentKind;
  inputSummary: string; // Strictly redacted of passwords and raw secrets
  overallStatus: 'clean' | 'suspicious' | 'malicious' | 'inconclusive' | 'failed';
  riskLevel: RiskLevel;
  displayClassification?: string;
  unifiedVerdict?: UnifiedVerdictLabel;
  conflictingSignals?: string[];
  riskScore: number; // 0 to 100 (Threat/Exposure risk OR 0-100 vulnerability index; use passwordMetrics.strengthScore for passwords)
  confidence: number; // 0 to 100 completeness index (NOT calibrated probability)
  findings: SecurityFinding[];
  providerSignals?: NormalizedThreatSignal[];
  recommendedActions: string[];
  analysisLimitations: string[];
  checkCoverage?: CheckCoverage;
  ruleEngineVersion?: string;
  passwordMetrics?: PasswordStrengthMetrics;
  secretMetrics?: SecretExposureMetrics;
  externalVerificationPerformed: boolean;
  externalVerificationStatus?: string;
  externalVerification?: ExternalVerificationInfo;
  timestamp: string;
  errorReason?: string;
  rawDetails?: Record<string, unknown>;
}

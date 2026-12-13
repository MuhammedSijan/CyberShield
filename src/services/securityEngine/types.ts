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

export type RiskLevel =
  | 'No obvious risk detected'
  | 'Low risk'
  | 'Suspicious'
  | 'High risk'
  | 'Confirmed malicious'
  | 'Inconclusive'
  | 'Analysis failed';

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
  provider: 'VirusTotal' | 'None';
  status: ExternalLookupState;
  summary: string;
  maliciousCount?: number;
  suspiciousCount?: number;
  harmlessCount?: number;
  undetectedCount?: number;
  totalEngines?: number;
  scanDate?: string;
  checkedAt?: string;
}

export interface SecurityFinding {
  id: string;
  title: string;
  description: string;
  severity: FindingSeverity;
  source: FindingSource;
  evidence?: string;
  location?: string;
  remediation?: string;
}

export interface SecurityAuditResult {
  toolId: SecurityToolId;
  toolName: string;
  inputType: SecurityInputType;
  inputSummary: string; // Strictly redacted of passwords and raw secrets
  overallStatus: 'clean' | 'suspicious' | 'malicious' | 'inconclusive' | 'failed';
  riskLevel: RiskLevel;
  riskScore: number; // 0 to 100 (0 = no risk detected, 100 = confirmed malicious)
  confidence: number; // 0 to 100
  findings: SecurityFinding[];
  recommendedActions: string[];
  analysisLimitations: string[];
  externalVerificationPerformed: boolean;
  externalVerificationStatus?: string;
  externalVerification?: ExternalVerificationInfo;
  timestamp: string;
  errorReason?: string;
  rawDetails?: Record<string, unknown>;
}

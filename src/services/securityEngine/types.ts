export type SecurityToolId =
  | 'url-analyzer'
  | 'phishing-detector'
  | 'password-checker'
  | 'password-generator'
  | 'file-analyzer'
  | 'qr-scanner'
  | 'hygiene-quiz';

export type SecurityInputType = 'url' | 'message' | 'password' | 'file' | 'qr' | 'quiz';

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

export interface SecurityFinding {
  id: string;
  title: string;
  description: string;
  severity: FindingSeverity;
  source: FindingSource;
  evidence?: string;
}

export interface SecurityAuditResult {
  toolId: SecurityToolId;
  toolName: string;
  inputType: SecurityInputType;
  inputSummary: string; // Redacted of any sensitive credentials
  overallStatus: 'clean' | 'suspicious' | 'malicious' | 'inconclusive' | 'failed';
  riskLevel: RiskLevel;
  riskScore: number; // 0 to 100 (0 = clean, 100 = critical threat)
  confidence: number; // 0 to 100
  findings: SecurityFinding[];
  recommendedActions: string[];
  analysisLimitations: string[];
  externalVerificationPerformed: boolean;
  externalVerificationStatus?: string;
  timestamp: string;
  errorReason?: string;
  rawDetails?: Record<string, any>;
}

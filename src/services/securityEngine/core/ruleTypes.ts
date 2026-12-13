import type { FindingSeverity, FindingSource, SecurityFinding } from '../types';

export type RuleCategory = 'url' | 'phishing' | 'qr' | 'file' | 'secrets';

export interface SecurityRuleDefinition<TContext> {
  id: string;
  name: string;
  category: RuleCategory;
  description: string;
  severity: FindingSeverity;
  source: FindingSource;
  weight: number;
  version: string;
  contextRequirements?: string;
  remediation: string;
  reference?: string;
  limitations?: string;
  evaluate: (context: TContext) => RuleEvaluationMatch | RuleEvaluationMatch[] | null;
}

export interface RuleEvaluationMatch {
  evidence: string;
  location?: string;
  overrideSeverity?: FindingSeverity;
  overrideDescription?: string;
  overrideTitle?: string;
  overrideRemediation?: string;
  matchConfidence?: 'high' | 'medium' | 'low';
  credentialContext?: SecurityFinding['credentialContext'];
  credentialValidity?: SecurityFinding['credentialValidity'];
  dedupeKey?: string;
}

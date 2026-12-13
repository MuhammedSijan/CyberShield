import type { SecurityFinding } from '../types';
import type { SecurityRuleDefinition } from './ruleTypes';

export interface RuleExecutionSummary {
  findings: SecurityFinding[];
  executedRuleCount: number;
  matchedRuleIds: string[];
  suppressedDuplicateCount: number;
}

/**
 * Executes a curated collection of versioned security rules against an inspection context,
 * attaching full rule traceability and suppressing duplicate/redundant hits cleanly.
 */
export function runSecurityRules<TContext>(
  rules: ReadonlyArray<SecurityRuleDefinition<TContext>>,
  context: TContext
): RuleExecutionSummary {
  const findings: SecurityFinding[] = [];
  const matchedRuleIds: string[] = [];
  const seenKeys = new Set<string>();
  let suppressedDuplicateCount = 0;

  for (const rule of rules) {
    const rawResult = rule.evaluate(context);
    if (!rawResult) continue;

    const matches = Array.isArray(rawResult) ? rawResult : [rawResult];
    for (let idx = 0; idx < matches.length; idx++) {
      const m = matches[idx];
      const key = m.dedupeKey || `${rule.id}:${m.location || ''}:${m.evidence.slice(0, 64)}`;
      if (seenKeys.has(key)) {
        suppressedDuplicateCount += 1;
        continue;
      }
      seenKeys.add(key);

      if (!matchedRuleIds.includes(rule.id)) {
        matchedRuleIds.push(rule.id);
      }

      findings.push({
        id: matches.length > 1 ? `${rule.id}_${idx + 1}` : rule.id,
        ruleId: rule.id,
        ruleVersion: rule.version,
        category: rule.category,
        title: m.overrideTitle || rule.name,
        description: m.overrideDescription || rule.description,
        severity: m.overrideSeverity || rule.severity,
        source: rule.source,
        weight: rule.weight,
        matchConfidence: m.matchConfidence,
        credentialContext: m.credentialContext,
        credentialValidity: m.credentialValidity,
        evidence: m.evidence,
        location: m.location,
        remediation: m.overrideRemediation || rule.remediation,
        reference: rule.reference,
      });
    }
  }

  return {
    findings,
    executedRuleCount: rules.length,
    matchedRuleIds,
    suppressedDuplicateCount,
  };
}

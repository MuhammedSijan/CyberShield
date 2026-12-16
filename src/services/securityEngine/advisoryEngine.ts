import type { ScanRecord } from '../../firebase/scanService';

export interface SecurityAdvisoryBrief {
  summary: string;
  explanation: string;
  strengths: string[];
  vulnerabilities: string[];
  recommendedActions: string[];
  source: 'ai' | 'local_rule_engine';
  timestamp: string;
}

/**
 * Generates an evidence-based overview from actual recorded scans.
 * Never fabricates scans or invents artificial security scores.
 */
export function generateLocalSecurityAdvisory(scans: ScanRecord[]): SecurityAdvisoryBrief {
  if (scans.length === 0) {
    return {
      summary: 'No security scans recorded yet',
      explanation:
        'Run your first URL, phishing, QR, file, password, or secret check from the Security Hub to generate an authentic overview based on real findings.',
      strengths: ['Local deterministic analysis engines are ready.'],
      vulnerabilities: ['No completed scans in history yet.'],
      recommendedActions: [
        'Inspect a website link with the URL Safety Analyzer.',
        'Check a suspicious email or SMS with the Phishing & Scam Detector.',
        'Scan code or config text locally with the API Key & Secret Detector.',
      ],
      source: 'local_rule_engine',
      timestamp: new Date().toISOString(),
    };
  }

  const nonPasswordScans = scans.filter((s) => s.toolId !== 'password-checker');
  const highRiskScans = nonPasswordScans.filter(
    (s) => s.riskLevel === 'High risk' || s.riskLevel === 'Confirmed malicious'
  );
  const suspiciousScans = nonPasswordScans.filter((s) => s.riskLevel === 'Suspicious');
  const cleanScans = nonPasswordScans.filter(
    (s) => s.riskLevel === 'No obvious risk detected' || s.riskLevel === 'Low risk'
  );

  const strengths: string[] = [];
  const vulnerabilities: string[] = [];
  const recommendedActions: string[] = [];

  if (cleanScans.length > 0) {
    strengths.push(`${cleanScans.length} completed scan(s) showed low or no obvious local risk.`);
  }

  if (highRiskScans.length > 0) {
    vulnerabilities.push(
      `${highRiskScans.length} scan(s) identified High risk or Confirmed malicious indicators (most recent: ${highRiskScans[0].toolName} on "${highRiskScans[0].inputSummary}").`
    );
    recommendedActions.push('Review flagged High risk / Confirmed malicious reports immediately and follow their remediation steps.');
  }

  if (suspiciousScans.length > 0) {
    vulnerabilities.push(
      `${suspiciousScans.length} scan(s) returned Suspicious indicators requiring manual verification.`
    );
    recommendedActions.push('Verify suspicious domains, senders, or files through independent trusted channels.');
  }

  const secretAlerts = scans.filter(
    (s) => s.toolId === 'secret-detector' && (s.riskLevel === 'High risk' || s.riskLevel === 'Confirmed malicious' || s.riskLevel === 'Suspicious')
  );
  if (secretAlerts.length > 0) {
    recommendedActions.push('Revoke and rotate any exposed API keys or credentials flagged by the Secret Detector.');
  }

  const weakPasswords = scans.filter(
    (s) => s.toolId === 'password-checker' && (s.riskLevel === 'High risk' || s.riskLevel === 'Suspicious')
  );
  if (weakPasswords.length > 0) {
    recommendedActions.push('Replace weak passwords using the Secure Password Generator and enable MFA.');
  }

  if (vulnerabilities.length === 0) {
    vulnerabilities.push('No high-risk or suspicious indicators recorded in your current scan history.');
  }
  if (strengths.length === 0) {
    strengths.push('Active threat verification is underway.');
  }
  if (recommendedActions.length === 0) {
    recommendedActions.push('Continue verifying unfamiliar links, attachments, and messages before trusting them.');
  }

  const summary =
    highRiskScans.length > 0
      ? `${highRiskScans.length} High-Risk Finding${highRiskScans.length === 1 ? '' : 's'} Detected`
      : suspiciousScans.length > 0
      ? `${suspiciousScans.length} Suspicious Item${suspiciousScans.length === 1 ? '' : 's'} Under Review`
      : `${scans.length} Completed Audit${scans.length === 1 ? '' : 's'} — No High-Risk Findings`;

  const explanation = `Summary compiled from ${nonPasswordScans.length} non-password audit(s) in loaded history: ${cleanScans.length} low/no obvious risk, ${suspiciousScans.length} suspicious, and ${highRiskScans.length} high-risk or confirmed malicious.${
    weakPasswords.length > 0 ? ` (${weakPasswords.length} weak/fair password check(s) tracked separately.)` : ''
  }`;

  return {
    summary,
    explanation,
    strengths,
    vulnerabilities,
    recommendedActions: recommendedActions.slice(0, 3),
    source: 'local_rule_engine',
    timestamp: new Date().toISOString(),
  };
}

import type { ScanItem } from '../../context/SecurityContext';

export interface SecurityAdvisoryBrief {
  summary: string;
  explanation: string;
  postureGrade: 'A+' | 'B' | 'C' | 'D' | 'Pending';
  strengths: string[];
  vulnerabilities: string[];
  recommendedActions: string[];
  source: 'ai' | 'local_rule_engine';
  timestamp: string;
}

/**
 * Derives an authentic, explainable security advisory from actual scan records.
 * Never invents scan findings or fake statistics.
 */
export function generateLocalSecurityAdvisory(
  scans: ScanItem[],
  safetyScore: number
): SecurityAdvisoryBrief {
  if (scans.length === 0) {
    return {
      summary: 'Baseline Audit Standing By',
      explanation: 'No diagnostic scans have been completed in your current session. Execute link, file, or password checks in the Security Hub to establish your cybersecurity posture baseline.',
      postureGrade: 'Pending',
      strengths: ['Sandbox active and ready for input analysis.'],
      vulnerabilities: ['No active scans logged yet.'],
      recommendedActions: [
        'Test a suspicious web domain with the URL Safety Analyzer.',
        'Evaluate your primary credential in the Password Health Checker.',
        'Test your defensive instincts in the Cyber Hygiene Quiz.'
      ],
      source: 'local_rule_engine',
      timestamp: new Date().toISOString()
    };
  }

  const dangerScans = scans.filter(s => s.riskLevel === 'Danger');
  const suspiciousScans = scans.filter(s => s.riskLevel === 'Suspicious');
  const safeScans = scans.filter(s => s.riskLevel === 'Safe');

  const strengths: string[] = [];
  const vulnerabilities: string[] = [];
  const recommendedActions: string[] = [];

  // Evaluate password audits
  const pwdScans = scans.filter(s => s.type === 'password');
  if (pwdScans.length > 0) {
    const weakPwds = pwdScans.filter(p => p.riskLevel === 'Danger');
    if (weakPwds.length > 0) {
      vulnerabilities.push(`Weak credential entropy flagged in ${weakPwds.length} analyzed password(s).`);
      recommendedActions.push('Upgrade vulnerable passwords to 16+ character passphrases using the Password Generator.');
    } else {
      strengths.push('Tested passwords demonstrate solid character entropy and resist dictionary attacks.');
    }
  }

  // Evaluate URL audits
  const urlScans = scans.filter(s => s.type === 'url');
  if (urlScans.length > 0) {
    const flaggedUrls = urlScans.filter(u => u.riskLevel === 'Danger' || u.riskLevel === 'Suspicious');
    if (flaggedUrls.length > 0) {
      vulnerabilities.push(`${flaggedUrls.length} web destination(s) flagged with typosquatting, unencrypted protocol, or deceptive structure.`);
      recommendedActions.push('Avoid submitting credentials or financial details on the flagged domains.');
    } else {
      strengths.push('Inspected web destinations adhere to standard domain naming and SSL protocols.');
    }
  }

  // Evaluate File audits
  const fileScans = scans.filter(s => s.type === 'file');
  if (fileScans.length > 0) {
    const dangerousFiles = fileScans.filter(f => f.riskLevel === 'Danger');
    if (dangerousFiles.length > 0) {
      vulnerabilities.push(`High-risk active content or disguised binary markers detected in ${dangerousFiles.length} file(s).`);
      recommendedActions.push('Purge flagged file downloads from your workstation immediately.');
    } else {
      strengths.push('Audited files match standard document formats without disguised executable headers.');
    }
  }

  // Evaluate Phishing audits
  const phishScans = scans.filter(s => s.type === 'phishing');
  if (phishScans.length > 0) {
    const flaggedPhish = phishScans.filter(p => p.riskLevel === 'Danger' || p.riskLevel === 'Suspicious');
    if (flaggedPhish.length > 0) {
      vulnerabilities.push(`Social engineering markers (urgent threat language / credential coercion) detected in ${flaggedPhish.length} message(s).`);
      recommendedActions.push('Treat urgent messages with skepticism; verify requests via an independent phone call or official portal.');
    } else {
      strengths.push('Analyzed communications do not exhibit high-pressure phishing indicators.');
    }
  }

  // Determine overall posture grade
  let postureGrade: SecurityAdvisoryBrief['postureGrade'] = 'A+';
  let summary = 'Security Posture is Robust';
  if (safetyScore < 40) {
    postureGrade = 'D';
    summary = 'Critical Security Hazards Detected';
  } else if (safetyScore < 70) {
    postureGrade = 'C';
    summary = 'Elevated Risk Factors Require Remediation';
  } else if (safetyScore < 90) {
    postureGrade = 'B';
    summary = 'Moderate Posture with Minor Vulnerabilities';
  }

  if (vulnerabilities.length === 0) {
    vulnerabilities.push('No critical vulnerabilities detected in your active scan history.');
  }
  if (strengths.length === 0) {
    strengths.push('Active scanning underway.');
  }
  if (recommendedActions.length === 0) {
    recommendedActions.push('Continue checking unknown links and attachments before opening.');
    recommendedActions.push('Maintain unique passwords across all personal and work services.');
  }

  const explanation = `Based on an analysis of ${scans.length} active scan(s) (${safeScans.length} clean, ${suspiciousScans.length} suspicious, ${dangerScans.length} high-risk), your overall security index is ${safetyScore}/100. ${dangerScans.length > 0 ? 'Immediate remediation is advised for flagged items.' : 'Keep practicing regular threat verification.'}`;

  return {
    summary,
    explanation,
    postureGrade,
    strengths,
    vulnerabilities,
    recommendedActions: recommendedActions.slice(0, 3),
    source: 'local_rule_engine',
    timestamp: new Date().toISOString()
  };
}

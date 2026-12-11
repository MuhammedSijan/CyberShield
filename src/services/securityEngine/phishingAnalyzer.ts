import type { SecurityAuditResult, SecurityFinding, RiskLevel } from './types';

// Patterns indicative of credential harvesting
const CREDENTIAL_HARVESTING_PATTERNS = [
  /password\s*(reset|change|expired|verify|enter)/i,
  /sign\s*in\s*(immediately|to\s*verify|to\s*unlock)/i,
  /login\s*(credentials|details|link|portal)/i,
  /verify\s*your\s*(account|identity|credentials|email|details)/i,
  /security\s*check\s*(required|now)/i,
  /update\s*(payment\s*method|billing|account\s*details)/i
];

// Patterns indicative of urgent fear or threat coercion
const URGENCY_FEAR_PATTERNS = [
  /account\s*will\s*be\s*(suspended|terminated|locked|closed|deleted)/i,
  /within\s*(24|48|12|1)\s*(hours|hrs)/i,
  /immediate\s*(action|response)\s*required/i,
  /unauthorized\s*(activity|transaction|access|sign-in)\s*detected/i,
  /legal\s*(action|proceedings|charges)/i,
  /failure\s*to\s*comply\s*will\s*result/i
];

// Patterns indicative of financial or asset coercion
const FINANCIAL_COERCION_PATTERNS = [
  /(wire\s*transfer|bitcoin|crypto|gift\s*card|western\s*union)/i,
  /unpaid\s*(invoice|tax|penalty|debt)\s*(due|overdue)/i,
  /refund\s*(processed|waiting|pending).*(click|claim)/i,
  /lottery|inheritance|million\s*dollars|won\s*a\s*prize/i
];

// Brand or Authority Impersonation Keywords
const IMPERSONATION_PATTERNS = [
  /\b(paypal|bank\s*of\s*america|wells\s*fargo|chase|irs|internal\s*revenue|geek\s*squad|mcafee|norton|apple\s*support|microsoft\s*support)\b/i
];

/**
 * Robust Phishing and Social Engineering Analyzer
 */
export function analyzePhishingMessage(rawText: string): SecurityAuditResult {
  const findings: SecurityFinding[] = [];
  const limitations: string[] = [
    'Static natural language and linguistic heuristic analysis performed locally.',
    'Sender email headers (SPF, DKIM, DMARC) could not be verified without raw MIME envelope headers.'
  ];

  const text = rawText.trim();

  if (!text) {
    return {
      toolId: 'phishing-detector',
      toolName: 'Phishing Detector',
      inputType: 'message',
      inputSummary: 'Empty message input',
      overallStatus: 'failed',
      riskLevel: 'Analysis failed',
      riskScore: 0,
      confidence: 100,
      findings: [
        {
          id: 'err_empty_message',
          title: 'Empty Message Text',
          description: 'No message content was provided for analysis.',
          severity: 'info',
          source: 'deterministic'
        }
      ],
      recommendedActions: ['Paste the text or email body you wish to inspect.'],
      analysisLimitations: limitations,
      externalVerificationPerformed: false,
      timestamp: new Date().toISOString(),
      errorReason: 'Empty message text'
    };
  }

  const safeInputSummary = text.length > 70 ? `${text.substring(0, 67)}...` : text;

  // 1. Detect External Links in Message
  const urlMatches = text.match(/https?:\/\/[^\s"'<>]+/gi) || [];
  const hasLinks = urlMatches.length > 0;

  // 2. Check for Credential Harvesting Triggers
  const credentialHits: string[] = [];
  for (const pattern of CREDENTIAL_HARVESTING_PATTERNS) {
    const match = text.match(pattern);
    if (match) credentialHits.push(match[0]);
  }

  // 3. Check for Urgency and Threat Language
  const urgencyHits: string[] = [];
  for (const pattern of URGENCY_FEAR_PATTERNS) {
    const match = text.match(pattern);
    if (match) urgencyHits.push(match[0]);
  }

  // 4. Check for Financial / Asset Demands
  const financialHits: string[] = [];
  for (const pattern of FINANCIAL_COERCION_PATTERNS) {
    const match = text.match(pattern);
    if (match) financialHits.push(match[0]);
  }

  // 5. Check for Brand Impersonation
  const impersonationHits: string[] = [];
  for (const pattern of IMPERSONATION_PATTERNS) {
    const match = text.match(pattern);
    if (match) impersonationHits.push(match[0]);
  }

  // Multi-signal correlation: Do NOT flag just because of single generic words
  const isUrgent = urgencyHits.length > 0;
  const seeksCredentials = credentialHits.length > 0;
  const seeksMoney = financialHits.length > 0;
  const hasBrandClaim = impersonationHits.length > 0;

  // Finding 1: Urgent Account Suspension with Embedded Link
  if (isUrgent && seeksCredentials && hasLinks) {
    findings.push({
      id: 'phish_credential_harvesting_urgent',
      title: 'Urgent Credential Harvesting Vector',
      description: 'The message pairs artificial urgency or suspension threats with direct instructions to verify or log in via an embedded hyperlink. This is the primary signature of phishing campaigns.',
      severity: 'critical',
      source: 'heuristic',
      evidence: `Urgency: "${urgencyHits[0]}" + Credential Trigger: "${credentialHits[0]}"`
    });
  } else if (isUrgent && seeksCredentials) {
    findings.push({
      id: 'phish_credential_demand',
      title: 'Urgent Credential Request',
      description: 'The message demands account or password verification under threat of penalties or suspension.',
      severity: 'high',
      source: 'heuristic',
      evidence: `Matches: "${credentialHits.join(', ')}"`
    });
  }

  // Finding 2: Financial Wire / Gift Card Demand
  if (seeksMoney && isUrgent) {
    findings.push({
      id: 'phish_financial_coercion',
      title: 'Urgent Financial or Asset Transfer Demand',
      description: 'The message requests non-traditional payment methods (wire, crypto, gift cards) under pressure of urgent deadlines.',
      severity: 'high',
      source: 'heuristic',
      evidence: `Financial: "${financialHits[0]}" + Urgency: "${urgencyHits[0]}"`
    });
  } else if (seeksMoney) {
    findings.push({
      id: 'phish_unsolicited_financial',
      title: 'Unsolicited Financial or Prize Reference',
      description: 'The message references monetary awards, refunds, or unusual payment mechanisms.',
      severity: 'medium',
      source: 'heuristic',
      evidence: `Financial keywords: "${financialHits.join(', ')}"`
    });
  }

  // Finding 3: Brand Impersonation with Third-Party / Unknown Links
  if (hasBrandClaim && hasLinks) {
    // Check if links actually point to the official brand domain
    let brandDomainFound = false;
    for (const urlStr of urlMatches) {
      try {
        const u = new URL(urlStr);
        if (impersonationHits.some(b => u.hostname.includes(b.toLowerCase()))) {
          brandDomainFound = true;
        }
      } catch {
        // ignore url parse
      }
    }

    if (!brandDomainFound) {
      findings.push({
        id: 'phish_brand_link_mismatch',
        title: 'Brand Impersonation with Mismatched Domain Link',
        description: `The message mentions "${impersonationHits[0]}", but the included links do not appear to point to their verified official domains.`,
        severity: 'high',
        source: 'heuristic',
        evidence: `Claimed: ${impersonationHits[0]} vs Links: ${urlMatches.slice(0, 2).join(', ')}`
      });
    }
  }

  // Finding 4: Standalone generic urgency (Low Severity only)
  if (isUrgent && !seeksCredentials && !seeksMoney) {
    findings.push({
      id: 'phish_generic_urgency',
      title: 'Time-Sensitive Phrasing',
      description: 'The message contains urgent phrasing. While common in legitimate communications, urgency is often used to discourage careful verification.',
      severity: 'low',
      source: 'heuristic',
      evidence: `Phrasing: "${urgencyHits.join(', ')}"`
    });
  }

  // 6. Calculate Weighted Risk Score
  let calculatedScore = 0;
  for (const f of findings) {
    switch (f.severity) {
      case 'critical':
        calculatedScore += 65;
        break;
      case 'high':
        calculatedScore += 35;
        break;
      case 'medium':
        calculatedScore += 20;
        break;
      case 'low':
        calculatedScore += 8;
        break;
      case 'info':
        calculatedScore += 0;
        break;
    }
  }

  const riskScore = Math.min(100, calculatedScore);

  let riskLevel: RiskLevel = 'No obvious risk detected';
  let overallStatus: SecurityAuditResult['overallStatus'] = 'clean';

  if (findings.some(f => f.severity === 'critical')) {
    riskLevel = 'High risk';
    overallStatus = 'malicious';
  } else if (riskScore >= 35) {
    riskLevel = 'High risk';
    overallStatus = 'suspicious';
  } else if (riskScore >= 18) {
    riskLevel = 'Suspicious';
    overallStatus = 'suspicious';
  } else if (riskScore > 0) {
    riskLevel = 'Low risk';
    overallStatus = 'clean';
  }

  // Formulate Actionable Recommendations
  const recommendedActions: string[] = [];
  if (riskLevel === 'High risk') {
    recommendedActions.push('Do NOT click links, reply with credentials, or dial phone numbers in this message.');
    recommendedActions.push('If this claims to be from a service you use, log into your account directly by typing the official URL in a new browser tab.');
    recommendedActions.push('Mark the message as Spam or Phishing in your email/SMS client.');
  } else if (riskLevel === 'Suspicious') {
    recommendedActions.push('Verify the sender identity through a trusted independent channel before taking requested actions.');
    recommendedActions.push('Do not share sensitive passwords or two-factor authentication codes.');
  } else if (riskLevel === 'Low risk') {
    recommendedActions.push('Standard email safety guidelines apply.');
  } else {
    recommendedActions.push('No obvious social engineering patterns or credential harvesting markers detected.');
    recommendedActions.push('Standard communication security awareness recommended.');
  }

  return {
    toolId: 'phishing-detector',
    toolName: 'Phishing Detector',
    inputType: 'message',
    inputSummary: safeInputSummary,
    overallStatus,
    riskLevel,
    riskScore,
    confidence: 85,
    findings,
    recommendedActions,
    analysisLimitations: limitations,
    externalVerificationPerformed: false,
    timestamp: new Date().toISOString(),
    rawDetails: {
      hasLinks,
      linkCount: urlMatches.length,
      credentialHits,
      urgencyHits,
      financialHits,
      impersonationHits
    }
  };
}

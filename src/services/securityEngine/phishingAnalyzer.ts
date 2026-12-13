import type { SecurityAuditResult, SecurityFinding } from './types';
import { assessRisk } from './riskEngine';
import { analyzeUrlSafety } from './urlAnalyzer';

const CREDENTIAL_HARVESTING_PATTERNS = [
  /password\s*(reset|change|expired|verify|enter|confirm)/i,
  /sign\s*in\s*(immediately|to\s*verify|to\s*unlock|to\s*confirm)/i,
  /login\s*(credentials|details|link|portal)/i,
  /verify\s*your\s*(account|identity|credentials|email|details|kyc)/i,
  /security\s*check\s*(required|now)/i,
  /update\s*(payment\s*method|billing|account\s*details|kyc)/i,
  /(share|send|provide|confirm)\s*(your\s*)?(otp|one[- ]time\s*password|pin|cvv|2fa\s*code)/i,
];

const URGENCY_FEAR_PATTERNS = [
  /account\s*will\s*be\s*(suspended|terminated|locked|closed|deleted|frozen)/i,
  /within\s*(24|48|12|6|2|1)\s*(hours|hrs|minutes)/i,
  /immediate\s*(action|response|verification)\s*required/i,
  /unauthorized\s*(activity|transaction|access|sign-in|login)\s*detected/i,
  /legal\s*(action|proceedings|charges|arrest|warrant)/i,
  /failure\s*to\s*(comply|verify|respond)\s*will\s*result/i,
  /prevent\s*(permanent\s*)?(closure|suspension|termination)/i,
];

const FINANCIAL_COERCION_PATTERNS = [
  /(wire\s*transfer|bitcoin|crypto|gift\s*card|western\s*union|moneygram|usdt)/i,
  /unpaid\s*(invoice|tax|penalty|debt|customs\s*fee)\s*(due|overdue|required)/i,
  /(refund|parcel|package|delivery)\s*(processed|waiting|pending|held).*(click|pay|fee|claim)/i,
  /(lottery|inheritance|million\s*dollars|won\s*a\s*prize|lucky\s*draw|selected\s*winner)/i,
  /(registration|processing|security)\s*fee\s*(required|to\s*claim|for\s*internship|for\s*offer)/i,
];

const IMPERSONATION_PATTERNS = [
  /\b(paypal|bank\s*of\s*america|wells\s*fargo|chase|irs|internal\s*revenue|geek\s*squad|mcafee|norton|apple\s*support|microsoft\s*support|dhl|fedex|ups|netflix|amazon)\b/i,
];

const SOCIAL_ENGINEERING_LURES = [
  /paid\s*internship.*(no\s*interview|immediate\s*joining|deposit|registration\s*fee)/i,
  /work\s*from\s*home.*(earn\s*\$?\d+.*daily|telegram|whatsapp)/i,
  /share\s*(this\s*message\s*)?with\s*\d+\s*(friends|groups|chats)/i,
];

const BRAND_DOMAINS: Record<string, string[]> = {
  paypal: ['paypal.com'],
  chase: ['chase.com'],
  netflix: ['netflix.com'],
  amazon: ['amazon.com', 'amazon.co.uk', 'amazon.in'],
  dhl: ['dhl.com'],
  fedex: ['fedex.com'],
  ups: ['ups.com'],
  'apple support': ['apple.com'],
  'microsoft support': ['microsoft.com'],
};

/**
 * Evidence-based Phishing & Scam Detector.
 * Uses local regex/pattern correlation and inspects embedded URLs with analyzeUrlSafety.
 * Never claims SPF/DKIM/DMARC verification unless email headers are actually parsed.
 */
export function analyzePhishingMessage(rawText: string): SecurityAuditResult {
  const findings: SecurityFinding[] = [];
  const limitations: string[] = [
    'Static linguistic, pattern-matching, and embedded-URL analysis performed locally.',
    'Sender email authentication (SPF, DKIM, DMARC) is NOT verified without full raw email MIME headers.',
  ];

  const text = rawText.trim();

  if (!text) {
    return {
      toolId: 'phishing-detector',
      toolName: 'Phishing & Scam Detector',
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
          source: 'deterministic',
        },
      ],
      recommendedActions: ['Paste the SMS, email, or chat message body you wish to inspect.'],
      analysisLimitations: limitations,
      externalVerificationPerformed: false,
      externalVerificationStatus: 'Not applicable (empty input)',
      timestamp: new Date().toISOString(),
      errorReason: 'Empty message text',
    };
  }

  const safeInputSummary = text.length > 75 ? `${text.substring(0, 72)}...` : text;

  // 1. Extract and inspect embedded URLs
  const urlMatches = Array.from(new Set(text.match(/https?:\/\/[^\s"'<>]+/gi) || []));
  const hasLinks = urlMatches.length > 0;
  const suspiciousUrls: Array<{ url: string; score: number; riskLevel: string; reason: string }> = [];

  for (const urlStr of urlMatches.slice(0, 5)) {
    const urlAudit = analyzeUrlSafety(urlStr);
    if (
      urlAudit.riskLevel === 'Suspicious' ||
      urlAudit.riskLevel === 'High risk' ||
      urlAudit.riskLevel === 'Confirmed malicious' ||
      urlAudit.riskScore >= 18
    ) {
      suspiciousUrls.push({
        url: urlStr,
        score: urlAudit.riskScore,
        riskLevel: urlAudit.riskLevel,
        reason: urlAudit.findings[0]?.title || 'Suspicious URL structure',
      });
    }
  }

  // 2. Pattern matching
  const credentialHits = CREDENTIAL_HARVESTING_PATTERNS.map((p) => text.match(p)?.[0]).filter(Boolean) as string[];
  const urgencyHits = URGENCY_FEAR_PATTERNS.map((p) => text.match(p)?.[0]).filter(Boolean) as string[];
  const financialHits = FINANCIAL_COERCION_PATTERNS.map((p) => text.match(p)?.[0]).filter(Boolean) as string[];
  const impersonationHits = IMPERSONATION_PATTERNS.map((p) => text.match(p)?.[0]).filter(Boolean) as string[];
  const lureHits = SOCIAL_ENGINEERING_LURES.map((p) => text.match(p)?.[0]).filter(Boolean) as string[];

  const isUrgent = urgencyHits.length > 0;
  const seeksCredentials = credentialHits.length > 0;
  const seeksMoney = financialHits.length > 0;
  const hasBrandClaim = impersonationHits.length > 0;

  // Finding A: Urgency & Coercive Pressure
  if (isUrgent) {
    findings.push({
      id: 'phish_urgency_coercion',
      title: 'Urgency & Coercive Pressure',
      description: 'The message applies artificial time pressure or threat of account suspension/penalties to discourage verification.',
      severity: seeksCredentials || seeksMoney ? 'high' : 'low',
      source: 'heuristic',
      evidence: urgencyHits.slice(0, 3).join('; '),
    });
  }

  // Finding B: Credential Harvesting Intent
  if (seeksCredentials) {
    findings.push({
      id: 'phish_credential_harvesting',
      title: 'Credential Harvesting Intent',
      description: 'The message asks the recipient to verify, reset, or submit login credentials, billing info, or one-time verification codes.',
      severity: isUrgent && hasLinks ? 'critical' : isUrgent || hasLinks ? 'high' : 'medium',
      source: 'heuristic',
      evidence: credentialHits.slice(0, 3).join('; '),
    });
  }

  // Finding C: Financial & Payment Coercion
  if (seeksMoney) {
    findings.push({
      id: 'phish_financial_coercion',
      title: 'Financial & Payment Coercion',
      description: 'The message references urgent wire transfers, cryptocurrency, gift cards, unpaid fees, or unsolicited rewards/prizes.',
      severity: isUrgent ? 'high' : 'medium',
      source: 'heuristic',
      evidence: financialHits.slice(0, 3).join('; '),
    });
  }

  // Finding D: Social Engineering / Job / Viral Forwarding Scams
  if (lureHits.length > 0) {
    findings.push({
      id: 'phish_social_engineering_lure',
      title: 'Scam / Social Engineering Pattern',
      description: 'Matches known scam templates (unsolicited job/internship fee requests or viral chat-forwarding lures).',
      severity: 'high',
      source: 'heuristic',
      evidence: lureHits.slice(0, 2).join('; '),
    });
  }

  // Finding E: Suspicious Link Embedded
  if (suspiciousUrls.length > 0) {
    findings.push({
      id: 'phish_suspicious_link',
      title: 'Suspicious Link Embedded',
      description: `${suspiciousUrls.length} embedded URL(s) triggered structural risk indicators (${suspiciousUrls[0].reason}).`,
      severity: suspiciousUrls.some((u) => u.score >= 40) ? 'high' : 'medium',
      source: 'deterministic',
      evidence: suspiciousUrls.map((u) => `${u.url} (${u.riskLevel})`).join(' | '),
    });
  }

  // Finding F: Brand Impersonation with Mismatched Domain Link
  if (hasBrandClaim && hasLinks) {
    const claimedBrand = impersonationHits[0].toLowerCase();
    const expectedDomains = BRAND_DOMAINS[claimedBrand];
    let officialMatchFound = false;

    for (const urlStr of urlMatches) {
      try {
        const host = new URL(urlStr).hostname.toLowerCase();
        if (expectedDomains) {
          if (expectedDomains.some((d) => host === d || host.endsWith(`.${d}`))) {
            officialMatchFound = true;
          }
        } else if (host.includes(claimedBrand.replace(/\s+/g, ''))) {
          officialMatchFound = true;
        }
      } catch {
        // ignore unparseable URL
      }
    }

    if (!officialMatchFound) {
      findings.push({
        id: 'phish_brand_link_mismatch',
        title: 'Brand Impersonation with Mismatched Domain Link',
        description: `The message references "${impersonationHits[0]}", while embedded links point to unrelated or unverified domains.`,
        severity: 'high',
        source: 'heuristic',
        evidence: `Claimed: ${impersonationHits[0]} | Links: ${urlMatches.slice(0, 2).join(', ')}`,
      });
    }
  }

  const assessed = assessRisk({
    findings,
    externalVerification: {
      provider: 'None',
      status: 'not-applicable',
      summary: 'Message heuristic analysis runs locally without external lookup.',
    },
  });

  const recommendedActions: string[] = [];
  if (assessed.riskLevel === 'High risk' || assessed.riskLevel === 'Confirmed malicious') {
    recommendedActions.push('Do NOT click embedded links, download attachments, or reply with credentials/OTP codes.');
    recommendedActions.push('Verify any claim by opening the official website or app independently—never via message links.');
    recommendedActions.push('Block the sender and report the message as phishing/spam.');
  } else if (assessed.riskLevel === 'Suspicious') {
    recommendedActions.push('Verify the sender identity through an independent, trusted channel before taking action.');
    recommendedActions.push('Inspect any included links with the URL Safety Analyzer before visiting.');
  } else {
    recommendedActions.push('No common phishing or social-engineering triggers were detected locally.');
    recommendedActions.push('Remain cautious with unexpected requests for money, credentials, or urgent actions.');
  }

  return {
    toolId: 'phishing-detector',
    toolName: 'Phishing & Scam Detector',
    inputType: 'message',
    inputSummary: safeInputSummary,
    overallStatus: assessed.overallStatus,
    riskLevel: assessed.riskLevel,
    riskScore: assessed.riskScore,
    confidence: assessed.confidence,
    findings,
    recommendedActions,
    analysisLimitations: limitations,
    externalVerificationPerformed: false,
    externalVerificationStatus: 'Local heuristic analysis only (no external lookup required).',
    timestamp: new Date().toISOString(),
    rawDetails: {
      hasLinks,
      extractedUrls: urlMatches.slice(0, 5),
      linkCount: urlMatches.length,
      credentialHits,
      urgencyHits,
      financialHits,
      impersonationHits,
      lureHits,
      scoreBreakdown: assessed.scoreBreakdown,
    },
  };
}

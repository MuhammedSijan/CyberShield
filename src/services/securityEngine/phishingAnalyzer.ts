import type { SecurityAuditResult } from './types';
import { assessRisk } from './riskEngine';
import { runSecurityRules } from './core/ruleRunner';
import { analyzeUrlSafety } from './urlAnalyzer';
import { parseRawEmailContent } from './rules/phishing/emlParser';
import {
  CREDENTIAL_HARVESTING_PATTERNS,
  FINANCIAL_COERCION_PATTERNS,
  IMPERSONATION_PATTERNS,
  PHISHING_RULES_VERSION,
  PHISHING_SECURITY_RULES,
  REGIONAL_INDIA_SCAM_PATTERNS,
  SOCIAL_ENGINEERING_LURES,
  TECH_SUPPORT_PATTERNS,
  URGENCY_FEAR_PATTERNS,
  collectPatternMatches,
  detectSecurityAwarenessContext,
  type PhishingInspectionContext,
} from './rules/phishing/phishingRules';

/**
 * Evidence-based Phishing & Scam Detector (v2.1).
 * Supports plain SMS/WhatsApp/chat messages AND raw `.eml` MIME emails with HTML anchor checks,
 * awareness-vs-lure disambiguation, regional scam patterns, and embedded URL inspection.
 * Never claims SPF/DKIM/DMARC verification without mail-server cryptographic validation.
 */
export function analyzePhishingMessage(rawText: string): SecurityAuditResult {
  const limitations: string[] = [
    'Local linguistic pattern correlation, `.eml` header parsing, and embedded-URL checks execute inside browser memory.',
    'Sender email authentication (SPF, DKIM, DMARC) is NOT verified locally—even when Authentication-Results headers are present, untrusted headers can be forged.',
  ];

  const text = rawText.trim();

  if (!text) {
    return {
      toolId: 'phishing-detector',
      toolName: 'Phishing & Scam Detector',
      inputType: 'message',
      assessmentKind: 'threat',
      inputSummary: 'Empty message input',
      overallStatus: 'failed',
      riskLevel: 'Analysis failed',
      displayClassification: 'Analysis failed',
      riskScore: 0,
      confidence: 0,
      ruleEngineVersion: PHISHING_RULES_VERSION,
      checkCoverage: { completed: [], unavailable: [], notApplicable: ['SPF/DKIM/DMARC server validation'] },
      findings: [
        {
          id: 'err_empty_message',
          ruleId: 'phish.validation.empty',
          ruleVersion: PHISHING_RULES_VERSION,
          category: 'phishing',
          title: 'Empty Message Text',
          description: 'No message content was provided for analysis.',
          severity: 'info',
          source: 'deterministic',
        },
      ],
      recommendedActions: ['Paste an SMS, WhatsApp/chat text, or raw `.eml` email content to inspect.'],
      analysisLimitations: limitations,
      externalVerificationPerformed: false,
      externalVerificationStatus: 'Not applicable (empty input)',
      timestamp: new Date().toISOString(),
      errorReason: 'Empty message text',
    };
  }

  const emailMeta = parseRawEmailContent(text);
  const bodyForScan = emailMeta.bodyText;
  const normalizedNoZeroWidth = bodyForScan.replace(/(?:\u200B|\u200C|\u200D|\uFEFF)/g, '');
  const zeroWidthCount = bodyForScan.length - normalizedNoZeroWidth.length;

  const summarySource = emailMeta.subject ? `EML: ${emailMeta.subject}` : normalizedNoZeroWidth;
  const safeInputSummary = summarySource.length > 75 ? `${summarySource.substring(0, 72)}...` : summarySource;

  // Combine plain text URLs + HTML anchor hrefs
  const textUrls = normalizedNoZeroWidth.match(/https?:\/\/[^\s"'<>)]+/gi) || [];
  const htmlUrls = emailMeta.htmlLinks.map((l) => l.href);
  const extractedUrls = Array.from(new Set([...textUrls, ...htmlUrls]));
  const suspiciousUrls: Array<{ url: string; score: number; riskLevel: string; reason: string }> = [];

  for (const urlStr of extractedUrls.slice(0, 8)) {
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

  const scanTarget = `${emailMeta.subject || ''}\n${normalizedNoZeroWidth}`;
  const credentialHits = collectPatternMatches(scanTarget, CREDENTIAL_HARVESTING_PATTERNS);
  const urgencyHits = collectPatternMatches(scanTarget, URGENCY_FEAR_PATTERNS);
  const financialHits = collectPatternMatches(scanTarget, FINANCIAL_COERCION_PATTERNS);
  const impersonationHits = collectPatternMatches(scanTarget, IMPERSONATION_PATTERNS);
  const lureHits = collectPatternMatches(scanTarget, SOCIAL_ENGINEERING_LURES);
  const regionalScamHits = collectPatternMatches(scanTarget, REGIONAL_INDIA_SCAM_PATTERNS);
  const techSupportHits = collectPatternMatches(scanTarget, TECH_SUPPORT_PATTERNS);

  const isAwarenessAdvisory = detectSecurityAwarenessContext(scanTarget, suspiciousUrls.length > 0);

  const ctx: PhishingInspectionContext = {
    rawText: text,
    bodyText: normalizedNoZeroWidth,
    emailMeta,
    extractedUrls,
    suspiciousUrls,
    isAwarenessAdvisory,
    credentialHits,
    urgencyHits,
    financialHits,
    impersonationHits,
    lureHits,
    regionalScamHits,
    techSupportHits,
    zeroWidthCount,
  };

  const ruleRun = runSecurityRules(PHISHING_SECURITY_RULES, ctx);

  if (emailMeta.authHeaderClaims.length > 0) {
    limitations.push(
      `Observed Authentication-Results / Received-SPF header claim (${emailMeta.authHeaderClaims[0]}); treated as unverified text without cryptographic verification.`
    );
  }

  const completedChecks = [
    `Phishing & social-engineering rules (${ruleRun.executedRuleCount} checks)`,
    'Embedded URL structural analyzer',
  ];
  if (emailMeta.isEmlFormat) {
    completedChecks.push('Raw `.eml` MIME header & HTML link extraction');
  }

  const assessed = assessRisk({
    findings: ruleRun.findings,
    completedChecks,
    notApplicableChecks: ['Server-side SPF/DKIM/DMARC cryptographic verification'],
    externalVerification: {
      provider: 'None',
      status: 'not-applicable',
      summary: 'Message heuristic analysis ran locally without external lookup.',
    },
  });

  const recommendedActions: string[] = [];
  if (assessed.riskLevel === 'High risk' || assessed.riskLevel === 'Confirmed malicious') {
    recommendedActions.push('Do NOT click embedded links, open attachments, or reply with passwords/OTP/UPI PIN codes.');
    recommendedActions.push('Verify any claim independently via official apps or bookmarked websites—never via links inside the message.');
    recommendedActions.push('Block the sender and report the communication as phishing/scam.');
  } else if (assessed.riskLevel === 'Suspicious') {
    recommendedActions.push('Verify sender identity through an independent, trusted channel before taking action.');
    recommendedActions.push('Inspect extracted URLs in the URL Safety Analyzer prior to visiting.');
  } else {
    recommendedActions.push('No common phishing or social-engineering triggers were detected locally.');
    recommendedActions.push('Remain cautious with unexpected requests for money, OTPs, PINs, or remote access.');
  }

  return {
    toolId: 'phishing-detector',
    toolName: 'Phishing & Scam Detector',
    inputType: 'message',
    assessmentKind: 'threat',
    inputSummary: safeInputSummary,
    overallStatus: assessed.overallStatus,
    riskLevel: assessed.riskLevel,
    displayClassification: assessed.displayClassification,
    riskScore: assessed.riskScore,
    confidence: assessed.confidence,
    ruleEngineVersion: PHISHING_RULES_VERSION,
    checkCoverage: assessed.checkCoverage,
    findings: ruleRun.findings,
    recommendedActions,
    analysisLimitations: limitations,
    externalVerificationPerformed: false,
    externalVerificationStatus: 'Local heuristic & structural analysis (no external lookup)',
    timestamp: new Date().toISOString(),
    rawDetails: {
      isEmlFormat: emailMeta.isEmlFormat,
      fromDomain: emailMeta.fromDomain,
      replyToDomain: emailMeta.replyToDomain,
      attachmentCount: emailMeta.attachmentNames.length,
      hasLinks: extractedUrls.length > 0,
      extractedUrls: extractedUrls.slice(0, 8),
      linkCount: extractedUrls.length,
      credentialHits,
      urgencyHits,
      financialHits,
      impersonationHits,
      lureHits,
      regionalScamHits,
      techSupportHits,
      isAwarenessAdvisory,
      scoreBreakdown: assessed.scoreBreakdown,
    },
  };
}

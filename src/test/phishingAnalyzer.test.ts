import { describe, it, expect } from 'vitest';
import { analyzePhishingMessage } from '../services/securityEngine/phishingAnalyzer';

describe('Phishing and Message Analyzer Engine', () => {
  it('does NOT flag routine workplace messages as phishing', () => {
    const routineMessage =
      'Hi Sarah, let us review the quarterly report slides tomorrow at 10 AM in the conference room. Thanks, Alex.';
    const result = analyzePhishingMessage(routineMessage);
    expect(result.overallStatus).toBe('clean');
    expect(result.riskLevel).toBe('No obvious risk detected');
    expect(result.riskScore).toBeLessThan(20);
  });

  it('detects high-urgency credential harvesting lure', () => {
    const phishingText =
      'URGENT NOTICE: Your bank account will be suspended within 24 hours due to suspicious activity. You must verify your account password and security questions immediately to prevent closure.';
    const result = analyzePhishingMessage(phishingText);
    expect(['Suspicious', 'High risk']).toContain(result.riskLevel);
    expect(result.findings.some((f) => f.title.includes('Urgency & Coercive Pressure'))).toBe(true);
    expect(result.findings.some((f) => f.title.includes('Credential Harvesting Intent'))).toBe(true);
  });

  it('detects wire transfer / cryptocurrency payment coercion', () => {
    const wireFraud =
      'CONFIDENTIAL: Wire transfer instructions attached. Transfer $25,000 via bitcoin or Western Union immediately for confidential vendor acquisition.';
    const result = analyzePhishingMessage(wireFraud);
    expect(result.findings.some((f) => f.title.includes('Financial & Payment Coercion'))).toBe(true);
    expect(['Suspicious', 'High risk']).toContain(result.riskLevel);
  });

  it('flags lookalike / suspicious link embedded in message', () => {
    const linkPhish =
      'Dear customer, update your security profile at https://paypa1.com/verify to restore access.';
    const result = analyzePhishingMessage(linkPhish);
    expect(['Suspicious', 'High risk']).toContain(result.riskLevel);
    expect(result.findings.some((f) => f.title.includes('Suspicious Link Embedded'))).toBe(true);
  });

  it('never claims SPF/DKIM/DMARC verification when no email headers are analyzed', () => {
    const result = analyzePhishingMessage('Please verify your account at https://example.com');
    expect(
      result.analysisLimitations.some((l) => l.includes('SPF, DKIM, DMARC') && l.includes('NOT verified'))
    ).toBe(true);
  });

  it('detects Reply-To domain mismatch and deceptive HTML link href in .eml headers', () => {
    const emlContent = [
      'From: Security Alert <alert@trusted-bank.com>',
      'Reply-To: support@evil-collect.xyz',
      'Authentication-Results: spf=pass dkim=pass dmarc=pass',
      'Subject: Action Required: Verify Session',
      '',
      '<html><body><p>Confirm at <a href="https://paypa1-verify.xyz/auth">https://trusted-bank.com/login</a></p></body></html>',
    ].join('\r\n');

    const result = analyzePhishingMessage(emlContent);
    expect(result.findings.some((f) => f.ruleId === 'phish.email.reply_to_mismatch')).toBe(true);
    expect(result.findings.some((f) => f.ruleId === 'phish.email.html_href_mismatch')).toBe(true);
    expect(
      result.analysisLimitations.some((l) => l.includes('Authentication-Results') && l.includes('NOT verified'))
    ).toBe(true);
    expect(['Suspicious', 'High risk']).toContain(result.riskLevel);
  });

  it('detects Indian UPI PIN collect and KYC suspension scams', () => {
    const upiScam =
      'Dear customer, your SBI YONO KYC is suspended today. Share OTP and approve Rs 4,999 UPI PIN collect request to receive cashback refund.';
    const result = analyzePhishingMessage(upiScam);
    expect(result.findings.some((f) => f.ruleId === 'phish.regional_scam')).toBe(true);
    expect(['Suspicious', 'High risk']).toContain(result.riskLevel);
  });

  it('avoids false positive on security awareness advisory warning users not to share OTPs', () => {
    const advisory =
      'Security Tip: Bank officials will never ask for your password, OTP, or UPI PIN by phone or SMS. Never share your credentials with anyone.';
    const result = analyzePhishingMessage(advisory);
    expect(result.riskScore).toBeLessThan(35);
    expect(['No obvious risk detected', 'Low risk']).toContain(result.riskLevel);
  });
});

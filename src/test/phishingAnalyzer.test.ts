import { describe, it, expect } from 'vitest';
import { analyzePhishingMessage } from '../services/securityEngine/phishingAnalyzer';

describe('Phishing and Message Analyzer Engine', () => {
  it('does NOT flag routine workplace messages as phishing', () => {
    const routineMessage = 'Hi Sarah, let us review the quarterly report slides tomorrow at 10 AM in the conference room. Thanks, Alex.';
    const result = analyzePhishingMessage(routineMessage);
    expect(result.overallStatus).toBe('pass');
    expect(result.riskLevel).toBe('safe');
    expect(result.riskScore).toBeLessThan(20);
  });

  it('detects high-urgency credential harvesting lure', () => {
    const phishingText = 'URGENT NOTICE: Your bank account will be suspended within 24 hours due to suspicious activity. You must verify your account password and security questions immediately to prevent closure.';
    const result = analyzePhishingMessage(phishingText);
    expect(['suspicious', 'high']).toContain(result.riskLevel);
    expect(result.findings.some(f => f.title.includes('Urgency & Coercive Pressure'))).toBe(true);
    expect(result.findings.some(f => f.title.includes('Credential Harvesting Intent'))).toBe(true);
  });

  it('detects wire transfer / cryptocurrency payment coercion', () => {
    const wireFraud = 'CONFIDENTIAL: Wire transfer instructions attached. Transfer $25,000 via bitcoin or Western Union immediately for confidential vendor acquisition.';
    const result = analyzePhishingMessage(wireFraud);
    expect(result.findings.some(f => f.title.includes('Financial & Payment Coercion'))).toBe(true);
  });

  it('flags lookalike / suspicious link embedded in message', () => {
    const linkPhish = 'Dear customer, update your security profile at https://paypa1.com/verify to restore access.';
    const result = analyzePhishingMessage(linkPhish);
    expect(['suspicious', 'high']).toContain(result.riskLevel);
    expect(result.findings.some(f => f.title.includes('Suspicious Link Embedded'))).toBe(true);
  });
});

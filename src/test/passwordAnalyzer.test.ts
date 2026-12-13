import { describe, it, expect } from 'vitest';
import { analyzePasswordHealth } from '../services/securityEngine/passwordAnalyzer';

describe('Password Health Checker Engine (zxcvbn-ts + NIST/OWASP)', () => {
  it('classifies weak dictionary password cleanly without marking it malicious or leaking fragments', () => {
    const result = analyzePasswordHealth('password123');
    expect(['Very Weak', 'Weak']).toContain(result.passwordMetrics?.strengthLabel);
    expect(result.overallStatus).toBe('clean');
    expect(result.overallStatus).not.toBe('malicious');
    expect(result.assessmentKind).toBe('password-health');
    expect(result.findings.some((f) => f.title.includes('Dictionary Word'))).toBe(true);

    // Raw password and character prefixes/suffixes (like p***3) MUST NEVER appear
    expect(result.inputSummary).not.toContain('password123');
    expect(result.inputSummary).not.toContain('p***3');
    expect(result.inputSummary).toContain('11-character password evaluation');
  });

  it('caps passwords shorter than NIST 8-char floor at Very Weak', () => {
    const result = analyzePasswordHealth('Ab1!');
    expect(result.passwordMetrics?.strengthLabel).toBe('Very Weak');
    expect(result.passwordMetrics?.nistCompliantLength).toBe(false);
    expect(result.findings.some((f) => f.title.includes('Insufficient Length'))).toBe(true);
  });

  it('detects spatial keyboard walks and sequential characters via zxcvbn-ts', () => {
    const result = analyzePasswordHealth('qwerty123456!');
    expect(['Very Weak', 'Weak']).toContain(result.passwordMetrics?.strengthLabel);
    expect(result.passwordMetrics?.detectedPatterns.length).toBeGreaterThan(0);
  });

  it('does not penalize strong multi-word lowercase passphrases lacking symbols or uppercase', () => {
    const passphrase = 'correct nebula horizon lantern glacier';
    const result = analyzePasswordHealth(passphrase);
    expect(['Strong', 'Very Strong']).toContain(result.passwordMetrics?.strengthLabel);
    expect((result.passwordMetrics?.strengthScore ?? 0)).toBeGreaterThanOrEqual(66);
    expect(result.passwordMetrics?.isPassphraseCandidate).toBe(true);
    expect(JSON.stringify(result)).not.toContain(passphrase);
  });

  it('recognizes a robust random password with scenario crack-time assumptions', () => {
    const secret = 'K8#mP$92vLx!wQz7Rt';
    const result = analyzePasswordHealth(secret);
    expect(['Strong', 'Very Strong']).toContain(result.passwordMetrics?.strengthLabel);
    expect(result.passwordMetrics?.attackScenarios.length).toBe(4);
    expect(JSON.stringify(result)).not.toContain(secret);
  });
});

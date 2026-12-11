import { describe, it, expect } from 'vitest';
import { analyzePasswordHealth } from '../services/securityEngine/passwordAnalyzer';

describe('Password Health Checker Engine', () => {
  it('correctly calculates entropy and flags weak dictionary password', () => {
    const result = analyzePasswordHealth('password123');
    expect(['High risk', 'Suspicious']).toContain(result.riskLevel);
    expect(result.overallStatus).toBe('malicious');
    const dictFinding = result.findings.find(f => f.title.includes('Common Dictionary Word'));
    expect(dictFinding).toBeDefined();
    // Raw password must NEVER be exposed in clear text
    expect(result.inputSummary).not.toBe('password123');
    expect(result.inputSummary).toContain('password (p***3)');
  });

  it('detects short length (< 8 chars)', () => {
    const result = analyzePasswordHealth('Ab1!');
    expect(result.findings.some(f => f.title.includes('Insufficient Length'))).toBe(true);
  });

  it('detects sequential characters (e.g., 12345 or abcde)', () => {
    const result = analyzePasswordHealth('abcde12345!A');
    expect(result.findings.some(f => f.title.includes('Predictable Sequential Pattern'))).toBe(true);
  });

  it('recognizes a robust, high-entropy password', () => {
    const result = analyzePasswordHealth('K8#mP$92vLx!wQz7');
    expect(result.overallStatus).toBe('clean');
    expect(result.riskLevel).toBe('No obvious risk detected');
    expect(result.rawDetails?.entropyBits).toBeGreaterThan(70);
    expect(result.rawDetails?.estimatedCrackTime).toBeDefined();
  });

  it('does not send or log the raw password anywhere', () => {
    const secret = 'SuperSecretKey99!#';
    const result = analyzePasswordHealth(secret);
    expect(result.inputSummary).toBe('18-character password (S***#)');
    expect(JSON.stringify(result)).not.toContain(secret);
  });
});

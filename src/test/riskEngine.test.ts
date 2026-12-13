import { describe, it, expect } from 'vitest';
import { assessRisk, mergeExternalVerification } from '../services/securityEngine/riskEngine';
import { analyzeUrlSafety } from '../services/securityEngine/urlAnalyzer';

describe('Shared Risk Assessment Engine', () => {
  it('never dilutes a critical finding through averaging with info/low findings', () => {
    const assessed = assessRisk({
      findings: [
        { id: 'i1', title: 'Info 1', description: 'd', severity: 'info', source: 'deterministic' },
        { id: 'i2', title: 'Info 2', description: 'd', severity: 'info', source: 'deterministic' },
        { id: 'i3', title: 'Info 3', description: 'd', severity: 'info', source: 'deterministic' },
        { id: 'c1', title: 'Critical', description: 'd', severity: 'critical', source: 'deterministic' },
      ],
    });
    expect(assessed.riskScore).toBeGreaterThanOrEqual(75);
    expect(assessed.riskLevel).toBe('High risk');
  });

  it('escalates to Confirmed malicious when VirusTotal reports >= 2 malicious engines', () => {
    const base = analyzeUrlSafety('https://example.com');
    const merged = mergeExternalVerification(base, {
      provider: 'VirusTotal',
      status: 'completed',
      summary: 'VirusTotal checked 90 engines: 12 malicious, 1 suspicious.',
      maliciousCount: 12,
      suspiciousCount: 1,
      harmlessCount: 77,
      totalEngines: 90,
    });
    expect(merged.riskLevel).toBe('Confirmed malicious');
    expect(merged.overallStatus).toBe('malicious');
    expect(merged.riskScore).toBeGreaterThanOrEqual(90);
    expect(merged.externalVerificationPerformed).toBe(true);
  });

  it('never treats a failed or unavailable VirusTotal lookup as a verified clean result', () => {
    const base = analyzeUrlSafety('https://example.com');
    const merged = mergeExternalVerification(base, {
      provider: 'VirusTotal',
      status: 'unavailable',
      summary: 'VirusTotal API key not configured on server.',
    });
    expect(merged.externalVerificationPerformed).toBe(false);
    expect(merged.findings.some((f) => f.id === 'vt_no_detections')).toBe(false);
    expect(merged.analysisLimitations.some((l) => l.includes('did not complete'))).toBe(true);
  });

  it('preserves Inconclusive status when encrypted/unknown file has no findings', () => {
    const assessed = assessRisk({
      findings: [
        { id: 'enc', title: 'Encrypted PDF', description: 'Encrypted', severity: 'info', source: 'deterministic' },
      ],
      isInconclusive: true,
    });
    expect(assessed.riskLevel).toBe('Inconclusive');
    expect(assessed.overallStatus).toBe('inconclusive');
  });
});

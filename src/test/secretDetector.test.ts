import { describe, it, expect } from 'vitest';
import { analyzeSecretsInText } from '../services/securityEngine/secretDetector';

describe('API Key & Secret Detector Engine', () => {
  it('detects synthetic AWS key and database URI while strictly masking raw secrets', () => {
    const fakeAws = 'AKIAIOSFODNN7EXAMPLE';
    const fakeDbPass = 'SuperSecretDBPass99';
    const snippet = `AWS_ACCESS_KEY_ID=${fakeAws}\nDATABASE_URL=postgres://admin:${fakeDbPass}@db.internal:5432/app`;

    const result = analyzeSecretsInText(snippet);
    expect(result.riskLevel).toBe('High risk');
    expect(result.findings.length).toBeGreaterThanOrEqual(2);
    expect(result.findings[0].location).toContain('Line');

    // Raw secrets MUST NEVER appear anywhere in the returned audit object
    const serialized = JSON.stringify(result);
    expect(serialized).not.toContain(fakeAws);
    expect(serialized).not.toContain(fakeDbPass);
  });

  it('detects private key headers and recommends revocation', () => {
    const snippet = '-----BEGIN RSA PRIVATE KEY-----\nMIIEowIBAAKCAQEA...\n-----END RSA PRIVATE KEY-----';
    const result = analyzeSecretsInText(snippet);
    expect(result.findings.some((f) => f.title.includes('Private Cryptographic Key'))).toBe(true);
    expect(result.recommendedActions.some((a) => a.toLowerCase().includes('revoke'))).toBe(true);
  });

  it('ignores placeholder values in .env.example templates', () => {
    const template = `VITE_API_KEY="your_firebase_api_key"\nSECRET_KEY="placeholder"`;
    const result = analyzeSecretsInText(template);
    expect(result.findings.length).toBe(0);
    expect(result.riskLevel).toBe('No obvious risk detected');
  });
});

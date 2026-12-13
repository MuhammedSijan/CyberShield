import { describe, it, expect } from 'vitest';
import { analyzeSecretsInText } from '../services/securityEngine/secretDetector';

describe('API Key & Secret Detector Engine (v2.1)', () => {
  it('detects all 5 credentials including unquoted .env assignments while strictly masking raw secrets', () => {
    const fakeAws = ['AKIA', 'IOSFODNN7EXAMPLE'].join('');
    const fakeGoogle = ['AIzaSy', 'DummyTokenValue1234567890123456789'].join('');
    const fakeOpenAi = ['sk', 'proj', 'DummyTestOpenAiToken1234567890abcd'].join('-');
    const fakeDbPass = 'SuperSecretDBPass99';
    const fakeJwtSecret = 'my_unquoted_jwt_signing_secret_987654';

    const snippet = [
      `AWS_ACCESS_KEY_ID=${fakeAws}`,
      `GOOGLE_AI_KEY=${fakeGoogle}`,
      `OPENAI_API_KEY=${fakeOpenAi}`,
      `DATABASE_URL=postgres://admin:${fakeDbPass}@db.internal:5432/app`,
      `JWT_SECRET=${fakeJwtSecret}`,
    ].join('\n');

    const result = analyzeSecretsInText(snippet);
    expect(result.secretMetrics?.totalMatches).toBe(5);
    expect(result.displayClassification).toBe('Critical Exposure Risk');
    expect(result.secretMetrics?.validityStatus).toContain('Unverified');

    const serialized = JSON.stringify(result);
    expect(serialized).not.toContain(fakeAws);
    expect(serialized).not.toContain(fakeGoogle);
    expect(serialized).not.toContain(fakeOpenAi);
    expect(serialized).not.toContain(fakeDbPass);
    expect(serialized).not.toContain(fakeJwtSecret);
  });

  it('distinguishes public Firebase client config from private backend secrets', () => {
    const fakePublicFirebaseKey = ['AIzaSy', 'DummyPublicFirebaseWebKey123456789'].join('');
    const publicSnippet = [
      `VITE_FIREBASE_API_KEY=${fakePublicFirebaseKey}`,
      'VITE_FIREBASE_AUTH_DOMAIN=example-app.firebaseapp.com',
      'VITE_FIREBASE_PROJECT_ID=example-app',
    ].join('\n');

    const result = analyzeSecretsInText(publicSnippet);
    expect(result.displayClassification).toBe('Public Client Config Only');
    expect(result.secretMetrics?.publicConfigCount).toBe(1);
    expect(result.riskScore).toBeLessThanOrEqual(15);
  });

  it('correlates standalone AWS Access Key IDs vs full AWS key + secret pairs', () => {
    const awsKeyId = ['AKIA', 'IOSFODNN7EXAMPLE'].join('');
    const awsSecret = ['wJalrXUtnFEMI', 'K7MDENG', 'bPxRfiCYEXAMPLEKEY'].join('/');
    const idOnly = analyzeSecretsInText(`AWS_ACCESS_KEY_ID=${awsKeyId}`);
    const paired = analyzeSecretsInText(
      `AWS_ACCESS_KEY_ID=${awsKeyId}\nAWS_SECRET_ACCESS_KEY=${awsSecret}`
    );

    expect(idOnly.findings[0].severity).toBe('medium');
    expect(paired.secretMetrics?.pairedCredentialsCount).toBeGreaterThanOrEqual(1);
    expect(paired.findings.some((f) => f.severity === 'critical')).toBe(true);
  });

  it('suppresses duplicate repeated secret values from artificially inflating risk', () => {
    const single = analyzeSecretsInText('JWT_SECRET=unquoted_signing_secret_alpha');
    const repeated = analyzeSecretsInText(
      Array(5).fill('JWT_SECRET=unquoted_signing_secret_alpha').join('\n')
    );

    expect(repeated.secretMetrics?.uniqueSecretValues).toBe(1);
    expect(repeated.riskScore).toBe(single.riskScore);
  });

  it('detects private key headers and ignores .env.example placeholders', () => {
    const pemBegin = ['-----BEGIN', 'RSA PRIVATE KEY-----'].join(' ');
    const pemEnd = ['-----END', 'RSA PRIVATE KEY-----'].join(' ');
    const priv = analyzeSecretsInText(
      `${pemBegin}\nMIIEowIBAAKCAQEA...\n${pemEnd}`
    );
    expect(priv.findings.some((f) => f.title.includes('Private Cryptographic Key'))).toBe(true);
    expect(priv.recommendedActions.some((a) => a.toLowerCase().includes('revoke'))).toBe(true);

    const template = `VITE_API_KEY="your_firebase_api_key"\nSECRET_KEY="placeholder"\nDB_PASS=\${DB_PASSWORD}`;
    const clean = analyzeSecretsInText(template);
    expect(clean.findings.length).toBe(0);
    expect(clean.displayClassification).toBe('No Exposed Secrets Detected');
  });
});

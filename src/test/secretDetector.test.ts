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

  it('classifies Firebase client config + reCAPTCHA site keys cleanly without moderate false positives', () => {
    const publicFirebaseKey = ['AIzaSy', 'DemoFirebaseClientPublic1234567890'].join('');
    const publicRecaptchaSiteKey = ['6LeIxAcT', 'AAAAAJcZVRqyHh71UMIEGNQ_MXjiZKhI'].join('');
    const clientEnv = [
      `VITE_FIREBASE_API_KEY=${publicFirebaseKey}`,
      'VITE_FIREBASE_AUTH_DOMAIN=cybershield-io.firebaseapp.com',
      'VITE_FIREBASE_PROJECT_ID=cybershield-io',
      'VITE_FIREBASE_STORAGE_BUCKET=cybershield-io.firebasestorage.app',
      'VITE_FIREBASE_MESSAGING_SENDER_ID=1044779465470',
      'VITE_FIREBASE_APP_ID=1:1044779465470:web:095f5f201df54b4acb03af',
      `VITE_RECAPTCHA_SITE_KEY=${publicRecaptchaSiteKey}`,
    ].join('\n');

    const res = analyzeSecretsInText(clientEnv);
    expect(res.displayClassification).toBe('Public Client Config Only');
    expect(res.riskScore).toBeLessThanOrEqual(8);
    expect(res.secretMetrics?.publicConfigCount).toBe(1);

    const leakedServerInVite = analyzeSecretsInText(
      `VITE_GEMINI_API_KEY=${publicFirebaseKey}\nRECAPTCHA_SECRET_KEY=6LeSecretBackendTokenValue9999999999`
    );
    expect(leakedServerInVite.displayClassification).not.toBe('Public Client Config Only');
    expect(leakedServerInVite.riskScore).toBeGreaterThanOrEqual(40);
  });
});

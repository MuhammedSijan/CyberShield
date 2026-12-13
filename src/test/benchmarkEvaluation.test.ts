import { describe, it, expect } from 'vitest';
import { analyzeUrlSafety } from '../services/securityEngine/urlAnalyzer';
import { analyzePhishingMessage } from '../services/securityEngine/phishingAnalyzer';
import { analyzeSecretsInText } from '../services/securityEngine/secretDetector';
import { analyzePasswordHealth } from '../services/securityEngine/passwordAnalyzer';

interface ConfusionMetrics {
  tp: number;
  fp: number;
  tn: number;
  fn: number;
  precision: number;
  recall: number;
  fpr: number;
  fnr: number;
  f1: number;
}

function evaluateBinary(
  samples: Array<{ expectedPositive: boolean; actualPositive: boolean }>
): ConfusionMetrics {
  let tp = 0;
  let fp = 0;
  let tn = 0;
  let fn = 0;

  for (const s of samples) {
    if (s.expectedPositive && s.actualPositive) tp += 1;
    else if (!s.expectedPositive && s.actualPositive) fp += 1;
    else if (!s.expectedPositive && !s.actualPositive) tn += 1;
    else fn += 1;
  }

  const precision = tp + fp > 0 ? tp / (tp + fp) : 1;
  const recall = tp + fn > 0 ? tp / (tp + fn) : 1;
  const fpr = fp + tn > 0 ? fp / (fp + tn) : 0;
  const fnr = fn + tp > 0 ? fn / (fn + tp) : 0;
  const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;

  return {
    tp,
    fp,
    tn,
    fn,
    precision: Number(precision.toFixed(3)),
    recall: Number(recall.toFixed(3)),
    fpr: Number(fpr.toFixed(3)),
    fnr: Number(fnr.toFixed(3)),
    f1: Number(f1.toFixed(3)),
  };
}

describe('CyberShield Engine Benchmark Evaluation Suite', () => {
  it('achieves strong precision and recall across curated URL safety dataset', () => {
    const dataset: Array<{ input: string; expectedRisky: boolean }> = [
      // Benign URLs (6)
      { input: 'https://learn.microsoft.com/en-us/azure/', expectedRisky: false },
      { input: 'https://www.google.com/search?q=cybersecurity', expectedRisky: false },
      { input: 'https://portal.services.bbc.co.uk/account', expectedRisky: false },
      { input: 'https://github.com/MuhammedSijan/CyberShield', expectedRisky: false },
      { input: 'https://docs.python.org/3/library/urllib.parse.html', expectedRisky: false },
      { input: 'https://owasp.org/www-project-top-ten/', expectedRisky: false },
      // Suspicious / Phishing / High-Risk URLs (6)
      { input: 'https://paypal.com.account-update.xyz/login', expectedRisky: true },
      { input: 'https://paypa1.com/signin', expectedRisky: true },
      { input: 'https://admin:supersecret@mybank.com/transfer', expectedRisky: true },
      { input: 'https://g\u043Eogle.com/login', expectedRisky: true },
      { input: 'http://185.220.101.5/login', expectedRisky: true },
      { input: 'https://example.org/auth?redirect=http://evil-site.tld/login', expectedRisky: true },
    ];

    const outcomes = dataset.map((item) => {
      const res = analyzeUrlSafety(item.input);
      const actualRisky = res.riskLevel === 'Suspicious' || res.riskLevel === 'High risk' || res.riskLevel === 'Confirmed malicious';
      return { expectedPositive: item.expectedRisky, actualPositive: actualRisky };
    });

    const metrics = evaluateBinary(outcomes);
    console.info('[BENCHMARK URL]', JSON.stringify(metrics));
    expect(metrics.precision).toBeGreaterThanOrEqual(0.85);
    expect(metrics.recall).toBeGreaterThanOrEqual(0.85);
    expect(metrics.fpr).toBeLessThanOrEqual(0.15);
  });

  it('achieves high accuracy on curated phishing vs benign/awareness messages', () => {
    const dataset: Array<{ input: string; expectedPhishing: boolean }> = [
      // Benign & Awareness (6)
      { input: 'Hi team, agenda slides for Friday sprint review are uploaded in SharePoint.', expectedPhishing: false },
      { input: 'Your Amazon order #402-1182941 has shipped. Check order status inside your Amazon app.', expectedPhishing: false },
      { input: 'Security Tip: Bank officials will never ask for your password, OTP, or UPI PIN by phone or SMS. Never share OTP.', expectedPhishing: false },
      { input: 'Reminder: quarterly cybersecurity awareness webinar starts at 3:00 PM UTC.', expectedPhishing: false },
      { input: 'Hello, can you confirm your attendance for tomorrow morning engineering standup?', expectedPhishing: false },
      { input: 'Do not share your password or PIN with anyone claiming to be tech support.', expectedPhishing: false },
      // Phishing / Scams (6)
      { input: 'URGENT NOTICE: Your bank account will be suspended within 24 hours. Verify your password immediately at https://paypa1.com/verify', expectedPhishing: true },
      { input: 'Dear customer, your SBI YONO KYC is suspended today. Share OTP and enter UPI PIN to receive Rs 4999 cashback refund.', expectedPhishing: true },
      { input: 'Electricity power meter bill overdue. Connection disconnected tonight 9 PM—call support urgently.', expectedPhishing: true },
      { input: 'TRAI digital arrest warrant issued for illegal parcel. Transfer settlement immediately via wire transfer.', expectedPhishing: true },
      { input: 'Download AnyDesk and share code now to claim your blocked bank refund.', expectedPhishing: true },
      {
        input: 'From: Security <alert@trustedbank.com>\r\nReply-To: harvest@evil-domain.xyz\r\n\r\n<a href="https://paypa1.com/login">https://trustedbank.com</a> Verify your account immediately.',
        expectedPhishing: true,
      },
    ];

    const outcomes = dataset.map((item) => {
      const res = analyzePhishingMessage(item.input);
      const actualPhishing =
        res.riskLevel === 'Suspicious' || res.riskLevel === 'High risk' || res.riskLevel === 'Confirmed malicious';
      return { expectedPositive: item.expectedPhishing, actualPositive: actualPhishing };
    });

    const metrics = evaluateBinary(outcomes);
    console.info('[BENCHMARK PHISHING]', JSON.stringify(metrics));
    expect(metrics.precision).toBeGreaterThanOrEqual(0.85);
    expect(metrics.recall).toBeGreaterThanOrEqual(0.85);
    expect(metrics.fpr).toBeLessThanOrEqual(0.15);
  });

  it('distinguishes real secret exposures from placeholders & public client config cleanly', () => {
    const dataset: Array<{ input: string; expectedExposed: boolean }> = [
      // Clean / Placeholder / Public Client Config (5)
      { input: 'STRIPE_KEY=your_stripe_secret_key_here\nPORT=3000', expectedExposed: false },
      { input: 'API_KEY=changeme\nDB_URL=postgres://localhost:5432/app_dev', expectedExposed: false },
      { input: `const firebaseConfig = { apiKey: "${['AIzaSy', 'ExampleFakePlaceholder0000000000'].join('')}", projectId: "demo-app" };`, expectedExposed: false },
      { input: 'NODE_ENV=production\nLOG_LEVEL=info', expectedExposed: false },
      { input: 'OPENAI_API_KEY=${OPENAI_API_KEY}', expectedExposed: false },
      // Exposed Credentials (5 — synthetic fixtures constructed to avoid static secret scanner false positives)
      { input: `STRIPE_SECRET=${['sk', 'live', '51SyntheticFixture000000000000000000'].join('_')}`, expectedExposed: true },
      { input: `GITHUB_TOKEN=${['ghp', '0000000000syntheticFixtureTestToken0000'].join('_')}`, expectedExposed: true },
      { input: `AWS_ACCESS_KEY_ID=${['AKIA', 'SYNTHETICTEST001'].join('')}\nAWS_SECRET_ACCESS_KEY=${['wJalrXUtnFEMI', 'K7MDENG', 'bPxRfiCYFixtureKey'].join('/')}`, expectedExposed: true },
      { input: 'DATABASE_URL=postgres://admin:Str0ngProdPass99@db.internal:5432/prod', expectedExposed: true },
      { input: `${['-----BEGIN', 'RSA PRIVATE KEY-----'].join(' ')}\nMIIEpAIBAAKCAQEA1234567890\n${['-----END', 'RSA PRIVATE KEY-----'].join(' ')}`, expectedExposed: true },
    ];

    const outcomes = dataset.map((item) => {
      const res = analyzeSecretsInText(item.input);
      const actualExposed = res.findings.some((f) => f.severity === 'high' || f.severity === 'critical' || f.severity === 'medium');
      return { expectedPositive: item.expectedExposed, actualPositive: actualExposed };
    });

    const metrics = evaluateBinary(outcomes);
    console.info('[BENCHMARK SECRETS]', JSON.stringify(metrics));
    expect(metrics.precision).toBeGreaterThanOrEqual(0.85);
    expect(metrics.recall).toBeGreaterThanOrEqual(0.85);
  });

  it('separates weak/guessable passwords from NIST-aligned strong passphrases without false penalties', () => {
    const dataset: Array<{ pw: string; expectedStrong: boolean }> = [
      { pw: 'password123', expectedStrong: false },
      { pw: 'P@ssw0rd!', expectedStrong: false },
      { pw: 'qwerty2026', expectedStrong: false },
      { pw: '1234567890', expectedStrong: false },
      { pw: 'correct-horse-battery-staple-signal-2026', expectedStrong: true },
      { pw: 'quantum cobalt orbital harbor telescope', expectedStrong: true },
      { pw: 'k9#P!v2@mL8$qZ4&rT7*xN1%', expectedStrong: true },
      { pw: 'brisk-granite-nebula-compass-anchor', expectedStrong: true },
    ];

    const outcomes = dataset.map((item) => {
      const res = analyzePasswordHealth(item.pw);
      const actualStrong = (res.passwordMetrics?.zxcvbnScore ?? 0) >= 3;
      return { expectedPositive: item.expectedStrong, actualPositive: actualStrong };
    });

    const metrics = evaluateBinary(outcomes);
    console.info('[BENCHMARK PASSWORDS]', JSON.stringify(metrics));
    expect(metrics.precision).toBe(1);
    expect(metrics.recall).toBe(1);
  });
});

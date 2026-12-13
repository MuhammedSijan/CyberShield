import { describe, it, expect } from 'vitest';
import { analyzeQrSafety, categorizeQrPayload } from '../services/securityEngine/qrScanner';

describe('QR Code Safety Checker Engine', () => {
  it('categorizes URL, Wi-Fi, Crypto, and Plain Text payloads', () => {
    expect(categorizeQrPayload('https://example.com').payloadType).toBe('url');
    expect(categorizeQrPayload('WIFI:S:OfficeNet;T:WPA;P:Pass123;;').payloadType).toBe('wifi');
    expect(categorizeQrPayload('ethereum:0x71C7656EC7ab88b098defB751B7401B5f6d8976F').payloadType).toBe('crypto');
    expect(categorizeQrPayload('Hello Conference 2026').payloadType).toBe('text');
  });

  it('routes URL QR payloads through the URL safety analyzer', () => {
    const result = analyzeQrSafety('https://paypal.com.attacker-login.xyz/auth');
    expect(result.toolId).toBe('qr-scanner');
    expect(['Suspicious', 'High risk']).toContain(result.riskLevel);
    expect(result.findings.some((f) => f.title.includes('Deceptive Subdomain'))).toBe(true);
  });

  it('inspects UPI payment URIs safely and flags deceptive cashback transaction notes', () => {
    const upi =
      'upi://pay?pa=scammer@okaxis&pn=RewardCenter&am=4999&cu=INR&tn=Cashback%20reward%20waiting%20enter%20PIN%20to%20receive';
    expect(categorizeQrPayload(upi).payloadType).toBe('upi');
    const result = analyzeQrSafety(upi);
    expect(result.findings.some((f) => f.ruleId === 'qr.upi.payment_request')).toBe(true);
    expect(result.findings.some((f) => f.ruleId === 'qr.upi.suspicious_note')).toBe(true);
    expect(['Suspicious', 'High risk']).toContain(result.riskLevel);
  });

  it('categorizes SMS, email, tel, vCard, and Android intent deep-link payloads without leaking Wi-Fi passwords', () => {
    expect(categorizeQrPayload('smsto:+15550100:VERIFY NOW').payloadType).toBe('sms');
    expect(categorizeQrPayload('mailto:support@example.com?subject=Help').payloadType).toBe('email');
    expect(categorizeQrPayload('tel:+18005550199').payloadType).toBe('tel');
    expect(categorizeQrPayload('BEGIN:VCARD\nFN:Alice\nURL:https://paypa1.com/login\nEND:VCARD').payloadType).toBe('vcard');
    expect(categorizeQrPayload('intent://open#Intent;scheme=app;end').payloadType).toBe('deep-link');

    const wifiResult = analyzeQrSafety('WIFI:S:OfficeGuest;T:WPA;P:SuperSecretWifiKey;;');
    expect(wifiResult.inputSummary).not.toContain('SuperSecretWifiKey');
    expect(JSON.stringify(wifiResult.findings)).not.toContain('SuperSecretWifiKey');

    const vcardResult = analyzeQrSafety('BEGIN:VCARD\nFN:Support\nURL:https://paypa1.com/auth\nEND:VCARD');
    expect(['Suspicious', 'High risk']).toContain(vcardResult.riskLevel);

    const unknownResult = analyzeQrSafety('');
    expect(unknownResult.overallStatus).toBe('failed');
    expect(unknownResult.riskLevel).toBe('Analysis failed');
  });
});

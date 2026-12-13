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
});

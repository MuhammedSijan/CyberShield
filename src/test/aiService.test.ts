import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockInvoke = vi.hoisted(() => vi.fn());
const mockHttpsCallable = vi.hoisted(() => vi.fn(() => mockInvoke));

vi.mock('firebase/functions', () => ({
  getFunctions: vi.fn(() => ({})),
  connectFunctionsEmulator: vi.fn(),
  httpsCallable: mockHttpsCallable,
}));

vi.mock('../firebase/firebase', () => ({
  functions: {},
  auth: {},
  db: {},
  isFirebaseConfigured: false,
  appCheckInitialized: false,
}));

import {
  aiService,
  callWithBoundedRetry,
  isRetryableCallableError,
} from '../services/ai/aiService';
import type { ScanRecord } from '../firebase/scanService';

describe('AI Service Resilience, Error Classification & Branding Sanitization', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('classifies transient vs permanent Firebase callable errors properly', () => {
    expect(isRetryableCallableError({ code: 'functions/unavailable' })).toBe(true);
    expect(isRetryableCallableError({ code: 'functions/deadline-exceeded' })).toBe(true);
    expect(isRetryableCallableError({ code: 'functions/resource-exhausted' })).toBe(true);
    expect(isRetryableCallableError({ code: 'functions/unauthenticated' })).toBe(false);
    expect(isRetryableCallableError({ code: 'functions/permission-denied' })).toBe(false);
    expect(isRetryableCallableError({ code: 'functions/invalid-argument' })).toBe(false);
    expect(isRetryableCallableError({ code: 'functions/not-found' })).toBe(false);
  });

  it('retries transient failures cleanly and recovers on subsequent success', async () => {
    const fn = vi
      .fn()
      .mockRejectedValueOnce({ code: 'functions/unavailable', message: 'Temporary outage' })
      .mockResolvedValueOnce({ data: { ok: true } });

    const res = await callWithBoundedRetry(fn, { test: 1 }, 2, 0);
    expect(res.data).toEqual({ ok: true });
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it('never retries permanent configuration/permission errors', async () => {
    const fn = vi
      .fn()
      .mockRejectedValue({ code: 'functions/permission-denied', message: 'Denied' });

    await expect(callWithBoundedRetry(fn, { test: 1 }, 2, 0)).rejects.toMatchObject({
      code: 'functions/permission-denied',
    });
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('returns live ShieldAI response when backend callable succeeds', async () => {
    mockInvoke.mockResolvedValueOnce({
      data: {
        available: true,
        source: 'gemini',
        answer: 'Check the registered domain carefully before clicking any link.',
        indicators: ['Lookalike domain'],
        recommendations: ['Type known URLs directly.'],
        immediateActions: [],
      },
    });

    const res = await aiService.askSecurityAssistant(
      'How do I spot phishing links before clicking?',
      [],
      null,
      { totalScans: 0, highRiskCount: 0, suspiciousCount: 0 }
    );

    expect(res.available).toBe(true);
    expect(res.answer).toContain('registered domain');
  });

  it('returns CyberShield-branded unavailable guidance without provider names during backend outage', async () => {
    mockInvoke.mockRejectedValueOnce({ code: 'functions/not-found', message: 'Not deployed' });
    const res = await aiService.askSecurityAssistant(
      'How do I spot phishing links before clicking?',
      [],
      null,
      { totalScans: 0, highRiskCount: 0, suspiciousCount: 0 }
    );

    expect(res.available).toBe(false);
    expect(res.source).toBe('fallback');
    expect(res.answer).toContain('ShieldAI is temporarily unavailable. Please try again shortly.');
    expect(res.answer).toContain("CyberShield's security analysis tools remain operational.");
    expect(res.answer.toLowerCase()).not.toContain('gemini');
    expect(res.indicators.join(' ').toLowerCase()).not.toContain('gemini');
  });

  it('preserves attached deterministic scan summary when ShieldAI backend is unavailable', async () => {
    mockInvoke.mockRejectedValueOnce({ code: 'functions/not-found', message: 'Not deployed' });
    const scan: ScanRecord = {
      id: 'scan-1',
      toolId: 'url-analyzer',
      toolName: 'URL Safety Analyzer',
      inputType: 'url',
      inputSummary: 'http://login-verify.example.xyz',
      overallStatus: 'suspicious',
      riskLevel: 'High risk',
      riskScore: 82,
      confidence: 90,
      findings: [
        {
          id: 'f1',
          title: 'Insecure HTTP Transport',
          description: 'URL uses unencrypted HTTP.',
          severity: 'high',
          source: 'deterministic',
        },
      ],
      recommendedActions: ['Do not enter credentials on unencrypted pages.'],
      analysisLimitations: [],
      externalVerificationPerformed: false,
      externalVerificationStatus: 'Unavailable',
      timestamp: new Date().toISOString(),
    };

    const res = await aiService.askSecurityAssistant(
      'Why was this flagged?',
      [],
      scan,
      { totalScans: 1, highRiskCount: 1, suspiciousCount: 0 }
    );

    expect(res.available).toBe(false);
    expect(res.answer).toContain('High risk (82/100)');
    expect(res.answer).toContain('Insecure HTTP Transport');
    expect(res.answer.toLowerCase()).not.toContain('gemini');
  });

  it('delivers curated Local Guidance when offline for matching cybersecurity topics without spoofing live AI', async () => {
    mockInvoke.mockRejectedValueOnce({ code: 'functions/unavailable', message: 'Offline' });
    const res = await aiService.askSecurityAssistant(
      'Why does HTTPS not guarantee a site is safe?',
      [],
      null,
      { totalScans: 0, highRiskCount: 0, suspiciousCount: 0 }
    );

    expect(res.available).toBe(false);
    expect(res.source).toBe('fallback');
    expect(res.answer).toContain('Local Guidance');
    expect(res.answer).toContain('TLS encrypts traffic in transit');
    expect(res.answer).toContain('ShieldAI is temporarily unavailable. Please try again shortly.');
    expect(res.answer.toLowerCase()).not.toContain('gemini');
  });
});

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
import {
  buildLocalAssistantResponse,
  buildModuleFallbackExplanation,
} from '../services/ai/localGuidanceEngine';
import type { SecurityToolId } from '../services/securityEngine/types';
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

  it('anonymizes file metadata and skips Cloud Function call when SHA-256 is missing or invalid', async () => {
    const baseAudit = {
      toolId: 'file-analyzer' as const,
      toolName: 'File Safety Analyzer',
      inputType: 'file' as const,
      inputSummary: 'confidential-payroll.pdf',
      overallStatus: 'clean' as const,
      riskLevel: 'No obvious risk detected' as const,
      riskScore: 0,
      confidence: 80,
      findings: [],
      recommendedActions: [],
      analysisLimitations: [],
      externalVerificationPerformed: false,
      externalVerificationStatus: 'Pending',
      timestamp: new Date().toISOString(),
    };

    const skipped = await aiService.enrichFileAudit(
      {
        name: 'confidential-payroll.pdf',
        extension: 'pdf',
        mimeType: 'application/pdf',
        size: 1024,
        hash: '',
      },
      baseAudit
    );
    expect(mockInvoke).not.toHaveBeenCalled();
    expect(skipped.audit.externalVerificationStatus).toContain('skipped');

    mockInvoke.mockResolvedValueOnce({
      data: {
        vtResult: {
          success: true,
          status: 'clean',
          summary: '0 engines flagged this hash.',
          maliciousCount: 0,
          suspiciousCount: 0,
          harmlessCount: 60,
          undetectedCount: 0,
          totalEngines: 60,
        },
        aiExplanation: {
          available: true,
          summary: 'Clean hash',
          explanation: 'No malicious matches.',
          recommendations: [],
          immediateActions: [],
          source: 'gemini',
          timestamp: new Date().toISOString(),
        },
      },
    });

    const validHash = 'a'.repeat(64);
    await aiService.enrichFileAudit(
      {
        name: 'my-secret-tax-return.pdf',
        extension: 'pdf',
        mimeType: 'application/pdf',
        size: 2048,
        hash: validHash,
      },
      baseAudit
    );

    expect(mockInvoke).toHaveBeenCalledTimes(1);
    const payloadSent = mockInvoke.mock.calls[0]?.[0] as { name: string; hash: string };
    expect(payloadSent.name).toBe('artifact.pdf');
    expect(payloadSent.name).not.toContain('tax-return');
    expect(payloadSent.hash).toBe(validHash);
  });

  it('keeps submitIfNotFound=false by default and supports domainOnly lookup in enrichUrlAudit', async () => {
    mockInvoke.mockResolvedValueOnce({
      data: {
        vtResult: {
          success: false,
          status: 'not-found',
          summary: 'No prior VirusTotal report exists for this URL. Not automatically submitted to protect URL privacy.',
          maliciousCount: 0,
          suspiciousCount: 0,
          harmlessCount: 0,
          undetectedCount: 0,
          totalEngines: 0,
        },
        aiExplanation: {
          available: true,
          summary: 'Lookup completed',
          explanation: 'Host-only check complete.',
          recommendations: [],
          immediateActions: [],
          source: 'gemini',
          timestamp: new Date().toISOString(),
        },
      },
    });

    const baseAudit = {
      toolId: 'url-analyzer' as const,
      toolName: 'URL Safety Analyzer',
      inputType: 'url' as const,
      inputSummary: 'https://portal.example.org/reset?token=secret999#frag',
      overallStatus: 'clean' as const,
      riskLevel: 'No obvious risk detected' as const,
      riskScore: 0,
      confidence: 80,
      findings: [],
      recommendedActions: [],
      analysisLimitations: [],
      externalVerificationPerformed: false,
      externalVerificationStatus: 'Pending',
      timestamp: new Date().toISOString(),
    };

    const res = await aiService.enrichUrlAudit(
      'https://alice:pw@portal.example.org/reset?token=secret999#frag',
      baseAudit,
      { domainOnly: true }
    );

    const payload = mockInvoke.mock.calls[0]?.[0] as { url: string; submitIfNotFound: boolean };
    expect(payload.url).toBe('https://portal.example.org/');
    expect(payload.submitIfNotFound).toBe(false);
    expect(res.audit.externalVerificationStatus).toContain('Host/domain lookup only');
  });

  it('redacts emails, phones, and OTP codes before sending phishing excerpts to Cloud Functions', async () => {
    mockInvoke.mockResolvedValueOnce({
      data: {
        aiExplanation: {
          available: true,
          summary: 'Phishing cues detected.',
          explanation: 'Urgency and credential lure detected.',
          recommendations: [],
          immediateActions: [],
          source: 'gemini',
          timestamp: new Date().toISOString(),
        },
      },
    });

    await aiService.explainPhishingAudit(
      'Hi jane@example.com, call +1-555-234-5678 and verify OTP 994411 at https://evil.tld/auth?token=tok123',
      {
        toolId: 'phishing-detector' as const,
        toolName: 'Phishing & Scam Detector',
        inputType: 'message' as const,
        inputSummary: 'msg',
        overallStatus: 'suspicious',
        riskLevel: 'Suspicious',
        riskScore: 60,
        confidence: 80,
        findings: [],
        recommendedActions: [],
        analysisLimitations: [],
        externalVerificationPerformed: false,
        externalVerificationStatus: 'Local',
        timestamp: new Date().toISOString(),
      }
    );

    const payload = mockInvoke.mock.calls[0]?.[0] as { text: string };
    expect(payload.text).not.toContain('jane@example.com');
    expect(payload.text).not.toContain('994411');
    expect(payload.text).not.toContain('tok123');
    expect(payload.text).toContain('[REDACTED_EMAIL]');
    expect(payload.text).toContain('[REDACTED_CODE]');
  });

  it('produces tailored Local Security Guidance across every tool module without faking AI', () => {
    const tools: Array<{ toolId: SecurityToolId; expectedSnippet: string }> = [
      { toolId: 'url-analyzer', expectedSnippet: 'URL Safety Analyzer' },
      { toolId: 'phishing-detector', expectedSnippet: 'Phishing & Scam Detector' },
      { toolId: 'qr-scanner', expectedSnippet: 'QR Code Safety Checker' },
      { toolId: 'file-analyzer', expectedSnippet: 'NEVER guarantees a file is malware-free' },
      { toolId: 'password-checker', expectedSnippet: 'browser memory' },
      { toolId: 'password-generator', expectedSnippet: 'crypto.getRandomValues()' },
      { toolId: 'secret-detector', expectedSnippet: 'API Key & Secret Detector' },
    ];

    for (const item of tools) {
      const fb = buildModuleFallbackExplanation({
        toolId: item.toolId,
        toolName: item.toolId,
        inputType: 'url',
        inputSummary: 'sample',
        overallStatus: 'clean',
        riskLevel: 'No obvious risk detected',
        riskScore: 0,
        confidence: 90,
        findings: [],
        recommendedActions: ['Verify independently.'],
        analysisLimitations: [],
        externalVerificationPerformed: false,
        externalVerificationStatus: 'Local',
        timestamp: new Date().toISOString(),
        rawDetails: {},
      });
      expect(fb.source).toBe('fallback');
      expect(fb.available).toBe(false);
      expect(fb.summary).toContain('Local Security Guidance');
      expect(fb.explanation).toContain(item.expectedSnippet);
      expect(fb.explanation.toLowerCase()).not.toContain('gemini');
    }

    const reportAssistant = buildLocalAssistantResponse('Summarize my security report telemetry', null, {
      totalScans: 4,
      highRiskCount: 1,
      suspiciousCount: 2,
    });
    expect(reportAssistant.answer).toContain('Local Security Guidance');
    expect(reportAssistant.answer).toContain('4');

    const mfaGuidance = buildLocalAssistantResponse('How does FIDO2 MFA protect me against phishing?', null, {
      totalScans: 0,
      highRiskCount: 0,
      suspiciousCount: 0,
    });
    expect(mfaGuidance.available).toBe(false);
    expect(mfaGuidance.answer).toContain('FIDO2');
    expect(mfaGuidance.answer.toLowerCase()).not.toContain('gemini');

    const unknownQuestionGuidance = buildLocalAssistantResponse(
      'Explain zero-trust lateral segmentation principles',
      null,
      { totalScans: 0, highRiskCount: 0, suspiciousCount: 0 },
      { category: 'not-deployed', userNotice: 'Live AI cloud endpoints are not deployed on this Firebase project; displaying Local Security Guidance.' }
    );
    expect(unknownQuestionGuidance.available).toBe(false);
    expect(unknownQuestionGuidance.answer).toContain('Explain zero-trust lateral segmentation principles');
    expect(unknownQuestionGuidance.answer.toLowerCase()).not.toContain('gemini');
  });
});

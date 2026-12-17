import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { checkPasswordPwnedKAnonymity } from '../services/securityEngine/pwnedPasswords';
import { mergeProviderSignals } from '../services/securityEngine/riskEngine';
import { analyzePhishingMessage } from '../services/securityEngine/phishingAnalyzer';
import { SecurityResultCard } from '../components/common/SecurityResultCard';
import type { SecurityAuditResult } from '../services/securityEngine/types';
import type { NormalizedThreatSignal } from '../services/ai/aiTypes';
import { getAllProviderStatuses } from '../../functions/src/providers/registry';
import { checkAbuseIpDb, checkGoogleSafeBrowsing } from '../../functions/src/providers/adapters';
import { clearProviderCache } from '../../functions/src/providers/cache';

vi.mock('../context/SecurityContext', () => ({
  useSecurity: () => ({
    openAiWithScan: vi.fn(),
  }),
}));

vi.mock('../hooks/useToast', () => ({
  useToast: () => ({ showToast: vi.fn() }),
}));

describe('Multi-Provider Intelligence, k-Anonymity Breach Check & Unified Verdicts', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('queries Pwned Passwords v3 strictly via 5-char SHA-1 prefix with Add-Padding and ignores :0 padding entries', async () => {
    // SHA-1("password") = 5BAA61E4C9B93F3F0682250B6CF8331B7EE68FD8
    // prefix = "5BAA6", suffix = "1E4C9B93F3F0682250B6CF8331B7EE68FD8"
    const mockFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      expect(url).toBe('https://api.pwnedpasswords.com/range/5BAA6');
      expect(init?.headers).toMatchObject({ 'Add-Padding': 'true' });

      return new Response(
        [
          '00000000000000000000000000000000000:0',
          '1E4C9B93F3F0682250B6CF8331B7EE68FD8:10482311',
          'FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF:0',
        ].join('\n'),
        { status: 200 }
      );
    }) as unknown as typeof fetch;

    const breached = await checkPasswordPwnedKAnonymity('password', mockFetch);
    expect(breached.status).toBe('breached');
    expect(breached.sha1Prefix).toBe('5BAA6');
    expect(breached.breachCount).toBe(10482311);

    const mockCleanFetch = vi.fn(async () => {
      return new Response('AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA:0\n', { status: 200 });
    }) as unknown as typeof fetch;

    const notFound = await checkPasswordPwnedKAnonymity('password', mockCleanFetch);
    expect(notFound.status).toBe('not_found');
    expect(notFound.breachCount).toBe(0);

    const mockErrorFetch = vi.fn(async () => new Response('Rate limited', { status: 429 })) as unknown as typeof fetch;
    const unavail = await checkPasswordPwnedKAnonymity('password', mockErrorFetch);
    expect(unavail.status).toBe('unavailable');
  });

  it('normalizes multi-provider signals, suppresses abuse.ch double-counting, tracks unavailable keys, and detects conflicts', () => {
    const baseAudit: SecurityAuditResult = {
      toolId: 'url-analyzer',
      toolName: 'URL Safety Analyzer',
      inputType: 'url',
      inputSummary: 'https://suspect-portal.example/login',
      overallStatus: 'clean',
      riskLevel: 'No obvious risk detected',
      riskScore: 10,
      confidence: 80,
      findings: [],
      recommendedActions: [],
      analysisLimitations: [],
      externalVerificationPerformed: false,
      timestamp: new Date().toISOString(),
    };

    const signals: NormalizedThreatSignal[] = [
      {
        evidenceId: 'sig-virustotal-url',
        providerId: 'virustotal',
        providerName: 'VirusTotal v3',
        category: 'url',
        status: 'no_known_threat',
        providerState: 'available',
        summary: '0 engines flagged.',
        limitations: [],
        timestamp: new Date().toISOString(),
      },
      {
        evidenceId: 'sig-urlhaus-url',
        providerId: 'urlhaus',
        providerName: 'abuse.ch URLhaus',
        category: 'url',
        status: 'known_malicious',
        providerState: 'available',
        summary: 'Matched malware payload.',
        observedValue: 'https://suspect-portal.example/login',
        limitations: [],
        timestamp: new Date().toISOString(),
      },
      {
        evidenceId: 'sig-threatfox-url',
        providerId: 'threatfox',
        providerName: 'abuse.ch ThreatFox',
        category: 'url',
        status: 'known_malicious',
        providerState: 'available',
        summary: 'Matched malware IOC.',
        observedValue: 'https://suspect-portal.example/login',
        limitations: [],
        timestamp: new Date().toISOString(),
      },
      {
        evidenceId: 'sig-gsb-url',
        providerId: 'google_safe_browsing',
        providerName: 'Google Safe Browsing v4',
        category: 'url',
        status: 'not_configured',
        providerState: 'not_configured',
        summary: 'Awaiting server secret (GOOGLE_SAFE_BROWSING_API_KEY).',
        limitations: ['Missing API key.'],
        timestamp: new Date().toISOString(),
      },
    ];

    const merged = mergeProviderSignals(baseAudit, signals);
    expect(merged.unifiedVerdict).toBe('Known threat detected');
    expect(merged.conflictingSignals?.[0]).toContain('Conflict across external providers');
    expect(merged.findings.filter((f) => f.ruleId === 'reputation.abusech.correlated_hit')).toHaveLength(1);
    expect(merged.checkCoverage?.unavailable.some((u) => u.includes('Google Safe Browsing'))).toBe(true);

    const cardHtml = renderToStaticMarkup(React.createElement(SecurityResultCard, { result: merged }));
    expect(cardHtml).toContain('Known threat detected');
    expect(cardHtml).toContain('Conflicting Evidence Notice');
    expect(cardHtml).toContain('Multi-Provider Intelligence Details');
  });

  it('detects WhatsApp/Telegram task scams and fake APK lures while ignoring bank security tips', () => {
    const taskScam = analyzePhishingMessage(
      'Earn Rs 3500 daily! Like and subscribe task on Telegram prepaid task group to receive reward.'
    );
    expect(['Suspicious', 'High risk']).toContain(taskScam.riskLevel);

    const apkScam = analyzePhishingMessage(
      'Urgent RTO e-challan unpaid notice. Download e-challan.apk immediately to avoid legal action.'
    );
    expect(['Suspicious', 'High risk']).toContain(apkScam.riskLevel);

    const bankTip = analyzePhishingMessage(
      'Security reminder: Your bank will never ask you for your OTP, PIN, or password via SMS or WhatsApp.'
    );
    expect(bankTip.riskLevel).toBe('No obvious risk detected');
  });

  it('keeps server provider status snapshots secret-free and blocks private IPs in AbuseIPDB adapter', async () => {
    clearProviderCache();
    vi.stubEnv('VIRUSTOTAL_API_KEY', 'super_secret_vt_value_do_not_expose');
    vi.stubEnv('GOOGLE_SAFE_BROWSING_API_KEY', '');

    const statuses = getAllProviderStatuses();
    const serialized = JSON.stringify(statuses);
    expect(serialized).not.toContain('super_secret_vt_value_do_not_expose');

    const vt = statuses.find((s) => s.id === 'virustotal');
    const gsb = statuses.find((s) => s.id === 'google_safe_browsing');
    const hibp = statuses.find((s) => s.id === 'pwned_passwords');

    expect(vt?.state).toBe('available');
    expect(gsb?.state).toBe('not_configured');
    expect(hibp?.executionScope).toBe('browser_k_anonymity');

    const unconfiguredGsb = await checkGoogleSafeBrowsing('https://example.org/login');
    expect(unconfiguredGsb.status).toBe('not_configured');

    const privateAbuse = await checkAbuseIpDb('192.168.1.50');
    expect(privateAbuse.status).toBe('unsupported');
    expect(privateAbuse.providerState).toBe('unsupported_input');

    vi.unstubAllEnvs();
  });
});

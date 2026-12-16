import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import {
  inspectAndSanitizeUrlForExternal,
  redactSensitiveMessageContent,
} from '../services/ai/privacySanitizer';
import {
  extractFileMetadata,
  extractPhishingCounters,
  extractUrlMetadata,
} from '../services/securityEngine/resultAdapters';
import { generateLocalSecurityAdvisory } from '../services/securityEngine/advisoryEngine';
import { ExternalProcessingConsent } from '../components/common/ExternalProcessingConsent';
import { PhishingDetector } from '../pages/PhishingDetector';
import { PasswordChecker } from '../pages/PasswordChecker';
import { FileSafetyAnalyzer } from '../pages/FileSafetyAnalyzer';
import { UrlAnalyzer } from '../pages/UrlAnalyzer';
import type { ScanRecord } from '../firebase/scanService';

vi.mock('../context/SecurityContext', () => ({
  useSecurity: () => ({
    scans: [],
    selectedScanForAi: null,
    setSelectedScanForAi: vi.fn(),
    isAiDrawerOpen: false,
    setIsAiDrawerOpen: vi.fn(),
    saveAuditResult: vi.fn(async () => null),
    totalScans: 0,
    riskDistribution: { cleanOrLow: 0, suspicious: 0, highOrMalicious: 0 },
  }),
}));

vi.mock('../hooks/useToast', () => ({
  useToast: () => ({ showToast: vi.fn() }),
}));

describe('Phase A Privacy Sanitization, Adapter Contracts & Telemetry Integrity', () => {
  it('strips URL credentials, fragments, signature query parameters, and sensitive paths', () => {
    const inspected = inspectAndSanitizeUrlForExternal(
      'https://alice:secretPass99@portal.example.com/reset-password/tokenValueAbc123?sig=hmac999&utm=news#id_token=jwt123'
    );

    expect(inspected.hadSensitiveElements).toBe(true);
    expect(inspected.sanitizedUrl).not.toContain('secretPass99');
    expect(inspected.sanitizedUrl).not.toContain('alice:');
    expect(inspected.sanitizedUrl).not.toContain('hmac999');
    expect(inspected.sanitizedUrl).not.toContain('jwt123');
    expect(inspected.sanitizedUrl).not.toContain('tokenValueAbc123');
    expect(inspected.sanitizedUrl).toContain('sig=REDACTED');
    expect(inspected.sanitizedUrl).toContain('utm=news');
    expect(inspected.domainOnlyUrl).toBe('https://portal.example.com/');
  });

  it('masks emails, phone numbers, OTPs, account numbers, URL tokens, and API keys cleanly', () => {
    const fakeOpenAiKey = ['sk', 'proj', 'abcdef1234567890abcd'].join('-');
    const sample =
      `Dear customer@bank.org, call +1-555-345-6789 with OTP 482910 for card 4532 1100 8822 9910 or visit https://verify.tld/login?token=secret123 ${fakeOpenAiKey}`;
    const result = redactSensitiveMessageContent(sample);

    expect(result.redactionCount).toBeGreaterThanOrEqual(5);
    expect(result.redactedText).not.toContain('customer@bank.org');
    expect(result.redactedText).not.toContain('482910');
    expect(result.redactedText).not.toContain('4532 1100 8822 9910');
    expect(result.redactedText).not.toContain('secret123');
    expect(result.redactedText).not.toContain(fakeOpenAiKey);
    expect(result.redactedText).toContain('[REDACTED_EMAIL]');
    expect(result.redactedText).toContain('[REDACTED_PHONE]');
    expect(result.redactedText).toContain('[REDACTED_CODE]');
    expect(result.redactedText).toContain('[REDACTED_ACCOUNT]');
    expect(result.redactedText).toContain('[REDACTED_SECRET]');
  });

  it('guarantees zero NaN phishing counters across undefined, numeric, and array-shaped rawDetails', () => {
    const arrayCounters = extractPhishingCounters({
      toolId: 'phishing-detector',
      toolName: 'Phishing & Scam Detector',
      inputType: 'message',
      inputSummary: 'sample',
      overallStatus: 'suspicious',
      riskLevel: 'Suspicious',
      riskScore: 55,
      confidence: 80,
      findings: [],
      recommendedActions: [],
      analysisLimitations: [],
      externalVerificationPerformed: false,
      externalVerificationStatus: 'Local',
      timestamp: new Date().toISOString(),
      rawDetails: {
        credentialHits: ['password', 'otp'],
        urgencyHits: ['urgent'],
        financialHits: undefined,
        impersonationHits: 2,
        extractedUrls: ['https://example.org'],
      },
    });

    expect(arrayCounters.credentials).toBe(2);
    expect(arrayCounters.urgency).toBe(1);
    expect(arrayCounters.financial).toBe(0);
    expect(arrayCounters.impersonation).toBe(2);
    expect(arrayCounters.linkCount).toBe(1);
    expect(Number.isNaN(arrayCounters.financial)).toBe(false);
  });

  it('normalizes File and URL metadata cleanly regardless of legacy vs unified key names', () => {
    const fileView = extractFileMetadata({
      toolId: 'file-analyzer',
      toolName: 'File Safety Analyzer',
      inputType: 'file',
      inputSummary: 'sample.pdf',
      overallStatus: 'clean',
      riskLevel: 'No obvious risk detected',
      riskScore: 0,
      confidence: 80,
      findings: [],
      recommendedActions: [],
      analysisLimitations: [],
      externalVerificationPerformed: false,
      externalVerificationStatus: 'Local',
      timestamp: new Date().toISOString(),
      rawDetails: {
        sha256: 'b'.repeat(64),
        extension: 'pdf',
        magicFormat: 'PDF Document',
        mimeType: 'application/pdf',
        fileSize: 4096,
      },
    });

    expect(fileView.sha256).toBe('b'.repeat(64));
    expect(fileView.extension).toBe('pdf');
    expect(fileView.magicFormat).toBe('PDF Document');
    expect(fileView.fileSize).toBe(4096);

    const urlView = extractUrlMetadata({
      toolId: 'url-analyzer',
      toolName: 'URL Safety Analyzer',
      inputType: 'url',
      inputSummary: 'https://example.com',
      overallStatus: 'clean',
      riskLevel: 'No obvious risk detected',
      riskScore: 0,
      confidence: 80,
      findings: [],
      recommendedActions: [],
      analysisLimitations: [],
      externalVerificationPerformed: false,
      externalVerificationStatus: 'Local',
      timestamp: new Date().toISOString(),
      rawDetails: {
        hostname: 'example.com',
        protocol: 'https:',
        apexDomain: 'example.com',
      },
    });
    expect(urlView.hostname).toBe('example.com');
    expect(urlView.subdomain).toBe('');
  });

  it('excludes weak password scans from threat counts in local advisory summary', () => {
    const weakPasswordScan: ScanRecord = {
      id: 'pwd-1',
      toolId: 'password-checker',
      toolName: 'Password Health Checker',
      inputType: 'password',
      inputSummary: '8-character password evaluation',
      overallStatus: 'suspicious',
      riskLevel: 'High risk',
      riskScore: 90,
      confidence: 100,
      findings: [],
      recommendedActions: [],
      analysisLimitations: [],
      externalVerificationPerformed: false,
      externalVerificationStatus: 'Local only',
      timestamp: new Date().toISOString(),
    };

    const advisory = generateLocalSecurityAdvisory([weakPasswordScan]);
    expect(advisory.summary).not.toContain('High-Risk Threat');
    expect(advisory.vulnerabilities.join(' ')).not.toContain('pwd-1');
  });

  it('renders ExternalProcessingConsent accessible states and updated Phase A tool pages cleanly', () => {
    const declinedHtml = renderToStaticMarkup(
      <ExternalProcessingConsent
        title="Consent Gate"
        description="Preview external transmission"
        recipientLabel="VirusTotal"
        transmittedItems={['Sanitized host']}
        status="declined"
        primaryActionLabel="Authorize Lookup"
        onAuthorize={() => {}}
        onDecline={() => {}}
      />
    );
    expect(declinedHtml).toContain('External processing declined');
    expect(declinedHtml).toContain('aria-live="polite"');

    const phishingHtml = renderToStaticMarkup(
      <MemoryRouter>
        <PhishingDetector />
      </MemoryRouter>
    );
    expect(phishingHtml).toContain('Phishing &amp; Scam Detector');

    const pwdHtml = renderToStaticMarkup(
      <MemoryRouter>
        <PasswordChecker />
      </MemoryRouter>
    );
    expect(pwdHtml).toContain('Password Health Checker');

    const fileHtml = renderToStaticMarkup(
      <MemoryRouter>
        <FileSafetyAnalyzer />
      </MemoryRouter>
    );
    expect(fileHtml).toContain('File Safety Analyzer');

    const urlHtml = renderToStaticMarkup(
      <MemoryRouter>
        <UrlAnalyzer />
      </MemoryRouter>
    );
    expect(urlHtml).toContain('URL Safety Analyzer');
  });
});

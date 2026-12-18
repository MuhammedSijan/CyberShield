import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    isAuthenticated: true,
    guestMode: false,
    user: {
      uid: 'qa-user-1',
      firstName: 'Analyst',
      lastName: 'One',
      displayName: 'Analyst One',
      email: 'analyst@example.com',
      provider: 'password',
      createdAt: '2026-01-01T00:00:00.000Z',
      lastLogin: '2026-12-17T00:00:00.000Z',
      preferences: {
        theme: 'dark',
        reducedMotion: false,
        rememberLogin: true,
        saveHistory: true,
      },
    },
    logout: vi.fn(),
    updateUserProfileData: vi.fn(),
    updatePreferences: vi.fn(),
  }),
}));

vi.mock('../context/SecurityContext', () => ({
  useSecurity: () => ({
    scans: [],
    historyLoading: false,
    historyError: null,
    selectedScanForAi: null,
    setSelectedScanForAi: vi.fn(),
    isAiDrawerOpen: false,
    setIsAiDrawerOpen: vi.fn(),
    assistantMessages: [
      {
        role: 'model',
        text: 'ShieldAI ready.',
        timestamp: '2026-12-18T00:00:00.000Z',
      },
    ],
    setAssistantMessages: vi.fn(),
    resetAssistantMessages: vi.fn(),
    assistantServiceHealth: 'unknown',
    setAssistantServiceHealth: vi.fn(),
    openAiWithScan: vi.fn(),
    saveAuditResult: vi.fn(async () => null),
    deleteScan: vi.fn(),
    clearScans: vi.fn(),
    totalScans: 0,
    threatTotalScans: 0,
    riskDistribution: {
      cleanOrLow: 0,
      suspicious: 0,
      highOrMalicious: 0,
      inconclusiveOrFailed: 0,
    },
    passwordStats: { total: 0, strongCount: 0, weakOrFairCount: 0 },
    secretStats: { total: 0, exposedCount: 0, cleanCount: 0 },
    averageRiskScore: null,
  }),
}));

vi.mock('../hooks/useToast', () => ({
  useToast: () => ({ showToast: vi.fn() }),
}));

import { SecurityHub } from '../pages/SecurityHub';
import { QrScanner } from '../pages/QrScanner';
import { PasswordGenerator } from '../pages/PasswordGenerator';
import { SecretDetector } from '../pages/SecretDetector';
import { SecurityReports } from '../pages/SecurityReports';
import { ShieldAI } from '../pages/ShieldAI';
import { Profile } from '../pages/Profile';
import { Settings } from '../pages/Settings';
import { NotFound } from '../pages/NotFound';
import {
  checkAlienVaultOtx,
  checkGoogleSafeBrowsing,
  checkPhishTank,
  checkThreatFox,
  checkUrlhaus,
  checkUrlscanHistory,
} from '../../functions/src/providers/adapters';
import { clearProviderCache } from '../../functions/src/providers/cache';

describe('Full Page Smoke Suite & Mocked Server Adapter Coverage', () => {
  beforeEach(() => {
    clearProviderCache();
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it('renders all workspace pages cleanly without runtime exceptions or fabricated threat metrics', () => {
    const pages: Array<[string, () => React.ReactElement]> = [
      ['SecurityHub', () => <SecurityHub />],
      ['QrScanner', () => <QrScanner />],
      ['PasswordGenerator', () => <PasswordGenerator />],
      ['SecretDetector', () => <SecretDetector />],
      ['SecurityReports', () => <SecurityReports />],
      ['ShieldAI', () => <ShieldAI />],
      ['Profile', () => <Profile />],
      ['Settings', () => <Settings />],
      ['NotFound', () => <NotFound />],
    ];

    for (const [name, renderPage] of pages) {
      const html = renderToStaticMarkup(<MemoryRouter>{renderPage()}</MemoryRouter>);
      expect(html.length, `${name} rendered empty output`).toBeGreaterThan(100);
    }

    const hubHtml = renderToStaticMarkup(
      <MemoryRouter>
        <SecurityHub />
      </MemoryRouter>
    );
    expect(hubHtml).not.toContain('SYS_METRICS // LOADED FIRESTORE TELEMETRY (UP TO LATEST 100)');

    const shieldAiHtml = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/shield-ai']}>
        <ShieldAI />
      </MemoryRouter>
    );
    expect(shieldAiHtml).toContain('aria-label="Go back"');
    expect(shieldAiHtml).toContain('ShieldAI ready.');

    const settingsHtml = renderToStaticMarkup(
      <MemoryRouter>
        <Settings />
      </MemoryRouter>
    );
    expect(settingsHtml).toContain('Threat Intelligence Provider Registry');
    expect(settingsHtml).not.toContain('VIRUSTOTAL_API_KEY=');
  });

  it('parses configured Safe Browsing, URLhaus, ThreatFox, PhishTank, OTX, and urlscan responses accurately under mocks', async () => {
    vi.stubEnv('GOOGLE_SAFE_BROWSING_API_KEY', 'test_gsb_key');
    vi.stubEnv('URLHAUS_AUTH_KEY', 'test_urlhaus_key');
    vi.stubEnv('THREATFOX_AUTH_KEY', 'test_tf_key');
    vi.stubEnv('OTX_API_KEY', 'test_otx_key');
    vi.stubEnv('URLSCAN_API_KEY', 'test_urlscan_key');

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('safebrowsing.googleapis.com')) {
        return new Response(
          JSON.stringify({ matches: [{ threatType: 'SOCIAL_ENGINEERING', platformType: 'ANY_PLATFORM' }] }),
          { status: 200 }
        );
      }
      if (url.includes('urlhaus-api.abuse.ch')) {
        return new Response(JSON.stringify({ query_status: 'ok', threat: 'malware_download', url_status: 'online' }), {
          status: 200,
        });
      }
      if (url.includes('threatfox-api.abuse.ch')) {
        return new Response(JSON.stringify({ query_status: 'no_result' }), { status: 200 });
      }
      if (url.includes('checkurl.phishtank.com')) {
        return new Response('Rate limit reached', { status: 429 });
      }
      if (url.includes('otx.alienvault.com')) {
        return new Response(JSON.stringify({ pulse_info: { count: 2 } }), { status: 200 });
      }
      if (url.includes('urlscan.io')) {
        return new Response(JSON.stringify({ results: [{ verdicts: { overall: { malicious: false } } }] }), {
          status: 200,
        });
      }
      return new Response('{}', { status: 404 });
    });

    const gsb = await checkGoogleSafeBrowsing('https://phish-test.example/login');
    expect(gsb.status).toBe('known_malicious');
    expect(gsb.summary).toContain('SOCIAL_ENGINEERING');

    const urlhaus = await checkUrlhaus('https://malware-test.example/dropper.exe', 'url');
    expect(urlhaus.status).toBe('known_malicious');

    const threatfox = await checkThreatFox('benign.example', 'domain');
    expect(threatfox.status).toBe('no_known_threat');

    const phishtank = await checkPhishTank('https://rate-limited.example/');
    expect(phishtank.status).toBe('rate_limited');
    expect(phishtank.providerState).toBe('rate_limited');

    const otx = await checkAlienVaultOtx('suspect-pulses.example', 'domain');
    expect(otx.status).toBe('suspicious');

    const urlscan = await checkUrlscanHistory('archive-checked.example');
    expect(urlscan.status).toBe('no_known_threat');
    expect(urlscan.summary).toContain('Checked 1 historical urlscan.io record');

    fetchSpy.mockRestore();
  });
});

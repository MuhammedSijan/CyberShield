import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';

const mockAuthState = vi.hoisted(() => ({
  isAuthenticated: false,
  guestMode: false,
  user: null as null | {
    uid: string;
    firstName: string;
    lastName: string;
    displayName: string;
    email: string;
  },
  loading: false,
  authActionLoading: false,
  profileSyncWarning: null as string | null,
  logout: vi.fn(),
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => mockAuthState,
}));

vi.mock('../context/SecurityContext', () => ({
  useSecurity: () => ({
    scans: [],
    selectedScanForAi: null,
    setSelectedScanForAi: vi.fn(),
    isAiDrawerOpen: false,
    setIsAiDrawerOpen: vi.fn(),
    totalScans: 0,
    riskDistribution: { cleanOrLow: 0, suspicious: 0, highOrMalicious: 0 },
  }),
}));

vi.mock('../hooks/useToast', () => ({
  useToast: () => ({ showToast: vi.fn() }),
}));

import { Navbar } from '../components/common/Navbar';
import { Footer } from '../components/common/Footer';
import { LandingAccountMenu } from '../components/common/LandingAccountMenu';
import { MainLayout } from '../layouts/MainLayout';

describe('CyberShield Navigation & Account Menu Markup', () => {
  beforeEach(() => {
    mockAuthState.isAuthenticated = false;
    mockAuthState.guestMode = false;
    mockAuthState.user = null;
  });

  it('displays Home instead of Public Site in Security Hub Navbar', () => {
    mockAuthState.isAuthenticated = true;
    mockAuthState.user = {
      uid: 'u1',
      firstName: 'Muhammed',
      lastName: 'Sijan',
      displayName: 'Muhammed Sijan',
      email: 'test@example.com',
    };

    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/hub']}>
        <Navbar sidebarCollapsed={false} onToggleSidebar={() => {}} />
      </MemoryRouter>
    );

    expect(html).toContain('Home');
    expect(html).not.toContain('Public Site');
    expect(html).not.toContain('Public Overview');
  });

  it('renders an icon-only profile trigger on landing page without displaying user first name', () => {
    mockAuthState.isAuthenticated = true;
    mockAuthState.user = {
      uid: 'u1',
      firstName: 'Muhammed',
      lastName: 'Sijan',
      displayName: 'Muhammed Sijan',
      email: 'test@example.com',
    };

    const html = renderToStaticMarkup(
      <MemoryRouter>
        <LandingAccountMenu />
      </MemoryRouter>
    );

    expect(html).toContain('aria-label="Account menu"');
    expect(html).toContain('aria-haspopup="menu"');
    expect(html).not.toContain('Muhammed');
  });

  it('removes the LOCAL-FIRST // GEMINI ASSIST sidebar footer from MainLayout', () => {
    // Provide minimal localStorage stub in Node test environment if undefined
    const origLocalStorage = globalThis.localStorage;
    if (!origLocalStorage) {
      vi.stubGlobal('localStorage', {
        getItem: () => null,
        setItem: () => {},
      });
    }

    mockAuthState.isAuthenticated = true;
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/hub']}>
        <MainLayout>
          <div>Hub Content</div>
        </MainLayout>
      </MemoryRouter>
    );

    expect(html).not.toContain('LOCAL-FIRST // GEMINI ASSIST');
    expect(html).toContain('API Key &amp; Secret Detector');

    const footerHtml = renderToStaticMarkup(
      <MemoryRouter>
        <Footer />
      </MemoryRouter>
    );
    expect(footerHtml).toContain('Home');
    expect(footerHtml).not.toContain('Public Overview');

    vi.unstubAllGlobals();
  });
});

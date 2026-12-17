import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    isAuthenticated: false,
    guestMode: false,
    user: null,
    logout: vi.fn(),
  }),
}));

vi.mock('../hooks/useToast', () => ({
  useToast: () => ({ showToast: vi.fn() }),
}));

import {
  CyberShieldSplash,
  shouldDisplayInitialSplash,
} from '../components/common/CyberShieldSplash';
import { LandingPage } from '../pages/LandingPage';

describe('Standalone Splash Screen Separation & Lifecycle', () => {
  it('allows initial splash exclusively on fresh entry to "/" without reduced-motion or OAuth redirects', () => {
    expect(
      shouldDisplayInitialSplash({
        pathname: '/',
        hasSeenInSession: false,
        reducedMotion: false,
        googleRedirectPending: false,
      })
    ).toBe(true);

    expect(
      shouldDisplayInitialSplash({
        pathname: '/hub',
        hasSeenInSession: false,
        reducedMotion: false,
        googleRedirectPending: false,
      })
    ).toBe(false);

    expect(
      shouldDisplayInitialSplash({
        pathname: '/auth',
        hasSeenInSession: false,
        reducedMotion: false,
        googleRedirectPending: false,
      })
    ).toBe(false);

    expect(
      shouldDisplayInitialSplash({
        pathname: '/',
        hasSeenInSession: true,
        reducedMotion: false,
        googleRedirectPending: false,
      })
    ).toBe(false);

    expect(
      shouldDisplayInitialSplash({
        pathname: '/',
        hasSeenInSession: false,
        reducedMotion: true,
        googleRedirectPending: false,
      })
    ).toBe(false);

    expect(
      shouldDisplayInitialSplash({
        pathname: '/',
        hasSeenInSession: false,
        reducedMotion: false,
        googleRedirectPending: true,
      })
    ).toBe(false);
  });

  it('renders standalone splash logo on clean dark backdrop without moon surface, landing nav, or percentages', () => {
    const splashHtml = renderToStaticMarkup(<CyberShieldSplash onComplete={() => {}} />);

    expect(splashHtml).toContain('data-testid="cybershield-splash"');
    expect(splashHtml).toContain('/favicon.svg');
    expect(splashHtml).toContain('Cyber');
    expect(splashHtml).toContain('Shield');

    // Strictly excludes lunar horizon / landing elements / loading percentage clutter
    expect(splashHtml).not.toContain('planetRimGlow');
    expect(splashHtml).not.toContain('planetBody');
    expect(splashHtml).not.toContain('See Beyond the Threat.');
    expect(splashHtml).not.toContain('Explore CyberShield');
    expect(splashHtml).not.toContain('Security Hub');
    expect(splashHtml).not.toContain('100%');
  });

  it('preserves moon-surface hero on LandingPage without hero system label and restores connected About satellite', () => {
    const landingHtml = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/']}>
        <LandingPage />
      </MemoryRouter>
    );

    expect(landingHtml).not.toContain('data-testid="cybershield-splash"');
    expect(landingHtml).not.toContain('SYS // CYBERSHIELD SECURITY PLATFORM');
    expect(landingHtml).toContain('data-testid="orbital-satellite-group"');
    expect(landingHtml).toContain('satelliteSweepBeam');
    expect(landingHtml).toContain('planetRimGlow');
    expect(landingHtml).toContain('planetBody');
    expect(landingHtml).toContain('See Beyond the Threat.');
    expect(landingHtml).toContain('Explore CyberShield');
    expect(landingHtml).toContain('Open Security Hub');
  });
});

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const mockAuthState = vi.hoisted(() => ({
  user: null,
  firebaseUser: null,
  guestMode: false,
  sessionStartTime: null,
  isAuthenticated: false,
  loading: false,
  authActionLoading: false,
  authError: null as string | null,
  clearAuthError: vi.fn(),
  profileSyncWarning: null as string | null,
  firebaseStatus: {
    configured: true,
    missingKeys: [] as string[],
    invalidKeys: [] as string[],
    mode: 'production' as 'emulator' | 'production' | 'unconfigured',
    emulatorServices: { auth: false, firestore: false, functions: false },
    appCheckEnabled: false,
    error: undefined as string | undefined,
  },
  login: vi.fn(),
  signup: vi.fn(),
  googleLogin: vi.fn(),
  continueAsGuest: vi.fn(),
  logout: vi.fn(),
  sendPasswordReset: vi.fn(),
  updateUserProfileData: vi.fn(),
  updatePreferences: vi.fn(),
}));

vi.mock('../hooks/useToast', () => ({
  useToast: () => ({ showToast: vi.fn() }),
}));

vi.mock('firebase/auth', () => ({
  getAuth: vi.fn(() => ({})),
  connectAuthEmulator: vi.fn(),
  onAuthStateChanged: vi.fn(() => vi.fn()),
  signInWithEmailAndPassword: vi.fn(),
  createUserWithEmailAndPassword: vi.fn(),
  signInWithPopup: vi.fn(),
  signInWithRedirect: vi.fn(),
  getRedirectResult: vi.fn(async () => null),
  GoogleAuthProvider: vi.fn(function GoogleAuthProvider() {
    return { setCustomParameters: vi.fn() };
  }),
  signInAnonymously: vi.fn(),
  signOut: vi.fn(),
  setPersistence: vi.fn(),
  browserLocalPersistence: {},
  browserSessionPersistence: {},
  sendPasswordResetEmail: vi.fn(),
  updateProfile: vi.fn(),
}));

vi.mock('firebase/firestore', () => ({
  getFirestore: vi.fn(() => ({})),
  connectFirestoreEmulator: vi.fn(),
  doc: vi.fn(),
  getDoc: vi.fn(),
  setDoc: vi.fn(),
  updateDoc: vi.fn(),
  onSnapshot: vi.fn(),
  deleteDoc: vi.fn(),
  collection: vi.fn(),
  getDocs: vi.fn(),
}));

vi.mock('firebase/functions', () => ({
  getFunctions: vi.fn(() => ({})),
  connectFunctionsEmulator: vi.fn(),
  httpsCallable: vi.fn(() => vi.fn()),
}));

vi.mock('firebase/app', () => ({
  initializeApp: vi.fn(() => ({})),
}));

vi.mock('firebase/app-check', () => ({
  initializeAppCheck: vi.fn(),
  ReCaptchaV3Provider: vi.fn(),
}));

vi.mock('../context/AuthContext', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../context/AuthContext')>();
  return {
    ...actual,
    useAuth: () => mockAuthState,
  };
});

import { getFriendlyAuthError } from '../context/AuthContext';
import { AuthGuard } from '../components/common/AuthGuard';
import { UserAvatar, getAvatarInitials, isValidAvatarUrl } from '../components/common/UserAvatar';
import { Auth } from '../pages/Auth';

describe('Authentication Recovery, Error Mapping & Guard Behavior', () => {
  beforeEach(() => {
    mockAuthState.isAuthenticated = false;
    mockAuthState.loading = false;
    mockAuthState.authActionLoading = false;
    mockAuthState.authError = null;
    mockAuthState.firebaseStatus = {
      configured: true,
      missingKeys: [],
      invalidKeys: [],
      mode: 'production',
      emulatorServices: { auth: false, firestore: false, functions: false },
      appCheckEnabled: false,
      error: undefined,
    };
  });

  it('maps critical Firebase Auth error codes cleanly without exposing raw stack details', () => {
    expect(getFriendlyAuthError({ code: 'auth/popup-blocked' })).toContain('popup was blocked');
    expect(getFriendlyAuthError({ code: 'auth/unauthorized-domain' })).toContain('Authorized Domains');
    expect(getFriendlyAuthError({ code: 'auth/operation-not-allowed' })).toContain('Sign-in method');
    expect(getFriendlyAuthError({ code: 'auth/admin-restricted-operation' })).toContain(
      'Temporary guest sessions'
    );
    expect(getFriendlyAuthError({ code: 'auth/requires-recent-login' })).toContain('session expired');
    expect(getFriendlyAuthError({ code: 'auth/account-exists-with-different-credential' })).toContain(
      'original method'
    );
    expect(getFriendlyAuthError({ code: 'auth/email-already-in-use' })).toContain('already exists');
    expect(getFriendlyAuthError({ code: 'firestore/permission-denied' })).toContain(
      'authentication session remains active'
    );
  });

  it('blocks protected content when unauthenticated and renders spinner when checking session', () => {
    mockAuthState.loading = true;
    const loadingHtml = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/hub']}>
        <AuthGuard>
          <div>PROTECTED_SECRET_WORKSPACE</div>
        </AuthGuard>
      </MemoryRouter>
    );
    expect(loadingHtml).toContain('AUTHENTICATING // SESSION CHECK');
    expect(loadingHtml).not.toContain('PROTECTED_SECRET_WORKSPACE');

    mockAuthState.loading = false;
    mockAuthState.isAuthenticated = false;
    const unauthHtml = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/hub']}>
        <Routes>
          <Route
            path="/hub"
            element={
              <AuthGuard>
                <div>PROTECTED_SECRET_WORKSPACE</div>
              </AuthGuard>
            }
          />
          <Route path="/auth" element={<div>AUTH_LOGIN_ROUTE</div>} />
        </Routes>
      </MemoryRouter>
    );
    expect(unauthHtml).not.toContain('PROTECTED_SECRET_WORKSPACE');

    mockAuthState.isAuthenticated = true;
    const authHtml = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/hub']}>
        <AuthGuard>
          <div>PROTECTED_SECRET_WORKSPACE</div>
        </AuthGuard>
      </MemoryRouter>
    );
    expect(authHtml).toContain('PROTECTED_SECRET_WORKSPACE');
  });

  it('renders actionable Firebase configuration warning and auth error banner cleanly on /auth', () => {
    mockAuthState.firebaseStatus = {
      configured: false,
      missingKeys: ['VITE_FIREBASE_API_KEY'],
      invalidKeys: [],
      mode: 'unconfigured',
      emulatorServices: { auth: false, firestore: false, functions: false },
      appCheckEnabled: false,
      error: 'Missing or placeholder Firebase client settings: VITE_FIREBASE_API_KEY',
    };
    mockAuthState.authError = 'Google redirect failed on unauthorized domain.';

    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/auth']}>
        <Auth />
      </MemoryRouter>
    );

    expect(html).toContain('Missing or placeholder Firebase client settings');
    expect(html).toContain('VITE_FIREBASE_API_KEY');
    expect(html).toContain('Google redirect failed on unauthorized domain.');
    expect(html).toContain('aria-live="assertive"');
  });

  it('renders Google profile images with no-referrer and safe circular initials fallbacks', () => {
    expect(isValidAvatarUrl('https://lh3.googleusercontent.com/a/avatar123')).toBe(true);
    expect(isValidAvatarUrl('http://insecure.example/img.png')).toBe(false);
    expect(getAvatarInitials('Muhammed Sijan', false)).toBe('MS');
    expect(getAvatarInitials('Muhammed Sijan', true)).toBe('G');

    const imgHtml = renderToStaticMarkup(
      <UserAvatar photoURL="https://lh3.googleusercontent.com/a/avatar123" name="Muhammed Sijan" size="sm" />
    );
    expect(imgHtml).toContain('referrerPolicy="no-referrer"');
    expect(imgHtml).toContain('rounded-full');

    const fallbackHtml = renderToStaticMarkup(
      <UserAvatar photoURL="" name="Muhammed Sijan" size="lg" />
    );
    expect(fallbackHtml).toContain('>MS<');
    expect(fallbackHtml).toContain('rounded-full');
  });
});

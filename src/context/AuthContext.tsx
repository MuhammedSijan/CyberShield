import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { auth, db, firebaseStatus, type FirebaseRuntimeStatus } from '../firebase/firebase';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  GoogleAuthProvider,
  signInAnonymously,
  signOut,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
  sendPasswordResetEmail,
  updateProfile,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  onSnapshot,
  deleteDoc,
  collection,
  getDocs,
} from 'firebase/firestore';
import { aiCache } from '../services/ai/aiCache';

export interface UserPreferences {
  theme: 'light' | 'dark' | 'system';
  reducedMotion: boolean;
  rememberLogin: boolean;
  saveHistory: boolean;
}

export interface User {
  uid: string;
  firstName: string;
  lastName: string;
  displayName: string;
  email: string;
  photoURL?: string;
  provider: string;
  createdAt: string;
  lastLogin: string;
  preferences: UserPreferences;
}

export interface SignupDetails {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
}

export type AuthActionOutcome = 'authenticated' | 'redirecting';

interface AuthContextType {
  user: User | null;
  firebaseUser: FirebaseUser | null;
  guestMode: boolean;
  sessionStartTime: number | null;
  isAuthenticated: boolean;
  loading: boolean;
  authActionLoading: boolean;
  authError: string | null;
  clearAuthError: () => void;
  profileSyncWarning: string | null;
  firebaseStatus: FirebaseRuntimeStatus;
  login: (email: string, password: string, rememberMe: boolean) => Promise<void>;
  signup: (details: SignupDetails) => Promise<void>;
  googleLogin: () => Promise<AuthActionOutcome>;
  continueAsGuest: () => Promise<void>;
  logout: () => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  updateUserProfileData: (updates: { firstName: string; lastName: string }) => Promise<void>;
  updatePreferences: (updates: Partial<UserPreferences>) => Promise<void>;
}

const DEFAULT_PREFERENCES: UserPreferences = {
  theme: 'dark',
  reducedMotion: false,
  rememberLogin: true,
  saveHistory: true,
};

const GOOGLE_REDIRECT_PENDING_KEY = 'cs_google_redirect_pending';
const AuthContext = createContext<AuthContextType | undefined>(undefined);

function syncDarkThemeBaseline() {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.classList.remove('light');
  root.classList.add('dark');
  if (typeof localStorage !== 'undefined') {
    localStorage.removeItem('theme');
  }
}

function buildFallbackUser(fbUser: FirebaseUser): User {
  const rawName = fbUser.displayName?.trim() || '';
  const nameParts = rawName ? rawName.split(/\s+/) : [];
  const firstName = fbUser.isAnonymous ? 'Guest' : nameParts[0] || fbUser.email?.split('@')[0] || 'User';
  const lastName = fbUser.isAnonymous ? 'Analyst' : nameParts.slice(1).join(' ');
  const displayName = `${firstName}${lastName ? ` ${lastName}` : ''}`.trim();

  return {
    uid: fbUser.uid,
    firstName,
    lastName,
    displayName,
    email: fbUser.email || '',
    photoURL: (fbUser.photoURL || '').slice(0, 500),
    provider: fbUser.providerData[0]?.providerId || (fbUser.isAnonymous ? 'anonymous' : 'password'),
    createdAt: fbUser.metadata.creationTime || new Date().toISOString(),
    lastLogin: fbUser.metadata.lastSignInTime || new Date().toISOString(),
    preferences: {
      ...DEFAULT_PREFERENCES,
      theme: 'dark',
    },
  };
}

export function getFriendlyAuthError(error: unknown): string {
  const err = error as { code?: string; message?: string } | null;
  const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
  if (err?.code) {
    switch (err.code) {
      case 'auth/invalid-api-key':
      case 'auth/configuration-not-found':
        return 'Firebase client authentication is not properly configured. Check VITE_FIREBASE_* environment settings.';
      case 'auth/app-check-token-error':
      case 'appCheck/fetch-status-error':
      case 'appCheck/throttled':
        return 'Firebase App Check verification failed for this origin. Verify VITE_RECAPTCHA_SITE_KEY or App Check configuration.';
      case 'auth/weak-password':
        return 'Password is too weak. Use at least 8 characters with a stronger passphrase or random combination.';
      case 'auth/email-already-in-use':
        return 'An account with this email already exists. Please sign in instead.';
      case 'auth/invalid-email':
        return 'Please enter a valid email address.';
      case 'auth/wrong-password':
      case 'auth/user-not-found':
      case 'auth/invalid-credential':
        return 'Invalid email or password. Please verify your credentials and try again.';
      case 'auth/popup-blocked':
        return 'Sign-in popup was blocked by your browser. Allow popups or wait for redirect completion.';
      case 'auth/popup-closed-by-user':
      case 'auth/cancelled-popup-request':
        return 'Google sign-in popup was closed or cancelled before completing authentication.';
      case 'auth/account-exists-with-different-credential':
        return 'An account already exists with this email using a different sign-in provider. Sign in with your original method first.';
      case 'auth/unauthorized-domain':
        return `This domain (${host}) is not listed under Firebase Authentication Authorized Domains.`;
      case 'auth/operation-not-allowed':
        return 'This sign-in provider is not enabled in Firebase Console (Authentication -> Sign-in method).';
      case 'auth/admin-restricted-operation':
        return 'Temporary guest sessions are currently disabled for this Firebase project. Please sign in with Email or Google.';
      case 'auth/network-request-failed':
        return 'Network error while reaching Firebase Authentication. Check connectivity or local emulator status.';
      case 'auth/internal-error':
        return 'Firebase Authentication encountered an internal error. Verify OAuth configuration, Authorized Domains, and connectivity.';
      case 'auth/user-disabled':
        return 'This account has been disabled.';
      case 'auth/too-many-requests':
        return 'Too many authentication attempts. Please wait a moment before trying again.';
      case 'auth/requires-recent-login':
      case 'auth/user-token-expired':
        return 'Your security session expired. Please sign in again to continue.';
      case 'permission-denied':
      case 'firestore/permission-denied':
        return 'Firestore security rules prevented profile sync, though your authentication session remains active.';
      default:
        return err.message || 'An unexpected authentication error occurred.';
    }
  }
  return err?.message || 'An unexpected error occurred.';
}

function settleWithinMs(promise: Promise<unknown>, ms = 800): Promise<void> {
  return Promise.race([
    promise.then(() => undefined).catch(() => undefined),
    new Promise<void>((resolve) => setTimeout(resolve, ms)),
  ]);
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [guestMode, setGuestMode] = useState(false);
  const [sessionStartTime, setSessionStartTime] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [authActionLoading, setAuthActionLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [profileSyncWarning, setProfileSyncWarning] = useState<string | null>(null);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  // Prevents duplicate document initialization races and preserves signup explicit names
  const inFlightInitRef = useRef<Map<string, Promise<void>>>(new Map());
  const actionInFlightRef = useRef<boolean>(false);
  const pendingSignupOverridesRef = useRef<{
    email: string;
    firstName: string;
    lastName: string;
    provider: string;
    rememberLogin: boolean;
  } | null>(null);

  const ensureUserDocuments = useCallback(
    async (
      fbUser: FirebaseUser,
      overrides?: { firstName?: string; lastName?: string; provider?: string; rememberLogin?: boolean }
    ) => {
      const uid = fbUser.uid;
      const pending =
        pendingSignupOverridesRef.current &&
        fbUser.email &&
        pendingSignupOverridesRef.current.email === fbUser.email.toLowerCase()
          ? pendingSignupOverridesRef.current
          : null;

      const resolvedOverrides = overrides?.firstName
        ? overrides
        : pending
          ? {
              firstName: pending.firstName,
              lastName: pending.lastName,
              provider: pending.provider,
              rememberLogin: pending.rememberLogin,
            }
          : overrides;

      const existingPromise = inFlightInitRef.current.get(uid);
      if (existingPromise) {
        await existingPromise;
        // If explicit overrides arrive after a fallback init just completed, ensure profile name matches
        if (resolvedOverrides?.firstName && !fbUser.isAnonymous) {
          const profileRef = doc(db, 'users', uid, 'profile', 'details');
          await updateDoc(profileRef, {
            firstName: resolvedOverrides.firstName.trim().slice(0, 80) || 'Analyst',
            lastName: (resolvedOverrides.lastName ?? '').trim().slice(0, 80),
          }).catch(() => undefined);
        }
        return;
      }

      const initPromise = (async () => {
        try {
          const profileRef = doc(db, 'users', uid, 'profile', 'details');
          const settingsRef = doc(db, 'users', uid, 'settings', 'preferences');
          const statsRef = doc(db, 'users', uid, 'stats', 'securityScore');

          const nowISO = new Date().toISOString();
          const fallback = buildFallbackUser(fbUser);

          const [profileSnap, settingsSnap, statsSnap] = await Promise.all([
            getDoc(profileRef),
            getDoc(settingsRef),
            getDoc(statsRef),
          ]);

          const writes: Promise<void>[] = [];
          const safePhoto = (fbUser.photoURL || '').slice(0, 500);

          if (!profileSnap.exists()) {
            const firstName = (resolvedOverrides?.firstName?.trim() || fallback.firstName).slice(0, 80) || 'Analyst';
            const lastName = (resolvedOverrides?.lastName?.trim() ?? fallback.lastName).slice(0, 80);
            writes.push(
              setDoc(profileRef, {
                firstName,
                lastName,
                email: (fbUser.email || '').slice(0, 160),
                photoURL: safePhoto,
                provider: (resolvedOverrides?.provider || fallback.provider).slice(0, 40),
                createdAt: nowISO,
                lastLogin: nowISO,
              })
            );
          } else {
            const existing = profileSnap.data();
            writes.push(
              updateDoc(profileRef, {
                lastLogin: nowISO,
                ...(resolvedOverrides?.firstName
                  ? {
                      firstName: resolvedOverrides.firstName.trim().slice(0, 80) || existing.firstName,
                      lastName: (resolvedOverrides.lastName ?? '').trim().slice(0, 80),
                    }
                  : {}),
                ...(safePhoto ? { photoURL: safePhoto } : {}),
              }).catch(() => undefined)
            );
          }

          if (!settingsSnap.exists()) {
            writes.push(
              setDoc(settingsRef, {
                ...DEFAULT_PREFERENCES,
                rememberLogin: resolvedOverrides?.rememberLogin ?? true,
              })
            );
          }

          if (!statsSnap.exists()) {
            writes.push(
              setDoc(statsRef, {
                totalScans: 0,
                highRiskCount: 0,
                suspiciousCount: 0,
                cleanCount: 0,
                lastScanTime: null,
              })
            );
          }

          await Promise.all(writes);
          setProfileSyncWarning(null);
        } catch (err) {
          console.warn('Non-blocking profile initialization error:', err);
          setProfileSyncWarning(getFriendlyAuthError(err));
        } finally {
          inFlightInitRef.current.delete(uid);
        }
      })();

      inFlightInitRef.current.set(uid, initPromise);
      await initPromise;
    },
    []
  );

  useEffect(() => {
    syncDarkThemeBaseline();
    let isMounted = true;
    let unsubscribeProfile: () => void = () => {};
    let unsubscribeSettings: () => void = () => {};

    // Resolve any pending Google signInWithRedirect result only when a redirect was initiated
    const hasPendingRedirect =
      (typeof sessionStorage !== 'undefined' &&
        sessionStorage.getItem(GOOGLE_REDIRECT_PENDING_KEY) === '1') ||
      (typeof window !== 'undefined' &&
        /(?:state=|code=|__firebase_request_key)/.test(`${window.location.search}${window.location.hash}`));

    if (hasPendingRedirect) {
      getRedirectResult(auth)
        .then((redirectResult) => {
          if (typeof sessionStorage !== 'undefined') {
            sessionStorage.removeItem(GOOGLE_REDIRECT_PENDING_KEY);
          }
          if (redirectResult?.user && isMounted) {
            setAuthError(null);
            setUser(buildFallbackUser(redirectResult.user));
            void ensureUserDocuments(redirectResult.user, { provider: 'google.com' });
          }
        })
        .catch((err) => {
          if (typeof sessionStorage !== 'undefined') {
            sessionStorage.removeItem(GOOGLE_REDIRECT_PENDING_KEY);
          }
          console.warn('Google redirect authentication failed:', err);
          if (isMounted) {
            setAuthError(getFriendlyAuthError(err));
          }
        });
    }

    const unsubscribeAuth = onAuthStateChanged(
      auth,
      (fbUser) => {
        unsubscribeProfile();
        unsubscribeSettings();

        if (!isMounted) return;

        if (!fbUser) {
          setFirebaseUser(null);
          setUser(null);
          setGuestMode(false);
          setSessionStartTime(null);
          setProfileSyncWarning(null);
          setLoading(false);
          return;
        }

        // Authentication is immediately resolved from Firebase Auth (never blocked by Firestore)
        const baseUser = buildFallbackUser(fbUser);
        setFirebaseUser(fbUser);
        setGuestMode(fbUser.isAnonymous);
        setUser(baseUser);
        setSessionStartTime((prev) => prev ?? Date.now());
        setLoading(false);

        // Initialize missing docs safely in background
        void ensureUserDocuments(fbUser);

        // Subscribe to profile & preferences non-blockingly
        const profileRef = doc(db, 'users', fbUser.uid, 'profile', 'details');
        const settingsRef = doc(db, 'users', fbUser.uid, 'settings', 'preferences');

        unsubscribeProfile = onSnapshot(
          profileRef,
          (snap) => {
            if (!isMounted || !snap.exists()) return;
            const data = snap.data();
            setProfileSyncWarning(null);
            setUser((prev) => {
              const current = prev || baseUser;
              const firstName = data.firstName || current.firstName;
              const lastName = data.lastName ?? current.lastName;
              return {
                ...current,
                firstName,
                lastName,
                displayName: `${firstName}${lastName ? ` ${lastName}` : ''}`.trim(),
                email: data.email || current.email,
                photoURL: data.photoURL || current.photoURL,
                provider: data.provider || current.provider,
                createdAt: data.createdAt || current.createdAt,
                lastLogin: data.lastLogin || current.lastLogin,
              };
            });
          },
          (error) => {
            console.warn('Profile snapshot warning (non-blocking):', error.code || error.message);
            if (isMounted) {
              setProfileSyncWarning('Profile sync unavailable; running with verified session identity.');
            }
          }
        );

        unsubscribeSettings = onSnapshot(
          settingsRef,
          (snap) => {
            if (!isMounted || !snap.exists()) return;
            const data = snap.data() as Partial<UserPreferences>;
            const mergedPrefs: UserPreferences = {
              theme: 'dark',
              reducedMotion: Boolean(data.reducedMotion),
              rememberLogin: data.rememberLogin ?? true,
              saveHistory: data.saveHistory ?? true,
            };
            syncDarkThemeBaseline();
            localStorage.setItem('cfg_motion', mergedPrefs.reducedMotion.toString());
            localStorage.setItem('cfg_save_history', mergedPrefs.saveHistory.toString());
            localStorage.setItem('cfg_remember_login', mergedPrefs.rememberLogin.toString());
            window.dispatchEvent(new Event('settings-update'));

            setUser((prev) => (prev ? { ...prev, preferences: mergedPrefs } : prev));
          },
          (error) => {
            console.warn('Settings snapshot warning (non-blocking):', error.code || error.message);
          }
        );
      },
      (error) => {
        console.error('Auth state listener error:', error);
        if (isMounted) {
          setLoading(false);
        }
      }
    );

    return () => {
      isMounted = false;
      unsubscribeAuth();
      unsubscribeProfile();
      unsubscribeSettings();
    };
  }, [ensureUserDocuments]);

  const assertFirebaseReady = () => {
    if (firebaseStatus && (!firebaseStatus.configured || firebaseStatus.error)) {
      throw new Error(
        firebaseStatus.error ||
          'Firebase Authentication is not configured. Check VITE_FIREBASE_* environment settings.'
      );
    }
  };

  const login = async (email: string, password: string, rememberMe: boolean) => {
    assertFirebaseReady();
    if (!email.trim() || !password) {
      throw new Error('Email and password are required.');
    }
    if (actionInFlightRef.current) return;
    actionInFlightRef.current = true;
    setAuthError(null);
    setAuthActionLoading(true);
    try {
      if (!rememberMe) {
        await setPersistence(auth, browserSessionPersistence);
      } else {
        void setPersistence(auth, browserLocalPersistence).catch(() => undefined);
      }
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      setSessionStartTime(Date.now());
      setUser(buildFallbackUser(cred.user));
      void ensureUserDocuments(cred.user, { rememberLogin: rememberMe });
    } catch (err) {
      throw new Error(getFriendlyAuthError(err));
    } finally {
      actionInFlightRef.current = false;
      setAuthActionLoading(false);
    }
  };

  const signup = async (details: SignupDetails) => {
    assertFirebaseReady();
    const firstName = details.firstName.trim();
    const lastName = details.lastName.trim();
    const email = details.email.trim();
    if (!firstName || !lastName || !email || !details.password) {
      throw new Error('All required registration fields must be completed.');
    }
    if (actionInFlightRef.current) return;
    actionInFlightRef.current = true;
    setAuthError(null);
    setAuthActionLoading(true);
    pendingSignupOverridesRef.current = {
      email: email.toLowerCase(),
      firstName,
      lastName,
      provider: 'password',
      rememberLogin: true,
    };

    try {
      void setPersistence(auth, browserLocalPersistence).catch(() => undefined);
      const cred = await createUserWithEmailAndPassword(auth, email, details.password);
      void updateProfile(cred.user, {
        displayName: `${firstName} ${lastName}`.trim(),
      }).catch(() => undefined);

      setSessionStartTime(Date.now());
      setUser({
        ...buildFallbackUser(cred.user),
        firstName,
        lastName,
        displayName: `${firstName} ${lastName}`.trim(),
        provider: 'password',
      });
      void ensureUserDocuments(cred.user, {
        firstName,
        lastName,
        provider: 'password',
        rememberLogin: true,
      });
    } catch (err) {
      throw new Error(getFriendlyAuthError(err));
    } finally {
      pendingSignupOverridesRef.current = null;
      actionInFlightRef.current = false;
      setAuthActionLoading(false);
    }
  };

  const googleLogin = async (): Promise<AuthActionOutcome> => {
    assertFirebaseReady();
    if (actionInFlightRef.current) return 'authenticated';
    actionInFlightRef.current = true;
    setAuthError(null);
    setAuthActionLoading(true);
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });

    try {
      // Trigger signInWithPopup immediately inside the user click gesture (no pre-popup awaits)
      const result = await signInWithPopup(auth, provider);
      void setPersistence(auth, browserLocalPersistence).catch(() => undefined);
      setSessionStartTime(Date.now());
      setUser(buildFallbackUser(result.user));
      void ensureUserDocuments(result.user, { provider: 'google.com' });
      return 'authenticated';
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-browser') {
        const alreadyAttempted =
          typeof sessionStorage !== 'undefined' &&
          sessionStorage.getItem(GOOGLE_REDIRECT_PENDING_KEY) === '1';
        if (alreadyAttempted) {
          sessionStorage.removeItem(GOOGLE_REDIRECT_PENDING_KEY);
          throw new Error(
            'Google redirect sign-in did not complete cleanly. Please allow popups for this site and verify Authorized Domains in Firebase Console.'
          );
        }
        if (typeof sessionStorage !== 'undefined') {
          sessionStorage.setItem(GOOGLE_REDIRECT_PENDING_KEY, '1');
        }
        await signInWithRedirect(auth, provider);
        return 'redirecting';
      }
      throw new Error(getFriendlyAuthError(err));
    } finally {
      actionInFlightRef.current = false;
      setAuthActionLoading(false);
    }
  };

  const continueAsGuest = async () => {
    assertFirebaseReady();
    if (actionInFlightRef.current) return;
    actionInFlightRef.current = true;
    setAuthError(null);
    setAuthActionLoading(true);
    try {
      await setPersistence(auth, browserSessionPersistence);
      const result = await signInAnonymously(auth);
      setSessionStartTime(Date.now());
      setUser(buildFallbackUser(result.user));
      void ensureUserDocuments(result.user, {
        firstName: 'Guest',
        lastName: 'Analyst',
        provider: 'anonymous',
        rememberLogin: false,
      });
    } catch (err) {
      throw new Error(getFriendlyAuthError(err));
    } finally {
      actionInFlightRef.current = false;
      setAuthActionLoading(false);
    }
  };

  const logout = async () => {
    setAuthActionLoading(true);
    try {
      const currentUser = auth.currentUser;
      if (currentUser?.isAnonymous) {
        try {
          const uid = currentUser.uid;
          await settleWithinMs(
            (async () => {
              const historyColRef = collection(db, 'users', uid, 'history');
              const snapshot = await getDocs(historyColRef);
              await Promise.all(snapshot.docs.map((d) => deleteDoc(d.ref)));
              await Promise.all([
                deleteDoc(doc(db, 'users', uid, 'profile', 'details')).catch(() => undefined),
                deleteDoc(doc(db, 'users', uid, 'settings', 'preferences')).catch(() => undefined),
                deleteDoc(doc(db, 'users', uid, 'stats', 'securityScore')).catch(() => undefined),
              ]);
            })(),
            2000
          );
          await currentUser.delete().catch(() => undefined);
        } catch (cleanupErr) {
          console.warn('Guest session cleanup warning:', cleanupErr);
        }
      }

      await signOut(auth);
      aiCache.clear();
      sessionStorage.removeItem('cs_start_time');
      localStorage.removeItem('cs_user');
      localStorage.removeItem('cs_guest');
      localStorage.removeItem('cs_start_time');
      setFirebaseUser(null);
      setUser(null);
      setGuestMode(false);
      setSessionStartTime(null);
      setProfileSyncWarning(null);
    } catch (err) {
      console.error('Logout error:', err);
      throw new Error(getFriendlyAuthError(err));
    } finally {
      setAuthActionLoading(false);
    }
  };

  const sendPasswordReset = async (email: string) => {
    const cleaned = email.trim();
    if (!cleaned) {
      throw new Error('Please enter your email address first.');
    }
    try {
      await sendPasswordResetEmail(auth, cleaned);
    } catch (err) {
      throw new Error(getFriendlyAuthError(err));
    }
  };

  const updateUserProfileData = async (updates: { firstName: string; lastName: string }) => {
    const fbUser = auth.currentUser;
    if (!fbUser || fbUser.isAnonymous) {
      throw new Error('Sign in with a registered account to update your profile.');
    }
    const firstName = updates.firstName.trim();
    const lastName = updates.lastName.trim();
    if (!firstName) {
      throw new Error('First name is required.');
    }

    await updateProfile(fbUser, { displayName: `${firstName} ${lastName}`.trim() }).catch(() => undefined);
    const profileRef = doc(db, 'users', fbUser.uid, 'profile', 'details');
    await setDoc(profileRef, { firstName, lastName }, { merge: true });
    setUser((prev) =>
      prev
        ? {
            ...prev,
            firstName,
            lastName,
            displayName: `${firstName}${lastName ? ` ${lastName}` : ''}`.trim(),
          }
        : prev
    );
  };

  const updatePreferences = async (updates: Partial<UserPreferences>) => {
    syncDarkThemeBaseline();
    if (updates.reducedMotion !== undefined) {
      localStorage.setItem('cfg_motion', updates.reducedMotion.toString());
    }
    if (updates.saveHistory !== undefined) {
      localStorage.setItem('cfg_save_history', updates.saveHistory.toString());
    }
    if (updates.rememberLogin !== undefined) {
      localStorage.setItem('cfg_remember_login', updates.rememberLogin.toString());
    }
    window.dispatchEvent(new Event('settings-update'));

    setUser((prev) =>
      prev ? { ...prev, preferences: { ...prev.preferences, ...updates } } : prev
    );

    const fbUser = auth.currentUser;
    if (fbUser && !fbUser.isAnonymous) {
      const settingsRef = doc(db, 'users', fbUser.uid, 'settings', 'preferences');
      await setDoc(settingsRef, updates, { merge: true });
    }
  };

  const isAuthenticated = firebaseUser !== null && (user !== null || guestMode);

  return (
    <AuthContext.Provider
      value={{
        user,
        firebaseUser,
        guestMode,
        sessionStartTime,
        isAuthenticated,
        loading,
        authActionLoading,
        authError,
        clearAuthError,
        profileSyncWarning,
        firebaseStatus,
        login,
        signup,
        googleLogin,
        continueAsGuest,
        logout,
        sendPasswordReset,
        updateUserProfileData,
        updatePreferences,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

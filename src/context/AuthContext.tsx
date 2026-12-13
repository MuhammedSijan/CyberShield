import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { auth, db } from '../firebase/firebase';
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

interface AuthContextType {
  user: User | null;
  firebaseUser: FirebaseUser | null;
  guestMode: boolean;
  sessionStartTime: number | null;
  isAuthenticated: boolean;
  loading: boolean;
  authActionLoading: boolean;
  profileSyncWarning: string | null;
  login: (email: string, password: string, rememberMe: boolean) => Promise<void>;
  signup: (details: SignupDetails) => Promise<void>;
  googleLogin: () => Promise<void>;
  continueAsGuest: () => Promise<void>;
  logout: () => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  updateUserProfileData: (updates: { firstName: string; lastName: string }) => Promise<void>;
  updatePreferences: (updates: Partial<UserPreferences>) => Promise<void>;
}

const DEFAULT_PREFERENCES: UserPreferences = {
  theme: 'light',
  reducedMotion: false,
  rememberLogin: true,
  saveHistory: true,
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function applyThemeToDocument(theme: UserPreferences['theme']) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const resolvedDark =
    theme === 'dark' ||
    (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);

  if (resolvedDark) {
    root.classList.add('dark');
    root.classList.remove('light');
  } else {
    root.classList.add('light');
    root.classList.remove('dark');
  }
  localStorage.setItem('theme', theme);
}

function buildFallbackUser(fbUser: FirebaseUser): User {
  const rawName = fbUser.displayName?.trim() || '';
  const nameParts = rawName ? rawName.split(/\s+/) : [];
  const firstName = fbUser.isAnonymous ? 'Guest' : nameParts[0] || fbUser.email?.split('@')[0] || 'User';
  const lastName = fbUser.isAnonymous ? 'Analyst' : nameParts.slice(1).join(' ');
  const displayName = `${firstName}${lastName ? ` ${lastName}` : ''}`.trim();

  const savedTheme = (localStorage.getItem('theme') as UserPreferences['theme']) || 'light';

  return {
    uid: fbUser.uid,
    firstName,
    lastName,
    displayName,
    email: fbUser.email || '',
    photoURL: fbUser.photoURL || '',
    provider: fbUser.providerData[0]?.providerId || (fbUser.isAnonymous ? 'anonymous' : 'password'),
    createdAt: fbUser.metadata.creationTime || new Date().toISOString(),
    lastLogin: fbUser.metadata.lastSignInTime || new Date().toISOString(),
    preferences: {
      ...DEFAULT_PREFERENCES,
      theme: savedTheme,
    },
  };
}

function getFriendlyAuthError(error: unknown): string {
  const err = error as { code?: string; message?: string } | null;
  if (err?.code) {
    switch (err.code) {
      case 'auth/weak-password':
        return 'Password is too weak. Use at least 8 characters with letters, numbers, and symbols.';
      case 'auth/email-already-in-use':
        return 'An account with this email already exists. Please sign in instead.';
      case 'auth/invalid-email':
        return 'Please enter a valid email address.';
      case 'auth/wrong-password':
      case 'auth/user-not-found':
      case 'auth/invalid-credential':
        return 'Invalid email or password. Please verify your credentials and try again.';
      case 'auth/popup-blocked':
        return 'Sign-in popup was blocked. Redirecting to Google sign-in...';
      case 'auth/popup-closed-by-user':
      case 'auth/cancelled-popup-request':
        return 'Google sign-in was cancelled before completion.';
      case 'auth/account-exists-with-different-credential':
        return 'An account already exists with this email using a different sign-in method.';
      case 'auth/unauthorized-domain':
        return 'This domain is not authorized for Google authentication in Firebase Console.';
      case 'auth/operation-not-allowed':
        return 'This authentication method is not enabled in Firebase Console.';
      case 'auth/network-request-failed':
        return 'Network error while contacting authentication service. Check your connection.';
      case 'auth/user-disabled':
        return 'This account has been disabled.';
      case 'auth/too-many-requests':
        return 'Too many attempts. Please wait a moment before trying again.';
      case 'permission-denied':
      case 'firestore/permission-denied':
        return 'Database permissions prevented profile sync, but your session remains active.';
      default:
        return err.message || 'An unexpected authentication error occurred.';
    }
  }
  return err?.message || 'An unexpected error occurred.';
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [guestMode, setGuestMode] = useState(false);
  const [sessionStartTime, setSessionStartTime] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [authActionLoading, setAuthActionLoading] = useState(false);
  const [profileSyncWarning, setProfileSyncWarning] = useState<string | null>(null);

  // Prevents duplicate document initialization races between signup/googleLogin and onAuthStateChanged
  const initializingUidsRef = useRef<Set<string>>(new Set());

  const ensureUserDocuments = useCallback(
    async (
      fbUser: FirebaseUser,
      overrides?: { firstName?: string; lastName?: string; provider?: string; rememberLogin?: boolean }
    ) => {
      const uid = fbUser.uid;
      if (initializingUidsRef.current.has(uid)) return;
      initializingUidsRef.current.add(uid);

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

        if (!profileSnap.exists()) {
          const firstName = overrides?.firstName?.trim() || fallback.firstName;
          const lastName = overrides?.lastName?.trim() ?? fallback.lastName;
          writes.push(
            setDoc(profileRef, {
              firstName,
              lastName,
              email: fbUser.email || '',
              photoURL: fbUser.photoURL || '',
              provider: overrides?.provider || fallback.provider,
              createdAt: nowISO,
              lastLogin: nowISO,
            })
          );
        } else {
          writes.push(
            updateDoc(profileRef, {
              lastLogin: nowISO,
              ...(fbUser.photoURL ? { photoURL: fbUser.photoURL } : {}),
            }).catch(() => undefined)
          );
        }

        if (!settingsSnap.exists()) {
          writes.push(
            setDoc(settingsRef, {
              ...DEFAULT_PREFERENCES,
              rememberLogin: overrides?.rememberLogin ?? true,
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
        initializingUidsRef.current.delete(uid);
      }
    },
    []
  );

  useEffect(() => {
    let isMounted = true;
    let unsubscribeProfile: () => void = () => {};
    let unsubscribeSettings: () => void = () => {};

    // Resolve any pending Google signInWithRedirect result
    getRedirectResult(auth)
      .then((redirectResult) => {
        if (redirectResult?.user && isMounted) {
          void ensureUserDocuments(redirectResult.user, { provider: 'google.com' });
        }
      })
      .catch((err) => {
        console.warn('Google redirect resolution note:', err);
      });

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
              theme: data.theme || DEFAULT_PREFERENCES.theme,
              reducedMotion: Boolean(data.reducedMotion),
              rememberLogin: data.rememberLogin ?? true,
              saveHistory: data.saveHistory ?? true,
            };
            applyThemeToDocument(mergedPrefs.theme);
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

  const login = async (email: string, password: string, rememberMe: boolean) => {
    if (!email.trim() || !password) {
      throw new Error('Email and password are required.');
    }
    setAuthActionLoading(true);
    try {
      await setPersistence(auth, rememberMe ? browserLocalPersistence : browserSessionPersistence);
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      setSessionStartTime(Date.now());
      void ensureUserDocuments(cred.user, { rememberLogin: rememberMe });
    } catch (err) {
      throw new Error(getFriendlyAuthError(err));
    } finally {
      setAuthActionLoading(false);
    }
  };

  const signup = async (details: SignupDetails) => {
    const firstName = details.firstName.trim();
    const lastName = details.lastName.trim();
    const email = details.email.trim();
    if (!firstName || !lastName || !email || !details.password) {
      throw new Error('All required registration fields must be completed.');
    }
    setAuthActionLoading(true);
    try {
      await setPersistence(auth, browserLocalPersistence);
      const cred = await createUserWithEmailAndPassword(auth, email, details.password);
      await updateProfile(cred.user, {
        displayName: `${firstName} ${lastName}`.trim(),
      }).catch(() => undefined);

      setSessionStartTime(Date.now());
      await ensureUserDocuments(cred.user, {
        firstName,
        lastName,
        provider: 'password',
        rememberLogin: true,
      });
    } catch (err) {
      throw new Error(getFriendlyAuthError(err));
    } finally {
      setAuthActionLoading(false);
    }
  };

  const googleLogin = async () => {
    setAuthActionLoading(true);
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });

    try {
      await setPersistence(auth, browserLocalPersistence);
      const result = await signInWithPopup(auth, provider);
      setSessionStartTime(Date.now());
      await ensureUserDocuments(result.user, { provider: 'google.com' });
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-browser') {
        await signInWithRedirect(auth, provider);
        return;
      }
      throw new Error(getFriendlyAuthError(err));
    } finally {
      setAuthActionLoading(false);
    }
  };

  const continueAsGuest = async () => {
    setAuthActionLoading(true);
    try {
      await setPersistence(auth, browserSessionPersistence);
      const result = await signInAnonymously(auth);
      setSessionStartTime(Date.now());
      await ensureUserDocuments(result.user, {
        firstName: 'Guest',
        lastName: 'Analyst',
        provider: 'anonymous',
        rememberLogin: false,
      });
    } catch (err) {
      throw new Error(getFriendlyAuthError(err));
    } finally {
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
          const historyColRef = collection(db, 'users', uid, 'history');
          const snapshot = await getDocs(historyColRef);
          await Promise.all(snapshot.docs.map((d) => deleteDoc(d.ref)));
          await Promise.all([
            deleteDoc(doc(db, 'users', uid, 'profile', 'details')).catch(() => undefined),
            deleteDoc(doc(db, 'users', uid, 'settings', 'preferences')).catch(() => undefined),
            deleteDoc(doc(db, 'users', uid, 'stats', 'securityScore')).catch(() => undefined),
          ]);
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
    if (updates.theme) {
      applyThemeToDocument(updates.theme);
    }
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
        profileSyncWarning,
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

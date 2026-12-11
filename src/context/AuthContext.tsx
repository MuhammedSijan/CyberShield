import React, { createContext, useContext, useState, useEffect } from 'react';
import { auth, db } from '../firebase/firebase';
import { 
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  signInAnonymously,
  signOut,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
  sendPasswordResetEmail
} from 'firebase/auth';
import { 
  doc, 
  getDoc, 
  setDoc, 
  updateDoc, 
  onSnapshot,
  deleteDoc,
  collection,
  getDocs
} from 'firebase/firestore';

export interface User {
  uid: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  age?: number;
  gender?: string;
  photoURL?: string;
  provider: string;
  createdAt: string;
  lastLogin: string;
  securityScore: number;
  totalScans: number;
  preferences: {
    theme: 'light' | 'dark' | 'system';
    animations: boolean;
    backgroundEffects: boolean;
    particles: boolean;
    reducedMotion: boolean;
    rememberLogin: boolean;
    [key: string]: any;
  };
}

interface AuthContextType {
  user: User | null;
  guestMode: boolean;
  sessionStartTime: number | null;
  isAuthenticated: boolean;
  loading: boolean;
  login: (email: string, password: string, rememberMe: boolean) => Promise<void>;
  signup: (details: Omit<User, 'email' | 'uid' | 'createdAt' | 'lastLogin' | 'securityScore' | 'totalScans' | 'preferences' | 'provider'> & { email: string; phone: string; gender: string; age: number; password?: string }) => Promise<void>;
  googleLogin: () => Promise<void>;
  continueAsGuest: () => Promise<void>;
  logout: () => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [guestMode, setGuestMode] = useState(false);
  const [sessionStartTime, setSessionStartTime] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  // Monitor auth state changes and sync with Firestore
  useEffect(() => {
    let unsubscribeProfile: () => void = () => {};
    let unsubscribeSettings: () => void = () => {};
    let unsubscribeStats: () => void = () => {};

    const unsubscribeAuth = onAuthStateChanged(auth, async (firebaseUser) => {
      // Clean up previous snapshot listeners if they exist
      unsubscribeProfile();
      unsubscribeSettings();
      unsubscribeStats();

      if (!firebaseUser) {
        setUser(null);
        setGuestMode(false);
        setSessionStartTime(null);
        setLoading(false);
        return;
      }

      // Always set loading to true while we load user subcollections
      setLoading(true);

      const profileRef = doc(db, 'users', firebaseUser.uid, 'profile', 'details');
      const settingsRef = doc(db, 'users', firebaseUser.uid, 'settings', 'preferences');
      const statsRef = doc(db, 'users', firebaseUser.uid, 'stats', 'securityScore');

      let profileData: any = null;
      let settingsData: any = null;
      let statsData: any = null;

      let isProfileLoaded = false;
      let isSettingsLoaded = false;
      let isStatsLoaded = false;

      let safetyTimeout: any = null;

      const checkAndSetUser = () => {
        if (safetyTimeout) {
          clearTimeout(safetyTimeout);
          safetyTimeout = null;
        }
        if (!isProfileLoaded || !isSettingsLoaded || !isStatsLoaded) return;

        const preferences = settingsData || {
          theme: 'dark',
          animations: true,
          backgroundEffects: true,
          particles: true,
          reducedMotion: false,
          rememberLogin: true
        };

        const securityScore = statsData?.securityScore ?? 100;
        const totalScans = statsData?.totalScans ?? 0;

        // Sync settings from Firestore preferences to localStorage and document classList
        if (preferences) {
          const theme = preferences.theme || 'dark';
          localStorage.setItem('theme', theme);
          const root = document.documentElement;
          if (theme === 'dark') {
            root.classList.add('dark');
            root.classList.remove('light');
          } else if (theme === 'light') {
            root.classList.add('light');
            root.classList.remove('dark');
          } else {
            const systemDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
            if (systemDark) {
              root.classList.add('dark');
              root.classList.remove('light');
            } else {
              root.classList.add('light');
              root.classList.remove('dark');
            }
          }
          if (preferences.animations !== undefined) localStorage.setItem('cfg_anim', preferences.animations.toString());
          if (preferences.reducedMotion !== undefined) localStorage.setItem('cfg_motion', preferences.reducedMotion.toString());
          if (preferences.particles !== undefined) localStorage.setItem('cfg_bg_particle', preferences.particles.toString());
          if (preferences.backgroundEffects !== undefined) localStorage.setItem('cfg_bg_grid', preferences.backgroundEffects.toString());
          if (preferences.rememberLogin !== undefined) localStorage.setItem('cfg_remember_login', preferences.rememberLogin.toString());

          // Fire settings update trigger so visual canvases reload
          window.dispatchEvent(new Event('settings-update'));
        }

        if (firebaseUser.isAnonymous) {
          setUser(null);
          setGuestMode(true);
        } else {
          setUser({
            uid: firebaseUser.uid,
            firstName: profileData?.firstName || 'User',
            lastName: profileData?.lastName || '',
            email: profileData?.email || firebaseUser.email || '',
            phone: profileData?.phone || '',
            age: profileData?.age,
            gender: profileData?.gender,
            photoURL: profileData?.photoURL || firebaseUser.photoURL || '',
            provider: profileData?.provider || 'password',
            createdAt: profileData?.createdAt || new Date().toISOString(),
            lastLogin: profileData?.lastLogin || new Date().toISOString(),
            securityScore: securityScore,
            totalScans: totalScans,
            preferences: preferences
          });
          setGuestMode(false);
        }

        // Session Time restore/setup
        const savedTime = localStorage.getItem('cs_start_time') || sessionStorage.getItem('cs_start_time');
        const now = Date.now();
        if (savedTime) {
          setSessionStartTime(parseInt(savedTime));
        } else {
          setSessionStartTime(now);
          if (localStorage.getItem('cfg_remember_login') !== 'false') {
            localStorage.setItem('cs_start_time', now.toString());
          } else {
            sessionStorage.setItem('cs_start_time', now.toString());
          }
        }

        setLoading(false);
      };

      unsubscribeProfile = onSnapshot(profileRef, async (snap) => {
        if (!snap.exists()) {
          // Auto-create profile details document if it's missing in Firestore
          const displayName = firebaseUser.displayName || 'Google User';
          const [firstName, ...lastNameParts] = displayName.split(' ');
          const lastName = lastNameParts.join(' ');
          
          const profileDoc = {
            firstName: firstName || 'User',
            lastName: lastName || '',
            email: firebaseUser.email || '',
            phone: '',
            age: 25,
            gender: 'Prefer not to say',
            photoURL: firebaseUser.photoURL || '',
            provider: firebaseUser.providerData[0]?.providerId || (firebaseUser.isAnonymous ? 'anonymous' : 'password'),
            createdAt: new Date().toISOString(),
            lastLogin: new Date().toISOString()
          };
          try {
            await setDoc(profileRef, profileDoc);
          } catch (e) {
            console.error("Auto-creating profile document failed:", e);
          }
          profileData = profileDoc;
        } else {
          profileData = snap.data();
        }
        isProfileLoaded = true;
        checkAndSetUser();
      }, (error) => {
        console.error("Profile listen error:", error);
        isProfileLoaded = true;
        checkAndSetUser();
      });

      unsubscribeSettings = onSnapshot(settingsRef, async (snap) => {
        if (!snap.exists()) {
          // Auto-create settings preferences document if it's missing in Firestore
          const settingsDoc = {
            theme: 'dark',
            animations: true,
            backgroundEffects: true,
            particles: true,
            reducedMotion: false,
            rememberLogin: true
          };
          try {
            await setDoc(settingsRef, settingsDoc);
          } catch (e) {
            console.error("Auto-creating settings document failed:", e);
          }
          settingsData = settingsDoc;
        } else {
          settingsData = snap.data();
        }
        isSettingsLoaded = true;
        checkAndSetUser();
      }, (error) => {
        console.error("Settings listen error:", error);
        isSettingsLoaded = true;
        checkAndSetUser();
      });

      unsubscribeStats = onSnapshot(statsRef, async (snap) => {
        if (!snap.exists()) {
          // Auto-create score statistics document if it's missing in Firestore
          const statsDoc = {
            securityScore: 100,
            totalScans: 0
          };
          try {
            await setDoc(statsRef, statsDoc);
          } catch (e) {
            console.error("Auto-creating stats document failed:", e);
          }
          statsData = statsDoc;
        } else {
          statsData = snap.data();
        }
        isStatsLoaded = true;
        checkAndSetUser();
      }, (error) => {
        console.error("Stats listen error:", error);
        isStatsLoaded = true;
        checkAndSetUser();
      });

      safetyTimeout = setTimeout(() => {
        if (!isProfileLoaded || !isSettingsLoaded || !isStatsLoaded) {
          isProfileLoaded = true;
          isSettingsLoaded = true;
          isStatsLoaded = true;
          checkAndSetUser();
        }
      }, 1000);

    }, (error) => {
      console.error("onAuthStateChanged error:", error);
      setLoading(false);
    });

    return () => {
      unsubscribeAuth();
      unsubscribeProfile();
      unsubscribeSettings();
      unsubscribeStats();
    };
  }, []);

  const getFriendlyErrorMessage = (error: any): string => {
    if (error && error.code) {
      switch (error.code) {
        case 'auth/weak-password':
          return 'The password is too weak. Please use at least 6 characters.';
        case 'auth/email-already-in-use':
          return 'This email address is already registered. Please sign in instead.';
        case 'auth/wrong-password':
        case 'auth/user-not-found':
        case 'auth/invalid-credential':
          return 'Invalid email or password combination. Please try again.';
        case 'auth/popup-blocked':
          return 'Google Sign In popup was blocked by your browser. Please allow popups for this site.';
        case 'auth/network-request-failed':
          return 'A network error occurred. Please check your internet connection.';
        case 'auth/user-disabled':
          return 'This user account has been disabled. Please contact support.';
        case 'auth/too-many-requests':
          return 'Too many login attempts. Please try again later.';
        case 'firestore/permission-denied':
          return 'Database permission denied. Please verify your credentials.';
        default:
          return error.message || 'An unexpected authentication error occurred.';
      }
    }
    return error?.message || 'An unexpected error occurred.';
  };

  const login = async (email: string, password: string, rememberMe: boolean) => {
    if (!password) {
      throw new Error("Password is required");
    }
    setLoading(true);
    try {
      // Set remember me persistence rules
      await setPersistence(auth, rememberMe ? browserLocalPersistence : browserSessionPersistence);

      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      const firebaseUser = userCredential.user;

      const now = Date.now();
      setSessionStartTime(now);
      if (rememberMe) {
        localStorage.setItem('cs_start_time', now.toString());
      } else {
        sessionStorage.setItem('cs_start_time', now.toString());
      }

      const profileRef = doc(db, 'users', firebaseUser.uid, 'profile', 'details');
      await updateDoc(profileRef, {
        lastLogin: new Date().toISOString()
      }).catch((err) => console.error("Failed to update lastLogin:", err));
    } catch (err: any) {
      setLoading(false);
      throw new Error(getFriendlyErrorMessage(err));
    }
  };

  const signup = async (details: Omit<User, 'email' | 'uid' | 'createdAt' | 'lastLogin' | 'securityScore' | 'totalScans' | 'preferences' | 'provider'> & { email: string; phone: string; gender: string; age: number; password?: string }) => {
    if (!details.password) {
      throw new Error("Password is required for registration");
    }
    setLoading(true);
    try {
      const userCredential = await createUserWithEmailAndPassword(auth, details.email, details.password);
      const firebaseUser = userCredential.user;

      const now = Date.now();
      setSessionStartTime(now);
      localStorage.setItem('cs_start_time', now.toString());

      const uid = firebaseUser.uid;
      const nowISO = new Date().toISOString();

      const profileDoc = {
        firstName: details.firstName,
        lastName: details.lastName,
        email: details.email,
        phone: details.phone || '',
        age: details.age || null,
        gender: details.gender || 'Prefer not to say',
        photoURL: '',
        provider: 'password',
        createdAt: nowISO,
        lastLogin: nowISO
      };

      const settingsDoc = {
        theme: 'dark',
        animations: true,
        backgroundEffects: true,
        particles: true,
        reducedMotion: false,
        rememberLogin: true
      };

      const statsDoc = {
        securityScore: 100,
        totalScans: 0
      };

      await setDoc(doc(db, 'users', uid, 'profile', 'details'), profileDoc);
      await setDoc(doc(db, 'users', uid, 'settings', 'preferences'), settingsDoc);
      await setDoc(doc(db, 'users', uid, 'stats', 'securityScore'), statsDoc);
    } catch (err: any) {
      setLoading(false);
      throw new Error(getFriendlyErrorMessage(err));
    }
  };

  const googleLogin = async () => {
    setLoading(true);
    try {
      const provider = new GoogleAuthProvider();
      const result = await signInWithPopup(auth, provider);
      const firebaseUser = result.user;

      const uid = firebaseUser.uid;
      const profileRef = doc(db, 'users', uid, 'profile', 'details');
      const profileSnap = await getDoc(profileRef);
      const nowISO = new Date().toISOString();

      const now = Date.now();
      setSessionStartTime(now);
      localStorage.setItem('cs_start_time', now.toString());

      if (!profileSnap.exists()) {
        const displayName = firebaseUser.displayName || 'Google User';
        const [firstName, ...lastNameParts] = displayName.split(' ');
        const lastName = lastNameParts.join(' ');

        const profileDoc = {
          firstName: firstName || 'Google',
          lastName: lastName || 'User',
          email: firebaseUser.email || '',
          phone: firebaseUser.phoneNumber || '',
          age: 25,
          gender: 'Prefer not to say',
          photoURL: firebaseUser.photoURL || '',
          provider: 'google.com',
          createdAt: nowISO,
          lastLogin: nowISO
        };

        const settingsDoc = {
          theme: 'dark',
          animations: true,
          backgroundEffects: true,
          particles: true,
          reducedMotion: false,
          rememberLogin: true
        };

        const statsDoc = {
          securityScore: 100,
          totalScans: 0
        };

        await setDoc(doc(db, 'users', uid, 'profile', 'details'), profileDoc);
        await setDoc(doc(db, 'users', uid, 'settings', 'preferences'), settingsDoc);
        await setDoc(doc(db, 'users', uid, 'stats', 'securityScore'), statsDoc);
      } else {
        await updateDoc(profileRef, {
          lastLogin: nowISO
        });
      }
    } catch (err: any) {
      setLoading(false);
      throw new Error(getFriendlyErrorMessage(err));
    }
  };

  const continueAsGuest = async () => {
    setLoading(true);
    try {
      const result = await signInAnonymously(auth);
      const firebaseUser = result.user;

      const now = Date.now();
      setSessionStartTime(now);
      localStorage.setItem('cs_start_time', now.toString());

      const uid = firebaseUser.uid;
      const nowISO = new Date().toISOString();

      const profileDoc = {
        firstName: 'Guest',
        lastName: 'User',
        email: '',
        phone: '',
        age: null,
        gender: 'Prefer not to say',
        photoURL: '',
        provider: 'anonymous',
        createdAt: nowISO,
        lastLogin: nowISO
      };

      const settingsDoc = {
        theme: 'dark',
        animations: true,
        backgroundEffects: true,
        particles: true,
        reducedMotion: false,
        rememberLogin: true
      };

      const statsDoc = {
        securityScore: 100,
        totalScans: 0
      };

      await setDoc(doc(db, 'users', uid, 'profile', 'details'), profileDoc);
      await setDoc(doc(db, 'users', uid, 'settings', 'preferences'), settingsDoc);
      await setDoc(doc(db, 'users', uid, 'stats', 'securityScore'), statsDoc);
    } catch (err: any) {
      setLoading(false);
      throw new Error(getFriendlyErrorMessage(err));
    }
  };

  const logout = async () => {
    setLoading(true);
    try {
      const currentUser = auth.currentUser;
      // Wipe anonymous data before deleting user sessions
      if (currentUser && currentUser.isAnonymous) {
        try {
          const uid = currentUser.uid;
          const historyColRef = collection(db, 'users', uid, 'history');
          const snapshot = await getDocs(historyColRef);
          const deletePromises = snapshot.docs.map(doc => deleteDoc(doc.ref));
          await Promise.all(deletePromises);

          await deleteDoc(doc(db, 'users', uid, 'profile', 'details'));
          await deleteDoc(doc(db, 'users', uid, 'settings', 'preferences'));
          await deleteDoc(doc(db, 'users', uid, 'stats', 'securityScore'));

          await currentUser.delete();
        } catch (e) {
          console.error("Failed to clean up guest session data:", e);
        }
      }

      await signOut(auth);
      setUser(null);
      setGuestMode(false);
      setSessionStartTime(null);
      localStorage.removeItem('cs_user');
      localStorage.removeItem('cs_guest');
      localStorage.removeItem('cs_start_time');
      sessionStorage.removeItem('cs_user');
      sessionStorage.removeItem('cs_start_time');
    } catch (e) {
      console.error("Logout error:", e);
    } finally {
      setLoading(false);
    }
  };

  const sendPasswordReset = async (email: string) => {
    try {
      await sendPasswordResetEmail(auth, email);
    } catch (err: any) {
      throw new Error(getFriendlyErrorMessage(err));
    }
  };

  const isAuthenticated = user !== null || guestMode;

  return (
    <AuthContext.Provider value={{
      user,
      guestMode,
      sessionStartTime,
      isAuthenticated,
      loading,
      login,
      signup,
      googleLogin,
      continueAsGuest,
      logout,
      sendPasswordReset
    }}>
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

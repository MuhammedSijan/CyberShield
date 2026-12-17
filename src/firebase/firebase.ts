import { initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, type Auth } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator, type Firestore } from 'firebase/firestore';
import { getFunctions, connectFunctionsEmulator, type Functions } from 'firebase/functions';
import { initializeAppCheck, ReCaptchaV3Provider } from 'firebase/app-check';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY?.trim() || '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim() || '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim() || '',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET?.trim() || '',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim() || '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID?.trim() || '',
};

export interface FirebaseRuntimeStatus {
  configured: boolean;
  missingKeys: string[];
  invalidKeys: string[];
  mode: 'emulator' | 'production' | 'unconfigured';
  emulatorServices: {
    auth: boolean;
    firestore: boolean;
    functions: boolean;
  };
  appCheckEnabled: boolean;
  error?: string;
}

const REQUIRED_ENV_ENTRIES: Array<[keyof typeof firebaseConfig, string]> = [
  ['apiKey', 'VITE_FIREBASE_API_KEY'],
  ['authDomain', 'VITE_FIREBASE_AUTH_DOMAIN'],
  ['projectId', 'VITE_FIREBASE_PROJECT_ID'],
  ['storageBucket', 'VITE_FIREBASE_STORAGE_BUCKET'],
  ['messagingSenderId', 'VITE_FIREBASE_MESSAGING_SENDER_ID'],
  ['appId', 'VITE_FIREBASE_APP_ID'],
];

function isPlaceholderConfigValue(val: string): boolean {
  const lower = val.toLowerCase();
  return (
    !val ||
    lower.startsWith('your_') ||
    lower === 'replace_me' ||
    lower.includes('your_project_id') ||
    lower.includes('your_firebase_')
  );
}

const missingKeys: string[] = [];
const invalidKeys: string[] = [];

for (const [field, envKey] of REQUIRED_ENV_ENTRIES) {
  const value = firebaseConfig[field];
  if (!value) {
    missingKeys.push(envKey);
  } else if (isPlaceholderConfigValue(value)) {
    invalidKeys.push(envKey);
  }
}

export const isFirebaseConfigured = missingKeys.length === 0 && invalidKeys.length === 0;

const emulatorRequested = import.meta.env.VITE_USE_FIREBASE_EMULATOR === 'true';
const functionsEmulatorOnly = import.meta.env.VITE_USE_FUNCTIONS_EMULATOR_ONLY === 'true';

export const firebaseStatus: FirebaseRuntimeStatus = {
  configured: isFirebaseConfigured,
  missingKeys,
  invalidKeys,
  mode: !isFirebaseConfigured
    ? 'unconfigured'
    : emulatorRequested
      ? 'emulator'
      : 'production',
  emulatorServices: {
    auth: false,
    firestore: false,
    functions: false,
  },
  appCheckEnabled: false,
  error: !isFirebaseConfigured
    ? `Missing or placeholder Firebase client settings: ${[...missingKeys, ...invalidKeys].join(', ')}`
    : emulatorRequested && !import.meta.env.DEV
      ? 'VITE_USE_FIREBASE_EMULATOR is enabled outside development mode; refusing silent production fallback.'
      : undefined,
};

let app: FirebaseApp;
let auth: Auth;
let db: Firestore;
let functions: Functions;
export let appCheckInitialized = false;

try {
  // Always initialize with sanitized placeholder fallbacks if unconfigured so the app renders
  // actionable configuration diagnostics rather than white-screening on module import.
  app = initializeApp(
    isFirebaseConfigured
      ? firebaseConfig
      : {
          apiKey: firebaseConfig.apiKey || 'unconfigured-api-key',
          authDomain: firebaseConfig.authDomain || 'localhost',
          projectId: firebaseConfig.projectId || 'cybershield-unconfigured',
          appId: firebaseConfig.appId || '1:000000000000:web:unconfigured',
        }
  );

  if (typeof window !== 'undefined' && isFirebaseConfigured && !emulatorRequested) {
    try {
      const devDebugToken = import.meta.env.VITE_FIREBASE_APPCHECK_DEBUG_TOKEN?.trim();
      if (import.meta.env.DEV && devDebugToken && !isPlaceholderConfigValue(devDebugToken)) {
        (self as typeof self & {
          FIREBASE_APPCHECK_DEBUG_TOKEN?: boolean | string;
        }).FIREBASE_APPCHECK_DEBUG_TOKEN = devDebugToken;
      }

      const recaptchaSiteKey = import.meta.env.VITE_RECAPTCHA_SITE_KEY?.trim();
      const shouldInitAppCheck =
        recaptchaSiteKey &&
        !isPlaceholderConfigValue(recaptchaSiteKey) &&
        (!import.meta.env.DEV || (devDebugToken && !isPlaceholderConfigValue(devDebugToken)));

      if (shouldInitAppCheck) {
        initializeAppCheck(app, {
          provider: new ReCaptchaV3Provider(recaptchaSiteKey),
          isTokenAutoRefreshEnabled: true,
        });
        appCheckInitialized = true;
        firebaseStatus.appCheckEnabled = true;
      } else if (import.meta.env.DEV) {
        console.info(
          'Firebase App Check: skipping dev App Check initialization (no VITE_FIREBASE_APPCHECK_DEBUG_TOKEN set).'
        );
      }
    } catch (error) {
      console.warn('Firebase App Check initialization skipped:', error);
    }
  }

  auth = getAuth(app);
  db = getFirestore(app);
  functions = getFunctions(app, 'us-central1');

  if (emulatorRequested) {
    if (!import.meta.env.DEV) {
      console.error(firebaseStatus.error);
    } else {
      if (!functionsEmulatorOnly) {
        connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
        connectFirestoreEmulator(db, '127.0.0.1', 8080);
        firebaseStatus.emulatorServices.auth = true;
        firebaseStatus.emulatorServices.firestore = true;
      }
      connectFunctionsEmulator(functions, '127.0.0.1', 5001);
      firebaseStatus.emulatorServices.functions = true;
      console.info(
        `Connected Firebase client emulators (auth=${firebaseStatus.emulatorServices.auth}, firestore=${firebaseStatus.emulatorServices.firestore}, functions=${firebaseStatus.emulatorServices.functions})`
      );
    }
  }
} catch (err) {
  firebaseStatus.error =
    err instanceof Error ? err.message : 'Unable to initialize Firebase client SDK.';
  console.error('Firebase initialization error:', err);
  app = app!;
  auth = auth!;
  db = db!;
  functions = functions!;
}

export { auth, db, functions };
export default app;

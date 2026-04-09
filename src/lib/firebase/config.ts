import { initializeApp, getApps, getApp } from 'firebase/app';
import { initializeAppCheck, ReCaptchaV3Provider } from 'firebase/app-check';
import { connectAuthEmulator, getAuth } from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore';
import { connectFunctionsEmulator, getFunctions } from 'firebase/functions';

const useEmulators = process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATORS === 'true';

const firebaseConfig = useEmulators
  ? {
      apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || 'demo-api-key',
      authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || 'localhost',
      projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || 'demo-tinds-rsvp',
      storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || 'demo-tinds-rsvp.appspot.com',
      messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '000000000000',
      appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || '1:000000000000:web:demo',
    }
  : {
      // Firebase client config is supplied through NEXT_PUBLIC_* environment variables.
      apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
      authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
      projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || 'tinds-rsvp-d7c32',
      storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
      messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
      appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
    };

// Initialize Firebase only if it hasn't been initialized already.
const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

const db = getFirestore(app);
const auth = getAuth(app);
const functions = getFunctions(
  app,
  process.env.NEXT_PUBLIC_FIREBASE_FUNCTIONS_REGION || 'us-central1'
);

const globalForFirebase = globalThis as typeof globalThis & {
  __tindsFirebaseEmulatorsConnected?: boolean;
  __tindsAppCheckInitialized?: boolean;
};

if (useEmulators && typeof window !== 'undefined' && !globalForFirebase.__tindsFirebaseEmulatorsConnected) {
  const firestoreHost = process.env.NEXT_PUBLIC_FIRESTORE_EMULATOR_HOST || '127.0.0.1';
  const firestorePort = Number(process.env.NEXT_PUBLIC_FIRESTORE_EMULATOR_PORT || 8088);
  const functionsHost = process.env.NEXT_PUBLIC_FIREBASE_FUNCTIONS_EMULATOR_HOST || '127.0.0.1';
  const functionsPort = Number(process.env.NEXT_PUBLIC_FIREBASE_FUNCTIONS_EMULATOR_PORT || 5001);
  const authHost = process.env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST || '127.0.0.1';
  const authPort = Number(process.env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_PORT || 9099);

  connectFirestoreEmulator(db, firestoreHost, firestorePort);
  connectFunctionsEmulator(functions, functionsHost, functionsPort);
  connectAuthEmulator(auth, `http://${authHost}:${authPort}`, { disableWarnings: true });
  globalForFirebase.__tindsFirebaseEmulatorsConnected = true;
}

const appCheckSiteKey = process.env.NEXT_PUBLIC_FIREBASE_APPCHECK_SITE_KEY?.trim();
const shouldInitializeAppCheck =
  typeof window !== 'undefined' &&
  !useEmulators &&
  Boolean(appCheckSiteKey) &&
  !globalForFirebase.__tindsAppCheckInitialized;

if (shouldInitializeAppCheck && appCheckSiteKey) {
  initializeAppCheck(app, {
    provider: new ReCaptchaV3Provider(appCheckSiteKey),
    isTokenAutoRefreshEnabled: true,
  });
  globalForFirebase.__tindsAppCheckInitialized = true;
}

export { app, db, auth, functions };

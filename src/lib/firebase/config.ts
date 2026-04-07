import { initializeApp, getApps, getApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { getAuth } from 'firebase/auth';

const firebaseConfig = {
  // Firebase client config is supplied through NEXT_PUBLIC_* environment variables.
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || 'tinds-rsvp-d7c32',
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

// Initialize Firebase only if it hasn't been initialized already
const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

const db = getFirestore(app);
const auth = getAuth(app);

const ADMIN_CONFIG = {
  primaryEmail: process.env.NEXT_PUBLIC_ADMIN_EMAIL || 'hello@tinds.com',
  ownerUid: process.env.NEXT_PUBLIC_OWNER_UID || 'DlA5wzeFohS6zRFO3EKTZ1D7N3x1',
};

export { app, db, auth, ADMIN_CONFIG };

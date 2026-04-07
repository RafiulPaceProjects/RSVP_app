import {
  sendSignInLinkToEmail,
  isSignInWithEmailLink,
  signInWithEmailLink,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  type User,
  type ActionCodeSettings,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { auth, db } from './config';
import type { AdminUser } from '@/types/firebase';

const EMAIL_STORAGE_KEY = 'tindz_emailForSignIn';
const GUEST_ID_STORAGE_KEY = 'tindz_guestIdForSignIn';
const PRIMARY_ADMIN_EMAIL = 'hello@tinds.com';

export type AdminAccessFailureReason =
  | 'missing-user'
  | 'missing-email'
  | 'missing-doc'
  | 'inactive'
  | 'wrong-role'
  | 'email-mismatch';

export interface AdminAccessResult {
  allowed: boolean;
  adminDocId: string | null;
  adminUser: AdminUser | null;
  normalizedEmail: string | null;
  reason: AdminAccessFailureReason | null;
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function getAppUrl(): string {
  if (typeof window !== 'undefined') {
    return window.location.origin;
  }

  const configuredUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configuredUrl) {
    return configuredUrl.replace(/\/+$/, '');
  }

  return 'http://localhost:3000';
}

export async function ensureAdminUserRecord(user: User): Promise<void> {
  if (!user.email) {
    return;
  }

  const normalizedEmail = normalizeEmail(user.email);
  if (normalizedEmail !== PRIMARY_ADMIN_EMAIL) {
    return;
  }

  await setDoc(
    doc(db, 'admin_users', user.uid),
    {
      email: normalizedEmail,
      normalizedEmail,
      role: 'admin',
      isActive: true,
      createdAt: serverTimestamp(),
    },
    { merge: true }
  );
}

function isAdminRecordAllowed(
  adminUser: AdminUser,
  normalizedEmail: string
): {
  allowed: boolean;
  reason: Exclude<AdminAccessFailureReason, 'missing-user' | 'missing-email' | 'missing-doc'> | null;
} {
  if (adminUser.isActive !== true) {
    return { allowed: false, reason: 'inactive' };
  }

  if (adminUser.role !== 'admin') {
    return { allowed: false, reason: 'wrong-role' };
  }

  if (normalizeEmail(adminUser.email) !== normalizedEmail) {
    return { allowed: false, reason: 'email-mismatch' };
  }

  return { allowed: true, reason: null };
}

async function findAdminByNormalizedEmail(normalizedEmail: string): Promise<{ id: string; adminUser: AdminUser } | null> {
  // Use the new rule-allowed query to find the admin record by normalizedEmail.
  // This breaks the circularity since the user can query their own email record.
  const q = query(
    collection(db, 'admin_users'),
    where('normalizedEmail', '==', normalizedEmail),
    limit(1)
  );
  
  const snap = await getDocs(q);
  if (!snap.empty) {
    const match = snap.docs[0];
    return {
      id: match.id,
      adminUser: { id: match.id, ...match.data() } as AdminUser,
    };
  }

  return null;
}

export async function getAdminAccess(user: User | null): Promise<AdminAccessResult> {
  if (!user) {
    return {
      allowed: false,
      adminDocId: null,
      adminUser: null,
      normalizedEmail: null,
      reason: 'missing-user',
    };
  }

  if (!user.email) {
    return {
      allowed: false,
      adminDocId: null,
      adminUser: null,
      normalizedEmail: null,
      reason: 'missing-email',
    };
  }

  const normalizedEmail = normalizeEmail(user.email);
  
  // 1. Proactively ensure the primary admin record if this is hello@tinds.com
  await ensureAdminUserRecord(user);

  // 2. Try to lookup by UID first (most direct, always allowed for self)
  const uidSnap = await getDoc(doc(db, 'admin_users', user.uid));
  if (uidSnap.exists()) {
    const adminUser = { id: uidSnap.id, ...uidSnap.data() } as AdminUser;
    const verdict = isAdminRecordAllowed(adminUser, normalizedEmail);
    return {
      allowed: verdict.allowed,
      adminDocId: uidSnap.id,
      adminUser,
      normalizedEmail,
      reason: verdict.reason,
    };
  }

  // 3. Fallback to lookup by normalizedEmail (allowed by new list rule for current auth's email)
  const fallback = await findAdminByNormalizedEmail(normalizedEmail);
  if (!fallback) {
    return {
      allowed: false,
      adminDocId: null,
      adminUser: null,
      normalizedEmail,
      reason: 'missing-doc',
    };
  }

  const verdict = isAdminRecordAllowed(fallback.adminUser, normalizedEmail);
  return {
    allowed: verdict.allowed,
    adminDocId: fallback.id,
    adminUser: fallback.adminUser,
    normalizedEmail,
    reason: verdict.reason,
  };
}

/**
 * Sends a Firebase email sign-in link to the guest's email on file.
 * Stores the email in localStorage so we can complete sign-in on return.
 */
export async function sendVerificationEmail(
  email: string,
  guestId: string
): Promise<void> {
  const normalizedEmail = normalizeEmail(email);
  const actionCodeSettings: ActionCodeSettings = {
    url: `${getAppUrl()}/widget/verify?guestId=${guestId}`,
    handleCodeInApp: true,
  };

  await sendSignInLinkToEmail(auth, normalizedEmail, actionCodeSettings);

  // Firebase requires the email to be saved locally to complete sign-in
  localStorage.setItem(EMAIL_STORAGE_KEY, normalizedEmail);
  localStorage.setItem(GUEST_ID_STORAGE_KEY, guestId);
}

/**
 * Returns true if the current URL is a Firebase email sign-in link.
 */
export function isVerificationLink(url: string): boolean {
  return isSignInWithEmailLink(auth, url);
}

/**
 * Completes email sign-in using the link in the current URL.
 * Retrieves email from localStorage (same-device flow).
 * Throws 'EMAIL_NOT_FOUND' if the user clicked on a different device.
 */
export async function completeEmailVerification(
  emailLink: string
): Promise<{ email: string }> {
  const email = localStorage.getItem(EMAIL_STORAGE_KEY);
  if (!email) throw new Error('EMAIL_NOT_FOUND');

  await signInWithEmailLink(auth, email, emailLink);

  localStorage.removeItem(EMAIL_STORAGE_KEY);
  localStorage.removeItem(GUEST_ID_STORAGE_KEY);

  return { email };
}

/**
 * Completes email sign-in when the user provides their email manually
 * (different-device flow — email not in localStorage).
 */
export async function completeEmailVerificationWithEmail(
  email: string,
  emailLink: string
): Promise<void> {
  await signInWithEmailLink(auth, email, emailLink);
  localStorage.removeItem(EMAIL_STORAGE_KEY);
  localStorage.removeItem(GUEST_ID_STORAGE_KEY);
}

export function signOut() {
  return firebaseSignOut(auth);
}

export function getCurrentUser(): User | null {
  return auth.currentUser;
}

export function onUserChanged(callback: (user: User | null) => void) {
  return onAuthStateChanged(auth, callback);
}

import {
  sendSignInLinkToEmail,
  isSignInWithEmailLink,
  signInWithEmailLink,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  type User,
  type ActionCodeSettings,
} from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from './config';
import { getBrowserTestOverrides } from '@/lib/test-overrides';
import { normalizeEmail } from './email';
import { adminUserSchema } from '@domain/index';
import type { AdminUser } from '@/types/firebase';

const EMAIL_STORAGE_KEY = 'tindz_emailForSignIn';
const GUEST_ID_STORAGE_KEY = 'tindz_guestIdForSignIn';
const EMAIL_CHANGE_STORAGE_KEY = 'tindz_emailChangeEmailForSignIn';
const VERIFIED_GUEST_CONTEXT_STORAGE_KEY = 'tindz_verifiedGuestContext';

export type AdminAccessFailureReason =
  | 'missing-user'
  | 'missing-email'
  | 'missing-doc'
  | 'lookup-failed'
  | 'malformed-doc'
  | 'inactive'
  | 'wrong-role'
  | 'email-mismatch';

export interface VerifiedGuestContext {
  guestId: string;
  verifiedEmail: string;
}

export interface AdminAccessResult {
  allowed: boolean;
  adminDocId: string | null;
  adminUser: AdminUser | null;
  normalizedEmail: string | null;
  reason: AdminAccessFailureReason | null;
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

function isAdminRecordAllowed(
  adminUser: AdminUser,
  normalizedEmail: string
): {
  allowed: boolean;
  reason: Exclude<AdminAccessFailureReason, 'missing-user' | 'missing-email' | 'missing-doc' | 'lookup-failed'> | null;
} {
  if (typeof adminUser.email !== 'string' || adminUser.email.trim().length === 0) {
    return { allowed: false, reason: 'malformed-doc' };
  }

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

export async function getAdminAccess(user: User | null): Promise<AdminAccessResult> {
  const testOverrides = getBrowserTestOverrides();
  if (testOverrides?.getAdminAccess) {
    return testOverrides.getAdminAccess(user);
  }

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

  try {
    const uidSnap = await getDoc(doc(db, 'admin_users', user.uid));
    if (uidSnap.exists()) {
      const parsed = adminUserSchema.safeParse({
        uid: uidSnap.id,
        ...uidSnap.data(),
      });
      if (!parsed.success) {
        return {
          allowed: false,
          adminDocId: uidSnap.id,
          adminUser: null,
          normalizedEmail,
          reason: 'malformed-doc',
        };
      }

      const adminUser = parsed.data as unknown as AdminUser;
      const verdict = isAdminRecordAllowed(adminUser, normalizedEmail);
      return {
        allowed: verdict.allowed,
        adminDocId: uidSnap.id,
        adminUser,
        normalizedEmail,
        reason: verdict.reason,
      };
    }
  } catch {
    return {
      allowed: false,
      adminDocId: null,
      adminUser: null,
      normalizedEmail,
      reason: 'lookup-failed',
    };
  }

  return {
    allowed: false,
    adminDocId: null,
    adminUser: null,
    normalizedEmail,
    reason: 'missing-doc',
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
  const testOverrides = getBrowserTestOverrides();
  if (testOverrides?.sendVerificationEmail) {
    return testOverrides.sendVerificationEmail(email, guestId);
  }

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
  const testOverrides = getBrowserTestOverrides();
  if (testOverrides?.isVerificationLink) {
    return testOverrides.isVerificationLink(url);
  }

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
  const testOverrides = getBrowserTestOverrides();
  if (testOverrides?.completeEmailVerification) {
    return testOverrides.completeEmailVerification(emailLink);
  }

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
  const testOverrides = getBrowserTestOverrides();
  if (testOverrides?.completeEmailVerificationWithEmail) {
    return testOverrides.completeEmailVerificationWithEmail(email, emailLink);
  }

  await signInWithEmailLink(auth, email, emailLink);
  localStorage.removeItem(EMAIL_STORAGE_KEY);
  localStorage.removeItem(GUEST_ID_STORAGE_KEY);
}

export async function sendEmailChangeVerificationEmail(
  email: string,
  guestId: string
): Promise<void> {
  const testOverrides = getBrowserTestOverrides();
  if (testOverrides?.sendEmailChangeVerificationEmail) {
    return testOverrides.sendEmailChangeVerificationEmail(email, guestId);
  }

  const normalizedEmail = normalizeEmail(email);
  const actionCodeSettings: ActionCodeSettings = {
    url: `${getAppUrl()}/widget/request-review?type=email-change&guestId=${guestId}`,
    handleCodeInApp: true,
  };

  await sendSignInLinkToEmail(auth, normalizedEmail, actionCodeSettings);
  localStorage.setItem(EMAIL_CHANGE_STORAGE_KEY, normalizedEmail);
}

export async function completeEmailChangeVerification(
  emailLink: string
): Promise<{ email: string }> {
  const testOverrides = getBrowserTestOverrides();
  if (testOverrides?.completeEmailChangeVerification) {
    return testOverrides.completeEmailChangeVerification(emailLink);
  }

  const email = localStorage.getItem(EMAIL_CHANGE_STORAGE_KEY);
  if (!email) throw new Error('EMAIL_NOT_FOUND');

  await signInWithEmailLink(auth, email, emailLink);
  localStorage.removeItem(EMAIL_CHANGE_STORAGE_KEY);
  return { email };
}

export async function completeEmailChangeVerificationWithEmail(
  email: string,
  emailLink: string
): Promise<{ email: string }> {
  const testOverrides = getBrowserTestOverrides();
  if (testOverrides?.completeEmailChangeVerificationWithEmail) {
    return testOverrides.completeEmailChangeVerificationWithEmail(email, emailLink);
  }

  const normalizedEmail = normalizeEmail(email);
  await signInWithEmailLink(auth, normalizedEmail, emailLink);
  localStorage.removeItem(EMAIL_CHANGE_STORAGE_KEY);
  return { email: normalizedEmail };
}

export function signOut() {
  clearVerifiedGuestContext();
  return firebaseSignOut(auth);
}

export function setVerifiedGuestContext(context: VerifiedGuestContext) {
  if (typeof window === 'undefined') {
    return;
  }

  localStorage.setItem(
    VERIFIED_GUEST_CONTEXT_STORAGE_KEY,
    JSON.stringify({
      guestId: context.guestId,
      verifiedEmail: normalizeEmail(context.verifiedEmail),
    })
  );
}

export function getVerifiedGuestContext(): VerifiedGuestContext | null {
  if (typeof window === 'undefined') {
    return null;
  }

  const stored = localStorage.getItem(VERIFIED_GUEST_CONTEXT_STORAGE_KEY);
  if (!stored) {
    return null;
  }

  try {
    const parsed = JSON.parse(stored) as Partial<VerifiedGuestContext>;
    if (typeof parsed.guestId !== 'string' || typeof parsed.verifiedEmail !== 'string') {
      return null;
    }

    return {
      guestId: parsed.guestId,
      verifiedEmail: normalizeEmail(parsed.verifiedEmail),
    };
  } catch {
    return null;
  }
}

export function clearVerifiedGuestContext() {
  if (typeof window === 'undefined') {
    return;
  }

  localStorage.removeItem(VERIFIED_GUEST_CONTEXT_STORAGE_KEY);
}

export function getCurrentUser(): User | null {
  const testOverrides = getBrowserTestOverrides();
  if (testOverrides?.getCurrentUser) {
    return testOverrides.getCurrentUser() as User | null;
  }

  return auth.currentUser;
}

export function onUserChanged(callback: (user: User | null) => void) {
  const testOverrides = getBrowserTestOverrides();
  if (testOverrides?.onUserChanged) {
    const cleanup = testOverrides.onUserChanged(callback);
    return typeof cleanup === 'function' ? cleanup : () => {};
  }

  return onAuthStateChanged(auth, callback);
}

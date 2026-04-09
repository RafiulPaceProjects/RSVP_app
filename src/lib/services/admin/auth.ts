'use client';

import {
  sendSignInLinkToEmail,
  isSignInWithEmailLink,
  signInWithEmailLink,
  type AuthError,
  type User,
} from 'firebase/auth';
import { auth } from '@/lib/firebase/config';
import { getAdminAccess, getAppUrl, onUserChanged, signOut } from '@/lib/firebase/auth';
import { normalizeEmail } from '@/lib/firebase/email';

const ADMIN_EMAIL_STORAGE_KEY = 'tindz_adminEmailForSignIn';

export type AdminGuardState =
  | { status: 'redirect-login' }
  | { status: 'authorized'; adminEmail: string | null }
  | { status: 'retryable-error'; message: string }
  | { status: 'access-denied'; message: string };

export type AdminSignInCompletionResult =
  | { status: 'success' }
  | { status: 'manual-email-required'; message: string }
  | { status: 'error'; message: string };

export function subscribeToAdminAuth(callback: (user: User | null) => void) {
  return onUserChanged(callback);
}

export async function resolveAdminGuardState(user: User | null): Promise<AdminGuardState> {
  if (!user) {
    return { status: 'redirect-login' };
  }

  try {
    const access = await getAdminAccess(user);
    if (!access.allowed) {
      if (access.reason === 'lookup-failed') {
        return {
          status: 'retryable-error',
          message: 'We could not verify admin access right now. Check your connection and try again.',
        };
      }

      return {
        status: 'access-denied',
        message: 'Your account does not have admin access. Contact the project owner.',
      };
    }

    return {
      status: 'authorized',
      adminEmail: access.adminUser?.email ?? user.email ?? null,
    };
  } catch {
    return {
      status: 'retryable-error',
      message: 'We could not verify admin access right now. Check your connection and try again.',
    };
  }
}

export async function signOutAdmin() {
  await signOut();
}

export function isAdminSignInLink(url: string): boolean {
  return isSignInWithEmailLink(auth, url);
}

export function getStoredAdminEmail(): string | null {
  if (typeof window === 'undefined') {
    return null;
  }

  return localStorage.getItem(ADMIN_EMAIL_STORAGE_KEY);
}

export function clearStoredAdminEmail() {
  if (typeof window === 'undefined') {
    return;
  }

  localStorage.removeItem(ADMIN_EMAIL_STORAGE_KEY);
}

export async function sendAdminSignInLink(email: string): Promise<string> {
  const normalizedEmail = normalizeEmail(email);

  await sendSignInLinkToEmail(auth, normalizedEmail, {
    url: `${getAppUrl()}/admin/login`,
    handleCodeInApp: true,
  });

  localStorage.setItem(ADMIN_EMAIL_STORAGE_KEY, normalizedEmail);
  return normalizedEmail;
}

export async function completeAdminSignIn(
  submittedEmail: string,
  emailLink: string
): Promise<AdminSignInCompletionResult> {
  try {
    const normalizedEmail = normalizeEmail(submittedEmail);
    const result = await signInWithEmailLink(auth, normalizedEmail, emailLink);
    clearStoredAdminEmail();

    const access = await getAdminAccess(result.user);
    if (!access.allowed) {
      await auth.signOut();
      return {
        status: 'error',
        message: 'Your account does not have admin access. Contact the project owner.',
      };
    }

    return { status: 'success' };
  } catch (error) {
    const authError = error as Partial<AuthError>;
    if (authError.code === 'auth/invalid-email') {
      return {
        status: 'manual-email-required',
        message:
          'This sign-in link was opened without the matching email. Enter the same email you requested the link for.',
      };
    }

    if (authError.code === 'auth/expired-action-code' || authError.code === 'auth/invalid-action-code') {
      return {
        status: 'error',
        message: 'Sign-in link is invalid or expired. Please request a new one.',
      };
    }

    return {
      status: 'error',
      message: 'Unable to complete sign-in. Please request a new link and try again.',
    };
  }
}

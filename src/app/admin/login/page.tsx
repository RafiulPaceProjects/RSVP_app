'use client';

import { Suspense, useState, useEffect, useCallback } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  sendSignInLinkToEmail,
  isSignInWithEmailLink,
  signInWithEmailLink,
  type AuthError,
} from 'firebase/auth';
import { auth, ADMIN_CONFIG } from '@/lib/firebase/config';
import { getAdminAccess, getAppUrl } from '@/lib/firebase/auth';
import { normalizeEmail } from '@/lib/firebase/email';

const EMAIL_KEY = 'tindz_adminEmailForSignIn';
const WIDGET_ADMIN_EMAIL = ADMIN_CONFIG.primaryEmail;
type AdminLoginState =
  | 'idle'
  | 'sending'
  | 'sent'
  | 'completing'
  | 'email_not_found'
  | 'error';

function AdminLoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [widgetEntry, setWidgetEntry] = useState(false);
  const [email, setEmail] = useState('');
  const [manualEmail, setManualEmail] = useState('');
  const [state, setState] = useState<AdminLoginState>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [requiresManualCompletion, setRequiresManualCompletion] = useState(false);
  const effectiveEmail = widgetEntry ? WIDGET_ADMIN_EMAIL : email;

  useEffect(() => {
    setWidgetEntry(searchParams.get('from') === 'widget');
  }, [searchParams]);

  const completeAdminSignIn = useCallback(async (submittedEmail: string) => {
    setState('completing');
    setErrorMsg(null);

    try {
      const result = await signInWithEmailLink(auth, submittedEmail, window.location.href);
      localStorage.removeItem(EMAIL_KEY);
      // Removed: ensureAdminUserRecord(result.user). This should be done via bootstrap or manual admin action.

      const access = await getAdminAccess(result.user);
      if (!access.allowed) {
        setErrorMsg('Your account does not have admin access. Contact the project owner.');
        setState('error');
        await auth.signOut();
        return;
      }

      router.replace('/admin/dashboard');
    } catch (error) {
      const authError = error as Partial<AuthError>;
      if (authError.code === 'auth/invalid-email') {
        setErrorMsg('This sign-in link was opened without the matching email. Enter the same email you requested the link for.');
        setState('email_not_found');
        setRequiresManualCompletion(true);
        return;
      }

      if (authError.code === 'auth/expired-action-code' || authError.code === 'auth/invalid-action-code') {
        setErrorMsg('Sign-in link is invalid or expired. Please request a new one.');
        setState('error');
        return;
      }

      setErrorMsg('Unable to complete sign-in. Please request a new link and try again.');
      setState('error');
    }
  }, [router]);

  // On load — check if this is a return from an email link
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!isSignInWithEmailLink(auth, window.location.href)) return;

    const savedEmail = localStorage.getItem(EMAIL_KEY);
    if (!savedEmail) {
      queueMicrotask(() => {
        setRequiresManualCompletion(true);
      });
      return;
    }

    const timeoutId = window.setTimeout(() => {
      void completeAdminSignIn(savedEmail);
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, [completeAdminSignIn]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!effectiveEmail.trim()) return;
    const normalizedEmail = normalizeEmail(effectiveEmail);
    if (widgetEntry && normalizedEmail !== normalizeEmail(WIDGET_ADMIN_EMAIL)) {
      setErrorMsg(`Widget admin access is restricted to ${WIDGET_ADMIN_EMAIL}.`);
      setState('error');
      return;
    }

    setState('sending');
    setErrorMsg(null);

    try {
      await sendSignInLinkToEmail(auth, normalizedEmail, {
        url: `${getAppUrl()}/admin/login`,
        handleCodeInApp: true,
      });
      localStorage.setItem(EMAIL_KEY, normalizedEmail);
      setState('sent');
    } catch {
      setErrorMsg('Failed to send sign-in email. Make sure Email Link auth is enabled in Firebase.');
      setState('error');
    }
  }

  async function handleManualEmailSubmit(e: React.FormEvent) {
    e.preventDefault();
    const submittedEmail = widgetEntry ? WIDGET_ADMIN_EMAIL : manualEmail;
    if (!submittedEmail.trim()) return;

    const normalizedEmail = normalizeEmail(submittedEmail);
    if (widgetEntry && normalizedEmail !== normalizeEmail(WIDGET_ADMIN_EMAIL)) {
      setErrorMsg(`Widget admin access is restricted to ${WIDGET_ADMIN_EMAIL}.`);
      setState('error');
      return;
    }

    setState('completing');
    setRequiresManualCompletion(false);
    await completeAdminSignIn(normalizedEmail);
  }

  return (
    <main className="flex justify-center items-center min-h-[100dvh] bg-surface">
      <div className="w-full max-w-sm">
        <div className="bg-surface-container-lowest shadow-ambient rounded-2xl p-10 text-center">

          <div className="flex items-center justify-center gap-2 mb-10">
            <div className="w-2 h-2 rounded-full bg-primary" />
            <span className="font-display text-xs font-semibold tracking-widest uppercase text-primary">
              Tinds
            </span>
          </div>

          <h1 className="font-display text-2xl font-bold tracking-tight text-on-surface mb-2">
            Admin access
          </h1>

          {/* ── Idle / form ── */}
          {(state === 'idle' || state === 'sending') && (
            <>
              <p className="font-body text-sm text-on-surface-variant mb-8">
                {widgetEntry
                  ? `Widget admin access is restricted to ${WIDGET_ADMIN_EMAIL}. This is usually for wedding organizers only.`
                  : 'Enter your admin email address. We\’ll send a secure sign-in link directly to your inbox.'}
              </p>
              <form onSubmit={handleSend} className="space-y-3 text-left">
                <input
                  type="email"
                  placeholder="your@email.com"
                  value={effectiveEmail}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoFocus
                  disabled={widgetEntry}
                  className="w-full h-12 bg-surface-container-low rounded-xl px-4 text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-1 focus:ring-primary focus:bg-white transition-colors font-body text-sm"
                />
                <button
                  type="submit"
                  disabled={state === 'sending'}
                  className="w-full h-12 rounded-xl font-body font-semibold text-sm text-white disabled:opacity-60 flex items-center justify-center gap-2"
                  style={{ background: 'linear-gradient(10deg, #BC0007, #E2251D)' }}
                >
                  {state === 'sending' ? (
                    <>
                      <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      Sending…
                    </>
                  ) : (
                    'Send sign-in link'
                  )}
                </button>
              </form>
            </>
          )}

          {/* ── Sent ── */}
          {state === 'sent' && (
            <div className="space-y-4">
              <div className="bg-soft-tint rounded-xl p-5">
                <div className="text-2xl mb-2">📬</div>
                <p className="font-body font-semibold text-on-surface mb-1">Check your inbox</p>
                <p className="font-body text-sm text-on-surface-variant">
                  Sign-in link sent to <span className="font-medium text-on-surface">{effectiveEmail}</span>
                </p>
              </div>
              <p className="font-body text-xs text-on-surface-variant">
                Click the link in the email to access the admin panel.{' '}
                {!widgetEntry && (
                  <button
                    onClick={() => setState('idle')}
                    className="text-primary hover:text-primary-hover font-medium transition-colors"
                  >
                    Use a different email
                  </button>
                )}
              </p>
            </div>
          )}

          {(state === 'email_not_found' || requiresManualCompletion) && (
            <div className="space-y-4 text-left">
              <div className="bg-soft-tint rounded-xl p-4 text-center">
                <p className="font-body font-semibold text-on-surface mb-1">Enter your email to finish sign-in</p>
                <p className="font-body text-sm text-on-surface-variant">
                  This usually happens when you opened the link on a different device or browser.
                </p>
              </div>
              <form onSubmit={handleManualEmailSubmit} className="space-y-3">
                <input
                  type="email"
                  placeholder="your@email.com"
                  value={widgetEntry ? WIDGET_ADMIN_EMAIL : manualEmail}
                  onChange={(e) => setManualEmail(e.target.value)}
                  required
                  autoFocus
                  disabled={widgetEntry}
                  className="w-full h-12 bg-surface-container-low rounded-xl px-4 text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-1 focus:ring-primary focus:bg-white transition-colors font-body text-sm"
                />
                <button
                  type="submit"
                  className="w-full h-12 rounded-xl font-body font-semibold text-sm text-white"
                  style={{ background: 'linear-gradient(10deg, #BC0007, #E2251D)' }}
                >
                  Complete sign-in
                </button>
              </form>
            </div>
          )}

          {/* ── Completing ── */}
          {state === 'completing' && (
            <div className="flex flex-col items-center gap-3 py-4">
              <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
              <p className="font-body text-sm text-on-surface-variant">Signing you in…</p>
            </div>
          )}

          {/* ── Error ── */}
          {state === 'error' && (
            <div className="space-y-4">
              <div className="bg-soft-tint rounded-xl p-4">
                <p className="font-body text-sm text-on-surface">{errorMsg}</p>
              </div>
              <button
                onClick={() => { setState('idle'); setErrorMsg(null); }}
                className="font-body text-sm text-primary hover:text-primary-hover transition-colors font-medium"
              >
                Try again
              </button>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}

export default function AdminLoginPage() {
  return (
    <Suspense
      fallback={
        <main className="flex justify-center items-center min-h-[100dvh] bg-surface">
          <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        </main>
      }
    >
      <AdminLoginContent />
    </Suspense>
  );
}

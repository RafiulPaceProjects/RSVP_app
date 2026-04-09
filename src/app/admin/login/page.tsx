'use client';

import { Suspense, useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  completeAdminSignIn as finishAdminSignIn,
  getStoredAdminEmail,
  isAdminSignInLink,
  sendAdminSignInLink,
} from '@/lib/services/admin/auth';

type AdminLoginState =
  | 'idle'
  | 'sending'
  | 'sent'
  | 'completing'
  | 'email_not_found'
  | 'error';

function AdminLoginContent() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [manualEmail, setManualEmail] = useState('');
  const [state, setState] = useState<AdminLoginState>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [requiresManualCompletion, setRequiresManualCompletion] = useState(false);

  const runAdminSignInCompletion = useCallback(async (submittedEmail: string) => {
    setState('completing');
    setErrorMsg(null);

    const result = await finishAdminSignIn(submittedEmail, window.location.href);
    if (result.status === 'success') {
      router.replace('/admin/dashboard');
      return;
    }

    setErrorMsg(result.message);
    if (result.status === 'manual-email-required') {
      setState('email_not_found');
      setRequiresManualCompletion(true);
      return;
    }

    setState('error');
  }, [router]);

  // On load — check if this is a return from an email link
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!isAdminSignInLink(window.location.href)) return;

    const savedEmail = getStoredAdminEmail();
    if (!savedEmail) {
      queueMicrotask(() => {
        setRequiresManualCompletion(true);
      });
      return;
    }

    const timeoutId = window.setTimeout(() => {
      void runAdminSignInCompletion(savedEmail);
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, [runAdminSignInCompletion]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) return;

    setState('sending');
    setErrorMsg(null);

    try {
      const normalizedEmail = await sendAdminSignInLink(email);
      setEmail(normalizedEmail);
      setState('sent');
    } catch {
      setErrorMsg('Failed to send sign-in email. Make sure Email Link auth is enabled in Firebase.');
      setState('error');
    }
  }

  async function handleManualEmailSubmit(e: React.FormEvent) {
    e.preventDefault();
    const submittedEmail = manualEmail;
    if (!submittedEmail.trim()) return;

    setState('completing');
    setRequiresManualCompletion(false);
    await runAdminSignInCompletion(submittedEmail);
  }

  return (
    <main className="widget-shell flex min-h-[100dvh] items-center justify-center bg-surface px-4">
      <div className="w-full max-w-sm">
        <div className="widget-panel p-10 text-center">

          <div className="flex items-center justify-center gap-2 mb-10">
            <div className="w-2 h-2 rounded-full bg-primary" />
            <span className="font-display text-xs font-semibold tracking-widest uppercase text-primary">
              Tinds
            </span>
          </div>

          <h1 className="font-display text-2xl font-bold tracking-tight text-on-surface mb-2">
            Admin access
          </h1>
          <div className="status-pill mb-6 inline-flex px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em]">
            Internal only
          </div>

          {/* ── Idle / form ── */}
          {(state === 'idle' || state === 'sending') && (
            <>
              <p className="mb-8 font-body text-sm leading-relaxed text-on-surface-variant">
                Enter your admin email address and we&apos;ll send a secure sign-in link to your inbox.
              </p>
              <p className="mb-4 rounded-xl bg-surface-container-low p-3 text-left text-xs font-body leading-relaxed text-on-surface-variant">
                Open the sign-in link on this device if possible. If you open it in a different browser or on another device, you&apos;ll need to enter the same email again to finish.
              </p>
              <form onSubmit={handleSend} className="space-y-3 text-left">
                <input
                  type="email"
                  placeholder="your@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoFocus
                  className="w-full h-12 bg-surface-container-low rounded-xl px-4 text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-1 focus:ring-primary focus:bg-white transition-colors font-body text-sm"
                />
                <button
                  type="submit"
                  disabled={state === 'sending'}
                  className="primary-button flex h-12 w-full items-center justify-center gap-2 rounded-xl font-body text-sm font-semibold text-white disabled:opacity-60"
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
              <div className="rounded-2xl bg-soft-tint p-5">
                <div className="text-2xl mb-2">📬</div>
                <p className="font-body font-semibold text-on-surface mb-1">Check your inbox</p>
                <p className="font-body text-sm text-on-surface-variant">
                  Your sign-in link was sent to <span className="font-medium text-on-surface">{email}</span>
                </p>
              </div>
              <p className="font-body text-xs text-on-surface-variant">
                Open the link in that email to continue to the admin panel.{' '}
                <button
                  onClick={() => setState('idle')}
                  className="text-primary hover:text-primary-hover font-medium transition-colors"
                >
                  Send it to a different email
                </button>
              </p>
            </div>
          )}

          {(state === 'email_not_found' || requiresManualCompletion) && (
            <div className="space-y-4 text-left">
              <div className="rounded-2xl bg-soft-tint p-4 text-center">
                <p className="font-body font-semibold text-on-surface mb-1">Enter your email to finish signing in</p>
                <p className="font-body text-sm text-on-surface-variant">
                  This usually happens when the link was opened on a different device or in a different browser.
                </p>
              </div>
              <form onSubmit={handleManualEmailSubmit} className="space-y-3">
                <input
                  type="email"
                  placeholder="your@email.com"
                  value={manualEmail}
                  onChange={(e) => setManualEmail(e.target.value)}
                  required
                  autoFocus
                  className="w-full h-12 bg-surface-container-low rounded-xl px-4 text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-1 focus:ring-primary focus:bg-white transition-colors font-body text-sm"
                />
                <button
                  type="submit"
                  className="primary-button h-12 w-full rounded-xl font-body text-sm font-semibold text-white"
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

'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  type PublicGuestSummary,
} from '@/lib/firebase/guests';
import { normalizeEmail } from '@/lib/firebase/email';
import {
  completeWidgetVerificationWithManualEmail,
  getWidgetEmailCorrectionHref,
  getWidgetVerificationReasonMessage,
  initializeWidgetVerificationFlow,
  sendWidgetVerificationLink,
  syncVerifiedWidgetContext,
  type WidgetVerifyState,
} from '@/lib/services/widget-verification';

function StepIndicator() {
  return (
    <div className="mb-6 flex items-center gap-2">
      <div className="flex items-center gap-1.5">
        <div className="flex h-5 w-5 items-center justify-center rounded-full bg-surface-container-highest">
          <span className="text-[10px] font-bold text-on-surface-variant">1</span>
        </div>
        <span className="text-xs font-body text-on-surface-variant">Find</span>
      </div>
      <div className="h-px flex-1 bg-surface-container-highest" />
      <div className="flex items-center gap-1.5">
        <div className="flex h-5 w-5 items-center justify-center rounded-full bg-primary">
          <span className="text-[10px] font-bold text-white">2</span>
        </div>
        <span className="text-xs font-body font-medium text-on-surface">Verify</span>
      </div>
      <div className="h-px flex-1 bg-surface-container-highest" />
      <div className="flex items-center gap-1.5">
        <div className="flex h-5 w-5 items-center justify-center rounded-full bg-surface-container-highest">
          <span className="text-[10px] font-bold text-on-surface-variant">3</span>
        </div>
        <span className="text-xs font-body text-on-surface-variant">RSVP</span>
      </div>
    </div>
  );
}

function VerifyContent() {
  const router = useRouter();
  const params = useSearchParams();
  const guestId = params.get('guestId');
  const reason = params.get('reason');

  const [state, setState] = useState<WidgetVerifyState>('loading');
  const [guest, setGuest] = useState<PublicGuestSummary | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [manualEmail, setManualEmail] = useState('');
  const [verificationEmail, setVerificationEmail] = useState('');
  const [sentToEmail, setSentToEmail] = useState('');

  const normalizedVerificationEmail = normalizeEmail(verificationEmail);
  const correctionHref = getWidgetEmailCorrectionHref(guestId ?? '', guest?.fullName ?? '');
  const reasonMessage = getWidgetVerificationReasonMessage(reason);

  function resetToIdle() {
    setState('idle');
    setErrorMessage(null);
    setManualEmail('');
  }

  function handleRetry() {
    if (guest) {
      resetToIdle();
      return;
    }

    router.push('/widget/search');
  }

  useEffect(() => {
    syncVerifiedWidgetContext(guestId);
  }, [guestId]);

  useEffect(() => {
    let active = true;

    async function initialize() {
      const result = await initializeWidgetVerificationFlow(guestId, window.location.href);
      if (!active) {
        return;
      }

      if (result.kind === 'redirect') {
        router.replace(result.href);
        return;
      }

      if (result.kind === 'verified') {
        router.replace(result.href);
        return;
      }

      if (result.kind === 'ready') {
        setGuest(result.guest);
        setErrorMessage(null);
        setState('idle');
        return;
      }

      if (result.kind === 'manual-email') {
        setGuest(result.guest);
        setErrorMessage(null);
        setState('email_not_found');
        return;
      }

      setGuest(result.guest);
      setErrorMessage(result.message);
      setState('error');
    }

    void initialize();

    return () => {
      active = false;
    };
  }, [guestId, router]);

  async function handleSend() {
    if (!guest || !guestId || !verificationEmail.trim()) return;
    setErrorMessage(null);

    setState('sending');
    const result = await sendWidgetVerificationLink(guestId, guest, verificationEmail);
    if (result.ok) {
      setSentToEmail(result.sentToEmail);
      setState('sent');
      return;
    }

    setErrorMessage(result.message);
    setState(result.state);
  }

  async function handleResend() {
    if (!guest || !guestId || !verificationEmail.trim()) return;
    setErrorMessage(null);

    setState('sending');
    const result = await sendWidgetVerificationLink(guestId, guest, verificationEmail);
    if (result.ok) {
      setSentToEmail(result.sentToEmail);
      setState('sent');
      return;
    }

    setErrorMessage(result.message);
    setState(result.state === 'error' ? 'error' : 'idle');
  }

  async function handleManualEmailSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!guestId || !manualEmail.trim()) return;

    setErrorMessage(null);
    setState('completing');

    const result = await completeWidgetVerificationWithManualEmail(
      guestId,
      guest,
      manualEmail,
      window.location.href
    );
    if (result.ok) {
      router.replace(result.href);
      return;
    }

    setErrorMessage(result.message);
    setState('email_not_found');
  }

  return (
    <main className="widget-shell flex min-h-[100dvh] items-start justify-center bg-surface p-4 pt-12">
      <div className="w-full max-w-[440px]">
        <div className="widget-panel p-8">
          <header className="mb-8">
            <div className="mb-3 flex items-center gap-2">
              <div className="h-2 w-2 rounded-full bg-primary" />
              <span className="font-display text-xs font-semibold uppercase tracking-widest text-primary">
                Tinds
              </span>
            </div>
            <h1 className="mb-1 font-display text-2xl font-bold tracking-tight text-on-surface">
              Verify your email
            </h1>
          </header>

          <StepIndicator />

          {reasonMessage && (
            <div className="mb-5 rounded-xl bg-soft-tint p-4 text-center">
              <p className="text-sm font-body text-on-surface">{reasonMessage}</p>
            </div>
          )}

          {state === 'loading' && (
            <div className="flex justify-center py-8">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
            </div>
          )}

          {state === 'idle' && guest && (
            <div className="space-y-5">
              <div className="widget-card p-4">
                <p className="mb-1 text-xs font-body text-on-surface-variant">Your invitation</p>
                <p className="font-body font-semibold text-on-surface">{guest.fullName}</p>
                <p className="text-sm font-body text-on-surface-variant">{guest.maskedEmail}</p>
              </div>

              <p className="text-sm font-body text-on-surface-variant">
                Enter the invitation email that matches <span className="font-medium text-on-surface">{guest.maskedEmail}</span>. We&apos;ll send a secure sign-in link only if it matches our record.
              </p>

              <p className="rounded-xl bg-surface-container-low p-3 text-xs font-body leading-relaxed text-on-surface-variant">
                Open the link on this device if possible. If you open it somewhere else, you&apos;ll need to enter the same email again to finish.
              </p>

              <input
                type="email"
                placeholder="your@email.com"
                value={verificationEmail}
                onChange={(e) => setVerificationEmail(e.target.value)}
                required
                className="h-12 w-full rounded-xl bg-surface-container-low px-4 text-sm font-body text-on-surface transition-colors placeholder:text-on-surface-variant focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary"
              />

              <button
                onClick={handleSend}
                disabled={!normalizedVerificationEmail}
                className="primary-button h-12 w-full rounded-xl font-body text-sm font-semibold text-white transition-opacity disabled:opacity-60"
              >
                Send verification email
              </button>

              {errorMessage && (
                <div className="rounded-xl bg-soft-tint p-3">
                  <p className="text-xs font-body text-on-surface">{errorMessage}</p>
                </div>
              )}

              <p className="text-center text-xs font-body text-on-surface-variant">
                Wrong email?{' '}
                <Link
                  href={correctionHref}
                  className="font-medium text-primary transition-colors hover:text-primary-hover"
                >
                  Request a correction
                </Link>
              </p>
            </div>
          )}

          {state === 'sending' && (
            <div className="flex flex-col items-center gap-3 py-8">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
              <p className="text-sm font-body text-on-surface-variant">Sending your sign-in link…</p>
            </div>
          )}

          {state === 'sent' && guest && (
            <div className="space-y-5">
              <div className="rounded-2xl bg-soft-tint p-5 text-center">
                <div className="mb-2 text-2xl">📬</div>
                <p className="mb-1 font-body font-semibold text-on-surface">Check your inbox</p>
                <p className="text-sm font-body text-on-surface-variant">
                  We sent a secure sign-in link to <span className="font-medium text-on-surface">{sentToEmail}</span>
                </p>
              </div>

              <p className="text-center text-xs font-body text-on-surface-variant">
                Open the email and tap the link to continue. If you don&apos;t see it, check your spam folder. The link expires in 1 hour.
              </p>

              <div className="pt-2 text-center">
                <div className="section-rule mb-4 h-px w-full" />
                <p className="text-xs font-body text-on-surface-variant">
                  Didn&apos;t receive it?{' '}
                  <button
                    onClick={handleResend}
                    className="font-medium text-primary transition-colors hover:text-primary-hover"
                  >
                    Resend
                  </button>
                  {' · '}
                  <button
                    onClick={resetToIdle}
                    className="font-medium text-primary transition-colors hover:text-primary-hover"
                  >
                    Use a different email
                  </button>
                </p>
              </div>
            </div>
          )}

          {state === 'completing' && (
            <div className="flex flex-col items-center gap-3 py-8">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
              <p className="text-sm font-body text-on-surface-variant">Verifying…</p>
            </div>
          )}

          {state === 'email_not_found' && (
            <form onSubmit={handleManualEmailSubmit} className="space-y-4">
              <p className="text-sm font-body text-on-surface-variant">
                To finish signing in, enter the exact invitation email address this link was sent to:
              </p>

              <p className="rounded-xl bg-surface-container-low p-3 text-xs font-body leading-relaxed text-on-surface-variant">
                Use the same email address you entered before the link was sent.
              </p>

              <input
                type="email"
                placeholder="your@email.com"
                value={manualEmail}
                onChange={(e) => setManualEmail(e.target.value)}
                required
                className="h-12 w-full rounded-xl bg-surface-container-low px-4 text-sm font-body text-on-surface transition-colors placeholder:text-on-surface-variant focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary"
              />
              {errorMessage && <p className="text-xs font-body text-primary">{errorMessage}</p>}
              <button
                type="submit"
                className="primary-button h-12 w-full rounded-xl font-body text-sm font-semibold text-white"
              >
                Confirm this email
              </button>
              <button
                type="button"
                onClick={resetToIdle}
                className="secondary-button h-12 w-full rounded-xl font-body text-sm font-medium text-on-surface transition-colors hover:bg-surface-container-highest"
              >
                Start over
              </button>
            </form>
          )}

          {state === 'error' && (
            <div className="space-y-5">
              <div className="rounded-xl bg-soft-tint p-4 text-center">
                <p className="text-sm font-body text-on-surface">{errorMessage}</p>
              </div>
              <button
                onClick={handleRetry}
                className="primary-button h-12 w-full rounded-xl font-body text-sm font-medium text-white"
              >
                Try again
              </button>
              <button
                onClick={() => router.push('/widget/search')}
                className="secondary-button h-12 w-full rounded-xl font-body text-sm font-medium text-on-surface transition-colors hover:bg-surface-container-highest"
              >
                Back to search
              </button>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}

export default function VerifyPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-[100dvh] items-center justify-center bg-surface">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        </main>
      }
    >
      <VerifyContent />
    </Suspense>
  );
}

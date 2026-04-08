'use client';

import { Suspense, useEffect, useState } from 'react';
import { FirebaseError } from 'firebase/app';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  getPublicGuestById,
  verifyGuestInvitationEmail,
  type PublicGuestSummary,
} from '@/lib/firebase/guests';
import {
  completeEmailVerification,
  completeEmailVerificationWithEmail,
  clearVerifiedGuestContext,
  getVerifiedGuestContext,
  isVerificationLink,
  setVerifiedGuestContext,
  sendVerificationEmail,
} from '@/lib/firebase/auth';
import { normalizeEmail } from '@/lib/firebase/email';

type VerifyState =
  | 'loading'
  | 'idle'
  | 'sending'
  | 'sent'
  | 'completing'
  | 'email_not_found'
  | 'error';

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

  const [state, setState] = useState<VerifyState>('loading');
  const [guest, setGuest] = useState<PublicGuestSummary | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [manualEmail, setManualEmail] = useState('');
  const [verificationEmail, setVerificationEmail] = useState('');
  const [sentToEmail, setSentToEmail] = useState('');

  const normalizedVerificationEmail = normalizeEmail(verificationEmail);
  const correctionHref = `/widget/request-review?type=email-change&guestId=${guestId ?? ''}&name=${encodeURIComponent(guest?.fullName ?? '')}`;
  const reasonMessage =
    reason === 'session-expired'
      ? 'Please verify your email again to continue with your RSVP.'
      : null;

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

  async function fetchGuestSummary(id: string) {
    const summary = await getPublicGuestById(id);
    if (!summary) {
      throw new Error('GUEST_NOT_FOUND');
    }

    setGuest(summary);
    return summary;
  }

  async function validateInvitationEmail(email: string) {
    if (!guest) {
      setErrorMessage('We could not load your invitation. Please go back and try again.');
      setState('error');
      return false;
    }

    const normalizedEmail = normalizeEmail(email);
    if (!normalizedEmail) {
      setErrorMessage('Enter the invitation email address to continue.');
      return false;
    }

    const matches = await verifyGuestInvitationEmail(guestId ?? '', normalizedEmail);
    if (matches) {
      return true;
    }

    setErrorMessage('That email does not match the invitation email on file. Request a correction if the invitation email is wrong.');
    return false;
  }

  useEffect(() => {
    if (!guestId) {
      clearVerifiedGuestContext();
      return;
    }

    const existingContext = getVerifiedGuestContext();
    if (existingContext && existingContext.guestId !== guestId) {
      clearVerifiedGuestContext();
    }
  }, [guestId]);

  useEffect(() => {
    async function completeVerificationFromLink() {
      setState('completing');

      try {
        const result = await completeEmailVerification(window.location.href);
        const id = guestId || new URLSearchParams(window.location.search).get('guestId');
        if (id) {
          setVerifiedGuestContext({
            guestId: id,
            verifiedEmail: result.email,
          });
        }
        router.replace(`/widget/rsvp?guestId=${id}`);
      } catch (error) {
        if (error instanceof Error && error.message === 'EMAIL_NOT_FOUND') {
          if (guestId) {
            try {
              await fetchGuestSummary(guestId);
            } catch {
              // Keep going; the manual fallback still renders.
            }
          }
          setState('email_not_found');
          return;
        }

        if (
          error instanceof FirebaseError &&
          (error.code === 'auth/expired-action-code' || error.code === 'auth/invalid-action-code')
        ) {
          setErrorMessage('That sign-in link is no longer valid. Request a new email to keep going.');
          setState('error');
          return;
        }

        setErrorMessage('We could not verify that link. Request a new email and try again.');
        setState('error');
      }
    }

    async function loadGuestSummary(id: string) {
      try {
        await fetchGuestSummary(id);
        setState('idle');
      } catch (error) {
        if (error instanceof Error && error.message === 'GUEST_NOT_FOUND') {
          setErrorMessage('This invitation could not be found.');
        } else {
          setErrorMessage('Failed to load your invitation. Please try again.');
        }
        setState('error');
      }
    }

    if (!guestId) {
      router.replace('/widget/search?reason=missing-invitation');
      return;
    }

    if (isVerificationLink(window.location.href)) {
      void completeVerificationFromLink();
      return;
    }

    void loadGuestSummary(guestId);
  }, [guestId, router]);

  async function handleSend() {
    if (!guest || !guestId || !verificationEmail.trim()) return;
    setErrorMessage(null);

    if (!(await validateInvitationEmail(verificationEmail))) {
      return;
    }

    setState('sending');
    try {
      await sendVerificationEmail(normalizedVerificationEmail, guestId);
      setSentToEmail(normalizedVerificationEmail);
      setState('sent');
    } catch {
      setErrorMessage('Failed to send the verification email. Please try again.');
      setState('error');
    }
  }

  async function handleResend() {
    if (!guest || !guestId || !verificationEmail.trim()) return;
    setErrorMessage(null);

    if (!(await validateInvitationEmail(verificationEmail))) {
      setState('idle');
      return;
    }

    setState('sending');
    try {
      await sendVerificationEmail(normalizedVerificationEmail, guestId);
      setSentToEmail(normalizedVerificationEmail);
      setState('sent');
    } catch {
      setErrorMessage('Failed to resend the email. Please try again.');
      setState('error');
    }
  }

  async function handleManualEmailSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!manualEmail.trim()) return;

    setErrorMessage(null);
    if (!(await validateInvitationEmail(manualEmail))) {
      setState('email_not_found');
      return;
    }

    setState('completing');
    try {
      const normalizedEmail = normalizeEmail(manualEmail);
      await completeEmailVerificationWithEmail(normalizedEmail, window.location.href);
      if (guestId) {
        setVerifiedGuestContext({
          guestId,
          verifiedEmail: normalizedEmail,
        });
      }
      router.replace(`/widget/rsvp?guestId=${guestId}`);
    } catch {
      setErrorMessage('That email didn\'t match. Please use the same email you received the link on.');
      setState('email_not_found');
    }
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

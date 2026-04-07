'use client';

import { useEffect, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { getPublicGuestById, type PublicGuestSummary } from '@/lib/firebase/guests';
import {
  isVerificationLink,
  sendVerificationEmail,
  completeEmailVerification,
  completeEmailVerificationWithEmail,
} from '@/lib/firebase/auth';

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
    <div className="flex items-center gap-2 mb-6">
      <div className="flex items-center gap-1.5">
        <div className="w-5 h-5 rounded-full bg-surface-container-highest flex items-center justify-center">
          <span className="text-on-surface-variant text-[10px] font-bold">1</span>
        </div>
        <span className="text-xs font-body text-on-surface-variant">Find</span>
      </div>
      <div className="flex-1 h-px bg-surface-container-highest" />
      <div className="flex items-center gap-1.5">
        <div className="w-5 h-5 rounded-full bg-primary flex items-center justify-center">
          <span className="text-white text-[10px] font-bold">2</span>
        </div>
        <span className="text-xs font-body font-medium text-on-surface">Verify</span>
      </div>
      <div className="flex-1 h-px bg-surface-container-highest" />
      <div className="flex items-center gap-1.5">
        <div className="w-5 h-5 rounded-full bg-surface-container-highest flex items-center justify-center">
          <span className="text-on-surface-variant text-[10px] font-bold">3</span>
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

  const [state, setState] = useState<VerifyState>('loading');
  const [guest, setGuest] = useState<PublicGuestSummary | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [manualEmail, setManualEmail] = useState('');
  const [verificationEmail, setVerificationEmail] = useState('');

  useEffect(() => {
    async function completeVerificationFromLink() {
      setState('completing');
      try {
        await completeEmailVerification(window.location.href);
        const id = guestId || new URLSearchParams(window.location.search).get('guestId');
        router.replace(`/widget/rsvp?guestId=${id}`);
      } catch (err) {
        if (err instanceof Error && err.message === 'EMAIL_NOT_FOUND') {
          setState('email_not_found');
          return;
        }
        setErrorMessage('Verification failed. The link may have expired.');
        setState('error');
      }
    }

    async function loadGuestSummary(id: string) {
      try {
        const g = await getPublicGuestById(id);
        if (!g) {
          setErrorMessage('This invitation could not be found.');
          setState('error');
          return;
        }
        setGuest(g);
        setState('idle');
      } catch {
        setErrorMessage('Failed to load your invitation. Please try again.');
        setState('error');
      }
    }

    // Check if this page load is a return from the email link
    if (typeof window !== 'undefined' && isVerificationLink(window.location.href)) {
      void completeVerificationFromLink();
      return;
    }

    // Normal load — fetch the guest
    if (!guestId) {
      router.replace('/widget/search');
      return;
    }

    void loadGuestSummary(guestId);
  }, [guestId, router]);

  async function handleSend() {
    if (!guest || !guestId || !verificationEmail.trim()) return;
    setState('sending');
    setErrorMessage(null);
    try {
      await sendVerificationEmail(verificationEmail.trim().toLowerCase(), guestId);
      setState('sent');
    } catch {
      setErrorMessage('Failed to send the verification email. Please try again.');
      setState('error');
    }
  }

  async function handleResend() {
    if (!guest || !guestId || !verificationEmail.trim()) return;
    setState('sending');
    try {
      await sendVerificationEmail(verificationEmail.trim().toLowerCase(), guestId);
      setState('sent');
    } catch {
      setErrorMessage('Failed to resend the email. Please try again.');
      setState('error');
    }
  }

  async function handleManualEmailSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!manualEmail.trim()) return;
    setState('completing');
    try {
      await completeEmailVerificationWithEmail(manualEmail.trim(), window.location.href);
      router.replace(`/widget/rsvp?guestId=${guestId}`);
    } catch {
      setErrorMessage('That email didn\'t match. Please use the same email you received the link on.');
      setState('email_not_found');
    }
  }

  return (
    <main className="flex justify-center items-start min-h-[100dvh] bg-surface p-4 pt-12">
      <div className="w-full max-w-[440px]">
        <div className="bg-surface-container-lowest shadow-ambient rounded-2xl p-8">

          {/* Header */}
          <header className="mb-8">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-2 h-2 rounded-full bg-primary" />
              <span className="font-display text-xs font-semibold tracking-widest uppercase text-primary">
                Tinds
              </span>
            </div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-on-surface mb-1">
              Verify your email
            </h1>
          </header>

          <StepIndicator />

          {/* ── Loading ── */}
          {state === 'loading' && (
            <div className="flex justify-center py-8">
              <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
            </div>
          )}

          {/* ── Idle: show guest card + send button ── */}
          {state === 'idle' && guest && (
            <div className="space-y-5">
              <div className="bg-surface-container-low rounded-xl p-4">
              <p className="text-xs text-on-surface-variant font-body mb-1">Your invitation</p>
                <p className="font-body font-semibold text-on-surface">{guest.fullName}</p>
                <p className="font-body text-sm text-on-surface-variant">{guest.maskedEmail}</p>
              </div>

              <p className="text-sm text-on-surface-variant font-body">
                Enter the email address that should receive your sign-in link. It must match the invitation on file.
              </p>

              <input
                type="email"
                placeholder="your@email.com"
                value={verificationEmail}
                onChange={(e) => setVerificationEmail(e.target.value)}
                required
                className="w-full h-12 bg-surface-container-low rounded-xl px-4 text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-1 focus:ring-primary focus:bg-white transition-colors font-body text-sm"
              />

              <button
                onClick={handleSend}
                disabled={!verificationEmail.trim()}
                className="w-full h-12 rounded-xl font-body font-semibold text-sm text-white transition-opacity disabled:opacity-60"
                style={{ background: 'linear-gradient(10deg, #BC0007, #E2251D)' }}
              >
                Send verification email
              </button>

              <p className="text-center text-xs text-on-surface-variant font-body">
                Wrong email?{' '}
                <a
                  href={`/widget/request-review?type=email-change&guestId=${guestId}&name=${encodeURIComponent(guest.fullName)}&oldEmail=${encodeURIComponent(verificationEmail.trim())}`}
                  className="text-primary hover:text-primary-hover transition-colors font-medium"
                >
                  Request a correction
                </a>
              </p>
            </div>
          )}

          {/* ── Sending ── */}
          {state === 'sending' && (
            <div className="flex flex-col items-center py-8 gap-3">
              <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
              <p className="text-sm text-on-surface-variant font-body">Sending email…</p>
            </div>
          )}

          {/* ── Sent: waiting for user to click link ── */}
          {state === 'sent' && guest && (
            <div className="space-y-5">
              <div className="bg-soft-tint rounded-xl p-5 text-center">
                <div className="text-2xl mb-2">📬</div>
                <p className="font-body font-semibold text-on-surface mb-1">Check your inbox</p>
                <p className="font-body text-sm text-on-surface-variant">
                  We sent a sign-in link to{' '}
                  <span className="font-medium text-on-surface">{guest.maskedEmail}</span>
                </p>
              </div>

              <p className="text-xs text-on-surface-variant text-center font-body">
                Click the link in the email to continue. The link expires in 1 hour.
              </p>

              <div className="pt-2 border-t border-surface-container-highest text-center">
                <p className="text-xs text-on-surface-variant font-body">
                  Didn&apos;t receive it?{' '}
                  <button
                    onClick={handleResend}
                    className="text-primary hover:text-primary-hover font-medium transition-colors"
                  >
                    Resend
                  </button>
                </p>
              </div>
            </div>
          )}

          {/* ── Completing: auto-completing auth from email link ── */}
          {state === 'completing' && (
            <div className="flex flex-col items-center py-8 gap-3">
              <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
              <p className="text-sm text-on-surface-variant font-body">Verifying…</p>
            </div>
          )}

          {/* ── Different device: email not in localStorage ── */}
          {state === 'email_not_found' && (
            <form onSubmit={handleManualEmailSubmit} className="space-y-4">
              <p className="text-sm text-on-surface-variant font-body">
                To finish verifying, enter the email address this link was sent to:
              </p>
              <input
                type="email"
                placeholder="your@email.com"
                value={manualEmail}
                onChange={(e) => setManualEmail(e.target.value)}
                required
                className="w-full h-12 bg-surface-container-low rounded-xl px-4 text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-1 focus:ring-primary focus:bg-white transition-colors font-body text-sm"
              />
              {errorMessage && (
                <p className="text-xs text-primary font-body">{errorMessage}</p>
              )}
              <button
                type="submit"
                className="w-full h-12 rounded-xl font-body font-semibold text-sm text-white"
                style={{ background: 'linear-gradient(10deg, #BC0007, #E2251D)' }}
              >
                Confirm email
              </button>
            </form>
          )}

          {/* ── Error ── */}
          {state === 'error' && (
            <div className="space-y-5">
              <div className="bg-soft-tint rounded-xl p-4 text-center">
                <p className="text-sm font-body text-on-surface">{errorMessage}</p>
              </div>
              <button
                onClick={() => router.push('/widget/search')}
                className="w-full h-12 bg-surface-container-low rounded-xl font-body font-medium text-sm text-on-surface hover:bg-surface-container-highest transition-colors"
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
    <Suspense fallback={
      <main className="flex justify-center items-center min-h-[100dvh] bg-surface">
        <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </main>
    }>
      <VerifyContent />
    </Suspense>
  );
}

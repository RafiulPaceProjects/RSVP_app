'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import type { PublicGuestSummary } from '@/lib/firebase/guests';
import {
  completeWidgetEmailChangeVerificationWithManualEmail,
  getWidgetRequestType,
  getWidgetReviewRequestErrorMessage,
  initializeWidgetEmailChangeFlow,
  startWidgetEmailChangeVerification,
  submitWidgetUnknownReviewRequest,
  type WidgetReviewFormState,
} from '@/lib/services/widget-review-request';

function RequestReviewContent() {
  const params = useSearchParams();
  const type = getWidgetRequestType(params.get('type'));
  const guestId = params.get('guestId') || '';
  const typedGuestName = params.get('name') || '';

  const [trustedGuest, setTrustedGuest] = useState<PublicGuestSummary | null>(null);
  const [fullName, setFullName] = useState(typedGuestName);
  const [email, setEmail] = useState('');
  const [manualEmail, setManualEmail] = useState('');
  const [submittedEmail, setSubmittedEmail] = useState('');
  const [formState, setFormState] = useState<WidgetReviewFormState>(
    type === 'email-change' ? 'loading' : 'idle'
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isEmailChange = type === 'email-change';

  useEffect(() => {
    if (!isEmailChange) {
      return;
    }

    let active = true;

    async function initialize() {
      const result = await initializeWidgetEmailChangeFlow(guestId, window.location.href);
      if (!active) {
        return;
      }

      if (result.kind === 'error') {
        setErrorMessage(result.message);
        setFormState('error');
        return;
      }

      setTrustedGuest(result.trustedGuest);

      if (result.kind === 'ready') {
        setErrorMessage(null);
        setFormState('idle');
        return;
      }

      if (result.kind === 'manual-email') {
        setErrorMessage(null);
        setFormState('email-not-found');
        return;
      }

      if (result.kind === 'success') {
        setSubmittedEmail(result.submittedEmail);
        setErrorMessage(null);
        setFormState('success');
        return;
      }

      if (result.kind === 'verification-error') {
        setTrustedGuest(result.trustedGuest);
        setSubmittedEmail('');
        setErrorMessage(result.message);
        setFormState('error');
        return;
      }

    }

    void initialize();

    return () => {
      active = false;
    };
  }, [guestId, isEmailChange]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMessage(null);

    try {
      if (isEmailChange) {
        if (!trustedGuest) {
          throw new Error('MISSING_GUEST_ID');
        }

        setFormState('sending-verification');
        const result = await startWidgetEmailChangeVerification(trustedGuest, email);
        setSubmittedEmail(result.submittedEmail);
        setFormState('verification-sent');
        return;
      }

      setFormState('submitting');
      const result = await submitWidgetUnknownReviewRequest(fullName, email);
      setSubmittedEmail(result.submittedEmail);
      setFormState('success');
    } catch (error) {
      setErrorMessage(getWidgetReviewRequestErrorMessage(error));
      setFormState('error');
    }
  }

  async function handleManualEmailSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!trustedGuest || !manualEmail.trim()) {
      return;
    }

    setFormState('completing-verification');
    setErrorMessage(null);

    try {
      const result = await completeWidgetEmailChangeVerificationWithManualEmail(
        trustedGuest,
        manualEmail,
        window.location.href
      );
      setSubmittedEmail(result.submittedEmail);
      setFormState('success');
    } catch (error) {
      if (error instanceof Error && error.message === 'REQUEST_ALREADY_REVIEWED') {
        setErrorMessage(getWidgetReviewRequestErrorMessage(error));
        setFormState('error');
        return;
      }

      setErrorMessage('That did not match the email address this link was sent to. Try again.');
      setFormState('email-not-found');
    }
  }

  if (formState === 'success') {
    return (
      <main className="widget-shell flex min-h-[100dvh] items-start justify-center bg-surface p-4 pt-12">
        <div className="w-full max-w-[440px]">
          <div className="widget-panel p-8 text-center">
            <div className="mb-8 flex items-center justify-center gap-2">
              <div className="h-2 w-2 rounded-full bg-primary" />
              <span className="font-display text-xs font-semibold uppercase tracking-widest text-primary">
                Tinds
              </span>
            </div>

            <div className="mx-auto mb-6 flex h-14 w-14 items-center justify-center rounded-full bg-soft-tint shadow-[0_10px_24px_rgba(188,0,7,0.08)]">
              <span className="text-2xl">✉️</span>
            </div>

            <h2 className="mb-2 font-display text-xl font-bold tracking-tight text-on-surface">
              Request received
            </h2>
            <p className="mb-8 text-sm font-body leading-relaxed text-on-surface-variant">
              {isEmailChange
                ? `Your request to update the invitation email to ${submittedEmail} has been received. Our team will review it and update your record if approved.`
                : 'Your invitation review request has been received. If we can confirm your details, we will update the guest list.'}
            </p>

            <Link
              href="/widget/search"
              className="font-body text-sm font-medium text-primary transition-colors hover:text-primary-hover"
            >
              ← Back to search
            </Link>
          </div>
        </div>
      </main>
    );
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
              {isEmailChange ? 'Update invitation email' : 'Need help with your invitation?'}
            </h1>
            <p className="text-sm font-body leading-relaxed text-on-surface-variant">
              {isEmailChange
                ? trustedGuest
                  ? `Request an email update for ${trustedGuest.fullName}. We&apos;ll verify the new email first, then send your request to the admin team.`
                  : 'Loading your invitation details…'
                : "If you didn&apos;t find your invitation, share your details and we&apos;ll review the guest list manually."}
            </p>
          </header>

          {formState === 'loading' && (
            <div className="flex justify-center py-8">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
            </div>
          )}

          {formState === 'verification-sent' && isEmailChange && trustedGuest && (
            <div className="space-y-5">
              <div className="rounded-2xl bg-soft-tint p-5 text-center">
                <div className="mb-2 text-2xl">📬</div>
                <p className="mb-1 font-body font-semibold text-on-surface">Check your inbox</p>
                <p className="text-sm font-body text-on-surface-variant">
                  We sent a verification link to <span className="font-medium text-on-surface">{submittedEmail}</span>.
                </p>
              </div>

              <p className="text-center text-xs font-body text-on-surface-variant">
                Open that email to verify the new address and finish this request. If you don&apos;t see it, check your spam folder.
              </p>

              <div className="pt-2 text-center">
                <div className="section-rule mb-4 h-px w-full" />
                <p className="text-xs font-body text-on-surface-variant">
                  Didn&apos;t receive it?{' '}
                  <button
                    onClick={async () => {
                      setFormState('sending-verification');
                      try {
                        const result = await startWidgetEmailChangeVerification(
                          trustedGuest,
                          submittedEmail
                        );
                        setSubmittedEmail(result.submittedEmail);
                        setFormState('verification-sent');
                      } catch (error) {
                        setErrorMessage(getWidgetReviewRequestErrorMessage(error));
                        setFormState('error');
                      }
                    }}
                    className="font-medium text-primary transition-colors hover:text-primary-hover"
                  >
                    Resend
                  </button>
                </p>
              </div>
            </div>
          )}

          {formState === 'email-not-found' && isEmailChange && trustedGuest && (
            <form onSubmit={handleManualEmailSubmit} className="space-y-4">
              <div className="widget-card p-4">
                <p className="mb-1 text-xs font-body text-on-surface-variant">Correcting email for</p>
                <p className="text-sm font-body font-semibold text-on-surface">{trustedGuest.fullName}</p>
              </div>

              <p className="text-sm font-body text-on-surface-variant">
                To finish verifying, enter the exact new email address this link was sent to.
              </p>

              <input
                type="email"
                placeholder="your@email.com"
                value={manualEmail}
                onChange={(e) => setManualEmail(e.target.value)}
                required
                maxLength={254}
                className="h-12 w-full rounded-xl bg-surface-container-low px-4 text-sm font-body text-on-surface transition-colors placeholder:text-on-surface-variant focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary"
              />

              {errorMessage && (
                <div className="rounded-xl bg-soft-tint p-3">
                  <p className="text-xs font-body text-on-surface">{errorMessage}</p>
                </div>
              )}

              <button
                type="submit"
                className="primary-button h-12 w-full rounded-xl font-body text-sm font-semibold text-white"
              >
                Confirm this email
              </button>
            </form>
          )}

          {(formState === 'idle' || formState === 'submitting' || formState === 'sending-verification' || formState === 'error') && (
            <form onSubmit={handleSubmit} className="space-y-4">
              {!isEmailChange && (
                <div>
                  <label className="mb-1.5 block text-xs font-body text-on-surface-variant">
                    Full name
                  </label>
                  <input
                    type="text"
                    placeholder="Your full name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                    maxLength={200}
                    className="h-12 w-full rounded-xl bg-surface-container-low px-4 text-sm font-body text-on-surface transition-colors placeholder:text-on-surface-variant focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>
              )}

              {isEmailChange && trustedGuest && (
                <div className="widget-card p-4">
                  <p className="mb-1 text-xs font-body text-on-surface-variant">Correcting email for</p>
                  <p className="text-sm font-body font-semibold text-on-surface">{trustedGuest.fullName}</p>
                  <p className="text-xs font-body text-on-surface-variant">{trustedGuest.maskedEmail}</p>
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-body text-on-surface-variant">
                  {isEmailChange ? 'New email address' : 'Your email address'}
                </label>
                <input
                  type="email"
                  placeholder="your@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  maxLength={254}
                  className="h-12 w-full rounded-xl bg-surface-container-low px-4 text-sm font-body text-on-surface transition-colors placeholder:text-on-surface-variant focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>

              {isEmailChange && (
                <p className="rounded-xl bg-surface-container-low p-3 text-xs font-body leading-relaxed text-on-surface-variant">
                  Open the verification link on this device if possible. If you open it somewhere else, you&apos;ll need to enter the same new email again to finish.
                </p>
              )}

              {errorMessage && (
                <div className="rounded-xl bg-soft-tint p-3">
                  <p className="text-xs font-body text-on-surface">{errorMessage}</p>
                </div>
              )}

              <button
                type="submit"
                disabled={formState === 'submitting' || formState === 'sending-verification' || (isEmailChange && !trustedGuest)}
                className="primary-button h-12 w-full rounded-xl font-body text-sm font-semibold text-white transition-opacity disabled:opacity-60"
              >
                {formState === 'submitting' || formState === 'sending-verification' ? (
                  <span className="flex items-center justify-center gap-2">
                    <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                    {isEmailChange ? 'Sending verification…' : 'Submitting…'}
                  </span>
                ) : isEmailChange ? (
                  'Verify new email address'
                ) : (
                  'Send review request'
                )}
              </button>
            </form>
          )}

          {(formState === 'completing-verification') && (
            <div className="flex flex-col items-center gap-3 py-8">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
              <p className="text-sm font-body text-on-surface-variant">
                Verifying your new email address…
              </p>
            </div>
          )}

          <div className="mt-6 pt-5 text-center">
            <div className="section-rule mb-5 h-px w-full" />
            <Link
              href="/widget/search"
              className="text-xs font-body text-on-surface-variant transition-colors hover:text-on-surface"
            >
              ← Back to search
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}

export default function RequestReviewPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-[100dvh] items-center justify-center bg-surface">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        </main>
      }
    >
      <RequestReviewContent />
    </Suspense>
  );
}

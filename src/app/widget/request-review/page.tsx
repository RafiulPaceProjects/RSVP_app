'use client';

import { useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { submitUnknownSignupRequest, submitEmailChangeRequest } from '@/lib/firebase/requests';

type RequestType = 'unknown' | 'email-change';
type FormState = 'idle' | 'submitting' | 'success' | 'error';

function RequestReviewContent() {
  const params = useSearchParams();
  const type = (params.get('type') as RequestType) || 'unknown';
  const guestId = params.get('guestId') || '';
  const guestName = params.get('name') || '';

  const [fullName, setFullName] = useState(guestName);
  const [email, setEmail] = useState('');
  const [formState, setFormState] = useState<FormState>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isEmailChange = type === 'email-change';

  function getRequestErrorMessage(error: unknown): string {
    console.error('Request submission failed:', error);

    if (!(error instanceof Error)) {
      return 'Failed to submit your request. Please try again.';
    }

    // Special handling for Firebase Permission Denied
    if (error.message.includes('permission-denied') || error.message.includes('permission denied')) {
      return 'Permission denied. Please ensure your name matches the invitation and you are not already using this email.';
    }

    switch (error.message) {
      case 'MISSING_GUEST_ID':
        return 'We could not tell which invitation you are trying to update. Go back and start from your invitation.';
      case 'INVALID_NAME':
        return 'Enter your full name as it appears on the invitation.';
      case 'INVALID_EMAIL':
        return 'Enter a valid email address.';
      default:
        // Include partial message for unexpected errors to aid debugging
        return `Failed to submit: ${error.message.substring(0, 50)}${error.message.length > 50 ? '...' : ''}`;
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormState('submitting');
    setErrorMessage(null);

    try {
      if (isEmailChange) {
        await submitEmailChangeRequest(guestId, guestName, email);
      } else {
        await submitUnknownSignupRequest(fullName, email);
      }
      setFormState('success');
    } catch (error) {
      setErrorMessage(getRequestErrorMessage(error));
      setFormState('error');
    }
  }

  if (formState === 'success') {
    return (
      <main className="flex justify-center items-start min-h-[100dvh] bg-surface p-4 pt-12">
        <div className="w-full max-w-[440px]">
          <div className="bg-surface-container-lowest shadow-ambient rounded-2xl p-8 text-center">
            <div className="flex items-center justify-center gap-2 mb-8">
              <div className="w-2 h-2 rounded-full bg-primary" />
              <span className="font-display text-xs font-semibold tracking-widest uppercase text-primary">
                Tinds
              </span>
            </div>

            <div className="w-14 h-14 rounded-full bg-soft-tint flex items-center justify-center mx-auto mb-6">
              <span className="text-2xl">✉️</span>
            </div>

            <h2 className="font-display text-xl font-bold tracking-tight text-on-surface mb-2">
              Request received
            </h2>
            <p className="font-body text-sm text-on-surface-variant mb-8 leading-relaxed">
              {isEmailChange
                ? 'Your email correction request has been sent. Our team will review it and update your record.'
                : 'Your request has been sent for review. If we can confirm your invitation, we will update the guest list.'}
            </p>

            <Link
              href="/widget/search"
              className="font-body text-sm text-primary hover:text-primary-hover transition-colors font-medium"
            >
              ← Back to search
            </Link>
          </div>
        </div>
      </main>
    );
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
              {isEmailChange ? 'Correction request' : 'Review request'}
            </h1>
            <p className="font-body text-sm text-on-surface-variant leading-relaxed">
              {isEmailChange
                ? `Update the email address for ${guestName}. Our team will verify this against our records.`
                : "If you didn't find your name, provide your details and we'll review our guest list manually."}
            </p>
          </header>

          <form onSubmit={handleSubmit} className="space-y-4">

            {/* Unknown user: show name field */}
            {!isEmailChange && (
              <div>
                <label className="block text-xs text-on-surface-variant font-body mb-1.5">
                  Full name
                </label>
                <input
                  type="text"
                  placeholder="Your full name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                  maxLength={200}
                  className="w-full h-12 bg-surface-container-low rounded-xl px-4 text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-1 focus:ring-primary focus:bg-white transition-colors font-body text-sm"
                />
              </div>
            )}

            {/* Email change: show guest context */}
            {isEmailChange && guestName && (
              <div className="bg-surface-container-low rounded-xl p-4">
                <p className="text-xs text-on-surface-variant font-body mb-1">Correcting email for</p>
                <p className="font-body font-semibold text-on-surface text-sm">{guestName}</p>
              </div>
            )}

            <div>
              <label className="block text-xs text-on-surface-variant font-body mb-1.5">
                {isEmailChange ? 'Correct email address' : 'Your email address'}
              </label>
              <input
                type="email"
                placeholder="your@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                maxLength={254}
                className="w-full h-12 bg-surface-container-low rounded-xl px-4 text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-1 focus:ring-primary focus:bg-white transition-colors font-body text-sm"
              />
            </div>

            {/* Error */}
            {(formState === 'error' || errorMessage) && (
              <div className="bg-soft-tint rounded-xl p-3">
                <p className="text-xs text-on-surface font-body">{errorMessage}</p>
              </div>
            )}

            <button
              type="submit"
              disabled={formState === 'submitting'}
              className="w-full h-12 rounded-xl font-body font-semibold text-sm text-white transition-opacity disabled:opacity-60"
              style={{ background: 'linear-gradient(10deg, #BC0007, #E2251D)' }}
            >
              {formState === 'submitting' ? (
                <span className="flex items-center justify-center gap-2">
                  <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin inline-block" />
                  Submitting…
                </span>
              ) : (
                'Submit request'
              )}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-surface-container-highest text-center">
            <Link
              href="/widget/search"
              className="font-body text-xs text-on-surface-variant hover:text-on-surface transition-colors"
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
    <Suspense fallback={
      <main className="flex justify-center items-center min-h-[100dvh] bg-surface">
        <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </main>
    }>
      <RequestReviewContent />
    </Suspense>
  );
}

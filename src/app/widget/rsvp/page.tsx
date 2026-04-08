'use client';

import { useEffect, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { FirebaseError } from 'firebase/app';
import Link from 'next/link';
import { getGuestById, getPublicGuestById } from '@/lib/firebase/guests';
import { clearVerifiedGuestContext, getVerifiedGuestContext, onUserChanged } from '@/lib/firebase/auth';
import { submitRSVP } from '@/lib/firebase/rsvps';
import type { Guest } from '@/types/firebase';

type RSVPState = 'loading' | 'ready' | 'submitting' | 'error';

function RSVPContent() {
  const router = useRouter();
  const params = useSearchParams();
  const guestId = params.get('guestId');

  const [state, setState] = useState<RSVPState>('loading');
  const [guest, setGuest] = useState<Guest | null>(null);
  const [correctionGuestName, setCorrectionGuestName] = useState('');
  const [selected, setSelected] = useState<'yes' | 'no' | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showCorrectionRequest, setShowCorrectionRequest] = useState(false);

  useEffect(() => {
    if (!guestId) {
      router.replace('/widget/search?reason=missing-invitation');
      return;
    }

    // Wait for auth state to settle, then load guest
    const unsubscribe = onUserChanged(async (user) => {
      if (!user) {
        clearVerifiedGuestContext();
        setShowCorrectionRequest(false);
        router.replace(`/widget/verify?guestId=${guestId}&reason=session-expired`);
        return;
      }

      try {
        const verifiedContext = getVerifiedGuestContext();
        const normalizedUserEmail = user.email?.toLowerCase() ?? '';
        if (
          !verifiedContext ||
          verifiedContext.guestId !== guestId ||
          verifiedContext.verifiedEmail !== normalizedUserEmail
        ) {
          setShowCorrectionRequest(false);
          router.replace(`/widget/verify?guestId=${guestId}&reason=session-expired`);
          return;
        }

        // Force a fresh token so Firestore rules see the settled email-link auth state.
        await user.getIdToken(true);
        const g = await getGuestById(guestId);
        if (!g || g.status !== 'active') {
          setShowCorrectionRequest(false);
          setErrorMessage('This invitation could not be found.');
          setState('error');
          return;
        }

        setGuest(g);

        // Guard: email must match
        if (user.email?.toLowerCase() !== g.email.toLowerCase()) {
          setCorrectionGuestName(g.fullName);
          setErrorMessage('Your verified email does not match this invitation. Please go back and search for your name.');
          setShowCorrectionRequest(true);
          setState('error');
          return;
        }

        // Already RSVP'd
        if (g.rsvpStatus !== 'pending') {
          setSelected(g.rsvpStatus as 'yes' | 'no');
          setState('ready');
          return;
        }

        setState('ready');
      } catch (error) {
        if (error instanceof FirebaseError && error.code === 'permission-denied') {
          try {
            const summary = await getPublicGuestById(guestId);
            setCorrectionGuestName(summary?.fullName ?? '');
          } catch {
            setCorrectionGuestName('');
          }
          setErrorMessage('Your verified email does not match the invitation email on file. Go back and request a correction if needed.');
          setShowCorrectionRequest(true);
          setState('error');
          return;
        }

        setShowCorrectionRequest(false);
        setErrorMessage('Failed to load your invitation. Please try again.');
        setState('error');
      }
    });

    return () => unsubscribe();
  }, [guestId, router]);

  async function handleRSVP(response: 'yes' | 'no') {
    if (!guest || !guestId || state === 'submitting') return;
    if (guest.rsvpStatus !== 'pending') return; // already submitted

    setSelected(response);
    setState('submitting');
    setErrorMessage(null);
    setShowCorrectionRequest(false);

    try {
      await submitRSVP(guestId, guest.fullName, response);
      clearVerifiedGuestContext();
      router.push(`/widget/success?response=${response}&name=${encodeURIComponent(guest.fullName)}`);
    } catch {
      setErrorMessage('Failed to submit your RSVP. Please try again.');
      setState('ready');
    }
  }

  const alreadyRSVPd = guest && guest.rsvpStatus !== 'pending';
  const canRequestCorrection = Boolean(guestId && showCorrectionRequest);
  const correctionHref = `/widget/request-review?type=email-change&guestId=${guestId ?? ''}&name=${encodeURIComponent(guest?.fullName ?? correctionGuestName)}`;

  return (
    <main className="widget-shell flex min-h-[100dvh] items-start justify-center bg-surface p-4 pt-12">
      <div className="w-full max-w-[440px]">
        <div className="widget-panel p-8">

          {/* Header */}
          <header className="mb-8">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-2 h-2 rounded-full bg-primary" />
              <span className="font-display text-xs font-semibold tracking-widest uppercase text-primary">
                Tinds
              </span>
            </div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-on-surface mb-1">
              Will you attend?
            </h1>
            <p className="font-body text-sm text-on-surface-variant">
              Please let us know either way so we can plan accordingly.
            </p>
          </header>

          {/* Step indicator */}
          <div className="flex items-center gap-2 mb-8">
            {[
              { n: 1, label: 'Find' },
              { n: 2, label: 'Verify' },
              { n: 3, label: 'RSVP' },
            ].map((step, i) => (
              <div key={step.n} className="flex items-center gap-1.5 flex-1">
                {i > 0 && <div className="flex-1 h-px bg-surface-container-highest" />}
                <div className="flex items-center gap-1.5">
                  <div
                    className={`w-5 h-5 rounded-full flex items-center justify-center ${
                      step.n === 3
                        ? 'bg-primary'
                        : 'bg-surface-container-highest'
                    }`}
                  >
                    <span
                      className={`text-[10px] font-bold ${
                        step.n === 3 ? 'text-white' : 'text-on-surface-variant'
                      }`}
                    >
                      {step.n}
                    </span>
                  </div>
                  <span
                    className={`text-xs font-body ${
                      step.n === 3
                        ? 'font-medium text-on-surface'
                        : 'text-on-surface-variant'
                    }`}
                  >
                    {step.label}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* Loading */}
          {state === 'loading' && (
            <div className="flex justify-center py-8">
              <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
            </div>
          )}

          {/* Ready */}
          {(state === 'ready' || state === 'submitting') && guest && (
            <div className="space-y-6">
              {/* Guest card */}
              <div className="widget-card p-4">
                <p className="text-xs text-on-surface-variant font-body mb-1">Attending as</p>
                <p className="font-body font-semibold text-on-surface">{guest.fullName}</p>
              </div>

              {alreadyRSVPd ? (
                /* Already responded */
                <div className="space-y-4">
                  <div className="rounded-2xl bg-soft-tint p-5 text-center">
                    <p className="font-body font-semibold text-on-surface mb-1">
                      You already RSVP&apos;d
                    </p>
                    <p className="font-body text-sm text-on-surface-variant">
                      Your response:{' '}
                      <span className="font-semibold text-on-surface capitalize">
                        {guest.rsvpStatus}
                      </span>
                    </p>
                  </div>

                  <p className="rounded-xl bg-surface-container-low p-4 text-center text-xs font-body leading-relaxed text-on-surface-variant">
                    Need to review another invitation or ask for help updating this response? Start from search and follow the support path from there.
                  </p>

                  <button
                    onClick={() => router.push('/widget/search')}
                    className="secondary-button h-12 w-full rounded-xl font-body text-sm font-medium text-on-surface transition-colors hover:bg-surface-container-highest"
                  >
                    Back to search
                  </button>
                </div>
              ) : (
                /* Yes / No buttons */
                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={() => handleRSVP('yes')}
                    disabled={state === 'submitting'}
                    className={`h-16 rounded-xl font-body font-semibold text-base transition-all ${
                      selected === 'yes'
                        ? 'primary-button text-white shadow-ambient scale-[1.02]'
                        : 'text-white hover:opacity-90'
                    } disabled:opacity-60`}
                    style={selected === 'yes' ? undefined : { background: 'linear-gradient(10deg, #BC0007, #E2251D)' }}
                  >
                    {state === 'submitting' && selected === 'yes' ? (
                      <span className="flex items-center justify-center gap-2">
                        <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin inline-block" />
                        Saving…
                      </span>
                    ) : (
                      'Yes, attending'
                    )}
                  </button>

                  <button
                    onClick={() => handleRSVP('no')}
                    disabled={state === 'submitting'}
                    className={`h-16 rounded-xl font-body font-semibold text-base transition-all ${
                      selected === 'no'
                        ? 'bg-surface-container-highest text-on-surface scale-[1.02]'
                        : 'secondary-button text-on-surface hover:bg-surface-container-highest'
                    } disabled:opacity-60`}
                  >
                    {state === 'submitting' && selected === 'no' ? (
                      <span className="flex items-center justify-center gap-2">
                        <span className="w-4 h-4 border-2 border-on-surface border-t-transparent rounded-full animate-spin inline-block" />
                        Saving…
                      </span>
                    ) : (
                      'No, can\'t make it'
                    )}
                  </button>
                </div>
              )}

              {/* Error */}
              {errorMessage && (
                <p className="text-xs text-primary text-center font-body">{errorMessage}</p>
              )}
            </div>
          )}

          {/* Error state */}
          {state === 'error' && (
            <div className="space-y-5">
              <div className="bg-soft-tint rounded-xl p-4 text-center">
                <p className="text-sm font-body text-on-surface">{errorMessage}</p>
              </div>
              {canRequestCorrection && (
                <Link
                  href={correctionHref}
                  className="primary-button block h-12 w-full rounded-xl text-center font-body text-sm font-medium leading-[3rem] text-white"
                >
                  Request email update
                </Link>
              )}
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

export default function RSVPPage() {
  return (
    <Suspense fallback={
      <main className="flex justify-center items-center min-h-[100dvh] bg-surface">
        <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </main>
    }>
      <RSVPContent />
    </Suspense>
  );
}

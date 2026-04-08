'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';

function SuccessContent() {
  const params = useSearchParams();
  const response = params.get('response') as 'yes' | 'no' | null;
  const name = params.get('name') || 'Guest';

  const isYes = response === 'yes';

  return (
    <main className="widget-shell flex min-h-[100dvh] items-start justify-center bg-surface p-4 pt-12">
      <div className="w-full max-w-[440px]">
        <div className="widget-panel p-8 text-center">

          {/* Brand mark */}
          <div className="flex items-center justify-center gap-2 mb-8">
            <div className="w-2 h-2 rounded-full bg-primary" />
            <span className="font-display text-xs font-semibold tracking-widest uppercase text-primary">
              Tinds
            </span>
          </div>

          {/* Icon */}
          <div
            className={`mx-auto mb-6 flex h-14 w-14 items-center justify-center rounded-full ${
              isYes ? 'bg-soft-tint' : 'bg-surface-container-low'
            }`}
          >
            <span className="text-2xl">{isYes ? '🎉' : '💌'}</span>
          </div>

          {/* Headline */}
          <h1 className="font-display text-2xl font-bold tracking-tight text-on-surface mb-2">
            {isYes ? 'See you there!' : 'Got it, thank you.'}
          </h1>

          {/* Sub-copy */}
          <p className="font-body text-sm text-on-surface-variant mb-8 leading-relaxed">
            {isYes
              ? `Thanks for confirming, ${name}. We look forward to seeing you.`
              : `Thanks for letting us know, ${name}. We'll miss you.`}
          </p>

          {/* Confirmation badge */}
          <div
            className={`mb-8 rounded-2xl p-4 ${
              isYes ? 'bg-soft-tint' : 'bg-surface-container-low'
            }`}
          >
            <p className="font-body text-xs text-on-surface-variant mb-1">Your RSVP</p>
            <p className="font-body font-semibold text-on-surface capitalize">{response ?? 'Recorded'}</p>
          </div>

          {/* Footer note */}
          <div className="section-rule mb-5 h-px w-full" />
          <p className="font-body text-xs text-on-surface-variant">
            Need to change your response or review another invitation?{' '}
            <Link
              href="/widget/search"
              className="text-primary hover:text-primary-hover transition-colors font-medium"
            >
              Start again
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}

export default function SuccessPage() {
  return (
    <Suspense fallback={
      <main className="flex justify-center items-center min-h-[100dvh] bg-surface">
        <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </main>
    }>
      <SuccessContent />
    </Suspense>
  );
}

'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { searchGuests } from '@/lib/firebase/guests';

type SearchResult = {
  id: string;
  fullName: string;
  maskedEmail: string;
};

function SearchContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [searchQuery, setSearchQuery] = useState('');
  const [results, setResults] = useState<SearchResult[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const requestSequenceRef = useRef(0);

  useEffect(() => {
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }

    if (searchQuery.length < 3) {
      setResults(null);
      setError(null);
      return;
    }

    debounceRef.current = setTimeout(async () => {
      const requestId = ++requestSequenceRef.current;
      setLoading(true);
      setError(null);

      try {
        const data = await searchGuests(searchQuery);
        if (requestId !== requestSequenceRef.current) {
          return;
        }

        setResults(data);
      } catch {
        if (requestId !== requestSequenceRef.current) {
          return;
        }

        setError('Search failed. Please check your connection and try again.');
        setResults(null);
      } finally {
        if (requestId === requestSequenceRef.current) {
          setLoading(false);
        }
      }
    }, 300);

    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
    };
  }, [searchQuery]);

  function handleSelect(guest: SearchResult) {
    router.push(`/widget/verify?guestId=${guest.id}`);
  }

  const showNoResults =
    !loading && results !== null && results.length === 0 && searchQuery.length >= 3;
  const trimmedQuery = searchQuery.trim();
  const requestReviewHref = `/widget/request-review?type=unknown&name=${encodeURIComponent(trimmedQuery)}`;
  const reason = searchParams.get('reason');
  const reasonMessage =
    reason === 'missing-invitation'
      ? 'We could not continue because your invitation link was incomplete. Please search for your name again.'
      : null;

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
            <h1 className="mb-2 font-display text-2xl font-bold tracking-tight text-on-surface">
              You&apos;re invited.
            </h1>
            <p className="max-w-sm font-body text-sm leading-relaxed text-on-surface-variant">
              Search for your invitation by name, then confirm your email to RSVP securely.
            </p>
          </header>

          <div className="mb-6 flex items-center gap-2">
            <div className="flex items-center gap-1.5">
              <div className="flex h-5 w-5 items-center justify-center rounded-full bg-primary">
                <span className="text-[10px] font-bold text-white">1</span>
              </div>
              <span className="text-xs font-body font-medium text-on-surface">Find</span>
            </div>
            <div className="h-px flex-1 bg-surface-container-highest" />
            <div className="flex items-center gap-1.5">
              <div className="flex h-5 w-5 items-center justify-center rounded-full bg-surface-container-highest">
                <span className="text-[10px] font-bold text-on-surface-variant">2</span>
              </div>
              <span className="text-xs font-body text-on-surface-variant">Verify</span>
            </div>
            <div className="h-px flex-1 bg-surface-container-highest" />
            <div className="flex items-center gap-1.5">
              <div className="flex h-5 w-5 items-center justify-center rounded-full bg-surface-container-highest">
                <span className="text-[10px] font-bold text-on-surface-variant">3</span>
              </div>
              <span className="text-xs font-body text-on-surface-variant">RSVP</span>
            </div>
          </div>

          <div className="relative mb-4">
            <input
              type="text"
              placeholder="Your full name"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              autoFocus
              className="h-12 w-full rounded-xl bg-surface-container-low px-4 font-body text-sm text-on-surface transition-colors placeholder:text-on-surface-variant focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary"
            />
            {loading && (
              <div className="absolute right-4 top-1/2 -translate-y-1/2">
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />
              </div>
            )}
          </div>

          <div className="space-y-2">
            {reasonMessage && (
              <div className="animate-fade-in rounded-2xl bg-soft-tint p-4 text-center text-sm font-body text-on-surface">
                {reasonMessage}
              </div>
            )}

            {searchQuery.length > 0 && searchQuery.length < 3 && (
              <p className="py-2 text-center text-xs text-on-surface-variant">
                Keep typing. Search starts after 3 characters.
              </p>
            )}

            {searchQuery.length === 0 && (
              <p className="py-2 text-center text-xs text-on-surface-variant">
                Start by entering the name on your invitation.
              </p>
            )}

            {error && (
              <div className="animate-fade-in rounded-2xl bg-soft-tint p-4 text-center text-sm font-body text-on-surface">
                {error}
              </div>
            )}

            {showNoResults && (
              <div className="widget-card animate-fade-in p-6 text-center">
                <div className="status-pill mx-auto mb-4 inline-flex px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em]">
                  Review available
                </div>
                <p className="mb-1 font-body text-base font-medium text-on-surface">
                  We couldn&apos;t find a matching invitation yet.
                </p>
                <p className="font-body text-sm text-on-surface-variant">
                  No invitation matched &ldquo;{searchQuery}&rdquo;.
                </p>
                <Link
                  href={requestReviewHref}
                  className="primary-button mt-5 inline-flex h-10 items-center justify-center rounded-xl px-6 text-sm font-semibold text-white transition-opacity hover:opacity-95"
                >
                  Ask us to review it
                </Link>
              </div>
            )}

            {results && results.length > 0 && (
              <div className="animate-fade-in space-y-2">
                {results.map((guest) => (
                  <button
                    key={guest.id}
                    onClick={() => handleSelect(guest)}
                    className="widget-card group flex w-full items-center justify-between p-4 text-left transition-colors hover:bg-surface-container-highest"
                  >
                    <div>
                      <div className="font-body text-sm font-medium text-on-surface">
                        {guest.fullName}
                      </div>
                      <div className="mt-0.5 font-body text-xs text-on-surface-variant">
                        {guest.maskedEmail}
                      </div>
                    </div>
                    <span className="flex items-center gap-1 font-body text-xs font-semibold text-primary transition-transform group-hover:translate-x-0.5">
                      Select <span>→</span>
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="mt-8 pt-5">
            <div className="section-rule mb-5 h-px w-full" />
            {!showNoResults && (
              <p className="mb-4 text-center font-body text-xs text-on-surface-variant">
                Need help finding your invitation?{' '}
                <Link
                  href={requestReviewHref}
                  className="font-bold text-primary transition-all hover:underline"
                >
                  Request a manual review
                </Link>
              </p>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}

export default function SearchPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-[100dvh] items-center justify-center bg-surface">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        </main>
      }
    >
      <SearchContent />
    </Suspense>
  );
}

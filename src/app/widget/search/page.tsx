'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { searchGuests } from '@/lib/firebase/guests';

type SearchResult = {
  id: string;
  fullName: string;
  maskedEmail: string;
};

export default function SearchPage() {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState('');
  const [results, setResults] = useState<SearchResult[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);

    if (searchQuery.length < 3) {
      setResults(null);
      setError(null);
      return;
    }

    debounceRef.current = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const data = await searchGuests(searchQuery);
        setResults(data);
      } catch {
        setError('Search failed. Please check your connection and try again.');
        setResults(null);
      } finally {
        setLoading(false);
      }
    }, 300);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [searchQuery]);

  function handleSelect(guest: SearchResult) {
    router.push(`/widget/verify?guestId=${guest.id}`);
  }

  const showNoResults =
    !loading && results !== null && results.length === 0 && searchQuery.length >= 3;

  return (
    <main className="flex justify-center items-start min-h-[100dvh] bg-surface p-4 pt-12">
      <div className="w-full max-w-[440px]">
        {/* Card */}
        <div className="bg-surface-container-lowest shadow-ambient rounded-2xl p-8 relative overflow-hidden">

          {/* Header */}
          <header className="mb-8">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-2 h-2 rounded-full bg-primary" />
              <span className="font-display text-xs font-semibold tracking-widest uppercase text-primary">
                Tinds
              </span>
            </div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-on-surface mb-1">
              You&apos;re invited.
            </h1>
            <p className="font-body text-sm text-on-surface-variant">
              Enter your name to find your invitation and RSVP.
            </p>
          </header>

          {/* Step indicator */}
          <div className="flex items-center gap-2 mb-6">
            <div className="flex items-center gap-1.5">
              <div className="w-5 h-5 rounded-full bg-primary flex items-center justify-center">
                <span className="text-white text-[10px] font-bold">1</span>
              </div>
              <span className="text-xs font-body font-medium text-on-surface">Find</span>
            </div>
            <div className="flex-1 h-px bg-surface-container-highest" />
            <div className="flex items-center gap-1.5">
              <div className="w-5 h-5 rounded-full bg-surface-container-highest flex items-center justify-center">
                <span className="text-on-surface-variant text-[10px] font-bold">2</span>
              </div>
              <span className="text-xs font-body text-on-surface-variant">Verify</span>
            </div>
            <div className="flex-1 h-px bg-surface-container-highest" />
            <div className="flex items-center gap-1.5">
              <div className="w-5 h-5 rounded-full bg-surface-container-highest flex items-center justify-center">
                <span className="text-on-surface-variant text-[10px] font-bold">3</span>
              </div>
              <span className="text-xs font-body text-on-surface-variant">RSVP</span>
            </div>
          </div>

          {/* Search input */}
          <div className="relative mb-4">
            <input
              type="text"
              placeholder="Your full name"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              autoFocus
              className="w-full h-12 bg-surface-container-low rounded-xl px-4 text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-1 focus:ring-primary focus:bg-white transition-colors font-body text-sm"
            />
            {loading && (
              <div className="absolute right-4 top-1/2 -translate-y-1/2">
                <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
              </div>
            )}
          </div>

          {/* Results area */}
          <div className="space-y-2">

            {/* Pre-threshold hint */}
            {searchQuery.length > 0 && searchQuery.length < 3 && (
              <p className="text-center text-xs text-on-surface-variant py-2">
                Keep typing — search starts after 3 characters
              </p>
            )}

            {/* Empty state before typing */}
            {searchQuery.length === 0 && (
              <p className="text-center text-xs text-on-surface-variant py-2">
                Start typing your name above
              </p>
            )}

            {/* Error */}
            {error && (
              <div className="bg-soft-tint rounded-xl p-4 text-sm text-on-surface text-center font-body">
                {error}
              </div>
            )}

            {/* No results */}
            {showNoResults && (
              <div className="bg-surface-container-low rounded-xl p-4 text-center">
                <p className="text-sm text-on-surface-variant font-body">
                  No matches found for &ldquo;{searchQuery}&rdquo;
                </p>
              </div>
            )}

            {/* Results dropdown */}
            {results && results.length > 0 && (
              <div className="space-y-2">
                {results.map((guest) => (
                  <button
                    key={guest.id}
                    onClick={() => handleSelect(guest)}
                    className="w-full p-4 bg-surface-container-low rounded-xl flex items-center justify-between hover:bg-surface-container-highest transition-colors group text-left"
                  >
                    <div>
                      <div className="font-body font-medium text-on-surface text-sm">
                        {guest.fullName}
                      </div>
                      <div className="font-body text-xs text-on-surface-variant mt-0.5">
                        {guest.maskedEmail}
                      </div>
                    </div>
                    <span className="text-primary text-xs font-semibold font-body group-hover:translate-x-0.5 transition-transform">
                      Select →
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="mt-8 pt-5 border-t border-surface-container-highest">
            <p className="font-body text-xs text-on-surface-variant text-center">
              Can&apos;t find your name?{' '}
              <Link
                href="/widget/request-review?type=unknown"
                className="text-primary font-medium hover:text-primary-hover transition-colors"
              >
                Request a review
              </Link>
            </p>
            <p className="mt-3 font-body text-[11px] text-on-surface-variant text-center">
              Need internal access?{' '}
              <Link
                href="/admin/login?from=widget"
                className="text-primary font-medium hover:text-primary-hover transition-colors"
              >
                Admin sign in
              </Link>
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}

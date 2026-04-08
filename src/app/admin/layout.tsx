'use client';

import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import { getAdminAccess, onUserChanged, signOut } from '@/lib/firebase/auth';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const isLoginPage = pathname === '/admin/login';
  const [checking, setChecking] = useState(true);
  const [adminEmail, setAdminEmail] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);

  useEffect(() => {
    if (isLoginPage) {
      return;
    }

    const unsub = onUserChanged(async (user) => {
      if (!user) {
        setAdminEmail(null);
        setChecking(false);
        router.replace('/admin/login');
        return;
      }

      try {
        const access = await getAdminAccess(user);
        if (!access.allowed) {
          setAdminEmail(null);

          if (access.reason === 'lookup-failed') {
            setAuthError('We could not verify admin access right now. Check your connection and try again.');
            setChecking(false);
            return;
          }

          setAuthError('Your account does not have admin access. Contact the project owner.');
          setChecking(false);
          await signOut();
          router.replace('/admin/login');
          return;
        }

        setAuthError(null);
        setAdminEmail(access.adminUser?.email ?? user.email ?? null);
        setChecking(false);
      } catch {
        setAdminEmail(null);
        setAuthError('We could not verify admin access right now. Check your connection and try again.');
        setChecking(false);
      }
    });
    return () => unsub();
  }, [router, isLoginPage, retryTick]);

  if (!isLoginPage && checking) {
    return (
      <div className="flex items-center justify-center min-h-[100dvh] bg-surface">
        <div className="flex flex-col items-center gap-3">
          <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="font-body text-sm text-on-surface-variant">Checking admin access…</p>
        </div>
      </div>
    );
  }

  if (!isLoginPage && authError) {
    return (
      <div className="flex items-center justify-center min-h-[100dvh] bg-surface p-6">
        <div className="w-full max-w-md rounded-2xl bg-surface-container-lowest p-6 shadow-ambient text-center space-y-4">
          <p className="font-body text-sm text-on-surface">{authError}</p>
          <button
            onClick={() => {
              setChecking(true);
              setAuthError(null);
              setRetryTick((value) => value + 1);
            }}
            className="h-10 px-4 rounded-xl font-body text-sm font-medium text-white"
            style={{ background: 'linear-gradient(10deg, #BC0007, #E2251D)' }}
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const nav = [
    { href: '/admin/dashboard', label: 'Dashboard' },
    { href: '/admin/guests', label: 'Guests' },
    { href: '/admin/rsvps', label: 'RSVPs' },
    { href: '/admin/unknown-signups', label: 'Review Requests' },
    { href: '/admin/email-change-requests', label: 'Email Updates' },
    { href: '/admin/import-export', label: 'Import / Export' },
  ];

  return (
    <div className="min-h-[100dvh] bg-surface">
      {/* Top nav — hidden on login page */}
      {!isLoginPage && (
        <nav className="sticky top-0 z-20 border-b border-transparent bg-[rgb(249_249_249_/_0.88)] px-4 py-3 backdrop-blur md:px-6">
          <div className="mx-auto flex max-w-6xl flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:gap-6">
              <div className="mr-4 flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-primary" />
              <span className="font-display text-xs font-semibold tracking-widest uppercase text-on-surface">
                Tinds Admin
              </span>
            </div>
              <div className="flex flex-wrap items-center gap-1.5">
              {nav.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`rounded-full px-3 py-1.5 font-body text-xs font-medium transition-colors ${
                    pathname === item.href
                      ? 'bg-surface-container-lowest text-on-surface shadow-sm'
                      : 'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
                  }`}
                >
                  {item.label}
                </Link>
              ))}
            </div>
          </div>
            <div className="flex items-center gap-3 self-start md:self-auto">
              <span className="hidden rounded-full bg-surface-container-low px-3 py-1.5 font-body text-xs text-on-surface-variant sm:block">
                {adminEmail}
              </span>
            <button
              onClick={() => signOut().then(() => router.replace('/admin/login'))}
              className="rounded-full px-3 py-1.5 font-body text-xs text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-on-surface"
            >
              Sign out
            </button>
          </div>
          </div>
        </nav>
      )}

      {/* Page content */}
      <main className={isLoginPage ? '' : 'mx-auto max-w-6xl px-4 py-8 md:px-6'}>
        {children}
      </main>
    </div>
  );
}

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

  useEffect(() => {
    if (isLoginPage) {
      return;
    }

    const unsub = onUserChanged(async (user) => {
      if (!user) {
        setAdminEmail(null);
        router.replace('/admin/login');
        return;
      }

      const access = await getAdminAccess(user);
      if (!access.allowed) {
        setAdminEmail(null);
        setAuthError('Your account does not have admin access. Contact the project owner.');
        await signOut();
        router.replace('/admin/login');
        return;
      }

      setAuthError(null);
      setAdminEmail(access.adminUser?.email ?? user.email ?? null);
      setChecking(false);
    });
    return () => unsub();
  }, [router, isLoginPage]);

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
        <div className="w-full max-w-md rounded-2xl bg-surface-container-lowest p-6 shadow-ambient text-center">
          <p className="font-body text-sm text-on-surface">{authError}</p>
        </div>
      </div>
    );
  }

  const nav = [
    { href: '/admin/dashboard', label: 'Dashboard' },
    { href: '/admin/guests', label: 'Guests' },
    { href: '/admin/rsvps', label: 'RSVPs' },
    { href: '/admin/unknown-signups', label: 'Unknown Signups' },
    { href: '/admin/email-change-requests', label: 'Email Changes' },
    { href: '/admin/import-export', label: 'Import / Export' },
  ];

  return (
    <div className="min-h-[100dvh] bg-surface">
      {/* Top nav — hidden on login page */}
      {!isLoginPage && (
        <nav className="bg-surface-container-highest px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-2 mr-4">
              <div className="w-2 h-2 rounded-full bg-primary" />
              <span className="font-display text-xs font-semibold tracking-widest uppercase text-on-surface">
                Tinds Admin
              </span>
            </div>
            <div className="flex items-center gap-1 flex-wrap">
              {nav.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`px-3 py-1.5 rounded-lg font-body text-xs font-medium transition-colors ${
                    pathname === item.href
                      ? 'bg-surface-container-lowest text-on-surface'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {item.label}
                </Link>
              ))}
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="font-body text-xs text-on-surface-variant hidden sm:block">{adminEmail}</span>
            <button
              onClick={() => signOut().then(() => router.replace('/admin/login'))}
              className="font-body text-xs text-on-surface-variant hover:text-on-surface transition-colors"
            >
              Sign out
            </button>
          </div>
        </nav>
      )}

      {/* Page content */}
      <main className={isLoginPage ? '' : 'max-w-6xl mx-auto px-6 py-8'}>
        {children}
      </main>
    </div>
  );
}

'use client';

// ONE-TIME SETUP PAGE — creates the initial admin_users document.
// Locked to UID DlA5wzeFohS6zRFO3EKTZ1D7N3x1 only.
// Remove this file and revert firestore.rules after first use.

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  sendSignInLinkToEmail,
  isSignInWithEmailLink,
  signInWithEmailLink,
} from 'firebase/auth';
import { doc, setDoc, getDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db, ADMIN_CONFIG } from '@/lib/firebase/config';
import { getAppUrl } from '@/lib/firebase/auth';
import { normalizeEmail } from '@/lib/firebase/email';

const EMAIL_KEY = 'tindz_bootstrapEmail';

type State = 'idle' | 'sending' | 'sent' | 'completing' | 'writing' | 'done' | 'already-exists' | 'wrong-user' | 'error';

export default function BootstrapPage() {
  const router = useRouter();
  const [state, setState] = useState<State>('idle');
  const [email, setEmail] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    async function completeBootstrap(savedEmail: string) {
      setState('completing');
      try {
        const result = await signInWithEmailLink(auth, savedEmail, window.location.href);
        localStorage.removeItem(EMAIL_KEY);
        const user = result.user;

        if (user.uid !== ADMIN_CONFIG.ownerUid) {
          setState('wrong-user');
          return;
        }

        if (user.email && normalizeEmail(user.email) !== normalizeEmail(ADMIN_CONFIG.primaryEmail)) {
          setState('wrong-user');
          return;
        }

        const existing = await getDoc(doc(db, 'admin_users', ADMIN_CONFIG.ownerUid));
        if (existing.exists()) {
          setState('already-exists');
          setTimeout(() => router.replace('/admin/login'), 2000);
          return;
        }

        setState('writing');
        await setDoc(doc(db, 'admin_users', ADMIN_CONFIG.ownerUid), {
          email: user.email,
          normalizedEmail: user.email?.trim().toLowerCase() ?? '',
          role: 'admin',
          isActive: true,
          createdAt: serverTimestamp(),
        });
        setState('done');
        setTimeout(() => router.replace('/admin/login'), 2000);
      } catch (e: unknown) {
        setErrorMsg(e instanceof Error ? e.message : 'Sign-in failed.');
        setState('error');
      }
    }

    if (typeof window === 'undefined') return;
    if (!isSignInWithEmailLink(auth, window.location.href)) return;

    const savedEmail = localStorage.getItem(EMAIL_KEY);
    if (!savedEmail) return;

    void completeBootstrap(savedEmail);
  }, [router]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    setState('sending');
    const normalizedEmail = normalizeEmail(email);
    try {
      await sendSignInLinkToEmail(auth, normalizedEmail, {
        url: `${getAppUrl()}/admin/bootstrap`,
        handleCodeInApp: true,
      });
      localStorage.setItem(EMAIL_KEY, normalizedEmail);
      setState('sent');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to send email.');
      setState('error');
    }
  }

  return (
    <main className="flex justify-center items-center min-h-[100dvh] bg-surface">
      <div className="w-full max-w-sm">
        <div className="bg-surface-container-lowest shadow-ambient rounded-2xl p-10 text-center">
          <div className="flex items-center justify-center gap-2 mb-8">
            <div className="w-2 h-2 rounded-full bg-primary" />
            <span className="font-display text-xs font-semibold tracking-widest uppercase text-primary">Tinds</span>
          </div>

          <h1 className="font-display text-xl font-bold text-on-surface mb-2">Owner setup</h1>
          <p className="font-body text-sm text-on-surface-variant mb-8">One-time admin account creation.</p>

          {(state === 'idle' || state === 'sending') && (
            <form onSubmit={handleSend} className="space-y-3 text-left">
              <input
                type="email"
                placeholder="hello@tinds.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoFocus
                className="w-full h-12 bg-surface-container-low rounded-xl px-4 text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-1 focus:ring-primary font-body text-sm"
              />
              <button
                type="submit"
                disabled={state === 'sending'}
                className="w-full h-12 rounded-xl font-body font-semibold text-sm text-white disabled:opacity-60"
                style={{ background: 'linear-gradient(10deg, #BC0007, #E2251D)' }}
              >
                {state === 'sending' ? 'Sending…' : 'Send setup link'}
              </button>
            </form>
          )}

          {state === 'sent' && (
            <div className="bg-soft-tint rounded-xl p-5">
              <p className="font-body font-semibold text-on-surface mb-1">📬 Check your inbox</p>
              <p className="font-body text-xs text-on-surface-variant">Click the link in your email to complete setup.</p>
            </div>
          )}

          {(state === 'completing' || state === 'writing') && (
            <div className="flex flex-col items-center gap-3">
              <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
              <p className="font-body text-sm text-on-surface-variant">
                {state === 'writing' ? 'Creating admin record…' : 'Verifying…'}
              </p>
            </div>
          )}

          {state === 'done' && (
            <div className="bg-soft-tint rounded-xl p-5">
              <p className="font-body font-semibold text-on-surface">✓ Admin created — redirecting…</p>
            </div>
          )}

          {state === 'already-exists' && (
            <div className="bg-soft-tint rounded-xl p-5">
              <p className="font-body font-semibold text-on-surface">Already set up — redirecting…</p>
            </div>
          )}

          {state === 'wrong-user' && (
            <div className="bg-soft-tint rounded-xl p-5">
              <p className="font-body text-sm text-on-surface">This email is not the designated owner account.</p>
            </div>
          )}

          {state === 'error' && (
            <div className="space-y-3">
              <div className="bg-soft-tint rounded-xl p-4">
                <p className="font-body text-sm text-on-surface">{errorMsg}</p>
              </div>
              <button onClick={() => setState('idle')} className="font-body text-sm text-primary font-medium">
                Try again
              </button>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}

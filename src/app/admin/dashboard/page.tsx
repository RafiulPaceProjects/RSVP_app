'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { getDashboardStats, type DashboardStats } from '@/lib/firebase/admin';
import { getActionErrorMessage } from '@/lib/admin-ui';

function StatCard({
  label,
  value,
  sub,
  href,
  alert,
}: {
  label: string;
  value: number | string;
  sub?: string;
  href?: string;
  alert?: boolean;
}) {
  const inner = (
    <div
      className={`rounded-[1.75rem] bg-surface-container-lowest p-6 shadow-ambient transition-all ${
        href ? 'cursor-pointer hover:-translate-y-0.5 hover:shadow-md' : ''
      } ${alert && Number(value) > 0 ? 'bg-soft-tint' : ''}`}
    >
      <p className="mb-3 font-body text-[11px] uppercase tracking-[0.18em] text-on-surface-variant">{label}</p>
      <p className="font-display text-3xl font-bold tracking-tight text-on-surface">{value}</p>
      {sub && <p className="mt-2 font-body text-xs text-on-surface-variant">{sub}</p>}
      {alert && Number(value) > 0 && (
        <span className="status-pill mt-4 inline-block px-3 py-1 text-[11px] font-body font-semibold uppercase tracking-[0.18em]">
          Needs review
        </span>
      )}
    </div>
  );
  return href ? <Link href={href}>{inner}</Link> : inner;
}

export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getDashboardStats()
      .then(setStats)
      .catch((err) => setError(getActionErrorMessage(err, 'Failed to load dashboard stats.')));
  }, []);

  if (error) {
    return (
      <div className="bg-soft-tint rounded-2xl p-6 text-sm font-body text-on-surface">
        {error}
      </div>
    );
  }

  if (!stats) {
    return (
      <div className="flex justify-center py-16">
        <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const rsvpPct =
    stats.totalGuests > 0
      ? Math.round((stats.totalRSVPs / stats.totalGuests) * 100)
      : 0;
  const pendingRsvps = Math.max(stats.totalGuests - stats.totalRSVPs, 0);
  const needsReview = stats.pendingUnknownSignups + stats.pendingEmailChanges;

  return (
    <div className="space-y-6">
      <div className="rounded-[2rem] bg-surface-container-lowest p-6 shadow-ambient md:p-8">
        <div className="status-pill mb-4 inline-flex px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em]">
          Admin overview
        </div>
        <h1 className="font-display text-3xl font-bold tracking-tight text-on-surface">Dashboard</h1>
        <p className="mt-2 max-w-2xl font-body text-sm leading-relaxed text-on-surface-variant">
          Track responses, review requests, and keep the guest list current.
        </p>
        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl bg-surface px-4 py-3">
            <p className="text-[11px] font-body uppercase tracking-[0.18em] text-on-surface-variant">Response rate</p>
            <p className="mt-2 font-display text-2xl font-bold tracking-tight text-on-surface">{rsvpPct}%</p>
          </div>
          <div className="rounded-2xl bg-surface px-4 py-3">
            <p className="text-[11px] font-body uppercase tracking-[0.18em] text-on-surface-variant">Pending RSVPs</p>
            <p className="mt-2 font-display text-2xl font-bold tracking-tight text-on-surface">{pendingRsvps}</p>
          </div>
          <div className="rounded-2xl bg-surface px-4 py-3">
            <p className="text-[11px] font-body uppercase tracking-[0.18em] text-on-surface-variant">Open queue</p>
            <p className="mt-2 font-display text-2xl font-bold tracking-tight text-on-surface">{needsReview}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <StatCard label="Total guests" value={stats.totalGuests} href="/admin/guests" />
        <StatCard
          label="RSVPs received"
          value={stats.totalRSVPs}
          sub={`${rsvpPct}% response rate`}
          href="/admin/rsvps"
        />
        <StatCard label="Attending (Yes)" value={stats.yesCount} href="/admin/rsvps" />
        <StatCard label="Not attending (No)" value={stats.noCount} href="/admin/rsvps" />
        <StatCard label="Pending RSVP" value={pendingRsvps} href="/admin/rsvps" />
        <StatCard
          label="Invitation review requests"
          value={stats.pendingUnknownSignups}
          href="/admin/unknown-signups"
          alert
        />
        <StatCard
          label="Email update requests"
          value={stats.pendingEmailChanges}
          href="/admin/email-change-requests"
          alert
        />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="rounded-[1.75rem] bg-surface-container-lowest p-6 shadow-ambient">
          <h2 className="mb-2 font-display text-lg font-bold tracking-tight text-on-surface">How data moves</h2>
          <div className="space-y-3 font-body text-sm text-on-surface-variant">
            <p>Your guest list is the source of truth, and RSVP status rolls up into the RSVP view and summary cards above.</p>
            <p>Review requests can be approved into new guest records, which then become searchable in the RSVP widget.</p>
            <p>Email update requests change the guest record and refresh the masked email shown in the public search flow.</p>
          </div>
        </section>

        <section className="rounded-[1.75rem] bg-surface-container-lowest p-6 shadow-ambient">
          <h2 className="mb-4 font-display text-lg font-bold tracking-tight text-on-surface">Next actions</h2>
          <div className="space-y-3">
            <Link
              href="/admin/rsvps"
              className="block rounded-2xl bg-surface px-4 py-3 font-body text-sm text-on-surface transition-colors hover:bg-surface-container-highest"
            >
              Check RSVP coverage
              <span className="block text-xs text-on-surface-variant mt-1">
                {pendingRsvps} guests still have a pending response.
              </span>
            </Link>
            <Link
              href={needsReview > 0 ? '/admin/unknown-signups' : '/admin/guests'}
              className="block rounded-2xl bg-surface px-4 py-3 font-body text-sm text-on-surface transition-colors hover:bg-surface-container-highest"
            >
              Work the review queue
              <span className="block text-xs text-on-surface-variant mt-1">
                {needsReview > 0
                  ? `${needsReview} requests are waiting for review.`
                  : 'Nothing is waiting for review right now.'}
              </span>
            </Link>
            <Link
              href="/admin/import-export"
              className="block rounded-2xl bg-surface px-4 py-3 font-body text-sm text-on-surface transition-colors hover:bg-surface-container-highest"
            >
              Import or export guest data
              <span className="block text-xs text-on-surface-variant mt-1">
                Use CSV to bulk add invitations or download the latest list.
              </span>
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}

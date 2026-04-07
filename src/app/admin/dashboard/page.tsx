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
      className={`bg-surface-container-lowest shadow-ambient rounded-2xl p-6 ${
        href ? 'hover:shadow-md transition-shadow cursor-pointer' : ''
      } ${alert && Number(value) > 0 ? 'ring-1 ring-primary' : ''}`}
    >
      <p className="font-body text-xs text-on-surface-variant mb-1">{label}</p>
      <p className="font-display text-3xl font-bold text-on-surface tracking-tight">{value}</p>
      {sub && <p className="font-body text-xs text-on-surface-variant mt-1">{sub}</p>}
      {alert && Number(value) > 0 && (
        <span className="inline-block mt-2 px-2 py-0.5 bg-soft-tint text-primary text-xs font-body font-medium rounded-full">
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
    <div>
      <div className="mb-8">
        <h1 className="font-display text-2xl font-bold tracking-tight text-on-surface">Dashboard</h1>
        <p className="font-body text-sm text-on-surface-variant mt-1">
          Overview of RSVP activity and the admin review queue
        </p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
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
          label="Unknown signup requests"
          value={stats.pendingUnknownSignups}
          href="/admin/unknown-signups"
          alert
        />
        <StatCard
          label="Email change requests"
          value={stats.pendingEmailChanges}
          href="/admin/email-change-requests"
          alert
        />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="rounded-2xl bg-surface-container-lowest p-6 shadow-ambient">
          <h2 className="font-display text-lg font-bold tracking-tight text-on-surface mb-2">How data moves</h2>
          <div className="space-y-3 font-body text-sm text-on-surface-variant">
            <p>Guests live in the guest list, and their RSVP status rolls up into the RSVP screen and the stats above.</p>
            <p>Unknown signup requests can be approved into new guest records, which then appear in Guests and become searchable in the widget.</p>
            <p>Email change requests update the guest record, which also updates the public masked-email search index used by the widget.</p>
          </div>
        </section>

        <section className="rounded-2xl bg-surface-container-lowest p-6 shadow-ambient">
          <h2 className="font-display text-lg font-bold tracking-tight text-on-surface mb-2">Next actions</h2>
          <div className="space-y-3">
            <Link
              href="/admin/rsvps"
              className="block rounded-xl bg-surface px-4 py-3 font-body text-sm text-on-surface transition-colors hover:bg-surface-container-highest"
            >
              Review RSVP coverage
              <span className="block text-xs text-on-surface-variant mt-1">
                {pendingRsvps} guests still have a pending response.
              </span>
            </Link>
            <Link
              href={needsReview > 0 ? '/admin/unknown-signups' : '/admin/guests'}
              className="block rounded-xl bg-surface px-4 py-3 font-body text-sm text-on-surface transition-colors hover:bg-surface-container-highest"
            >
              Work the review queue
              <span className="block text-xs text-on-surface-variant mt-1">
                {needsReview > 0
                  ? `${needsReview} requests are waiting for review.`
                  : 'No requests are blocked right now.'}
              </span>
            </Link>
            <Link
              href="/admin/import-export"
              className="block rounded-xl bg-surface px-4 py-3 font-body text-sm text-on-surface transition-colors hover:bg-surface-container-highest"
            >
              Import or export guest data
              <span className="block text-xs text-on-surface-variant mt-1">
                Use CSV to bulk load invites or download the latest state.
              </span>
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}

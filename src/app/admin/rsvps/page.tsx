'use client';

import { useEffect, useState } from 'react';
import { listAllGuests, listAllRSVPs } from '@/lib/firebase/admin';
import { formatAdminDate, getActionErrorMessage } from '@/lib/admin-ui';

type RSVPViewRow =
  | { kind: 'response'; id: string; fullName: string; email: string; status: 'yes' | 'no'; submittedAt: unknown }
  | { kind: 'pending'; id: string; fullName: string; email: string; status: 'pending'; submittedAt: null };

export default function RSVPsPage() {
  const [rows, setRows] = useState<RSVPViewRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'yes' | 'no' | 'pending'>('all');
  const [search, setSearch] = useState('');

  useEffect(() => {
    async function load() {
      setLoading(true);
      setLoadError(null);
      try {
        const [guests, rsvps] = await Promise.all([listAllGuests(), listAllRSVPs()]);
        const activeGuests = guests.filter((guest) => guest.status === 'active');
        const respondedRows: RSVPViewRow[] = rsvps.map((rsvp) => ({
          kind: 'response',
          id: rsvp.id,
          fullName: rsvp.fullName,
          email: rsvp.email,
          status: rsvp.response,
          submittedAt: rsvp.submittedAt,
        }));
        const pendingRows: RSVPViewRow[] = activeGuests
          .filter((guest) => guest.rsvpStatus === 'pending')
          .map((guest) => ({
            kind: 'pending',
            id: guest.id,
            fullName: guest.fullName,
            email: guest.email,
            status: 'pending',
            submittedAt: null,
          }));

        setRows([...respondedRows, ...pendingRows]);
      } catch (error) {
        setLoadError(getActionErrorMessage(error, 'Failed to load RSVP data.'));
      } finally {
        setLoading(false);
      }
    }

    void load();
  }, []);

  const filtered = rows.filter((row) => {
    const matchFilter = filter === 'all' || row.status === filter;
    const q = search.toLowerCase();
    const matchSearch = !q || row.fullName.toLowerCase().includes(q) || row.email.toLowerCase().includes(q);
    return matchFilter && matchSearch;
  });

  return (
    <div>
      <div className="mb-6">
        <h1 className="font-display text-2xl font-bold tracking-tight text-on-surface">RSVPs</h1>
        <p className="font-body text-sm text-on-surface-variant mt-1">
          {rows.filter((row) => row.status !== 'pending').length} recorded responses, {rows.filter((row) => row.status === 'pending').length} still pending
        </p>
      </div>

      {loadError && (
        <div className="mb-4 bg-soft-tint rounded-xl p-4 text-sm font-body text-on-surface">
          {loadError}
        </div>
      )}

      {/* Controls */}
      <div className="flex flex-wrap gap-3 mb-5">
        <input
          type="text"
          placeholder="Search by name or email…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="h-9 bg-surface-container-lowest shadow-ambient rounded-xl px-3 text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-1 focus:ring-primary text-sm font-body"
        />
        <div className="flex items-center gap-1 bg-surface-container-highest rounded-xl p-1">
          {(['all', 'yes', 'no', 'pending'] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3 py-1 rounded-lg font-body text-xs font-medium transition-colors capitalize ${
                filter === f
                  ? 'bg-surface-container-lowest text-on-surface shadow-ambient'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (
        <>
          <div className="space-y-3 md:hidden">
            {filtered.length === 0 ? (
              <div className="bg-surface-container-lowest shadow-ambient rounded-2xl p-8 text-center font-body text-sm text-on-surface-variant">
                No matching RSVP records yet.
              </div>
            ) : (
              filtered.map((row) => (
                <div key={`${row.kind}-${row.id}`} className="bg-surface-container-lowest shadow-ambient rounded-2xl p-5 space-y-4">
                  <div>
                    <p className="font-body text-sm font-semibold text-on-surface">{row.fullName}</p>
                    <p className="mt-1 font-body text-xs text-on-surface-variant">{row.email}</p>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-xl bg-surface px-3 py-2">
                      <p className="text-[11px] font-body uppercase tracking-[0.18em] text-on-surface-variant">Response</p>
                      <span className={`mt-2 inline-flex px-2 py-0.5 rounded-full text-xs font-body font-medium ${
                        row.status === 'yes'
                          ? 'bg-soft-tint text-primary'
                          : row.status === 'pending'
                            ? 'bg-surface-container-low text-on-surface-variant'
                            : 'bg-surface-container-highest text-on-surface-variant'
                      }`}>
                        {row.status}
                      </span>
                    </div>
                    <div className="rounded-xl bg-surface px-3 py-2">
                      <p className="text-[11px] font-body uppercase tracking-[0.18em] text-on-surface-variant">Submitted</p>
                      <p className="mt-1 font-body text-xs text-on-surface">
                        {row.submittedAt ? formatAdminDate(row.submittedAt) : 'Pending response'}
                      </p>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="hidden md:block bg-surface-container-lowest shadow-ambient rounded-2xl overflow-hidden">
            {filtered.length === 0 ? (
              <div className="p-8 text-center font-body text-sm text-on-surface-variant">No matching RSVP records yet.</div>
            ) : (
              <table className="w-full">
                <thead>
                  <tr className="border-b border-surface-container-low">
                    <th className="text-left px-5 py-3 font-body text-xs font-semibold text-on-surface-variant">Name</th>
                    <th className="text-left px-5 py-3 font-body text-xs font-semibold text-on-surface-variant hidden md:table-cell">Email</th>
                    <th className="text-left px-5 py-3 font-body text-xs font-semibold text-on-surface-variant">Response</th>
                    <th className="text-left px-5 py-3 font-body text-xs font-semibold text-on-surface-variant hidden lg:table-cell">Submitted</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((row, i) => (
                    <tr key={`${row.kind}-${row.id}`} className={i % 2 === 0 ? 'bg-surface-container-lowest' : 'bg-surface'}>
                      <td className="px-5 py-3 font-body text-sm text-on-surface font-medium">{row.fullName}</td>
                      <td className="px-5 py-3 font-body text-sm text-on-surface-variant hidden md:table-cell">{row.email}</td>
                      <td className="px-5 py-3">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-body font-medium ${
                          row.status === 'yes'
                            ? 'bg-soft-tint text-primary'
                            : row.status === 'pending'
                              ? 'bg-surface-container-low text-on-surface-variant'
                              : 'bg-surface-container-highest text-on-surface-variant'
                        }`}>
                          {row.status}
                        </span>
                      </td>
                      <td className="px-5 py-3 font-body text-sm text-on-surface-variant hidden lg:table-cell">
                        {row.submittedAt ? formatAdminDate(row.submittedAt) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}
    </div>
  );
}

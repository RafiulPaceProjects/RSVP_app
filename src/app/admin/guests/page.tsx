'use client';

import { useEffect, useState } from 'react';
import { listAllGuests, addGuest, removeGuest } from '@/lib/firebase/admin';
import type { Guest } from '@/types/firebase';
import { formatAdminDate, getActionErrorMessage } from '@/lib/admin-ui';

export default function GuestsPage() {
  const [guests, setGuests] = useState<Guest[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await listAllGuests();
      setGuests(data);
    } catch (error) {
      setLoadError(getActionErrorMessage(error, 'Failed to load guests.'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  const filtered = guests.filter((g) => {
    const q = search.toLowerCase();
    return (
      g.fullName.toLowerCase().includes(q) ||
      g.email.toLowerCase().includes(q)
    );
  });

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setAdding(true);
    setAddError(null);
    setActionError(null);
    try {
      await addGuest(newName, newEmail);
      setNewName('');
      setNewEmail('');
      setShowAdd(false);
      await load();
    } catch (error) {
      setAddError(getActionErrorMessage(error, 'Failed to add guest. Please try again.'));
    } finally {
      setAdding(false);
    }
  }

  async function handleRemove(id: string) {
    setRemovingId(id);
    setConfirmRemoveId(null);
    setActionError(null);
    try {
      await removeGuest(id);
      await load();
    } catch (error) {
      setActionError(getActionErrorMessage(error, 'Failed to remove guest.'));
    } finally {
      setRemovingId(null);
    }
  }

  const rsvpBadge = (status: string) => {
    const map: Record<string, string> = {
      pending: 'bg-surface-container-highest text-on-surface-variant',
      yes: 'bg-soft-tint text-primary',
      no: 'bg-surface-container-low text-on-surface-variant',
    };
    return map[status] || map.pending;
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-on-surface">Guests</h1>
          <p className="font-body text-sm text-on-surface-variant mt-1">
            {guests.filter((g) => g.status === 'active').length} active invitations
          </p>
        </div>
        <button
          onClick={() => setShowAdd(!showAdd)}
          className="h-9 px-4 rounded-xl font-body font-medium text-sm text-white"
          style={{ background: 'linear-gradient(10deg, #BC0007, #E2251D)' }}
        >
          + Add invitation
        </button>
      </div>

      {loadError && (
        <div className="mb-4 bg-soft-tint rounded-xl p-4 text-sm font-body text-on-surface">
          {loadError}
        </div>
      )}

      {actionError && (
        <div className="mb-4 bg-soft-tint rounded-xl p-4 text-sm font-body text-on-surface">
          {actionError}
        </div>
      )}

      {/* Add guest form */}
      {showAdd && (
        <form
          onSubmit={handleAdd}
          className="bg-surface-container-lowest shadow-ambient rounded-2xl p-6 mb-6 space-y-3"
        >
          <p className="font-body font-semibold text-sm text-on-surface mb-2">Add a guest manually</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              placeholder="Full name"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              required
              className="h-10 bg-surface-container-low rounded-xl px-3 text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-1 focus:ring-primary text-sm font-body"
            />
            <input
              type="email"
              placeholder="Email address"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              required
              className="h-10 bg-surface-container-low rounded-xl px-3 text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-1 focus:ring-primary text-sm font-body"
            />
          </div>
          {addError && <p className="text-xs text-primary font-body">{addError}</p>}
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={adding}
              className="h-9 px-4 rounded-xl font-body font-medium text-sm text-white disabled:opacity-60"
              style={{ background: 'linear-gradient(10deg, #BC0007, #E2251D)' }}
            >
              {adding ? 'Adding…' : 'Add guest'}
            </button>
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="h-9 px-4 rounded-xl font-body font-medium text-sm text-on-surface-variant bg-surface-container-low hover:bg-surface-container-highest transition-colors"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Search */}
      <div className="mb-4">
        <input
          type="text"
          placeholder="Search by name or email…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="h-10 w-full max-w-xs bg-surface-container-lowest shadow-ambient rounded-xl px-3 text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-1 focus:ring-primary text-sm font-body"
        />
      </div>

      {/* Table */}
      {loading ? (
        <div className="flex justify-center py-16">
          <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (
        <>
          <div className="space-y-3 md:hidden">
            {filtered.length === 0 ? (
              <div className="bg-surface-container-lowest shadow-ambient rounded-2xl p-8 text-center font-body text-sm text-on-surface-variant">
                {search ? 'No guests match your search.' : 'No guests yet.'}
              </div>
            ) : (
              filtered.map((g) => (
                <div key={g.id} className="bg-surface-container-lowest shadow-ambient rounded-2xl p-5 space-y-4">
                  <div>
                    <p className="font-body text-sm font-semibold text-on-surface">{g.fullName}</p>
                    <p className="mt-1 font-body text-xs text-on-surface-variant">{g.email}</p>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-xl bg-surface px-3 py-2">
                      <p className="text-[11px] font-body uppercase tracking-[0.18em] text-on-surface-variant">RSVP</p>
                      <span className={`mt-2 inline-flex px-2 py-0.5 rounded-full text-xs font-body font-medium ${rsvpBadge(g.rsvpStatus)}`}>
                        {g.rsvpStatus}
                      </span>
                    </div>
                    <div className="rounded-xl bg-surface px-3 py-2">
                      <p className="text-[11px] font-body uppercase tracking-[0.18em] text-on-surface-variant">Status</p>
                      <span className={`mt-2 inline-flex px-2 py-0.5 rounded-full text-xs font-body font-medium ${
                        g.status === 'active'
                          ? 'bg-soft-tint text-primary'
                          : 'bg-surface-container-highest text-on-surface-variant'
                      }`}>
                        {g.status}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-3 rounded-xl bg-surface px-3 py-2">
                    <div>
                      <p className="text-[11px] font-body uppercase tracking-[0.18em] text-on-surface-variant">Created</p>
                      <p className="mt-1 font-body text-xs text-on-surface">{formatAdminDate(g.createdAt)}</p>
                    </div>
                    {g.status === 'active' && (
                      confirmRemoveId === g.id ? (
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleRemove(g.id)}
                            disabled={removingId === g.id}
                            className="rounded-lg bg-soft-tint px-3 py-1.5 text-xs font-body font-medium text-primary disabled:opacity-40"
                          >
                            {removingId === g.id ? 'Removing…' : 'Confirm'}
                          </button>
                          <button
                            onClick={() => setConfirmRemoveId(null)}
                            disabled={removingId === g.id}
                            className="text-xs font-body text-on-surface-variant transition-colors hover:text-on-surface disabled:opacity-40"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setConfirmRemoveId(g.id)}
                          disabled={removingId === g.id}
                          className="text-xs font-body text-on-surface-variant hover:text-primary transition-colors disabled:opacity-40"
                        >
                          Hide
                        </button>
                      )
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="hidden md:block bg-surface-container-lowest shadow-ambient rounded-2xl overflow-hidden">
            {filtered.length === 0 ? (
              <div className="p-8 text-center font-body text-sm text-on-surface-variant">
                {search ? 'No guests match your search.' : 'No guests yet.'}
              </div>
            ) : (
              <table className="w-full">
                <thead>
                  <tr className="border-b border-surface-container-low">
                    <th className="text-left px-5 py-3 font-body text-xs font-semibold text-on-surface-variant">Name</th>
                    <th className="text-left px-5 py-3 font-body text-xs font-semibold text-on-surface-variant hidden md:table-cell">Email</th>
                    <th className="text-left px-5 py-3 font-body text-xs font-semibold text-on-surface-variant hidden lg:table-cell">Created</th>
                    <th className="text-left px-5 py-3 font-body text-xs font-semibold text-on-surface-variant">RSVP</th>
                    <th className="text-left px-5 py-3 font-body text-xs font-semibold text-on-surface-variant">Status</th>
                    <th className="px-5 py-3" />
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((g, i) => (
                    <tr
                      key={g.id}
                      className={i % 2 === 0 ? 'bg-surface-container-lowest' : 'bg-surface'}
                    >
                      <td className="px-5 py-3 font-body text-sm text-on-surface font-medium">{g.fullName}</td>
                      <td className="px-5 py-3 font-body text-sm text-on-surface-variant hidden md:table-cell">{g.email}</td>
                      <td className="px-5 py-3 font-body text-sm text-on-surface-variant hidden lg:table-cell">{formatAdminDate(g.createdAt)}</td>
                      <td className="px-5 py-3">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-body font-medium ${rsvpBadge(g.rsvpStatus)}`}>
                          {g.rsvpStatus}
                        </span>
                      </td>
                      <td className="px-5 py-3">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-body font-medium ${
                          g.status === 'active'
                            ? 'bg-soft-tint text-primary'
                            : 'bg-surface-container-highest text-on-surface-variant'
                        }`}>
                          {g.status}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right">
                        {g.status === 'active' && (
                          confirmRemoveId === g.id ? (
                            <div className="flex items-center justify-end gap-2">
                              <button
                                onClick={() => handleRemove(g.id)}
                                disabled={removingId === g.id}
                                className="rounded-lg bg-soft-tint px-3 py-1.5 text-xs font-body font-medium text-primary disabled:opacity-40"
                              >
                                {removingId === g.id ? 'Removing…' : 'Confirm'}
                              </button>
                              <button
                                onClick={() => setConfirmRemoveId(null)}
                                disabled={removingId === g.id}
                                className="text-xs font-body text-on-surface-variant transition-colors hover:text-on-surface disabled:opacity-40"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={() => setConfirmRemoveId(g.id)}
                              disabled={removingId === g.id}
                              className="text-xs font-body text-on-surface-variant hover:text-primary transition-colors disabled:opacity-40"
                            >
                              Hide
                            </button>
                          )
                        )}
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

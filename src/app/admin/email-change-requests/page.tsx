'use client';

import { useEffect, useState } from 'react';
import { listEmailChangeRequests, approveEmailChange, denyRequest } from '@/lib/firebase/admin';
import { getCurrentUser } from '@/lib/firebase/auth';
import type { EmailChangeRequest } from '@/types/firebase';
import { formatAdminDate, getActionErrorMessage } from '@/lib/admin-ui';

export default function EmailChangeRequestsPage() {
  const [requests, setRequests] = useState<EmailChangeRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionId, setActionId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setLoadError(null);
    try { setRequests(await listEmailChangeRequests()); }
    catch (error) { setLoadError(getActionErrorMessage(error, 'Failed to load requests.')); }
    finally { setLoading(false); }
  }

  useEffect(() => { load(); }, []);

  async function handleApprove(id: string) {
    const uid = getCurrentUser()?.uid;
    if (!uid) return;
    setActionId(id);
    setActionError(null);
    try { await approveEmailChange(id, uid); await load(); }
    catch (error) { setActionError(getActionErrorMessage(error, 'Failed to approve request.')); }
    finally { setActionId(null); }
  }

  async function handleDeny(id: string) {
    const uid = getCurrentUser()?.uid;
    if (!uid) return;
    setActionId(id);
    setActionError(null);
    try { await denyRequest('email_change_requests', id, uid); await load(); }
    catch (error) { setActionError(getActionErrorMessage(error, 'Failed to deny request.')); }
    finally { setActionId(null); }
  }

  const pending = requests.filter((r) => r.status === 'pending');
  const reviewed = requests.filter((r) => r.status !== 'pending');

  return (
    <div>
      <div className="mb-6">
        <h1 className="font-display text-2xl font-bold tracking-tight text-on-surface">Email Change Requests</h1>
        <p className="font-body text-sm text-on-surface-variant mt-1">{pending.length} pending</p>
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

      {loading ? (
        <div className="flex justify-center py-16">
          <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (
        <>
          {pending.length === 0 && (
            <div className="bg-surface-container-lowest shadow-ambient rounded-2xl p-8 text-center font-body text-sm text-on-surface-variant mb-6">
              No pending requests.
            </div>
          )}
          {pending.map((r) => (
            <div key={r.id} className="bg-surface-container-lowest shadow-ambient rounded-2xl p-5 mb-3 flex items-center justify-between gap-4">
              <div>
                <p className="font-body font-semibold text-on-surface text-sm">{r.fullName}</p>
                <p className="font-body text-xs text-on-surface-variant">
                  <span className="line-through">{r.currentEmail ?? 'Current email unavailable'}</span>
                  {' → '}
                  <span className="text-on-surface font-medium">{r.requestedEmail}</span>
                </p>
                <p className="font-body text-xs text-on-surface-variant mt-1">Submitted {formatAdminDate(r.createdAt)}</p>
              </div>
              <div className="flex gap-2 shrink-0">
                <button
                  onClick={() => handleApprove(r.id)}
                  disabled={actionId === r.id}
                  className="h-8 px-3 rounded-xl font-body text-xs font-medium text-white disabled:opacity-60"
                  style={{ background: 'linear-gradient(10deg, #BC0007, #E2251D)' }}
                >
                  Approve
                </button>
                <button
                  onClick={() => handleDeny(r.id)}
                  disabled={actionId === r.id}
                  className="h-8 px-3 rounded-xl font-body text-xs font-medium text-on-surface bg-surface-container-low hover:bg-surface-container-highest transition-colors disabled:opacity-60"
                >
                  Deny
                </button>
              </div>
            </div>
          ))}

          {reviewed.length > 0 && (
            <>
              <p className="font-body text-xs font-semibold text-on-surface-variant uppercase tracking-wider mb-3 mt-8">Reviewed</p>
              <div className="bg-surface-container-lowest shadow-ambient rounded-2xl overflow-hidden">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-surface-container-low">
                      <th className="text-left px-5 py-3 font-body text-xs font-semibold text-on-surface-variant">Name</th>
                      <th className="text-left px-5 py-3 font-body text-xs font-semibold text-on-surface-variant hidden md:table-cell">Requested email</th>
                      <th className="text-left px-5 py-3 font-body text-xs font-semibold text-on-surface-variant">Status</th>
                      <th className="text-left px-5 py-3 font-body text-xs font-semibold text-on-surface-variant hidden lg:table-cell">Reviewed</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reviewed.map((r, i) => (
                      <tr key={r.id} className={i % 2 === 0 ? 'bg-surface-container-lowest' : 'bg-surface'}>
                        <td className="px-5 py-3 font-body text-sm text-on-surface">{r.fullName}</td>
                        <td className="px-5 py-3 font-body text-sm text-on-surface-variant hidden md:table-cell">{r.requestedEmail}</td>
                        <td className="px-5 py-3">
                          <span className={`px-2 py-0.5 rounded-full text-xs font-body font-medium ${
                            r.status === 'approved' ? 'bg-soft-tint text-primary' : 'bg-surface-container-highest text-on-surface-variant'
                          }`}>
                            {r.status}
                          </span>
                        </td>
                        <td className="px-5 py-3 font-body text-sm text-on-surface-variant hidden lg:table-cell">{formatAdminDate(r.reviewedAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}

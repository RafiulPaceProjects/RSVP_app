'use client';

import { listAllGuests, listAllRSVPs } from '@/lib/firebase/queries';
import type { FirestoreDateValue } from '@/types/firebase';

export type AdminRsvpFilter = 'all' | 'yes' | 'no' | 'pending';

export type AdminRsvpRow =
  | {
      kind: 'response';
      id: string;
      fullName: string;
      email: string;
      status: 'yes' | 'no';
      submittedAt: FirestoreDateValue;
    }
  | {
      kind: 'pending';
      id: string;
      fullName: string;
      email: string;
      status: 'pending';
      submittedAt: null;
    };

export async function loadAdminRsvpRows(): Promise<AdminRsvpRow[]> {
  const [guests, rsvps] = await Promise.all([listAllGuests(), listAllRSVPs()]);
  const activeGuests = guests.filter((guest) => guest.status === 'active');
  const respondedRows: AdminRsvpRow[] = rsvps.map((rsvp) => ({
    kind: 'response',
    id: rsvp.id,
    fullName: rsvp.fullName,
    email: rsvp.email,
    status: rsvp.response,
    submittedAt: rsvp.submittedAt,
  }));
  const pendingRows: AdminRsvpRow[] = activeGuests
    .filter((guest) => guest.rsvpStatus === 'pending')
    .map((guest) => ({
      kind: 'pending',
      id: guest.id,
      fullName: guest.fullName,
      email: guest.email,
      status: 'pending',
      submittedAt: null,
    }));

  return [...respondedRows, ...pendingRows];
}

export function filterAdminRsvpRows(
  rows: AdminRsvpRow[],
  filter: AdminRsvpFilter,
  search: string
): AdminRsvpRow[] {
  const query = search.trim().toLowerCase();

  return rows.filter((row) => {
    const matchesFilter = filter === 'all' || row.status === filter;
    const matchesSearch = !query
      || row.fullName.toLowerCase().includes(query)
      || row.email.toLowerCase().includes(query);

    return matchesFilter && matchesSearch;
  });
}

export function countRespondedAdminRsvps(rows: AdminRsvpRow[]): number {
  return rows.filter((row) => row.status !== 'pending').length;
}

export function countPendingAdminRsvps(rows: AdminRsvpRow[]): number {
  return rows.filter((row) => row.status === 'pending').length;
}

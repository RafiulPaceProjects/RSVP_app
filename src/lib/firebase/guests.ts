import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  limit,
} from 'firebase/firestore';
import { db } from './config';
import type { Guest } from '@/types/firebase';

export interface PublicGuestSummary {
  id: string;
  fullName: string;
  maskedEmail: string;
}

export function normalizeName(name: string): string {
  return name.toLowerCase().trim().replace(/\s+/g, ' ');
}

export function maskEmail(email: string): string {
  const atIndex = email.indexOf('@');
  if (atIndex <= 0) return '***@***';
  const local = email.slice(0, atIndex);
  const domain = email.slice(atIndex + 1);
  return `${local[0]}***@${domain}`;
}

/**
 * Searches guests by name prefix. Returns only public-safe fields.
 * Activates only when query is 3+ characters.
 * Never returns raw email — only maskedEmail.
 */
export async function searchGuests(
  rawQuery: string
): Promise<PublicGuestSummary[]> {
  const normalized = normalizeName(rawQuery);
  if (normalized.length < 3) return [];

  const end = normalized + '\uf8ff';

  const q = query(
    collection(db, 'guest_search_index'),
    where('status', '==', 'active'),
    where('normalizedName', '>=', normalized),
    where('normalizedName', '<=', end),
    limit(5)
  );

  const snap = await getDocs(q);

  return snap.docs.map((d) => ({
    id: d.id,
    fullName: d.data().fullName as string,
    maskedEmail: d.data().maskedEmail as string,
  }));
}

export async function getPublicGuestById(id: string): Promise<PublicGuestSummary | null> {
  const snap = await getDoc(doc(db, 'guest_search_index', id));
  if (!snap.exists()) return null;

  const data = snap.data();
  if (data.status !== 'active') return null;

  return {
    id: snap.id,
    fullName: data.fullName as string,
    maskedEmail: data.maskedEmail as string,
  };
}

/**
 * Fetches a single guest by document ID.
 * Restricted by Firestore rules to admins or the authenticated guest.
 */
export async function getGuestById(id: string): Promise<Guest | null> {
  const snap = await getDoc(doc(db, 'guests', id));
  if (!snap.exists()) return null;
  return { id: snap.id, ...snap.data() } as Guest;
}

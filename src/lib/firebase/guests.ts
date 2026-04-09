import {
  doc,
  getDoc,
} from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { db, functions } from './config';
import type { Guest } from '@/types/firebase';
import { getBrowserTestOverrides } from '@/lib/test-overrides';
import { hashEmailForLookup, normalizeEmail } from './email';
import {
  guestDocumentSchema,
  guestPublicSummarySchema,
  searchGuestQueryInputSchema,
  normalizeName,
} from '@domain/index';

export interface PublicGuestSummary {
  id: string;
  fullName: string;
  maskedEmail: string;
}

export interface GuestVerificationSummary extends PublicGuestSummary {
  emailHash?: string | null;
}

/**
 * Searches guests by name prefix. Returns only public-safe fields.
 * Activates only when query is 3+ characters.
 * Never returns raw email — only maskedEmail.
 */
export async function searchGuests(
  rawQuery: string
): Promise<PublicGuestSummary[]> {
  const testOverrides = getBrowserTestOverrides();
  if (testOverrides?.searchGuests) {
    const result = await testOverrides.searchGuests(rawQuery);
    return guestPublicSummarySchema.array().parse(result);
  }

  const parsedQuery = searchGuestQueryInputSchema.safeParse({ query: rawQuery });
  if (!parsedQuery.success) return [];

  const callable = httpsCallable<{ query: string }, { results: PublicGuestSummary[] }>(
    functions,
    'publicGuestSearch'
  );
  const result = await callable({ query: normalizeName(parsedQuery.data.query) });
  return guestPublicSummarySchema.array().parse(result.data.results);
}

async function fetchPublicGuestSummary(id: string): Promise<PublicGuestSummary | null> {
  const callable = httpsCallable<{ guestId: string }, { guest: PublicGuestSummary | null }>(
    functions,
    'publicGuestVerificationSummary'
  );
  const result = await callable({ guestId: id });
  const parsed = guestPublicSummarySchema.nullable().safeParse(result.data.guest);
  return parsed.success ? parsed.data : null;
}

export async function getPublicGuestById(id: string): Promise<PublicGuestSummary | null> {
  const testOverrides = getBrowserTestOverrides();
  if (testOverrides?.getPublicGuestById) {
    return testOverrides.getPublicGuestById(id);
  }

  if (testOverrides?.getGuestVerificationSummary) {
    const guest = await testOverrides.getGuestVerificationSummary(id);
    if (!guest) return null;

    return guestPublicSummarySchema.parse(guest);
  }

  const guest = await fetchPublicGuestSummary(id);
  if (!guest) return null;

  return guestPublicSummarySchema.parse(guest);
}

export async function getGuestVerificationSummary(
  id: string
): Promise<GuestVerificationSummary | null> {
  const testOverrides = getBrowserTestOverrides();
  if (testOverrides?.getGuestVerificationSummary) {
    return testOverrides.getGuestVerificationSummary(id);
  }

  const guest = await getPublicGuestById(id);
  if (!guest) return null;

  return {
    id: guest.id,
    fullName: guest.fullName,
    maskedEmail: guest.maskedEmail,
    emailHash: null,
  };
}

export async function verifyGuestInvitationEmail(
  guestId: string,
  email: string
): Promise<boolean> {
  const testOverrides = getBrowserTestOverrides();
  if (testOverrides?.verifyGuestInvitationEmail) {
    return testOverrides.verifyGuestInvitationEmail(guestId, email);
  }

  if (testOverrides?.getGuestVerificationSummary) {
    const summary = await testOverrides.getGuestVerificationSummary(guestId);
    if (!summary?.emailHash) {
      return false;
    }

    const normalizedEmail = normalizeEmail(email);
    const submittedHash = await hashEmailForLookup(normalizedEmail);
    return submittedHash === summary.emailHash;
  }

  const normalizedEmail = normalizeEmail(email);
  const callable = httpsCallable<
    { guestId: string; email: string },
    { matches: boolean }
  >(functions, 'verifyGuestInvitationEmail');
  const result = await callable({ guestId, email: normalizedEmail });
  return Boolean(result.data.matches);
}

/**
 * Fetches a single guest by document ID.
 * Restricted by Firestore rules to admins or the authenticated guest.
 */
export async function getGuestById(id: string): Promise<Guest | null> {
  const testOverrides = getBrowserTestOverrides();
  if (testOverrides?.getGuestById) {
    return testOverrides.getGuestById(id);
  }

  const snap = await getDoc(doc(db, 'guests', id));
  if (!snap.exists()) return null;
  const parsed = guestDocumentSchema.safeParse({ id: snap.id, ...snap.data() });
  if (!parsed.success) {
    return null;
  }

  return {
    id: parsed.data.id,
    fullName: parsed.data.fullName,
    normalizedName: parsed.data.searchableName,
    email: parsed.data.email,
    maskedEmail: parsed.data.maskedEmail,
    status: parsed.data.status,
    rsvpStatus: parsed.data.verificationStatus === 'verified' ? 'yes' : 'pending',
    createdAt: parsed.data.invitedAt as Guest['createdAt'],
    updatedAt: parsed.data.updatedAt as Guest['updatedAt'],
  };
}

export { normalizeName };

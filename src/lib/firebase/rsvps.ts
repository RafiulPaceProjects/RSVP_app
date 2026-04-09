import { httpsCallable } from 'firebase/functions';
import { auth, functions } from './config';
import { getBrowserTestOverrides } from '@/lib/test-overrides';

/**
 * Submits an RSVP for an authenticated guest.
 * Uses a batch write to atomically update both the rsvps collection
 * and the guest's rsvpStatus field.
 */
export async function submitRSVP(
  guestId: string,
  fullName: string,
  response: 'yes' | 'no'
): Promise<void> {
  const testOverrides = getBrowserTestOverrides();
  if (testOverrides?.submitRSVP) {
    return testOverrides.submitRSVP(guestId, fullName, response);
  }

  const user = auth.currentUser;
  if (!user || !user.email) throw new Error('Not authenticated');
  if (!guestId.trim()) throw new Error('Missing guest ID');
  if (!fullName.trim()) throw new Error('Missing guest name');
  if (response !== 'yes' && response !== 'no') throw new Error('Invalid RSVP response');

  const callable = httpsCallable<
    { guestId: string; response: 'yes' | 'no' },
    { ok: boolean; alreadyRecorded?: boolean }
  >(functions, 'submitGuestRsvp');

  await callable({ guestId: guestId.trim(), response });
}

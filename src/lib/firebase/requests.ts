import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { auth, db, functions } from './config';
import { getBrowserTestOverrides } from '@/lib/test-overrides';
import { hashEmailForLookup, normalizeEmail } from './email';
import {
  submitEmailChangeRequestInputSchema,
  submitUnknownSignupRequestInputSchema,
} from '@domain/index';

function mapInputError(issues: ReadonlyArray<{ path: ReadonlyArray<PropertyKey> }>): Error {
  const firstPath = issues[0]?.path[0];
  if (firstPath === 'fullName') {
    return new Error('INVALID_NAME');
  }

  return new Error('INVALID_EMAIL');
}

/**
 * Submits a request for an unknown user who couldn't find their record.
 * Creates a pending review entry for admin.
 */
export async function submitUnknownSignupRequest(
  fullName: string,
  email: string
): Promise<void> {
  const testOverrides = getBrowserTestOverrides();
  if (testOverrides?.submitUnknownSignupRequest) {
    return testOverrides.submitUnknownSignupRequest(fullName, email);
  }

  const parsed = submitUnknownSignupRequestInputSchema.safeParse({ fullName, email });
  if (!parsed.success) {
    throw mapInputError(parsed.error.issues);
  }

  const callable = httpsCallable<
    { fullName: string; email: string },
    { ok: boolean }
  >(functions, 'submitUnknownSignupRequest');
  await callable(parsed.data);
}

/**
 * Submits a request to change a guest's email on file.
 * Creates a pending review entry for admin.
 */
export async function submitEmailChangeRequest(
  guestId: string,
  fullName: string,
  requestedEmail: string
): Promise<void> {
  const testOverrides = getBrowserTestOverrides();
  if (testOverrides?.submitEmailChangeRequest) {
    return testOverrides.submitEmailChangeRequest(guestId, fullName, requestedEmail);
  }

  const parsed = submitEmailChangeRequestInputSchema.safeParse({
    guestId,
    fullName,
    requestedEmail,
  });
  if (!parsed.success) {
    throw mapInputError(parsed.error.issues);
  }

  const { guestId: safeGuestId, fullName: name, requestedEmail: targetMail } = parsed.data;
  const currentUserEmail = auth.currentUser?.email;
  if (!currentUserEmail || normalizeEmail(currentUserEmail) !== targetMail) {
    throw new Error('EMAIL_NOT_VERIFIED');
  }

  const requestId = `${safeGuestId}__${await hashEmailForLookup(targetMail)}`;
  const requestRef = doc(db, 'email_change_requests', requestId);
  const existing = await getDoc(requestRef);

  if (existing.exists()) {
    const status = existing.data().status;
    if (status === 'pending') {
      return;
    }
    throw new Error('REQUEST_ALREADY_REVIEWED');
  }

  await setDoc(requestRef, {
    guestId: safeGuestId,
    fullName: name,
    requestedEmail: targetMail,
    status: 'pending',
    createdAt: serverTimestamp(),
  });
}

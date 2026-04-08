import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { auth, db, functions } from './config';
import { getBrowserTestOverrides } from '@/lib/test-overrides';
import { hashEmailForLookup } from './email';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizeEmailInput(email: string): string {
  return email.trim().toLowerCase();
}

function validateNameInput(name: string): string {
  const trimmed = name.trim();
  if (trimmed.length < 2 || trimmed.length > 200) {
    throw new Error('INVALID_NAME');
  }
  return trimmed;
}

function validateEmailInput(email: string, errorCode: string): string {
  const normalized = normalizeEmailInput(email);
  if (!EMAIL_RE.test(normalized)) {
    throw new Error(errorCode);
  }
  return normalized;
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

  const name = validateNameInput(fullName);
  const mail = validateEmailInput(email, 'INVALID_EMAIL');

  const callable = httpsCallable<
    { fullName: string; email: string },
    { ok: boolean }
  >(functions, 'submitUnknownSignupRequest');
  await callable({ fullName: name, email: mail });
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

  const name = validateNameInput(fullName);
  if (!guestId) throw new Error('MISSING_GUEST_ID');

  const targetMail = validateEmailInput(requestedEmail, 'INVALID_EMAIL');
  const currentUserEmail = auth.currentUser?.email;
  if (!currentUserEmail || normalizeEmailInput(currentUserEmail) !== targetMail) {
    throw new Error('EMAIL_NOT_VERIFIED');
  }

  const requestId = `${guestId}__${await hashEmailForLookup(targetMail)}`;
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
    guestId,
    fullName: name,
    requestedEmail: targetMail,
    status: 'pending',
    createdAt: serverTimestamp(),
  });
}

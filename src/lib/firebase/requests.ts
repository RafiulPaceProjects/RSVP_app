import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from './config';
import { getBrowserTestOverrides } from '@/lib/test-overrides';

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

  await addDoc(collection(db, 'unknown_signup_requests'), {
    fullName: name,
    email: mail,
    status: 'pending',
    createdAt: serverTimestamp(),
  });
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

  await addDoc(collection(db, 'email_change_requests'), {
    guestId,
    fullName: name,
    requestedEmail: targetMail,
    status: 'pending',
    createdAt: serverTimestamp(),
  });
}

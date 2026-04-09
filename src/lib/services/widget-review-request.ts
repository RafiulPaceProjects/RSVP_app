import { FirebaseError } from 'firebase/app';
import { getPublicGuestById, type PublicGuestSummary } from '@/lib/firebase/queries';
import {
  completeEmailChangeVerification,
  completeEmailChangeVerificationWithEmail,
  isVerificationLink,
  sendEmailChangeVerificationEmail,
} from '@/lib/firebase/auth';
import { normalizeEmail } from '@/lib/firebase/email';
import {
  submitEmailChangeRequest,
  submitUnknownSignupRequest,
} from '@/lib/firebase/commands';

export type WidgetRequestType = 'unknown' | 'email-change';

export type WidgetReviewFormState =
  | 'loading'
  | 'idle'
  | 'sending-verification'
  | 'verification-sent'
  | 'completing-verification'
  | 'email-not-found'
  | 'submitting'
  | 'success'
  | 'error';

export type WidgetEmailChangeInitResult =
  | { kind: 'error'; message: string }
  | { kind: 'ready'; trustedGuest: PublicGuestSummary }
  | { kind: 'manual-email'; trustedGuest: PublicGuestSummary }
  | { kind: 'success'; trustedGuest: PublicGuestSummary; submittedEmail: string }
  | {
      kind: 'verification-error';
      trustedGuest: PublicGuestSummary;
      message: string;
    };

const INVALID_LINK_CODES = new Set([
  'auth/expired-action-code',
  'auth/invalid-action-code',
]);

export function getWidgetRequestType(type: string | null): WidgetRequestType {
  return type === 'email-change' ? 'email-change' : 'unknown';
}

export function getWidgetReviewRequestErrorMessage(error: unknown): string {
  if (!(error instanceof Error)) {
    return 'Failed to submit your request. Please try again.';
  }

  switch (error.message) {
    case 'MISSING_GUEST_ID':
      return 'We could not tell which invitation you are trying to update. Go back and start from your invitation.';
    case 'INVALID_NAME':
      return 'Enter your full name as it appears on the invitation.';
    case 'INVALID_EMAIL':
      return 'Enter a valid email address.';
    case 'EMAIL_NOT_VERIFIED':
      return 'Verify the new email address before submitting the correction request.';
    case 'REQUEST_ALREADY_REVIEWED':
      return 'This email correction request was already reviewed. Use a different email if you still need help.';
    case 'MISSING_EMAIL_HASH':
      return 'We couldn’t verify this invitation right now. Please contact support or try again later.';
    default:
      return 'Failed to submit your request. Please try again.';
  }
}

export async function loadWidgetTrustedGuest(guestId: string): Promise<PublicGuestSummary> {
  const guest = await getPublicGuestById(guestId);
  if (!guest) {
    throw new Error('GUEST_NOT_FOUND');
  }

  return guest;
}

async function finalizeEmailChangeRequest(
  trustedGuest: PublicGuestSummary,
  verifiedEmail: string
): Promise<{ submittedEmail: string }> {
  await submitEmailChangeRequest(trustedGuest.id, trustedGuest.fullName, verifiedEmail);
  return {
    submittedEmail: normalizeEmail(verifiedEmail),
  };
}

export async function initializeWidgetEmailChangeFlow(
  guestId: string,
  currentUrl: string
): Promise<WidgetEmailChangeInitResult> {
  if (!guestId) {
    return {
      kind: 'error',
      message:
        'We could not tell which invitation you are trying to update. Go back and start from your invitation.',
    };
  }

  try {
    const trustedGuest = await loadWidgetTrustedGuest(guestId);

    if (!isVerificationLink(currentUrl)) {
      return {
        kind: 'ready',
        trustedGuest,
      };
    }

    try {
      const result = await completeEmailChangeVerification(currentUrl);
      try {
        const request = await finalizeEmailChangeRequest(trustedGuest, result.email);
        return {
          kind: 'success',
          trustedGuest,
          submittedEmail: request.submittedEmail,
        };
      } catch (error) {
        if (error instanceof Error && error.message === 'REQUEST_ALREADY_REVIEWED') {
          return {
            kind: 'verification-error',
            trustedGuest,
            message: getWidgetReviewRequestErrorMessage(error),
          };
        }

        throw error;
      }
    } catch (error) {
      if (error instanceof Error && error.message === 'EMAIL_NOT_FOUND') {
        return {
          kind: 'manual-email',
          trustedGuest,
        };
      }

      if (error instanceof FirebaseError && INVALID_LINK_CODES.has(error.code)) {
        return {
          kind: 'verification-error',
          trustedGuest,
          message: 'That verification link is no longer valid. Send a new one to continue.',
        };
      }

      return {
        kind: 'verification-error',
        trustedGuest,
        message: 'We could not verify that email address. Try again.',
      };
    }
  } catch {
    return {
      kind: 'error',
      message: 'This invitation could not be found. Go back and search for your name again.',
    };
  }
}

export async function submitWidgetUnknownReviewRequest(
  fullName: string,
  email: string
): Promise<{ submittedEmail: string }> {
  await submitUnknownSignupRequest(fullName, email);
  return {
    submittedEmail: normalizeEmail(email),
  };
}

export async function startWidgetEmailChangeVerification(
  trustedGuest: PublicGuestSummary,
  email: string
): Promise<{ submittedEmail: string }> {
  const normalizedEmail = normalizeEmail(email);
  await sendEmailChangeVerificationEmail(normalizedEmail, trustedGuest.id);

  return {
    submittedEmail: normalizedEmail,
  };
}

export async function completeWidgetEmailChangeVerificationWithManualEmail(
  trustedGuest: PublicGuestSummary,
  email: string,
  currentUrl: string
): Promise<{ submittedEmail: string }> {
  const result = await completeEmailChangeVerificationWithEmail(email, currentUrl);
  return finalizeEmailChangeRequest(trustedGuest, result.email);
}

import { FirebaseError } from 'firebase/app';
import {
  getPublicGuestById,
  verifyGuestInvitationEmail,
  type PublicGuestSummary,
} from '@/lib/firebase/guests';
import {
  clearVerifiedGuestContext,
  completeEmailVerification,
  completeEmailVerificationWithEmail,
  getVerifiedGuestContext,
  isVerificationLink,
  sendVerificationEmail,
  setVerifiedGuestContext,
} from '@/lib/firebase/auth';
import { normalizeEmail } from '@/lib/firebase/email';

export type WidgetVerifyState =
  | 'loading'
  | 'idle'
  | 'sending'
  | 'sent'
  | 'completing'
  | 'email_not_found'
  | 'error';

export type WidgetVerificationInitResult =
  | { kind: 'redirect'; href: string }
  | { kind: 'ready'; guest: PublicGuestSummary }
  | { kind: 'manual-email'; guest: PublicGuestSummary | null }
  | { kind: 'verified'; href: string }
  | { kind: 'error'; guest: PublicGuestSummary | null; message: string };

export type WidgetVerificationSendResult =
  | { ok: true; sentToEmail: string }
  | { ok: false; state: Extract<WidgetVerifyState, 'idle' | 'error'>; message: string };

export type WidgetVerificationManualCompleteResult =
  | { ok: true; href: string }
  | { ok: false; message: string };

const INVALID_LINK_CODES = new Set([
  'auth/expired-action-code',
  'auth/invalid-action-code',
]);

function buildRsvpHref(guestId: string): string {
  return `/widget/rsvp?guestId=${encodeURIComponent(guestId)}`;
}

export function getWidgetVerificationReasonMessage(reason: string | null): string | null {
  return reason === 'session-expired'
    ? 'Please verify your email again to continue with your RSVP.'
    : null;
}

export function getWidgetEmailCorrectionHref(guestId: string, guestName: string): string {
  return `/widget/request-review?type=email-change&guestId=${encodeURIComponent(guestId)}&name=${encodeURIComponent(guestName)}`;
}

export function syncVerifiedWidgetContext(guestId: string | null) {
  if (!guestId) {
    clearVerifiedGuestContext();
    return;
  }

  const existingContext = getVerifiedGuestContext();
  if (existingContext && existingContext.guestId !== guestId) {
    clearVerifiedGuestContext();
  }
}

export async function loadWidgetGuestSummary(guestId: string): Promise<PublicGuestSummary> {
  const summary = await getPublicGuestById(guestId);
  if (!summary) {
    throw new Error('GUEST_NOT_FOUND');
  }

  return summary;
}

async function loadGuestForFallback(guestId: string): Promise<PublicGuestSummary | null> {
  try {
    return await loadWidgetGuestSummary(guestId);
  } catch {
    return null;
  }
}

async function validateInvitationEmail(
  guestId: string,
  guest: PublicGuestSummary | null,
  email: string
): Promise<{ ok: true; normalizedEmail: string } | { ok: false; message: string }> {
  if (!guest) {
    return {
      ok: false,
      message: 'We could not load your invitation. Please go back and try again.',
    };
  }

  const normalizedEmail = normalizeEmail(email);
  if (!normalizedEmail) {
    return {
      ok: false,
      message: 'Enter the invitation email address to continue.',
    };
  }

  const matches = await verifyGuestInvitationEmail(guestId, normalizedEmail);
  if (!matches) {
    return {
      ok: false,
      message:
        'That email does not match the invitation email on file. Request a correction if the invitation email is wrong.',
    };
  }

  return { ok: true, normalizedEmail };
}

export async function initializeWidgetVerificationFlow(
  guestId: string | null,
  currentUrl: string
): Promise<WidgetVerificationInitResult> {
  if (!guestId) {
    return {
      kind: 'redirect',
      href: '/widget/search?reason=missing-invitation',
    };
  }

  if (isVerificationLink(currentUrl)) {
    try {
      const result = await completeEmailVerification(currentUrl);
      setVerifiedGuestContext({
        guestId,
        verifiedEmail: result.email,
      });

      return {
        kind: 'verified',
        href: buildRsvpHref(guestId),
      };
    } catch (error) {
      if (error instanceof Error && error.message === 'EMAIL_NOT_FOUND') {
        return {
          kind: 'manual-email',
          guest: await loadGuestForFallback(guestId),
        };
      }

      if (error instanceof FirebaseError && INVALID_LINK_CODES.has(error.code)) {
        return {
          kind: 'error',
          guest: await loadGuestForFallback(guestId),
          message:
            'That sign-in link is no longer valid. Request a new email to keep going.',
        };
      }

      return {
        kind: 'error',
        guest: await loadGuestForFallback(guestId),
        message: 'We could not verify that link. Request a new email and try again.',
      };
    }
  }

  try {
    const guest = await loadWidgetGuestSummary(guestId);
    return {
      kind: 'ready',
      guest,
    };
  } catch (error) {
    return {
      kind: 'error',
      guest: null,
      message:
        error instanceof Error && error.message === 'GUEST_NOT_FOUND'
          ? 'This invitation could not be found.'
          : 'Failed to load your invitation. Please try again.',
    };
  }
}

export async function sendWidgetVerificationLink(
  guestId: string,
  guest: PublicGuestSummary | null,
  email: string
): Promise<WidgetVerificationSendResult> {
  const validation = await validateInvitationEmail(guestId, guest, email);
  if (!validation.ok) {
    return {
      ok: false,
      state: guest ? 'idle' : 'error',
      message: validation.message,
    };
  }

  try {
    await sendVerificationEmail(validation.normalizedEmail, guestId);
    return {
      ok: true,
      sentToEmail: validation.normalizedEmail,
    };
  } catch {
    return {
      ok: false,
      state: 'error',
      message: 'Failed to send the verification email. Please try again.',
    };
  }
}

export async function completeWidgetVerificationWithManualEmail(
  guestId: string,
  guest: PublicGuestSummary | null,
  email: string,
  currentUrl: string
): Promise<WidgetVerificationManualCompleteResult> {
  const validation = await validateInvitationEmail(guestId, guest, email);
  if (!validation.ok) {
    return {
      ok: false,
      message: validation.message,
    };
  }

  try {
    await completeEmailVerificationWithEmail(validation.normalizedEmail, currentUrl);
    setVerifiedGuestContext({
      guestId,
      verifiedEmail: validation.normalizedEmail,
    });

    return {
      ok: true,
      href: buildRsvpHref(guestId),
    };
  } catch {
    return {
      ok: false,
      message: "That email didn't match. Please use the same email you received the link on.",
    };
  }
}

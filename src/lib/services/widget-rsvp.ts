import { FirebaseError } from 'firebase/app';
import { getGuestById, getPublicGuestById, type PublicGuestSummary } from '@/lib/firebase/queries';
import {
  clearVerifiedGuestContext,
  getVerifiedGuestContext,
  onUserChanged,
} from '@/lib/firebase/auth';
import { submitRSVP } from '@/lib/firebase/commands';
import type { Guest } from '@/types/firebase';

export type WidgetRsvpState = 'loading' | 'ready' | 'submitting' | 'error';

export type WidgetRsvpResolution =
  | { kind: 'redirect'; href: string }
  | {
      kind: 'error';
      message: string;
      correctionGuestName: string;
      showCorrectionRequest: boolean;
    }
  | { kind: 'ready'; guest: Guest };

function buildVerifyHref(guestId: string): string {
  return `/widget/verify?guestId=${encodeURIComponent(guestId)}&reason=session-expired`;
}

export function getWidgetRsvpCorrectionHref(guestId: string, guestName: string): string {
  return `/widget/request-review?type=email-change&guestId=${encodeURIComponent(guestId)}&name=${encodeURIComponent(guestName)}`;
}

async function getCorrectionGuestName(guestId: string): Promise<string> {
  try {
    const summary = await getPublicGuestById(guestId);
    return summary?.fullName ?? '';
  } catch {
    return '';
  }
}

export function observeWidgetRsvpSession(
  guestId: string,
  onResolved: (result: WidgetRsvpResolution) => void
) {
  return onUserChanged(async (user) => {
    if (!user) {
      clearVerifiedGuestContext();
      onResolved({
        kind: 'redirect',
        href: buildVerifyHref(guestId),
      });
      return;
    }

    try {
      const verifiedContext = getVerifiedGuestContext();
      const normalizedUserEmail = user.email?.toLowerCase() ?? '';
      if (
        !verifiedContext ||
        verifiedContext.guestId !== guestId ||
        verifiedContext.verifiedEmail !== normalizedUserEmail
      ) {
        onResolved({
          kind: 'redirect',
          href: buildVerifyHref(guestId),
        });
        return;
      }

      await user.getIdToken(true);
      const guest = await getGuestById(guestId);
      if (!guest || guest.status !== 'active') {
        onResolved({
          kind: 'error',
          message: 'This invitation could not be found.',
          correctionGuestName: '',
          showCorrectionRequest: false,
        });
        return;
      }

      if (user.email?.toLowerCase() !== guest.email.toLowerCase()) {
        onResolved({
          kind: 'error',
          message:
            'Your verified email does not match this invitation. Please go back and search for your name.',
          correctionGuestName: guest.fullName,
          showCorrectionRequest: true,
        });
        return;
      }

      onResolved({
        kind: 'ready',
        guest,
      });
    } catch (error) {
      if (error instanceof FirebaseError && error.code === 'permission-denied') {
        onResolved({
          kind: 'error',
          message:
            'Your verified email does not match the invitation email on file. Go back and request a correction if needed.',
          correctionGuestName: await getCorrectionGuestName(guestId),
          showCorrectionRequest: true,
        });
        return;
      }

      onResolved({
        kind: 'error',
        message: 'Failed to load your invitation. Please try again.',
        correctionGuestName: '',
        showCorrectionRequest: false,
      });
    }
  });
}

export async function submitWidgetRsvpResponse(
  guestId: string,
  guest: Guest,
  response: 'yes' | 'no'
): Promise<{ successHref: string }> {
  await submitRSVP(guestId, guest.fullName, response);
  clearVerifiedGuestContext();

  return {
    successHref: `/widget/success?response=${response}&name=${encodeURIComponent(guest.fullName)}`,
  };
}

export function getWidgetAlreadySubmittedGuestName(guest: Guest | PublicGuestSummary | null): string {
  return guest?.fullName ?? '';
}

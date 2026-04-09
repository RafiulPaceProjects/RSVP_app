import { conflictError, invariantError, notFoundError } from './errors';
import type { ActorContext, EmailAddress, EventId, Uid } from './types';

export function assertGuestBelongsToEvent(guestEventId: EventId, eventId: EventId): void {
  if (guestEventId !== eventId) {
    throw conflictError('Guest does not belong to the requested event.', {
      guestEventId,
      eventId,
    });
  }
}

export function assertGuestEmailExists(email: EmailAddress | null | undefined): asserts email is EmailAddress {
  if (!email) {
    throw invariantError('Guest email is required before verification.');
  }
}

export function assertRsvpEligible(isVerified: boolean): void {
  if (!isVerified) {
    throw conflictError('RSVP cannot be submitted before the guest is verified.');
  }
}

export function assertValidRsvpTransition(
  previousResponse: 'pending' | 'yes' | 'no' | 'waitlist',
  nextResponse: 'yes' | 'no' | 'waitlist'
): void {
  if (previousResponse === 'pending') {
    return;
  }

  if (previousResponse !== nextResponse) {
    throw conflictError('RSVP response transition is not allowed.', {
      previousResponse,
      nextResponse,
    });
  }
}

export function assertReviewCaseMutable(
  status: 'pending' | 'approved' | 'denied' | 'reopened',
  reopened: boolean
): void {
  if ((status === 'approved' || status === 'denied') && !reopened) {
    throw conflictError('This review case is immutable unless it is explicitly reopened.', {
      status,
    });
  }
}

export function assertReviewCaseNotDecidedTwice(
  reviewedAt: unknown,
  decision: unknown
): void {
  if (reviewedAt || decision) {
    throw conflictError('Review case cannot be decided twice.');
  }
}

export function assertAdminUserRecordActive(isActive: boolean): void {
  if (!isActive) {
    throw notFoundError('Admin user is inactive.');
  }
}

export function assertActorContext(actor: ActorContext | null | undefined): ActorContext {
  if (!actor) {
    throw invariantError('Actor context is required.');
  }

  return actor;
}

export function assertUidMatches(uid: Uid, actorUid: Uid): void {
  if (uid !== actorUid) {
    throw conflictError('The authenticated user does not match the requested uid.', {
      uid,
      actorUid,
    });
  }
}

import { conflictError, invariantError } from '../shared/errors';
import type { GuestDocument } from './types';

export function assertGuestHasEvent(guest: GuestDocument): void {
  if (!guest.eventId) {
    throw invariantError('Guest must belong to an event.');
  }
}

export function assertGuestEmailPresent(guest: GuestDocument): void {
  if (!guest.email) {
    throw invariantError('Guest email must exist before verification.');
  }
}

export function assertGuestActive(guest: GuestDocument): void {
  if (guest.status !== 'active') {
    throw conflictError('Guest is not active.', { guestId: guest.id });
  }
}

export function assertGuestVerified(guest: GuestDocument): void {
  if (guest.verificationStatus !== 'verified') {
    throw conflictError('Guest must be verified before they can submit an RSVP.', {
      guestId: guest.id,
    });
  }
}

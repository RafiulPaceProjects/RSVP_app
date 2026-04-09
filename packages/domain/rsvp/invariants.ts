import { conflictError, invariantError } from '../shared/errors';
import type { RsvpDocument, RsvpResponse } from './types';

export function assertRsvpHasGuestId(rsvp: RsvpDocument): void {
  if (!rsvp.guestId) {
    throw invariantError('RSVP must belong to a guest.');
  }
}

export function assertValidRsvpResponseTransition(
  previous: RsvpResponse | 'pending',
  next: RsvpResponse
): void {
  if (previous === 'pending') {
    return;
  }

  if (previous !== next) {
    throw conflictError('RSVP response transition is not allowed.', { previous, next });
  }
}

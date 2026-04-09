import admin from 'firebase-admin';
import { onCall } from 'firebase-functions/v2/https';
import {
  callableSecurityOptions,
} from './shared.js';
import {
  publicGuestSearchHandler,
  publicGuestVerificationSummaryHandler,
} from './query-handlers.js';
import {
  submitGuestRsvpHandler,
  submitUnknownSignupRequestHandler,
  verifyGuestInvitationEmailHandler,
} from './command-handlers.js';
import {
  onAdminUserWritten,
  onEmailChangeWritten,
  onGuestWritten,
  onOutboxCreated,
  onRsvpWritten,
  onUnknownSignupWritten,
} from './workers.js';

if (!admin.apps.length) {
  admin.initializeApp();
}

export const publicGuestSearch = onCall(callableSecurityOptions, (request) =>
  publicGuestSearchHandler(request)
);

export const publicGuestVerificationSummary = onCall(callableSecurityOptions, (request) =>
  publicGuestVerificationSummaryHandler(request)
);

export const verifyGuestInvitationEmail = onCall(callableSecurityOptions, (request) =>
  verifyGuestInvitationEmailHandler(request)
);

export const submitUnknownSignupRequest = onCall(callableSecurityOptions, (request) =>
  submitUnknownSignupRequestHandler(request)
);

export const submitGuestRsvp = onCall(callableSecurityOptions, (request) =>
  submitGuestRsvpHandler(request)
);

export { submitGuestRsvpHandler };

export {
  onAdminUserWritten,
  onEmailChangeWritten,
  onGuestWritten,
  onOutboxCreated,
  onRsvpWritten,
  onUnknownSignupWritten,
};

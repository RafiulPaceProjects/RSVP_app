import type { GuestDocument, GuestPublicSummary, GuestSearchIndex, GuestWrite } from './types';
import { displayNameSchema, maskEmail as _maskEmail, normalizeEmail, normalizeName, timestampValueSchema } from '../shared/schema';
import { guestDocumentSchema, guestPublicSummarySchema, guestSearchIndexSchema } from './schema';

export function buildGuestWrite(input: {
  eventId: string;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  invitedAt: unknown;
  updatedAt: unknown;
}): GuestWrite {
  const fullName = displayNameSchema.parse(input.fullName);
  const email = normalizeEmail(input.email);
  return {
    eventId: input.eventId,
    firstName: displayNameSchema.parse(input.firstName),
    lastName: displayNameSchema.parse(input.lastName),
    fullName,
    email,
    maskedEmail: _maskEmail(email),
    searchableName: normalizeName(fullName),
    status: 'active',
    verificationStatus: 'pending',
    invitedAt: timestampValueSchema.parse(input.invitedAt),
    updatedAt: timestampValueSchema.parse(input.updatedAt),
  };
}

export function toGuestPublicSummary(value: unknown): GuestPublicSummary {
  return guestPublicSummarySchema.parse(value);
}

export function toGuestSearchIndex(value: unknown): GuestSearchIndex {
  return guestSearchIndexSchema.parse(value);
}

export function toGuestDocument(value: unknown): GuestDocument {
  return guestDocumentSchema.parse(value);
}

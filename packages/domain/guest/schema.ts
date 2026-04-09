import { z } from 'zod';
import {
  displayNameSchema,
  emailSchema,
  eventIdSchema,
  firestoreDocumentIdSchema,
  maskedEmailSchema,
  timestampValueSchema,
} from '../shared/schema';

export const guestStatusSchema = z.enum(['active', 'removed']);
export const guestVerificationStatusSchema = z.enum(['pending', 'verification_sent', 'verified']);

export const guestPublicSummarySchema = z.object({
  id: firestoreDocumentIdSchema,
  fullName: displayNameSchema,
  maskedEmail: maskedEmailSchema,
});

export const guestSearchIndexSchema = z.object({
  id: firestoreDocumentIdSchema,
  fullName: displayNameSchema,
  searchableName: z.string().trim().min(1).max(200),
  maskedEmail: maskedEmailSchema,
  emailHash: z.string().trim().min(32).max(128).nullable(),
  status: guestStatusSchema,
});

export const guestDocumentSchema = z.object({
  id: firestoreDocumentIdSchema,
  eventId: eventIdSchema,
  firstName: displayNameSchema,
  lastName: displayNameSchema,
  fullName: displayNameSchema,
  email: emailSchema,
  maskedEmail: maskedEmailSchema,
  searchableName: z.string().trim().min(1).max(200),
  status: guestStatusSchema,
  verificationStatus: guestVerificationStatusSchema,
  invitedAt: timestampValueSchema,
  updatedAt: timestampValueSchema,
});

export const guestWriteSchema = guestDocumentSchema.omit({ id: true });

export const guestVerificationSummarySchema = guestPublicSummarySchema.extend({
  emailHash: z.string().trim().min(32).max(128).nullable(),
});

import { z } from 'zod';
import { displayNameSchema, emailSchema, eventIdSchema, firestoreDocumentIdSchema, idempotencyKeySchema, paginationParamsSchema, uidSchema } from '../shared/schema';
import { guestImportBatchSchema, guestImportRowSchema } from '../import/schema';
import { reviewCaseDecisionSchema, reviewCaseTypeSchema } from '../review-case/schema';
import { rsvpResponseSchema } from '../rsvp/schema';

export const searchGuestQueryInputSchema = z.object({
  query: displayNameSchema.min(3).max(100),
  pagination: paginationParamsSchema.optional(),
});

export const getVerificationSummaryInputSchema = z.object({
  guestId: firestoreDocumentIdSchema,
});

export const sendVerificationLinkInputSchema = z.object({
  guestId: firestoreDocumentIdSchema,
  email: emailSchema,
  idempotencyKey: idempotencyKeySchema.optional(),
});

export const submitUnknownSignupRequestInputSchema = z.object({
  fullName: displayNameSchema,
  email: emailSchema,
  idempotencyKey: idempotencyKeySchema.optional(),
});

export const submitEmailChangeRequestInputSchema = z.object({
  guestId: firestoreDocumentIdSchema,
  fullName: displayNameSchema,
  requestedEmail: emailSchema,
  idempotencyKey: idempotencyKeySchema.optional(),
});

export const verifyInvitationIdentityInputSchema = z.object({
  guestId: firestoreDocumentIdSchema,
  email: emailSchema,
});

export const submitRsvpInputSchema = z.object({
  guestId: firestoreDocumentIdSchema,
  eventId: eventIdSchema,
  response: rsvpResponseSchema,
  notes: z.string().trim().max(1000).optional(),
  submittedBy: uidSchema.optional(),
  idempotencyKey: idempotencyKeySchema.optional(),
});

export const createReviewCaseInputSchema = z.object({
  type: reviewCaseTypeSchema,
  guestId: firestoreDocumentIdSchema.nullable().optional(),
  claimedEmail: emailSchema.nullable().optional(),
  proposedEmail: emailSchema.nullable().optional(),
  fullName: displayNameSchema.optional(),
  reason: z.string().trim().min(1).max(1000).optional(),
  payload: z.record(z.string(), z.unknown()).default({}),
  submittedByUid: uidSchema.nullable().optional(),
  idempotencyKey: idempotencyKeySchema.optional(),
});

export const approveReviewCaseInputSchema = z.object({
  reviewCaseId: firestoreDocumentIdSchema,
  reviewedByUid: uidSchema,
  reason: z.string().trim().min(1).max(1000).optional(),
  decision: reviewCaseDecisionSchema.default('approved'),
});

export const denyReviewCaseInputSchema = z.object({
  reviewCaseId: firestoreDocumentIdSchema,
  reviewedByUid: uidSchema,
  reason: z.string().trim().min(1).max(1000).optional(),
  decision: reviewCaseDecisionSchema.default('denied'),
});

export const adminAccessSyncInputSchema = z.object({
  uid: uidSchema,
  email: emailSchema,
  role: z.literal('admin'),
  isActive: z.boolean(),
});

export const guestImportRowInputSchema = guestImportRowSchema;
export const guestImportBatchInputSchema = guestImportBatchSchema;

import { z } from 'zod';
import { emailSchema, firestoreDocumentIdSchema, looseJsonObjectSchema, timestampValueSchema, uidSchema } from '../shared/schema';

export const reviewCaseTypeSchema = z.enum(['unknown-signup', 'email-change', 'manual-review']);
export const reviewCaseStatusSchema = z.enum(['pending', 'approved', 'denied', 'reopened']);
export const reviewCaseDecisionSchema = z.enum(['approved', 'denied', 'reopened']);

export const reviewCaseDocumentSchema = z.object({
  id: firestoreDocumentIdSchema,
  type: reviewCaseTypeSchema,
  status: reviewCaseStatusSchema,
  guestId: firestoreDocumentIdSchema.nullable(),
  claimedEmail: emailSchema.nullable(),
  proposedEmail: emailSchema.nullable(),
  submittedByUid: uidSchema.nullable(),
  submittedAt: timestampValueSchema,
  reviewedAt: timestampValueSchema.nullable(),
  reviewedBy: uidSchema.nullable(),
  decision: reviewCaseDecisionSchema.nullable(),
  reason: z.string().trim().min(1).max(1000).nullable(),
  payload: looseJsonObjectSchema,
  version: z.number().int().min(1),
});

export const reviewCaseWriteSchema = reviewCaseDocumentSchema.omit({ id: true, reviewedAt: true, reviewedBy: true, decision: true });

export const reviewCaseSummarySchema = z.object({
  id: firestoreDocumentIdSchema,
  type: reviewCaseTypeSchema,
  status: reviewCaseStatusSchema,
  claimedEmail: emailSchema.nullable(),
  proposedEmail: emailSchema.nullable(),
  submittedAt: timestampValueSchema,
  reviewedAt: timestampValueSchema.nullable(),
  reviewedBy: uidSchema.nullable(),
  reason: z.string().trim().min(1).max(1000).nullable(),
});

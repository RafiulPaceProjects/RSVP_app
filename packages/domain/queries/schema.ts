import { z } from 'zod';
import { actorContextSchema, paginationParamsSchema } from '../shared/schema';
import { guestPublicSummarySchema, guestVerificationSummarySchema } from '../guest/schema';
import { reviewCaseSummarySchema } from '../review-case/schema';
import { auditLogSchema } from '../audit/schema';

export const guestSearchRequestSchema = z.object({
  query: z.string().trim().min(3).max(100),
  pagination: paginationParamsSchema.optional(),
});

export const guestSearchResponseSchema = z.object({
  results: z.array(guestPublicSummarySchema),
});

export const verificationSummaryRequestSchema = z.object({
  guestId: z.string().trim().min(1).max(150),
});

export const verificationSummaryResponseSchema = z.object({
  guest: guestVerificationSummarySchema.nullable(),
});

export const dashboardQueryRequestSchema = z.object({
  actor: actorContextSchema,
});

export const dashboardQueryResponseSchema = z.object({
  totalGuests: z.number().int().min(0),
  totalRsvps: z.number().int().min(0),
  yesCount: z.number().int().min(0),
  noCount: z.number().int().min(0),
  pendingUnknownSignups: z.number().int().min(0),
  pendingEmailChanges: z.number().int().min(0),
});

export const reviewQueueQueryRequestSchema = z.object({
  pagination: paginationParamsSchema.optional(),
  type: z.enum(['unknown-signup', 'email-change', 'manual-review']).optional(),
  status: z.enum(['pending', 'approved', 'denied', 'reopened']).optional(),
});

export const reviewQueueQueryResponseSchema = z.object({
  results: z.array(reviewCaseSummarySchema),
});

export const auditLogQueryRequestSchema = z.object({
  pagination: paginationParamsSchema.optional(),
  entityType: z.enum([
    'guest',
    'rsvp',
    'review_case',
    'admin_user',
    'dashboard_metrics',
    'import_job',
    'email_delivery_log',
  ]).optional(),
});

export const auditLogQueryResponseSchema = z.object({
  results: z.array(auditLogSchema),
});

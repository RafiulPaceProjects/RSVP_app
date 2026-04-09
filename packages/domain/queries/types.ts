import type { z } from 'zod';
import {
  auditLogQueryRequestSchema,
  auditLogQueryResponseSchema,
  dashboardQueryRequestSchema,
  dashboardQueryResponseSchema,
  guestSearchRequestSchema,
  guestSearchResponseSchema,
  reviewQueueQueryRequestSchema,
  reviewQueueQueryResponseSchema,
  verificationSummaryRequestSchema,
  verificationSummaryResponseSchema,
} from './schema';

export type GuestSearchRequest = z.infer<typeof guestSearchRequestSchema>;
export type GuestSearchResponse = z.infer<typeof guestSearchResponseSchema>;
export type VerificationSummaryRequest = z.infer<typeof verificationSummaryRequestSchema>;
export type VerificationSummaryResponse = z.infer<typeof verificationSummaryResponseSchema>;
export type DashboardQueryRequest = z.infer<typeof dashboardQueryRequestSchema>;
export type DashboardQueryResponse = z.infer<typeof dashboardQueryResponseSchema>;
export type ReviewQueueQueryRequest = z.infer<typeof reviewQueueQueryRequestSchema>;
export type ReviewQueueQueryResponse = z.infer<typeof reviewQueueQueryResponseSchema>;
export type AuditLogQueryRequest = z.infer<typeof auditLogQueryRequestSchema>;
export type AuditLogQueryResponse = z.infer<typeof auditLogQueryResponseSchema>;

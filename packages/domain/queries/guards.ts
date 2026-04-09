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

export const isGuestSearchRequest = (value: unknown): boolean =>
  guestSearchRequestSchema.safeParse(value).success;
export const isGuestSearchResponse = (value: unknown): boolean =>
  guestSearchResponseSchema.safeParse(value).success;
export const isVerificationSummaryRequest = (value: unknown): boolean =>
  verificationSummaryRequestSchema.safeParse(value).success;
export const isVerificationSummaryResponse = (value: unknown): boolean =>
  verificationSummaryResponseSchema.safeParse(value).success;
export const isDashboardQueryRequest = (value: unknown): boolean =>
  dashboardQueryRequestSchema.safeParse(value).success;
export const isDashboardQueryResponse = (value: unknown): boolean =>
  dashboardQueryResponseSchema.safeParse(value).success;
export const isReviewQueueQueryRequest = (value: unknown): boolean =>
  reviewQueueQueryRequestSchema.safeParse(value).success;
export const isReviewQueueQueryResponse = (value: unknown): boolean =>
  reviewQueueQueryResponseSchema.safeParse(value).success;
export const isAuditLogQueryRequest = (value: unknown): boolean =>
  auditLogQueryRequestSchema.safeParse(value).success;
export const isAuditLogQueryResponse = (value: unknown): boolean =>
  auditLogQueryResponseSchema.safeParse(value).success;

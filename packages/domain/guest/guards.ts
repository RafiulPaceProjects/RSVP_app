import {
  guestDocumentSchema,
  guestPublicSummarySchema,
  guestSearchIndexSchema,
  guestVerificationSummarySchema,
  guestWriteSchema,
} from './schema';

export const isGuest = (value: unknown): boolean => guestDocumentSchema.safeParse(value).success;
export const isGuestWrite = (value: unknown): boolean => guestWriteSchema.safeParse(value).success;
export const isGuestPublicSummary = (value: unknown): boolean =>
  guestPublicSummarySchema.safeParse(value).success;
export const isGuestSearchIndex = (value: unknown): boolean =>
  guestSearchIndexSchema.safeParse(value).success;
export const isGuestVerificationSummary = (value: unknown): boolean =>
  guestVerificationSummarySchema.safeParse(value).success;

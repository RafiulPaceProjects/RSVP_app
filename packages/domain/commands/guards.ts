import {
  adminAccessSyncInputSchema,
  approveReviewCaseInputSchema,
  createReviewCaseInputSchema,
  denyReviewCaseInputSchema,
  getVerificationSummaryInputSchema,
  guestImportBatchInputSchema,
  guestImportRowInputSchema,
  searchGuestQueryInputSchema,
  sendVerificationLinkInputSchema,
  submitRsvpInputSchema,
  verifyInvitationIdentityInputSchema,
} from './schema';

export const isSearchGuestQueryInput = (value: unknown): boolean =>
  searchGuestQueryInputSchema.safeParse(value).success;
export const isGetVerificationSummaryInput = (value: unknown): boolean =>
  getVerificationSummaryInputSchema.safeParse(value).success;
export const isSendVerificationLinkInput = (value: unknown): boolean =>
  sendVerificationLinkInputSchema.safeParse(value).success;
export const isVerifyInvitationIdentityInput = (value: unknown): boolean =>
  verifyInvitationIdentityInputSchema.safeParse(value).success;
export const isSubmitRsvpInput = (value: unknown): boolean =>
  submitRsvpInputSchema.safeParse(value).success;
export const isCreateReviewCaseInput = (value: unknown): boolean =>
  createReviewCaseInputSchema.safeParse(value).success;
export const isApproveReviewCaseInput = (value: unknown): boolean =>
  approveReviewCaseInputSchema.safeParse(value).success;
export const isDenyReviewCaseInput = (value: unknown): boolean =>
  denyReviewCaseInputSchema.safeParse(value).success;
export const isGuestImportRowInput = (value: unknown): boolean =>
  guestImportRowInputSchema.safeParse(value).success;
export const isGuestImportBatchInput = (value: unknown): boolean =>
  guestImportBatchInputSchema.safeParse(value).success;
export const isAdminAccessSyncInput = (value: unknown): boolean =>
  adminAccessSyncInputSchema.safeParse(value).success;

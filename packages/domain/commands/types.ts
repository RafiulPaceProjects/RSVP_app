import type { z } from 'zod';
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
  submitEmailChangeRequestInputSchema,
  submitRsvpInputSchema,
  submitUnknownSignupRequestInputSchema,
  verifyInvitationIdentityInputSchema,
} from './schema';

export type SearchGuestQueryInput = z.infer<typeof searchGuestQueryInputSchema>;
export type GetVerificationSummaryInput = z.infer<typeof getVerificationSummaryInputSchema>;
export type SendVerificationLinkInput = z.infer<typeof sendVerificationLinkInputSchema>;
export type SubmitUnknownSignupRequestInput = z.infer<typeof submitUnknownSignupRequestInputSchema>;
export type SubmitEmailChangeRequestInput = z.infer<typeof submitEmailChangeRequestInputSchema>;
export type VerifyInvitationIdentityInput = z.infer<typeof verifyInvitationIdentityInputSchema>;
export type SubmitRsvpInput = z.infer<typeof submitRsvpInputSchema>;
export type CreateReviewCaseInput = z.infer<typeof createReviewCaseInputSchema>;
export type ApproveReviewCaseInput = z.infer<typeof approveReviewCaseInputSchema>;
export type DenyReviewCaseInput = z.infer<typeof denyReviewCaseInputSchema>;
export type GuestImportRowInput = z.infer<typeof guestImportRowInputSchema>;
export type GuestImportBatchInput = z.infer<typeof guestImportBatchInputSchema>;
export type AdminAccessSyncInput = z.infer<typeof adminAccessSyncInputSchema>;

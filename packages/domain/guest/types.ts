import type { z } from 'zod';
import {
  guestDocumentSchema,
  guestPublicSummarySchema,
  guestSearchIndexSchema,
  guestVerificationSummarySchema,
  guestVerificationStatusSchema,
  guestWriteSchema,
  guestStatusSchema,
} from './schema';

export type GuestStatus = z.infer<typeof guestStatusSchema>;
export type GuestVerificationStatus = z.infer<typeof guestVerificationStatusSchema>;
export type GuestDocument = z.infer<typeof guestDocumentSchema>;
export type GuestWrite = z.infer<typeof guestWriteSchema>;
export type GuestPublicSummary = z.infer<typeof guestPublicSummarySchema>;
export type GuestSearchIndex = z.infer<typeof guestSearchIndexSchema>;
export type GuestVerificationSummary = z.infer<typeof guestVerificationSummarySchema>;

import { guestImportBatchResultSchema, guestImportBatchSchema, guestImportRowResultSchema, guestImportRowSchema } from './schema';

export const isGuestImportRow = (value: unknown): boolean => guestImportRowSchema.safeParse(value).success;
export const isGuestImportBatch = (value: unknown): boolean => guestImportBatchSchema.safeParse(value).success;
export const isGuestImportRowResult = (value: unknown): boolean =>
  guestImportRowResultSchema.safeParse(value).success;
export const isGuestImportBatchResult = (value: unknown): boolean =>
  guestImportBatchResultSchema.safeParse(value).success;

import type { z } from 'zod';
import {
  guestImportBatchResultSchema,
  guestImportBatchSchema,
  guestImportRowResultSchema,
  guestImportRowSchema,
} from './schema';

export type GuestImportRow = z.infer<typeof guestImportRowSchema>;
export type GuestImportBatch = z.infer<typeof guestImportBatchSchema>;
export type GuestImportRowResult = z.infer<typeof guestImportRowResultSchema>;
export type GuestImportBatchResult = z.infer<typeof guestImportBatchResultSchema>;

import { z } from 'zod';
import { displayNameSchema, emailSchema, eventIdSchema, firestoreDocumentIdSchema } from '../shared/schema';

export const guestImportRowSchema = z.object({
  rowNumber: z.number().int().positive(),
  eventId: eventIdSchema.optional(),
  firstName: displayNameSchema.optional(),
  lastName: displayNameSchema.optional(),
  fullName: displayNameSchema,
  email: emailSchema,
  externalId: z.string().trim().min(1).max(128).optional(),
  duplicateKey: z.string().trim().min(1).max(256).optional(),
});

export const guestImportBatchSchema = z.object({
  importJobId: firestoreDocumentIdSchema.optional(),
  rows: z.array(guestImportRowSchema).min(1),
});

export const guestImportRowResultSchema = guestImportRowSchema.extend({
  duplicateOf: firestoreDocumentIdSchema.nullable().optional(),
  isValid: z.boolean(),
  errors: z.array(z.string()),
});

export const guestImportBatchResultSchema = z.object({
  created: z.number().int().min(0),
  skipped: z.number().int().min(0),
  errorCount: z.number().int().min(0),
  results: z.array(guestImportRowResultSchema),
});

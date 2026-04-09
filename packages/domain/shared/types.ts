import type { z } from 'zod';
import type {
  actorContextSchema,
  displayNameSchema,
  emailSchema,
  eventIdSchema,
  firestoreDocumentIdSchema,
  idempotencyKeySchema,
  isoDateTimeStringSchema,
  maskedEmailSchema,
  paginationParamsSchema,
  phoneSchema,
  rateLimitKeySchema,
  timestampMetadataSchema,
  timestampValueSchema,
  uidSchema,
} from './schema';

export type FirestoreDocumentId = z.infer<typeof firestoreDocumentIdSchema>;
export type IsoDateTimeString = z.infer<typeof isoDateTimeStringSchema>;
export type EmailAddress = z.infer<typeof emailSchema>;
export type MaskedEmail = z.infer<typeof maskedEmailSchema>;
export type DisplayName = z.infer<typeof displayNameSchema>;
export type PhoneNumber = z.infer<typeof phoneSchema>;
export type EventId = z.infer<typeof eventIdSchema>;
export type Uid = z.infer<typeof uidSchema>;
export type PaginationParams = z.infer<typeof paginationParamsSchema>;
export type TimestampValue = z.infer<typeof timestampValueSchema>;
export type TimestampMetadata = z.infer<typeof timestampMetadataSchema>;
export type ActorContext = z.infer<typeof actorContextSchema>;
export type IdempotencyKey = z.infer<typeof idempotencyKeySchema>;
export type RateLimitKey = z.infer<typeof rateLimitKeySchema>;

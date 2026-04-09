import {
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

export const isFirestoreDocumentId = (value: unknown): boolean =>
  firestoreDocumentIdSchema.safeParse(value).success;

export const isIsoDateTimeString = (value: unknown): boolean =>
  isoDateTimeStringSchema.safeParse(value).success;

export const isEmail = (value: unknown): boolean => emailSchema.safeParse(value).success;

export const isMaskedEmail = (value: unknown): boolean =>
  maskedEmailSchema.safeParse(value).success;

export const isDisplayName = (value: unknown): boolean =>
  displayNameSchema.safeParse(value).success;

export const isPhoneNumber = (value: unknown): boolean => phoneSchema.safeParse(value).success;

export const isEventId = (value: unknown): boolean => eventIdSchema.safeParse(value).success;

export const isUid = (value: unknown): boolean => uidSchema.safeParse(value).success;

export const isPaginationParams = (value: unknown): boolean =>
  paginationParamsSchema.safeParse(value).success;

export const isTimestampValue = (value: unknown): boolean =>
  timestampValueSchema.safeParse(value).success;

export const isTimestampMetadata = (value: unknown): boolean =>
  timestampMetadataSchema.safeParse(value).success;

export const isActorContext = (value: unknown): boolean =>
  actorContextSchema.safeParse(value).success;

export const isIdempotencyKey = (value: unknown): boolean =>
  idempotencyKeySchema.safeParse(value).success;

export const isRateLimitKey = (value: unknown): boolean =>
  rateLimitKeySchema.safeParse(value).success;

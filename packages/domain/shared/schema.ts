import { z } from 'zod';

const CONTROL_CHARS_RE = /[\u0000-\u001f\u007f]/;
const DOC_ID_RE = /^[^/\\\u0000-\u001f\u007f]+$/;
const MASKED_EMAIL_RE = /^[^\s@]\*\*\*@[^\s@]+\.[^\s@]+$/;
const RATE_LIMIT_KEY_RE = /^[a-zA-Z0-9:_-]{1,128}$/;
const IDEMPOTENCY_KEY_RE = /^[a-zA-Z0-9:_-]{1,128}$/;
const E164_PHONE_RE = /^\+[1-9]\d{7,14}$/;

export type FirestoreTimestampLike =
  | Date
  | {
      seconds: number;
      nanoseconds?: number;
    }
  | {
      toDate: () => Date;
    };

function isFirestoreTimestampLike(value: unknown): value is FirestoreTimestampLike {
  if (value instanceof Date) {
    return !Number.isNaN(value.getTime());
  }

  if (!value || typeof value !== 'object') {
    return false;
  }

  const candidate = value as {
    seconds?: unknown;
    nanoseconds?: unknown;
    toDate?: unknown;
  };

  if (typeof candidate.toDate === 'function') {
    return true;
  }

  return (
    typeof candidate.seconds === 'number' &&
    Number.isFinite(candidate.seconds) &&
    (candidate.nanoseconds === undefined || Number.isInteger(candidate.nanoseconds))
  );
}

function hasControlCharacters(value: string): boolean {
  return CONTROL_CHARS_RE.test(value);
}

function trimAndLower(value: string): string {
  return value.trim().toLowerCase();
}

export function normalizeEmail(value: string): string {
  return trimAndLower(value);
}

export function normalizeName(value: string): string {
  return value.toLowerCase().trim().replace(/\s+/g, ' ');
}

export function maskEmail(value: string): string {
  const email = normalizeEmail(value);
  const atIndex = email.indexOf('@');
  if (atIndex <= 0) {
    return '***@***';
  }

  const local = email.slice(0, atIndex);
  const domain = email.slice(atIndex + 1);
  return `${local[0]}***@${domain}`;
}

export const firestoreDocumentIdSchema = z
  .string()
  .trim()
  .min(1)
  .max(150)
  .refine((value) => DOC_ID_RE.test(value), 'Invalid Firestore document id');

export const isoDateTimeStringSchema = z.string().datetime({ offset: true });

export const emailSchema = z
  .string()
  .trim()
  .max(254)
  .transform(trimAndLower)
  .pipe(z.string().email());

export const maskedEmailSchema = z
  .string()
  .trim()
  .min(5)
  .max(254)
  .refine((value) => MASKED_EMAIL_RE.test(value), 'Invalid masked email');

export const displayNameSchema = z
  .string()
  .trim()
  .min(1)
  .max(200)
  .refine((value) => !hasControlCharacters(value), 'Invalid display name');

export const phoneSchema = z
  .string()
  .trim()
  .regex(E164_PHONE_RE, 'Invalid phone number')
  .optional();

export const eventIdSchema = firestoreDocumentIdSchema;

export const uidSchema = z
  .string()
  .trim()
  .min(1)
  .max(128)
  .refine((value) => !hasControlCharacters(value), 'Invalid auth uid');

export const paginationParamsSchema = z.object({
  limit: z.number().int().min(1).max(100).default(25),
  cursor: firestoreDocumentIdSchema.optional(),
});

export const timestampValueSchema = z.custom<FirestoreTimestampLike>(isFirestoreTimestampLike, {
  message: 'Invalid Firestore timestamp',
});

export const timestampMetadataSchema = z.object({
  createdAt: timestampValueSchema,
  updatedAt: timestampValueSchema,
});

export const actorContextSchema = z.object({
  uid: uidSchema.nullable().optional(),
  email: emailSchema.nullable().optional(),
  role: z.enum(['guest', 'admin', 'system']),
  ip: z.string().trim().min(1).max(64).optional(),
  userAgent: z.string().trim().min(1).max(512).optional(),
});

export const idempotencyKeySchema = z
  .string()
  .trim()
  .min(1)
  .max(128)
  .regex(IDEMPOTENCY_KEY_RE, 'Invalid idempotency key');

export const rateLimitKeySchema = z
  .string()
  .trim()
  .min(1)
  .max(128)
  .regex(RATE_LIMIT_KEY_RE, 'Invalid rate limit key');

export const looseJsonObjectSchema = z.record(z.string(), z.unknown());

import { z } from 'zod';
import { displayNameSchema, emailSchema, eventIdSchema, firestoreDocumentIdSchema, timestampValueSchema, uidSchema } from '../shared/schema';

export const rsvpResponseSchema = z.enum(['yes', 'no', 'waitlist']);
export const rsvpSourceSchema = z.enum(['widget', 'admin', 'import', 'system']);

export const rsvpDocumentSchema = z.object({
  id: firestoreDocumentIdSchema,
  guestId: firestoreDocumentIdSchema,
  eventId: eventIdSchema,
  response: rsvpResponseSchema,
  submittedBy: uidSchema,
  submittedAt: timestampValueSchema,
  source: rsvpSourceSchema,
  notes: z.string().trim().max(1000).nullable(),
  version: z.number().int().min(1),
});

export const rsvpWriteSchema = rsvpDocumentSchema.omit({ id: true });

export const rsvpCommandStubSchema = z.object({
  guestId: firestoreDocumentIdSchema,
  fullName: displayNameSchema,
  email: emailSchema,
  response: rsvpResponseSchema,
});

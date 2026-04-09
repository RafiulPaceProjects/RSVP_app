import { rsvpDocumentSchema, rsvpWriteSchema } from './schema';

export const isRsvp = (value: unknown): boolean => rsvpDocumentSchema.safeParse(value).success;
export const isRsvpWrite = (value: unknown): boolean => rsvpWriteSchema.safeParse(value).success;

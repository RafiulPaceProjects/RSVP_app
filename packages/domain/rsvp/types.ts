import type { z } from 'zod';
import { rsvpDocumentSchema, rsvpResponseSchema, rsvpSourceSchema, rsvpWriteSchema } from './schema';

export type RsvpResponse = z.infer<typeof rsvpResponseSchema>;
export type RsvpSource = z.infer<typeof rsvpSourceSchema>;
export type RsvpDocument = z.infer<typeof rsvpDocumentSchema>;
export type RsvpWrite = z.infer<typeof rsvpWriteSchema>;

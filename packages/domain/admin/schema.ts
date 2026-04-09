import { z } from 'zod';
import { emailSchema, firestoreDocumentIdSchema, timestampValueSchema, uidSchema } from '../shared/schema';

export const adminRoleSchema = z.literal('admin');

export const adminUserSchema = z.object({
  uid: uidSchema,
  email: emailSchema,
  role: adminRoleSchema,
  isActive: z.boolean(),
  createdAt: timestampValueSchema,
  updatedAt: timestampValueSchema,
});

export const adminUserDocumentSchema = adminUserSchema.extend({
  uid: firestoreDocumentIdSchema,
});

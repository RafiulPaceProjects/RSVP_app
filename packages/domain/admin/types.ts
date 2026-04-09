import type { z } from 'zod';
import { adminUserDocumentSchema, adminUserSchema, adminRoleSchema } from './schema';

export type AdminRole = z.infer<typeof adminRoleSchema>;
export type AdminUser = z.infer<typeof adminUserSchema>;
export type AdminUserDocument = z.infer<typeof adminUserDocumentSchema>;

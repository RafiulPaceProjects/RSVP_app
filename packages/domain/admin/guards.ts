import { adminUserDocumentSchema, adminUserSchema } from './schema';

export const isAdminUser = (value: unknown): boolean => adminUserSchema.safeParse(value).success;
export const isAdminUserDocument = (value: unknown): boolean =>
  adminUserDocumentSchema.safeParse(value).success;

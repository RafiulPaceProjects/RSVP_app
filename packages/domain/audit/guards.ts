import { auditLogSchema } from './schema';

export const isAuditLog = (value: unknown): boolean => auditLogSchema.safeParse(value).success;

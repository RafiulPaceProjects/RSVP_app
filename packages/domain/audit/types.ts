import type { z } from 'zod';
import { auditActionSchema, auditEntityTypeSchema, auditLogSchema } from './schema';

export type AuditAction = z.infer<typeof auditActionSchema>;
export type AuditEntityType = z.infer<typeof auditEntityTypeSchema>;
export type AuditLog = z.infer<typeof auditLogSchema>;

import { z } from 'zod';
import { actorContextSchema, firestoreDocumentIdSchema, looseJsonObjectSchema, timestampValueSchema } from '../shared/schema';

export const auditActionSchema = z.enum([
  'create',
  'update',
  'delete',
  'approve',
  'deny',
  'sync',
  'import',
  'export',
  'login',
]);

export const auditEntityTypeSchema = z.enum([
  'guest',
  'rsvp',
  'review_case',
  'admin_user',
  'dashboard_metrics',
  'import_job',
  'email_delivery_log',
]);

export const auditLogSchema = z.object({
  id: firestoreDocumentIdSchema,
  actor: actorContextSchema,
  action: auditActionSchema,
  entityType: auditEntityTypeSchema,
  entityId: firestoreDocumentIdSchema,
  before: looseJsonObjectSchema.nullable(),
  after: looseJsonObjectSchema.nullable(),
  createdAt: timestampValueSchema,
});

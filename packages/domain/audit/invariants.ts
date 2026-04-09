import { invariantError } from '../shared/errors';
import type { AuditLog } from './types';

export function assertAuditLogHasActor(log: AuditLog): void {
  if (!log.actor) {
    throw invariantError('Audit log must include an actor context.', { auditLogId: log.id });
  }
}

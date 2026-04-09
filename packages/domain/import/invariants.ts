import { conflictError, validationError } from '../shared/errors';
import type { GuestImportBatch, GuestImportRow } from './types';

export function assertGuestImportRowHasRequiredColumns(row: GuestImportRow): void {
  if (!row.fullName.trim() || !row.email.trim()) {
    throw validationError('Import row must include a full name and email.');
  }
}

export function assertGuestImportBatchIsNonEmpty(batch: GuestImportBatch): void {
  if (batch.rows.length === 0) {
    throw conflictError('Import batch cannot be empty.');
  }
}

export function buildGuestImportDuplicateKey(row: GuestImportRow): string {
  return `${row.fullName.toLowerCase().trim()}::${row.email.toLowerCase().trim()}`;
}

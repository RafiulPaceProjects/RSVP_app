import type { ZodIssue } from 'zod';

export type DomainErrorCode =
  | 'validation_error'
  | 'authorization_error'
  | 'invariant_error'
  | 'not_found_error'
  | 'conflict_error';

export type DomainErrorDetails = Record<string, unknown>;

export class DomainError extends Error {
  readonly code: DomainErrorCode;
  readonly status: number;
  readonly details?: DomainErrorDetails;
  readonly issues?: ZodIssue[];

  constructor(
    code: DomainErrorCode,
    message: string,
    options?: {
      details?: DomainErrorDetails;
      issues?: ZodIssue[];
      status?: number;
    }
  ) {
    super(message);
    this.name = 'DomainError';
    this.code = code;
    this.status = options?.status ?? 400;
    this.details = options?.details;
    this.issues = options?.issues;
  }
}

export function validationError(message: string, issues?: ZodIssue[]): DomainError {
  return new DomainError('validation_error', message, { issues, status: 400 });
}

export function authorizationError(message: string, details?: DomainErrorDetails): DomainError {
  return new DomainError('authorization_error', message, { details, status: 403 });
}

export function invariantError(message: string, details?: DomainErrorDetails): DomainError {
  return new DomainError('invariant_error', message, { details, status: 409 });
}

export function notFoundError(message: string, details?: DomainErrorDetails): DomainError {
  return new DomainError('not_found_error', message, { details, status: 404 });
}

export function conflictError(message: string, details?: DomainErrorDetails): DomainError {
  return new DomainError('conflict_error', message, { details, status: 409 });
}

export function isDomainError(error: unknown): error is DomainError {
  return error instanceof DomainError;
}

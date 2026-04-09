import { emailSchema, normalizeEmail } from '../shared/schema';
import { reviewCaseDocumentSchema } from './schema';
import type { ReviewCaseDocument } from './types';

export function normalizeReviewCaseEmail(value: string | null | undefined): string | null {
  if (!value) {
    return null;
  }

  return emailSchema.parse(normalizeEmail(value));
}

export function toReviewCaseDocument(value: unknown): ReviewCaseDocument {
  return reviewCaseDocumentSchema.parse(value);
}

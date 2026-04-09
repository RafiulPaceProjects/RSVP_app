import { conflictError, invariantError } from '../shared/errors';
import type { ReviewCaseDocument } from './types';

export function assertReviewCaseDecidable(reviewCase: ReviewCaseDocument): void {
  if (reviewCase.status === 'approved' || reviewCase.status === 'denied') {
    throw conflictError('Review case has already been decided.', {
      reviewCaseId: reviewCase.id,
    });
  }
}

export function assertReviewCaseImmutableUnlessReopened(
  reviewCase: ReviewCaseDocument,
  reopened: boolean
): void {
  if ((reviewCase.status === 'approved' || reviewCase.status === 'denied') && !reopened) {
    throw conflictError('Review case is immutable unless it is reopened.', {
      reviewCaseId: reviewCase.id,
    });
  }
}

export function assertReviewCaseHasPayload(reviewCase: ReviewCaseDocument): void {
  if (!reviewCase.payload || typeof reviewCase.payload !== 'object') {
    throw invariantError('Review case payload must be an object.');
  }
}

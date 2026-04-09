import { reviewCaseDocumentSchema, reviewCaseSummarySchema, reviewCaseWriteSchema } from './schema';

export const isReviewCase = (value: unknown): boolean =>
  reviewCaseDocumentSchema.safeParse(value).success;
export const isReviewCaseWrite = (value: unknown): boolean =>
  reviewCaseWriteSchema.safeParse(value).success;
export const isReviewCaseSummary = (value: unknown): boolean =>
  reviewCaseSummarySchema.safeParse(value).success;

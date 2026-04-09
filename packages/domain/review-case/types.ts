import type { z } from 'zod';
import {
  reviewCaseDecisionSchema,
  reviewCaseDocumentSchema,
  reviewCaseStatusSchema,
  reviewCaseSummarySchema,
  reviewCaseTypeSchema,
  reviewCaseWriteSchema,
} from './schema';

export type ReviewCaseType = z.infer<typeof reviewCaseTypeSchema>;
export type ReviewCaseStatus = z.infer<typeof reviewCaseStatusSchema>;
export type ReviewCaseDecision = z.infer<typeof reviewCaseDecisionSchema>;
export type ReviewCaseDocument = z.infer<typeof reviewCaseDocumentSchema>;
export type ReviewCaseWrite = z.infer<typeof reviewCaseWriteSchema>;
export type ReviewCaseSummary = z.infer<typeof reviewCaseSummarySchema>;

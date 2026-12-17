import { z } from "zod";

// === GLOBAL HARD CONSTRAINTS (v2.1 Hardened) ===
export const MAX_PAGES_PER_PDF = 20;
export const MAX_CHARS_PER_PDF = 60_000;
export const MIN_CHARS_PER_TEXT_PAGE = 50;
export const MAX_REQUEST_JSON_BYTES = 250_000;
export const MAX_BATCH_FILES_MVP = 8;

// Evidence quote integrity thresholds (prevents trivial 1-word/4-char EXACT matches)
export const MIN_QUOTE_CHARS = 18;
export const MIN_QUOTE_WORDS = 4;

export const NOT_FOUND_COPY =
  "Chưa tìm thấy dẫn chứng trong tài liệu — BGK cần tự kiểm tra";

export const MANUAL_REVIEW_COPY =
  "Tài liệu có trang scan / ít ký tự — yêu cầu BGK tự kiểm tra trang gốc";

// === ZOD SCHEMAS ===

export const PageExtractionStatusSchema = z.enum([
  "TEXT_OK",
  "MANUAL_REVIEW_REQUIRED",
]);
export type PageExtractionStatus = z.infer<typeof PageExtractionStatusSchema>;

export const PageContentSchema = z.object({
  pageNumber: z.number().int().min(1).max(MAX_PAGES_PER_PDF),
  text: z.string(),
  charCount: z.number().int().min(0),
  extractionStatus: PageExtractionStatusSchema,
});
export type PageContent = z.infer<typeof PageContentSchema>;

export const RubricCriterionSchema = z.object({
  id: z.string().min(1).max(64),
  name: z.string().min(1).max(120),
  weight: z.number().int().min(1).max(100),
  description: z.string().max(600),
  anchor1: z.string().max(400),
  anchor3: z.string().max(400),
  anchor5: z.string().max(400),
});
export type RubricCriterion = z.infer<typeof RubricCriterionSchema>;

export const SubmissionRuleSetSchema = z.object({
  maxPages: z.number().int().min(1).max(MAX_PAGES_PER_PDF).optional(),
  requiredKeywordsOrSections: z.array(z.string().min(1).max(120)).max(15),
  requirePrototypeUrl: z.boolean(),
});
export type SubmissionRuleSet = z.infer<typeof SubmissionRuleSetSchema>;

export const RubricSpecSchema = z
  .object({
    id: z.string().min(1).max(64),
    competitionTitle: z.string().min(1).max(160),
    versionHash: z.string().max(128).optional().default(""),
    scaleMax: z.literal(5).default(5),
    criteria: z.array(RubricCriterionSchema).min(1).max(12),
    rules: SubmissionRuleSetSchema,
  })
  .refine(
    (data) => data.criteria.reduce((sum, c) => sum + c.weight, 0) === 100,
    { message: "Tổng trọng số các tiêu chí phải bằng đúng 100%." }
  )
  .refine(
    (data) => {
      const ids = data.criteria.map((c) => c.id);
      return new Set(ids).size === ids.length;
    },
    { message: "Mỗi tiêu chí phải có mã id duy nhất." }
  );
export type RubricSpec = z.infer<typeof RubricSpecSchema>;

export const PreflightCheckItemSchema = z.object({
  code: z.enum([
    "PAGE_LIMIT",
    "TEXT_EXTRACTABILITY",
    "PAYLOAD_BOUNDS",
    "URL_SYNTAX_CLIENT",
    "REQUIRED_SECTIONS",
  ]),
  status: z.enum(["pass", "warn", "fail"]),
  message: z.string(),
  detail: z.string().optional(),
});
export type PreflightCheckItem = z.infer<typeof PreflightCheckItemSchema>;

export const QuoteVerificationStatusSchema = z.enum([
  "EXACT",
  "AMBIGUOUS",
  "UNVERIFIED",
]);
export type QuoteVerificationStatus = z.infer<
  typeof QuoteVerificationStatusSchema
>;

// Neutral distinction between observed factual claims vs. future goals/plans
export const ClaimTypeSchema = z.enum(["FACTUAL_CLAIM", "GOAL_OR_PLAN"]);
export type ClaimType = z.infer<typeof ClaimTypeSchema>;

// Tri-state human judge decision per extracted quote
export const JudgeEvidenceDecisionSchema = z.enum([
  "PENDING",
  "CONFIRMED",
  "REJECTED",
]);
export type JudgeEvidenceDecision = z.infer<typeof JudgeEvidenceDecisionSchema>;

export const EvidenceItemSchema = z.object({
  id: z.string().min(1),
  criterionId: z.string().min(1),
  pageNumber: z.number().int().min(1),
  quote: z.string().min(1),
  verification: QuoteVerificationStatusSchema,
  claimType: ClaimTypeSchema.optional().default("FACTUAL_CLAIM"),
  pageCorrected: z.boolean().optional(),
  duplicatePages: z.boolean().optional(),
  matchedPages: z.array(z.number().int().min(1)).optional(),
  judgeDecision: JudgeEvidenceDecisionSchema.optional().default("PENDING"),
  judgeConfirmedRelevant: z.boolean(),
});
export type EvidenceItem = z.infer<typeof EvidenceItemSchema>;

export const CriterionEvidenceStatusSchema = z.enum([
  "EVIDENCE_FOUND",
  "NOT_FOUND",
  "MANUAL_REVIEW_REQUIRED",
]);
export type CriterionEvidenceStatus = z.infer<
  typeof CriterionEvidenceStatusSchema
>;

export const NeutralCriterionEvidenceSchema = z.object({
  criterionId: z.string().min(1),
  status: CriterionEvidenceStatusSchema,
  evidences: z.array(EvidenceItemSchema),
});
export type NeutralCriterionEvidence = z.infer<
  typeof NeutralCriterionEvidenceSchema
>;

export const AdvisoryFlagSchema = z.object({
  pageNumber: z.number().int().min(1),
  pattern: z.string(),
  excerpt: z.string(),
  note: z.string(),
});
export type AdvisoryFlag = z.infer<typeof AdvisoryFlagSchema>;

export const TokenUsageMetricsSchema = z.object({
  provider: z.enum(["groq", "gemini", "demo-snapshot"]),
  modelName: z.string(),
  inputTokens: z.number().int().min(0),
  outputTokens: z.number().int().min(0),
  estimatedCostUsd: z.number().min(0),
  latencyMs: z.number().min(0),
  failoverFrom: z.string().optional(),
});
export type TokenUsageMetrics = z.infer<typeof TokenUsageMetricsSchema>;

export const EvidenceMapResultSchema = z.object({
  submissionCode: z.string().min(1).max(64),
  rubricVersionHash: z.string().min(1),
  contentHash: z.string().min(1),
  preflight: z.array(PreflightCheckItemSchema),
  advisoryFlags: z.array(AdvisoryFlagSchema),
  hasScannedPages: z.boolean(),
  criteriaMap: z.array(NeutralCriterionEvidenceSchema),
  usage: TokenUsageMetricsSchema,
});
export type EvidenceMapResult = z.infer<typeof EvidenceMapResultSchema>;

export const StudentCriterionGapSchema = z.object({
  criterionId: z.string().min(1),
  verifiedQuotes: z.array(
    z.object({
      pageNumber: z.number().int().min(1),
      quote: z.string().min(1),
      verification: z.enum(["EXACT", "AMBIGUOUS"]),
      claimType: ClaimTypeSchema.optional().default("FACTUAL_CLAIM"),
    })
  ),
  missingElements: z.array(z.string()),
  selfCheckPrompt: z.string(),
});
export type StudentCriterionGap = z.infer<typeof StudentCriterionGapSchema>;

export const StudentSparringResultSchema = z.object({
  rubricVersionHash: z.string().min(1),
  contentHash: z.string().min(1),
  preflight: z.array(PreflightCheckItemSchema),
  hasScannedPages: z.boolean(),
  criterionGaps: z.array(StudentCriterionGapSchema),
  mockJudgeQuestions: z.array(
    z.object({
      criterionId: z.string().min(1),
      question: z.string(),
      whyJudgeAsks: z.string(),
    })
  ),
  usage: TokenUsageMetricsSchema,
});
export type StudentSparringResult = z.infer<typeof StudentSparringResultSchema>;

export const JudgeEvaluationInputSchema = z.object({
  submissionCode: z.string().min(1).max(64),
  judgeAlias: z.string().min(1).max(64),
  scores: z.record(z.string(), z.number().min(1).max(5)),
  weightedTotal: z.number().min(0).max(100),
  quickNotes: z.array(z.string()).min(1).max(10),
  confirmedEvidences: z.array(EvidenceItemSchema).max(30),
});
export type JudgeEvaluationInput = z.infer<typeof JudgeEvaluationInputSchema>;

export const FeedbackCardSchema = z.object({
  submissionCode: z.string().min(1),
  competitionTitle: z.string().min(1),
  weightedTotal: z.number().min(0).max(100),
  strengths: z.array(
    z.object({
      point: z.string(),
      evidenceId: z.string().optional(),
      citationPage: z.number().int().min(1).optional(),
      citationQuote: z.string().optional(),
    })
  ),
  improvementAreas: z.array(
    z.object({
      criterionName: z.string(),
      point: z.string(),
    })
  ),
  nextStepAdvice: z.string(),
  approvedByJudge: z.boolean(),
  approvedAt: z.string().optional(),
  usage: TokenUsageMetricsSchema,
});
export type FeedbackCard = z.infer<typeof FeedbackCardSchema>;

// === IMPORT / EXPORT JUDGE SESSION SCHEMA (Zod-validated!) ===
export const ExportedJudgeSessionSchema = z.object({
  schemaVersion: z.literal(1).default(1),
  exportedAt: z.string(),
  rubricTitle: z.string().min(1),
  rubricVersionHash: z.string().optional().default(""),
  judgeAlias: z.string().min(1).max(64),
  evaluations: z.array(
    z.object({
      code: z.string().min(1).max(64),
      fileName: z.string().optional().default(""),
      totalPages: z.number().int().min(1).optional().default(1),
      scores: z.record(z.string(), z.number().min(1).max(5)),
      quickNotes: z.string().optional().default(""),
      reviewDurationSec: z.number().nullable().optional(),
      feedbackApproved: z.boolean().optional().default(false),
      feedbackCard: FeedbackCardSchema.nullable().optional(),
      evidenceMap: EvidenceMapResultSchema.nullable().optional(),
    })
  ),
});
export type ExportedJudgeSession = z.infer<typeof ExportedJudgeSessionSchema>;

// === API REQUEST SCHEMAS ===

export const EvidenceMapRequestSchema = z.object({
  submissionCode: z.string().min(1).max(64),
  rubric: RubricSpecSchema,
  pages: z.array(PageContentSchema).min(1).max(MAX_PAGES_PER_PDF),
  mode: z.enum(["live", "snapshot"]).optional().default("live"),
});

export const StudentSparringRequestSchema = z.object({
  rubric: RubricSpecSchema,
  pages: z.array(PageContentSchema).min(1).max(MAX_PAGES_PER_PDF),
  mode: z.enum(["live", "snapshot"]).optional().default("live"),
});

export const FeedbackRequestSchema = z.object({
  rubric: RubricSpecSchema,
  evaluation: JudgeEvaluationInputSchema,
  pages: z.array(PageContentSchema).min(1).max(MAX_PAGES_PER_PDF).optional(),
  mode: z.enum(["live", "snapshot"]).optional().default("live"),
});

import type { EvidenceItem, PageContent, RubricCriterion } from "@/lib/schemas";
import { verifyQuoteInPages } from "@/lib/verification/quote-verifier";

/**
 * Strictly filters evidences allowed into Feedback Card synthesis (Invariant #6):
 * - criterionId must belong to active rubric
 * - verification MUST be EXACT
 * - judgeConfirmedRelevant MUST be true
 * - quote must be non-empty
 * - if original pages are supplied, server re-verifies quote against pages!
 */
export function sanitizeConfirmedEvidencesForFeedback(
  evidences: EvidenceItem[],
  criteria: RubricCriterion[],
  pages?: PageContent[]
): EvidenceItem[] {
  const validCriterionIds = new Set(criteria.map((c) => c.id));

  return evidences.filter((item) => {
    if (!validCriterionIds.has(item.criterionId)) return false;
    if (item.verification !== "EXACT") return false;
    if (item.judgeDecision === "REJECTED") return false;
    if (!item.judgeConfirmedRelevant) return false;
    if (!item.quote || item.quote.trim().length < 4) return false;

    if (pages && pages.length > 0) {
      const recheck = verifyQuoteInPages(item.quote, item.pageNumber, pages);
      if (recheck.verification !== "EXACT") return false;
    }

    return true;
  });
}

export function validateFeedbackGate(
  criteria: RubricCriterion[],
  scores: Record<string, number>,
  quickNotes: string[]
): { ok: true } | { ok: false; error: string } {
  for (const c of criteria) {
    const val = scores[c.id];
    if (typeof val !== "number" || Number.isNaN(val) || val < 1 || val > 5) {
      return {
        ok: false,
        error: `Thiếu hoặc sai thang điểm (1–5) ở tiêu chí "${c.name}". BGK phải tự chấm đủ trước khi tạo Feedback Card.`,
      };
    }
  }

  const nonEmptyNotes = quickNotes.map((n) => n.trim()).filter(Boolean);
  if (nonEmptyNotes.length === 0) {
    return {
      ok: false,
      error: "Cần ít nhất 1 ghi chú ngắn do BGK tự nhập để đảm bảo phản hồi phản ánh đúng nhận định của BGK.",
    };
  }

  return { ok: true };
}

export function computeWeightedTotal(
  criteria: RubricCriterion[],
  scores: Record<string, number>
): number {
  const raw = criteria.reduce((sum, c) => {
    const s = scores[c.id] ?? 0;
    return sum + (s / 5) * c.weight;
  }, 0);
  return Math.round(raw * 10) / 10;
}

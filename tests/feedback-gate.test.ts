import { describe, it, expect } from "vitest";
import {
  sanitizeConfirmedEvidencesForFeedback,
  validateFeedbackGate,
  computeWeightedTotal,
} from "@/lib/verification/feedback-gate";
import type { EvidenceItem, RubricCriterion } from "@/lib/schemas";

const criteria: RubricCriterion[] = [
  { id: "feasibility", name: "Tính thực tế", weight: 50, description: "", anchor1: "", anchor3: "", anchor5: "" },
  { id: "insight", name: "Insight", weight: 50, description: "", anchor1: "", anchor3: "", anchor5: "" },
];

describe("feedback-gate (Human-in-the-Loop & Evidence Integrity)", () => {
  it("strips UNVERIFIED, AMBIGUOUS, unconfirmed, and invalid-criterionId quotes", () => {
    const items: EvidenceItem[] = [
      { id: "1", criterionId: "feasibility", pageNumber: 1, quote: "Hợp lệ và đã được BGK duyệt kỹ", verification: "EXACT", claimType: "FACTUAL_CLAIM", judgeDecision: "CONFIRMED", judgeConfirmedRelevant: true },
      { id: "2", criterionId: "feasibility", pageNumber: 1, quote: "Chưa được BGK tick xác nhận liên quan", verification: "EXACT", claimType: "FACTUAL_CLAIM", judgeDecision: "PENDING", judgeConfirmedRelevant: false },
      { id: "3", criterionId: "insight", pageNumber: 1, quote: "Bịa hoàn toàn không có trong bài nộp", verification: "UNVERIFIED", claimType: "FACTUAL_CLAIM", judgeDecision: "CONFIRMED", judgeConfirmedRelevant: true },
      { id: "4", criterionId: "insight", pageNumber: 1, quote: "Trùng nhiều trang không rõ vị trí chính", verification: "AMBIGUOUS", claimType: "FACTUAL_CLAIM", judgeDecision: "CONFIRMED", judgeConfirmedRelevant: true },
      { id: "5", criterionId: "fake_id", pageNumber: 1, quote: "Sai tiêu chí không thuộc rubric hiện tại", verification: "EXACT", claimType: "FACTUAL_CLAIM", judgeDecision: "CONFIRMED", judgeConfirmedRelevant: true },
      { id: "6", criterionId: "insight", pageNumber: 1, quote: "   ", verification: "EXACT", claimType: "FACTUAL_CLAIM", judgeDecision: "CONFIRMED", judgeConfirmedRelevant: true },
      { id: "7", criterionId: "insight", pageNumber: 1, quote: "Đã bị BGK bác bỏ không liên quan", verification: "EXACT", claimType: "FACTUAL_CLAIM", judgeDecision: "REJECTED", judgeConfirmedRelevant: true },
    ];
    const clean = sanitizeConfirmedEvidencesForFeedback(items, criteria);
    expect(clean).toHaveLength(1);
    expect(clean[0].id).toBe("1");
  });

  it("blocks feedback synthesis when scores are incomplete or quickNotes are empty", () => {
    const missingScore = validateFeedbackGate(criteria, { feasibility: 4 }, ["Ghi chú tốt"]);
    expect(missingScore.ok).toBe(false);

    const emptyNotes = validateFeedbackGate(criteria, { feasibility: 4, insight: 5 }, ["   "]);
    expect(emptyNotes.ok).toBe(false);

    const valid = validateFeedbackGate(criteria, { feasibility: 4, insight: 5 }, ["Cần bổ sung đo thời gian thật"]);
    expect(valid.ok).toBe(true);
    expect(computeWeightedTotal(criteria, { feasibility: 4, insight: 5 })).toBe(90);
  });
});

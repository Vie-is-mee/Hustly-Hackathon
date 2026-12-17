"use client";

import React from "react";
import { CheckSquare, Loader2, Sparkles } from "lucide-react";
import type { RubricSpec } from "@/lib/schemas";
import {
  computeWeightedTotal,
  validateFeedbackGate,
} from "@/lib/verification/feedback-gate";

interface JudgeScoringPadProps {
  rubric: RubricSpec;
  judgeAlias: string;
  onJudgeAliasChange: (val: string) => void;
  scores: Record<string, number>;
  onScoreChange: (criterionId: string, score: number) => void;
  quickNotesText: string;
  onQuickNotesChange: (text: string) => void;
  confirmedCount: number;
  isStaleRubric?: boolean;
  generating: boolean;
  onGenerateFeedback: () => void;
  hasExistingFeedback: boolean;
  onOpenFeedbackModal: () => void;
}

export function JudgeScoringPad({
  rubric,
  judgeAlias,
  onJudgeAliasChange,
  scores,
  onScoreChange,
  quickNotesText,
  onQuickNotesChange,
  confirmedCount,
  isStaleRubric = false,
  generating,
  onGenerateFeedback,
  hasExistingFeedback,
  onOpenFeedbackModal,
}: JudgeScoringPadProps) {
  const notesArray = quickNotesText
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  const gate = validateFeedbackGate(rubric.criteria, scores, notesArray);
  const total = computeWeightedTotal(rubric.criteria, scores);
  const scoredCount = rubric.criteria.filter(
    (c) => typeof scores[c.id] === "number" && scores[c.id] >= 1
  ).length;

  return (
    <div className="h-card p-5">
      <div
        className="flex flex-wrap items-center justify-between gap-3 border-b pb-4"
        style={{ borderColor: "var(--h-border)" }}
      >
        <div>
          <h3 className="font-display text-sm font-bold text-[var(--h-ink)]">
            Bảng Chấm Điểm Độc Lập của BGK
          </h3>
          <p className="mt-0.5 text-[11px] text-[var(--h-ink-muted)]">
            100% do con người quyết định · Quy đổi tự động ra thang 100
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <input
            type="text"
            value={judgeAlias}
            onChange={(e) => onJudgeAliasChange(e.target.value)}
            placeholder="Tên / Mã BGK"
            aria-label="Tên hoặc mã Ban Giám Khảo"
            className="h-input w-28 px-3 py-1.5 text-xs font-medium"
          />
          <div className="h-panel px-3.5 py-1.5 text-right">
            <div className="text-[10px] font-medium text-[var(--h-ink-muted)]">
              Tổng quy đổi
            </div>
            <div className="font-display font-num text-sm font-extrabold text-[var(--h-ink)]">
              {scoredCount === rubric.criteria.length
                ? `${total} / 100`
                : `${scoredCount}/${rubric.criteria.length} mục`}
            </div>
          </div>
        </div>
      </div>

      <div className="mt-3.5 space-y-2.5">
        {rubric.criteria.map((c) => {
          const val = scores[c.id];
          return (
            <div key={c.id} className="h-panel p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-semibold text-[var(--h-ink)]">
                  {c.name}{" "}
                  <span className="font-num font-normal text-[var(--h-ink-muted)]">
                    ({c.weight}%)
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      data-active={val === n ? "true" : "false"}
                      onClick={() => onScoreChange(c.id, n)}
                      className="h-score-btn"
                      aria-label={`Chấm ${c.name} ${n} trên 5`}
                      aria-pressed={val === n}
                      title={
                        n === 1
                          ? `1 — Yếu: ${c.anchor1}`
                          : n === 3
                            ? `3 — Đạt: ${c.anchor3}`
                            : n === 5
                              ? `5 — Xuất sắc: ${c.anchor5}`
                              : `Mức ${n}`
                      }
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
              <div className="mt-2 grid grid-cols-1 gap-1.5 text-[10.5px] text-[var(--h-ink-muted)] sm:grid-cols-3">
                <div className="truncate" title={c.anchor1}>
                  <strong className="text-[var(--h-ink-2)]">1:</strong>{" "}
                  {c.anchor1}
                </div>
                <div className="truncate" title={c.anchor3}>
                  <strong className="text-[var(--h-ink-2)]">3:</strong>{" "}
                  {c.anchor3}
                </div>
                <div className="truncate" title={c.anchor5}>
                  <strong className="text-[var(--h-ink-2)]">5:</strong>{" "}
                  {c.anchor5}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Judge Quick Notes */}
      <div className="mt-4">
        <label className="block text-xs font-semibold text-[var(--h-ink)]">
          Ghi chú ngắn của BGK (bắt buộc ít nhất 1 ý — mỗi dòng 1 ý)
        </label>
        <textarea
          rows={3}
          value={quickNotesText}
          onChange={(e) => onQuickNotesChange(e.target.value)}
          placeholder="VD:&#10;- Góc nhìn 2 vai sinh viên & BTC rất rõ, số liệu khảo sát thuyết phục&#10;- Cần kiểm chứng thêm mức phí B2B thực tế với agency trước Demo Day"
          className="h-input mt-2 p-3 text-xs leading-relaxed"
        />
        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--h-ink-muted)]">
          <span>
            Trích dẫn EXACT đã xác nhận đưa vào Feedback:{" "}
            <strong className="font-num text-[var(--h-green-text)]">
              {confirmedCount}
            </strong>
          </span>
          {!gate.ok && (
            <span className="font-medium text-[var(--h-amber-text)]">
              {gate.error}
            </span>
          )}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          disabled={!gate.ok || isStaleRubric || generating}
          onClick={onGenerateFeedback}
          className="h-btn h-btn-coral px-5 py-2.5 text-xs"
        >
          {generating ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Sparkles className="h-3.5 w-3.5" />
          )}
          <span>
            {hasExistingFeedback
              ? "Tạo lại nháp Feedback Card"
              : "Soạn nháp Feedback Card từ ghi chú BGK"}
          </span>
        </button>

        {hasExistingFeedback && (
          <button
            type="button"
            onClick={onOpenFeedbackModal}
            className="h-btn h-btn-ghost px-4 py-2.5 text-xs"
          >
            <CheckSquare className="h-3.5 w-3.5 text-[var(--h-green-text)]" />
            <span>Mở &amp; Duyệt Feedback Card</span>
          </button>
        )}
      </div>
    </div>
  );
}

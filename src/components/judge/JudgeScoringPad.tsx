"use client";

import React, { useId } from "react";
import { AlertTriangle, CheckSquare, Loader2, Sparkles } from "lucide-react";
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
  hasEvidenceMap?: boolean;
  isStaleRubric?: boolean;
  onScrollToReindex?: () => void;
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
  hasEvidenceMap = false,
  isStaleRubric = false,
  onScrollToReindex,
  generating,
  onGenerateFeedback,
  hasExistingFeedback,
  onOpenFeedbackModal,
}: JudgeScoringPadProps) {
  const aliasId = useId();
  const notesId = useId();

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
    <section aria-labelledby="scoring-summary-heading" className="h-card p-5">
      <div
        className="flex flex-wrap items-center justify-between gap-3 border-b pb-4"
        style={{ borderColor: "var(--h-border)" }}
      >
        <div>
          <h2
            id="scoring-summary-heading"
            className="font-display text-sm font-bold text-[var(--h-ink)]"
          >
            {hasEvidenceMap
              ? "Tổng hợp điểm & Soạn Feedback Card"
              : "Bảng Chấm Điểm Độc Lập của BGK"}
          </h2>
          <p className="mt-0.5 text-xs text-[var(--h-ink-muted)]">
            {hasEvidenceMap
              ? "Bạn có thể chấm 1–5 ngay trong từng thẻ dẫn chứng phía trên hoặc rà soát lại tại đây."
              : "100% do con người quyết định · Quy đổi tự động ra thang 100."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div>
            <label htmlFor={aliasId} className="sr-only">
              Tên hoặc mã Ban Giám Khảo
            </label>
            <input
              id={aliasId}
              type="text"
              value={judgeAlias}
              onChange={(e) => onJudgeAliasChange(e.target.value)}
              placeholder="Tên / Mã BGK"
              className="h-input w-40 px-3 py-1.5 text-xs font-medium sm:w-44"
            />
          </div>
          <div className="h-panel-flat px-3.5 py-1.5 text-right">
            <div className="text-[11px] font-medium text-[var(--h-ink-muted)]">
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

      {/* When Evidence Map is loaded, show compact overview pills; otherwise show full 1-5 scoring rows */}
      {hasEvidenceMap ? (
        <div className="mt-3.5 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {rubric.criteria.map((c) => {
            const val = scores[c.id];
            return (
              <a
                key={c.id}
                href={`#crit-heading-${c.id}`}
                className="h-panel-flat flex min-h-[38px] items-center justify-between gap-2 px-3 py-2 text-xs transition-opacity hover:opacity-85"
              >
                <span className="truncate font-medium text-[var(--h-ink)]">
                  {c.name}{" "}
                  <span className="font-num text-[var(--h-ink-muted)]">
                    ({c.weight}%)
                  </span>
                </span>
                <span
                  className="font-num shrink-0 font-bold"
                  style={{
                    color:
                      typeof val === "number"
                        ? "var(--h-coral-text)"
                        : "var(--h-ink-subtle)",
                  }}
                >
                  {typeof val === "number" ? `${val}/5` : "—"}
                </span>
              </a>
            );
          })}
        </div>
      ) : (
        <div className="mt-3.5 space-y-2.5">
          {rubric.criteria.map((c) => {
            const val = scores[c.id];
            return (
              <div key={c.id} className="h-panel-flat p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-[var(--h-ink)]">
                    {c.name}{" "}
                    <span className="font-num font-normal text-[var(--h-ink-muted)]">
                      ({c.weight}%)
                    </span>
                  </div>
                  <div
                    role="radiogroup"
                    aria-label={`Chấm ${c.name} từ 1 đến 5`}
                    className="flex items-center gap-1"
                  >
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        role="radio"
                        aria-checked={val === n}
                        data-active={val === n ? "true" : "false"}
                        onClick={() => onScoreChange(c.id, n)}
                        className="h-score-btn"
                        aria-label={`${n} trên 5`}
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
                <div className="mt-2 grid grid-cols-1 gap-1.5 text-xs text-[var(--h-ink-muted)] sm:grid-cols-3">
                  <div className="line-clamp-2">
                    <strong className="text-[var(--h-ink-2)]">1:</strong>{" "}
                    {c.anchor1}
                  </div>
                  <div className="line-clamp-2">
                    <strong className="text-[var(--h-ink-2)]">3:</strong>{" "}
                    {c.anchor3}
                  </div>
                  <div className="line-clamp-2">
                    <strong className="text-[var(--h-ink-2)]">5:</strong>{" "}
                    {c.anchor5}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Judge Quick Notes */}
      <div className="mt-4">
        <label
          htmlFor={notesId}
          className="block text-xs font-semibold text-[var(--h-ink)]"
        >
          Ghi chú ngắn của BGK (bắt buộc ít nhất 1 ý — mỗi dòng 1 ý)
        </label>
        <textarea
          id={notesId}
          rows={3}
          value={quickNotesText}
          onChange={(e) => onQuickNotesChange(e.target.value)}
          placeholder="VD:&#10;- Góc nhìn 2 vai sinh viên & BTC rất rõ, số liệu khảo sát thuyết phục&#10;- Cần kiểm chứng thêm mức phí B2B thực tế trước Demo Day"
          className="h-input mt-2 p-3 text-xs leading-relaxed"
        />
        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--h-ink-muted)]">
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

      {isStaleRubric && (
        <div
          role="status"
          className="h-alert h-alert-red mt-3 flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
        >
          <span className="flex items-center gap-1.5 font-medium">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Rubric vừa thay đổi — hãy lập chỉ mục lại trước khi tạo Feedback
            Card.
          </span>
          {onScrollToReindex && (
            <button
              type="button"
              onClick={onScrollToReindex}
              className="font-bold underline"
            >
              Lên mục lập lại
            </button>
          )}
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          disabled={!gate.ok || isStaleRubric || generating}
          onClick={onGenerateFeedback}
          className="h-btn h-btn-coral px-5 py-2.5 text-xs"
        >
          {generating ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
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
            <CheckSquare
              className="h-3.5 w-3.5 text-[var(--h-green-text)]"
              aria-hidden="true"
            />
            <span>Mở &amp; Duyệt Feedback Card</span>
          </button>
        )}
      </div>
    </section>
  );
}

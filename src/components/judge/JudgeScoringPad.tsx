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
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div>
          <h3 className="font-display text-sm font-bold text-[#0D2438]">
            Bảng Chấm Điểm Độc Lập của BGK
          </h3>
          <p className="text-[11px] text-slate-500">
            100% do con người quyết định · Quy đổi tự động ra thang 100
          </p>
        </div>
        <div className="flex items-center gap-3">
          <input
            type="text"
            value={judgeAlias}
            onChange={(e) => onJudgeAliasChange(e.target.value)}
            placeholder="Tên / Mã BGK"
            className="w-28 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 focus:border-[#0D2438] focus:outline-none"
          />
          <div className="rounded-lg bg-[#0D2438] px-3 py-1 text-right text-white">
            <div className="text-[10px] text-slate-300">Tổng quy đổi</div>
            <div className="font-display text-sm font-extrabold">
              {scoredCount === rubric.criteria.length ? `${total} / 100` : `${scoredCount}/${rubric.criteria.length} mục`}
            </div>
          </div>
        </div>
      </div>

      <div className="mt-3 space-y-2.5">
        {rubric.criteria.map((c) => {
          const val = scores[c.id];
          return (
            <div
              key={c.id}
              className="rounded-lg border border-slate-100 bg-slate-50/70 p-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-semibold text-slate-800">
                  {c.name}{" "}
                  <span className="font-normal text-slate-500">({c.weight}%)</span>
                </div>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => onScoreChange(c.id, n)}
                      className={`h-7 w-7 rounded-md text-xs font-bold transition ${
                        val === n
                          ? "bg-[#F25C3B] text-white shadow-xs"
                          : "border border-slate-200 bg-white text-slate-600 hover:border-slate-400"
                      }`}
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
              <div className="mt-1 grid grid-cols-3 gap-2 text-[10px] text-slate-500">
                <div className="truncate" title={c.anchor1}>
                  <strong className="text-slate-600">1:</strong> {c.anchor1}
                </div>
                <div className="truncate" title={c.anchor3}>
                  <strong className="text-slate-600">3:</strong> {c.anchor3}
                </div>
                <div className="truncate" title={c.anchor5}>
                  <strong className="text-slate-600">5:</strong> {c.anchor5}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Judge Quick Notes */}
      <div className="mt-3">
        <label className="block text-xs font-semibold text-slate-700">
          Ghi chú ngắn của BGK (bắt buộc ít nhất 1 ý — mỗi dòng 1 ý)
        </label>
        <textarea
          rows={3}
          value={quickNotesText}
          onChange={(e) => onQuickNotesChange(e.target.value)}
          placeholder="VD:&#10;- Góc nhìn 2 vai sinh viên & BTC rất rõ, số liệu khảo sát thuyết phục&#10;- Cần kiểm chứng thêm mức phí B2B thực tế với agency trước Demo Day"
          className="mt-1.5 w-full rounded-lg border border-slate-200 p-2.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#0D2438] focus:outline-none"
        />
        <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500">
          <span>
            Trích dẫn EXACT đã được BGK xác nhận đưa vào Feedback:{" "}
            <strong className="text-emerald-700">{confirmedCount}</strong>
          </span>
          {!gate.ok && <span className="text-amber-700">{gate.error}</span>}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={!gate.ok || isStaleRubric || generating}
          onClick={onGenerateFeedback}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#F25C3B] px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#d94828] disabled:cursor-not-allowed disabled:opacity-45"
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
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <CheckSquare className="h-3.5 w-3.5 text-emerald-600" />
            <span>Mở & Duyệt Feedback Card</span>
          </button>
        )}
      </div>
    </div>
  );
}

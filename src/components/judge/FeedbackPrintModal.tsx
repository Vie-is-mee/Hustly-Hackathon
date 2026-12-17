"use client";

import React, { useState } from "react";
import { Check, Copy, Lock, Printer, X } from "lucide-react";
import type { FeedbackCard } from "@/lib/schemas";

interface FeedbackPrintModalProps {
  card: FeedbackCard;
  judgeAlias: string;
  onUpdateCard: (updated: FeedbackCard) => void;
  onClose: () => void;
}

export function FeedbackPrintModal({
  card,
  judgeAlias,
  onUpdateCard,
  onClose,
}: FeedbackPrintModalProps) {
  const [copied, setCopied] = useState(false);

  const handleToggleApprove = () => {
    const nextApproved = !card.approvedByJudge;
    onUpdateCard({
      ...card,
      approvedByJudge: nextApproved,
      approvedAt: nextApproved ? new Date().toISOString() : undefined,
    });
  };

  const toMarkdown = () => {
    const lines = [
      `# Feedback Card — ${card.submissionCode}`,
      `**Cuộc thi:** ${card.competitionTitle}`,
      `**Điểm quy đổi từ BGK (${judgeAlias}):** ${card.weightedTotal}/100`,
      `**Trạng thái:** Đã được BGK duyệt (${card.approvedAt ?? ""})`,
      "",
      "## Điểm mạnh nổi bật",
      ...card.strengths.map(
        (s) =>
          `- ${s.point}${
            s.citationQuote
              ? ` *(Trang ${s.citationPage}: "${s.citationQuote}")*`
              : ""
          }`
      ),
      "",
      "## Điểm cần cải thiện",
      ...card.improvementAreas.map(
        (a) => `- **${a.criterionName}:** ${a.point}`
      ),
      "",
      "## Gợi ý hành động tiếp theo",
      card.nextStepAdvice,
      "",
      "---",
      "*Được tổng hợp từ nhận định chính thức của Ban Giám Khảo qua Hustly Rubric Loop.*",
    ];
    return lines.join("\n");
  };

  const handleCopy = async () => {
    if (!card.approvedByJudge) return;
    await navigator.clipboard.writeText(toMarkdown());
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handlePrint = () => {
    if (!card.approvedByJudge) return;
    window.print();
  };

  return (
    <div
      className="print-backdrop fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm"
      style={{ backgroundColor: "var(--h-backdrop)" }}
      role="dialog"
      aria-modal="true"
      aria-label={`Kiểm duyệt Feedback Card ${card.submissionCode}`}
    >
      <div
        className="print-only-sheet h-modal flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-[24px] border shadow-2xl"
        style={{
          backgroundColor: "var(--h-surface)",
          borderColor: "var(--h-border-strong)",
        }}
      >
        {/* Modal Header (hidden in print) */}
        <div
          className="no-print flex items-center justify-between gap-3 border-b px-6 py-4"
          style={{
            borderColor: "var(--h-border)",
            backgroundColor: "var(--h-surface-2)",
          }}
        >
          <div>
            <h2 className="font-display text-sm font-bold text-[var(--h-ink)]">
              Kiểm duyệt &amp; Xuất Feedback Card — {card.submissionCode}
            </h2>
            <p className="mt-0.5 text-[11px] text-[var(--h-ink-muted)]">
              BGK có thể sửa trực tiếp câu chữ. Bắt buộc bấm Duyệt (Approve)
              trước khi In PDF hoặc sao chép.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-btn-icon h-8 w-8 shrink-0"
            aria-label="Đóng"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Printable A4 Feedback Sheet (always crisp white paper on screen & in print!) */}
        <div
          className="flex-1 overflow-y-auto p-5 sm:p-6"
          style={{ backgroundColor: "var(--h-pdf-stage)" }}
        >
          <div className="rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-lg">
            <div className="flex items-start justify-between gap-4 border-b-2 border-slate-900 pb-4">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-widest text-rose-600">
                  hustly space · Judge Feedback Card
                </div>
                <h3 className="font-display mt-1 text-xl font-extrabold text-slate-900">
                  {card.submissionCode}
                </h3>
                <p className="text-xs text-slate-600">{card.competitionTitle}</p>
              </div>
              <div className="rounded-2xl bg-slate-900 px-4 py-2.5 text-right text-white">
                <div className="text-[10px] uppercase tracking-wider text-slate-300">
                  Điểm BGK ({judgeAlias})
                </div>
                <div className="font-display font-num text-xl font-extrabold">
                  {card.weightedTotal}
                  <span className="text-xs font-normal text-slate-300">
                    /100
                  </span>
                </div>
              </div>
            </div>

            {/* Strengths */}
            <div className="mt-5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                1. Điểm mạnh nổi bật
              </h4>
              <div className="mt-2.5 space-y-2.5">
                {card.strengths.map((s, idx) => (
                  <div
                    key={idx}
                    className="rounded-2xl border border-emerald-200/80 bg-emerald-50/45 p-3.5 text-xs"
                  >
                    <textarea
                      rows={Math.max(1, Math.ceil(s.point.length / 82))}
                      value={s.point}
                      onChange={(e) => {
                        const next = [...card.strengths];
                        next[idx] = { ...s, point: e.target.value };
                        onUpdateCard({
                          ...card,
                          strengths: next,
                          approvedByJudge: false,
                        });
                      }}
                      className="w-full resize-none bg-transparent font-medium text-slate-800 focus:outline-none"
                    />
                    {s.citationQuote && (
                      <p className="mt-1.5 rounded-xl bg-white/90 px-3 py-2 text-[11px] italic text-slate-600 ring-1 ring-emerald-200/70">
                        Dẫn chứng Trang {s.citationPage}: “{s.citationQuote}”
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Improvement Areas */}
            <div className="mt-5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-rose-700">
                2. Điểm cần cải thiện theo Rubric
              </h4>
              <div className="mt-2.5 space-y-2">
                {card.improvementAreas.map((a, idx) => (
                  <div
                    key={idx}
                    className="rounded-2xl border border-rose-200/70 bg-rose-50/35 p-3.5 text-xs"
                  >
                    <div className="font-bold text-slate-900">
                      {a.criterionName}
                    </div>
                    <textarea
                      rows={2}
                      value={a.point}
                      onChange={(e) => {
                        const next = [...card.improvementAreas];
                        next[idx] = { ...a, point: e.target.value };
                        onUpdateCard({
                          ...card,
                          improvementAreas: next,
                          approvedByJudge: false,
                        });
                      }}
                      className="mt-1 w-full resize-none bg-transparent text-slate-700 focus:outline-none"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Next Step Advice */}
            <div className="mt-5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900">
                3. Lời khuyên hành động cho vòng / cuộc thi tới
              </h4>
              <textarea
                rows={3}
                value={card.nextStepAdvice}
                onChange={(e) =>
                  onUpdateCard({
                    ...card,
                    nextStepAdvice: e.target.value,
                    approvedByJudge: false,
                  })
                }
                className="mt-2.5 w-full rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs leading-relaxed text-slate-800 focus:border-slate-900 focus:bg-white focus:outline-none"
              />
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 text-[10px] text-slate-500">
              <span>
                Phản hồi chính thức do {judgeAlias} phê duyệt · Hustly Rubric
                Loop
              </span>
              <span>
                {card.approvedByJudge
                  ? `Đã duyệt lúc ${new Date(card.approvedAt || Date.now()).toLocaleString("vi-VN")}`
                  : "Bản nháp — chưa phê duyệt"}
              </span>
            </div>
          </div>
        </div>

        {/* Mandatory Human Approval & Export Bar */}
        <div
          className="no-print flex flex-wrap items-center justify-between gap-3 border-t px-6 py-4"
          style={{
            borderColor: "var(--h-border)",
            backgroundColor: "var(--h-surface-2)",
          }}
        >
          <label className="flex cursor-pointer items-center gap-2.5 text-xs font-semibold text-[var(--h-ink)]">
            <input
              type="checkbox"
              checked={card.approvedByJudge}
              onChange={handleToggleApprove}
              className="h-4 w-4 rounded accent-emerald-500"
            />
            <span>BGK xác nhận đã đọc và duyệt nội dung này (Approve)</span>
          </label>

          <div className="ml-auto flex items-center gap-2">
            <button
              type="button"
              disabled={!card.approvedByJudge}
              onClick={handleCopy}
              className="h-btn h-btn-ghost px-3.5 py-2 text-xs"
            >
              {!card.approvedByJudge ? (
                <Lock className="h-3.5 w-3.5" />
              ) : copied ? (
                <Check className="h-3.5 w-3.5 text-[var(--h-green-text)]" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>{copied ? "Đã copy Markdown" : "Copy Markdown"}</span>
            </button>

            <button
              type="button"
              disabled={!card.approvedByJudge}
              onClick={handlePrint}
              className="h-btn h-btn-white px-4 py-2 text-xs"
            >
              {card.approvedByJudge ? (
                <Printer className="h-3.5 w-3.5" />
              ) : (
                <Lock className="h-3.5 w-3.5" />
              )}
              <span>In / Lưu PDF Feedback</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

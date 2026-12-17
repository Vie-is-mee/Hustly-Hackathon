"use client";

import React, { useId, useState } from "react";
import { Check, Copy, Lock, Pencil, Printer, X } from "lucide-react";
import type { FeedbackCard, RubricSpec } from "@/lib/schemas";
import { Modal } from "@/components/ui/Modal";

interface FeedbackPrintModalProps {
  card: FeedbackCard;
  judgeAlias: string;
  rubric?: RubricSpec;
  scores?: Record<string, number>;
  onUpdateCard: (updated: FeedbackCard) => void;
  onClose: () => void;
}

export function FeedbackPrintModal({
  card,
  judgeAlias,
  rubric,
  scores,
  onUpdateCard,
  onClose,
}: FeedbackPrintModalProps) {
  const titleId = useId();
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);
  const [editedSinceApprove, setEditedSinceApprove] = useState(false);

  const handleToggleApprove = () => {
    const nextApproved = !card.approvedByJudge;
    if (nextApproved) setEditedSinceApprove(false);
    onUpdateCard({
      ...card,
      approvedByJudge: nextApproved,
      approvedAt: nextApproved ? new Date().toISOString() : undefined,
    });
  };

  const markEdited = (next: FeedbackCard) => {
    if (card.approvedByJudge) setEditedSinceApprove(true);
    onUpdateCard({ ...next, approvedByJudge: false, approvedAt: undefined });
  };

  const toMarkdown = () => {
    const scoreLines =
      rubric && scores
        ? [
            "",
            "## Bảng điểm theo tiêu chí",
            ...rubric.criteria.map(
              (c) => `- **${c.name} (${c.weight}%):** ${scores[c.id] ?? "—"}/5`
            ),
          ]
        : [];
    const lines = [
      `# Feedback Card — ${card.submissionCode}`,
      `**Cuộc thi:** ${card.competitionTitle}`,
      `**Điểm quy đổi từ BGK (${judgeAlias}):** ${card.weightedTotal}/100`,
      `**Trạng thái:** Đã được BGK duyệt (${card.approvedAt ?? ""})`,
      ...scoreLines,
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
    setCopyError(null);
    try {
      await navigator.clipboard.writeText(toMarkdown());
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopyError("Trình duyệt chặn quyền sao chép tự động — hãy dùng In / Lưu PDF.");
    }
  };

  const handlePrint = () => {
    if (!card.approvedByJudge) return;
    window.print();
  };

  const lockHint = "Tích ô xác nhận duyệt bên trái để mở khóa";

  return (
    <Modal
      onClose={onClose}
      labelledBy={titleId}
      backdropClassName="print-backdrop"
      panelClassName="print-only-sheet max-w-3xl"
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
          <h2
            id={titleId}
            className="font-display text-sm font-bold text-[var(--h-ink)]"
          >
            Kiểm duyệt &amp; Xuất Feedback Card — {card.submissionCode}
          </h2>
          <p className="mt-0.5 text-xs text-[var(--h-ink-muted)]">
            Bấm trực tiếp vào từng ô để chỉnh sửa câu chữ. Bắt buộc tích Duyệt
            (Approve) trước khi sao chép hoặc in PDF.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="h-btn-icon h-9 w-9 shrink-0"
          aria-label="Đóng cửa sổ Feedback Card"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Printable A4 Feedback Sheet (always crisp white paper on screen & print) */}
      <div
        className="print-scroll-reset flex-1 overflow-y-auto p-5 sm:p-6"
        style={{ backgroundColor: "var(--h-pdf-stage)" }}
      >
        <div className="relative rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-lg">
          {!card.approvedByJudge && (
            <div className="mb-4 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-center text-xs font-bold text-amber-900">
              BẢN NHÁP NỘI BỘ — Chưa được BGK phê duyệt
            </div>
          )}

          <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-slate-900 pb-4">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-widest text-rose-700">
                hustly space · Judge Feedback Card
              </div>
              <h3 className="font-display mt-1 text-xl font-extrabold text-slate-900">
                {card.submissionCode}
              </h3>
              <p className="text-xs text-slate-700">{card.competitionTitle}</p>
            </div>
            <div className="rounded-2xl border-2 border-slate-900 bg-slate-900 px-4 py-2.5 text-right text-white">
              <div className="text-[10px] uppercase tracking-wider text-slate-200">
                Điểm BGK ({judgeAlias})
              </div>
              <div className="font-display font-num text-xl font-extrabold">
                {card.weightedTotal}
                <span className="text-xs font-normal text-slate-200">/100</span>
              </div>
            </div>
          </div>

          {/* All-criteria score breakdown so zero criteria vanish */}
          {rubric && scores && (
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {rubric.criteria.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                >
                  <span className="truncate font-medium text-slate-800">
                    {c.name}{" "}
                    <span className="font-num text-slate-600">({c.weight}%)</span>
                  </span>
                  <span className="font-num shrink-0 font-bold text-slate-900">
                    {scores[c.id] ?? "—"}/5
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Strengths */}
          <div className="mt-5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-900">
              1. Điểm mạnh nổi bật
            </h4>
            <div className="mt-2.5 space-y-2.5">
              {card.strengths.map((s, idx) => (
                <div
                  key={idx}
                  className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-3.5 text-xs"
                >
                  <div className="no-print flex items-start gap-2">
                    <Pencil
                      className="mt-1 h-3.5 w-3.5 shrink-0 text-emerald-700"
                      aria-hidden="true"
                    />
                    <textarea
                      rows={Math.max(2, Math.ceil(s.point.length / 78))}
                      value={s.point}
                      aria-label={`Điểm mạnh ${idx + 1}`}
                      onChange={(e) => {
                        const next = [...card.strengths];
                        next[idx] = { ...s, point: e.target.value };
                        markEdited({ ...card, strengths: next });
                      }}
                      className="min-h-[40px] w-full resize-y rounded-lg border border-dashed border-emerald-300/80 bg-white/80 px-2.5 py-1.5 font-medium leading-relaxed text-slate-900 focus:border-solid focus:border-emerald-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/25"
                    />
                  </div>
                  <p className="hidden whitespace-pre-wrap font-medium leading-relaxed text-slate-900 print:block">
                    {s.point}
                  </p>
                  {s.citationQuote && (
                    <p className="mt-2 rounded-xl bg-white px-3 py-2 text-xs italic text-slate-700 ring-1 ring-emerald-200">
                      Dẫn chứng Trang {s.citationPage}: “{s.citationQuote}”
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Improvement Areas */}
          <div className="mt-5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-rose-800">
              2. Điểm cần cải thiện theo Rubric
            </h4>
            <div className="mt-2.5 space-y-2">
              {card.improvementAreas.map((a, idx) => (
                <div
                  key={idx}
                  className="rounded-2xl border border-rose-200 bg-rose-50/40 p-3.5 text-xs"
                >
                  <div className="font-bold text-slate-900">
                    {a.criterionName}
                  </div>
                  <div className="no-print mt-1.5 flex items-start gap-2">
                    <Pencil
                      className="mt-1 h-3.5 w-3.5 shrink-0 text-rose-700"
                      aria-hidden="true"
                    />
                    <textarea
                      rows={Math.max(2, Math.ceil(a.point.length / 78))}
                      value={a.point}
                      aria-label={`Điểm cần cải thiện — ${a.criterionName}`}
                      onChange={(e) => {
                        const next = [...card.improvementAreas];
                        next[idx] = { ...a, point: e.target.value };
                        markEdited({ ...card, improvementAreas: next });
                      }}
                      className="min-h-[40px] w-full resize-y rounded-lg border border-dashed border-rose-300/80 bg-white/80 px-2.5 py-1.5 leading-relaxed text-slate-800 focus:border-solid focus:border-rose-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-600/25"
                    />
                  </div>
                  <p className="mt-1 hidden whitespace-pre-wrap leading-relaxed text-slate-800 print:block">
                    {a.point}
                  </p>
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
              rows={Math.max(3, Math.ceil(card.nextStepAdvice.length / 86))}
              value={card.nextStepAdvice}
              aria-label="Lời khuyên hành động tiếp theo"
              onChange={(e) =>
                markEdited({ ...card, nextStepAdvice: e.target.value })
              }
              className="no-print mt-2.5 min-h-[60px] w-full resize-y rounded-2xl border border-slate-300 bg-slate-50 p-3 text-xs leading-relaxed text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/20"
            />
            <p className="mt-2 hidden whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed text-slate-900 print:block">
              {card.nextStepAdvice}
            </p>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 text-xs text-slate-600">
            <span>
              {card.approvedByJudge
                ? `Phản hồi chính thức do ${judgeAlias} phê duyệt · Hustly Rubric Loop`
                : "BẢN NHÁP NỘI BỘ — Chưa có giá trị chính thức"}
            </span>
            <span>
              {card.approvedByJudge
                ? `Đã duyệt lúc ${new Date(card.approvedAt || Date.now()).toLocaleString("vi-VN")}`
                : "Chưa phê duyệt"}
            </span>
          </div>
        </div>
      </div>

      {/* Mandatory Human Approval & Export Bar */}
      <div
        className="no-print space-y-2 border-t px-6 py-4"
        style={{
          borderColor: "var(--h-border)",
          backgroundColor: "var(--h-surface-2)",
        }}
      >
        {(editedSinceApprove || copyError) && (
          <div
            role="status"
            className="text-xs font-medium text-[var(--h-amber-text)]"
          >
            {copyError ??
              "Bạn vừa chỉnh sửa nội dung — vui lòng tích duyệt lại trước khi xuất."}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 md:flex-nowrap">
          <label className="flex min-h-[36px] cursor-pointer items-center gap-2 text-xs font-semibold text-[var(--h-ink)]">
            <input
              type="checkbox"
              checked={card.approvedByJudge}
              onChange={handleToggleApprove}
              className="h-4 w-4 shrink-0 rounded accent-[var(--h-green-solid)]"
            />
            <span>BGK xác nhận đã duyệt nội dung này (Approve)</span>
          </label>

          <div className="ml-auto flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!card.approvedByJudge}
              title={card.approvedByJudge ? "Sao chép dạng Markdown" : lockHint}
              onClick={handleCopy}
              className="h-btn h-btn-ghost px-3.5 py-2 text-xs"
            >
              {!card.approvedByJudge ? (
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              ) : copied ? (
                <Check
                  className="h-3.5 w-3.5 text-[var(--h-green-text)]"
                  aria-hidden="true"
                />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{copied ? "Đã sao chép" : "Sao chép Markdown"}</span>
            </button>

            <button
              type="button"
              disabled={!card.approvedByJudge}
              title={card.approvedByJudge ? "Mở hộp thoại in hoặc lưu PDF A4" : lockHint}
              onClick={handlePrint}
              className="h-btn h-btn-white px-4 py-2 text-xs"
            >
              {card.approvedByJudge ? (
                <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>In / Lưu PDF Feedback</span>
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}

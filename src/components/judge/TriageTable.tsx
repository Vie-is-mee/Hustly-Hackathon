"use client";

import React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileWarning,
  ShieldAlert,
} from "lucide-react";
import type { JudgeSubmissionState } from "@/components/WorkspaceProvider";
import type { RubricSpec } from "@/lib/schemas";
import { computeWeightedTotal } from "@/lib/verification/feedback-gate";

interface TriageTableProps {
  submissions: JudgeSubmissionState[];
  activeCode: string | null;
  rubric: RubricSpec;
  onSelect: (code: string) => void;
}

export function TriageTable({
  submissions,
  activeCode,
  rubric,
  onSelect,
}: TriageTableProps) {
  if (submissions.length === 0) return null;

  return (
    <div className="no-print h-card overflow-hidden">
      <div
        className="flex flex-wrap items-center justify-between gap-2 border-b px-5 py-3"
        style={{
          borderColor: "var(--h-border)",
          backgroundColor: "var(--h-surface-2)",
        }}
      >
        <span className="font-display text-xs font-bold text-[var(--h-ink)]">
          Bảng lọc hợp lệ &amp; Tiến độ chấm ({submissions.length} đội ẩn danh)
        </span>
        <span className="text-[11px] text-[var(--h-ink-muted)]">
          Bấm từng dòng để mở Evidence Map &amp; PDF gốc
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead
            className="border-b text-[11px] text-[var(--h-ink-muted)]"
            style={{ borderColor: "var(--h-border)" }}
          >
            <tr>
              <th className="px-5 py-2.5 font-semibold">Mã đội</th>
              <th className="px-3 py-2.5 font-semibold">Trang PDF</th>
              <th className="px-3 py-2.5 font-semibold">
                Kỹ thuật / Cảnh báo
              </th>
              <th className="px-3 py-2.5 font-semibold">Trạng thái Evidence</th>
              <th className="px-3 py-2.5 font-semibold">Điểm BGK</th>
              <th className="px-5 py-2.5 font-semibold">Feedback</th>
            </tr>
          </thead>
          <tbody>
            {submissions.map((sub) => {
              const selected = sub.code === activeCode;
              const pageFail =
                rubric.rules.maxPages && sub.totalPages > rubric.rules.maxPages;
              const hasScan = sub.pages.some(
                (p) => p.extractionStatus === "MANUAL_REVIEW_REQUIRED"
              );
              const advCount = sub.evidenceMap?.advisoryFlags.length ?? 0;
              const allScored = rubric.criteria.every(
                (c) =>
                  typeof sub.scores[c.id] === "number" &&
                  sub.scores[c.id] >= 1 &&
                  sub.scores[c.id] <= 5
              );
              const totalScore = allScored
                ? computeWeightedTotal(rubric.criteria, sub.scores)
                : null;

              return (
                <tr
                  key={sub.code}
                  onClick={() => onSelect(sub.code)}
                  className="cursor-pointer border-b transition-colors last:border-b-0"
                  style={{
                    borderColor: "var(--h-border-soft)",
                    backgroundColor: selected
                      ? "var(--h-row-active)"
                      : "transparent",
                  }}
                  onMouseEnter={(e) => {
                    if (!selected)
                      e.currentTarget.style.backgroundColor =
                        "var(--h-row-hover)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = selected
                      ? "var(--h-row-active)"
                      : "transparent";
                  }}
                >
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="h-2 w-2 shrink-0 rounded-full transition-transform"
                        style={{
                          backgroundColor: selected
                            ? "var(--h-coral)"
                            : "var(--h-border-strong)",
                          transform: selected ? "scale(1.15)" : "scale(1)",
                        }}
                      />
                      <div>
                        <div className="font-display font-bold text-[var(--h-ink)]">
                          {sub.code}
                        </div>
                        {sub.scenarioTag && (
                          <div className="text-[11px] text-[var(--h-ink-muted)]">
                            {sub.scenarioTag}
                          </div>
                        )}
                      </div>
                    </div>
                  </td>

                  <td className="px-3 py-3">
                    <span
                      className={`h-pill font-num ${pageFail ? "h-pill-red" : ""}`}
                    >
                      {sub.totalPages}
                      {rubric.rules.maxPages ? `/${rubric.rules.maxPages}` : ""}{" "}
                      trang
                    </span>
                  </td>

                  <td className="px-3 py-3">
                    <div className="flex flex-wrap gap-1.5">
                      {pageFail && (
                        <span className="h-pill h-pill-red text-[10.5px]">
                          <FileWarning className="h-3 w-3" /> Vượt trang
                        </span>
                      )}
                      {hasScan && (
                        <span className="h-pill h-pill-amber text-[10.5px]">
                          <AlertTriangle className="h-3 w-3" /> MANUAL_REVIEW
                        </span>
                      )}
                      {advCount > 0 && (
                        <span className="h-pill h-pill-amber text-[10.5px]">
                          <ShieldAlert className="h-3 w-3" /> Cảnh báo tham khảo (
                          {advCount})
                        </span>
                      )}
                      {!pageFail && !hasScan && advCount === 0 && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--h-green-text)]">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Hợp lệ
                        </span>
                      )}
                    </div>
                  </td>

                  <td className="px-3 py-3">
                    {sub.evidenceMap ? (
                      <span
                        className={`h-pill font-num text-[10.5px] ${
                          sub.evidenceMap.usage.provider === "demo-snapshot"
                            ? ""
                            : "h-pill-green"
                        }`}
                      >
                        {sub.evidenceMap.usage.provider === "demo-snapshot"
                          ? "Demo Snapshot"
                          : `Live AI (${sub.evidenceMap.usage.latencyMs}ms)`}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] text-[var(--h-ink-subtle)]">
                        <Clock className="h-3 w-3" /> Chưa lập chỉ mục
                      </span>
                    )}
                  </td>

                  <td className="font-display font-num px-3 py-3 font-bold text-[var(--h-ink)]">
                    {totalScore !== null ? `${totalScore}/100` : "—"}
                  </td>

                  <td className="px-5 py-3">
                    {sub.feedbackCard?.approvedByJudge ? (
                      <span className="h-pill h-pill-green text-[10.5px]">
                        <CheckCircle2 className="h-3 w-3" /> Đã duyệt
                      </span>
                    ) : sub.feedbackCard ? (
                      <span className="h-pill h-pill-amber text-[10.5px]">
                        Chờ BGK duyệt
                      </span>
                    ) : (
                      <span className="text-[11px] text-[var(--h-ink-subtle)]">
                        Chưa tạo
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

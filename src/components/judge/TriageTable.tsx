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
    <div className="no-print overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
      <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/80 px-4 py-2">
        <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
          Bảng lọc hợp lệ & Tiến độ chấm ({submissions.length} đội ẩn danh)
        </span>
        <span className="text-[11px] text-slate-500">
          Bấm từng dòng để mở Evidence Map & PDF gốc
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-100 bg-white text-[11px] text-slate-500">
            <tr>
              <th className="px-4 py-2 font-semibold">Mã đội</th>
              <th className="px-3 py-2 font-semibold">Trang PDF</th>
              <th className="px-3 py-2 font-semibold">Kỹ thuật / Cảnh báo</th>
              <th className="px-3 py-2 font-semibold">Trạng thái Evidence</th>
              <th className="px-3 py-2 font-semibold">Điểm BGK</th>
              <th className="px-3 py-2 font-semibold">Feedback</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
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
                  className={`cursor-pointer transition ${
                    selected
                      ? "bg-orange-50/70"
                      : "hover:bg-slate-50"
                  }`}
                >
                  <td className="px-4 py-2.5">
                    <div className="flex items-center gap-2">
                      <span
                        className={`h-2 w-2 rounded-full ${
                          selected ? "bg-[#F25C3B]" : "bg-slate-300"
                        }`}
                      />
                      <div>
                        <div className="font-bold text-[#0D2438]">{sub.code}</div>
                        {sub.scenarioTag && (
                          <div className="text-[10px] text-slate-500">
                            {sub.scenarioTag}
                          </div>
                        )}
                      </div>
                    </div>
                  </td>

                  <td className="px-3 py-2.5">
                    <span
                      className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-semibold ${
                        pageFail
                          ? "bg-rose-100 text-rose-700"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {sub.totalPages}
                      {rubric.rules.maxPages ? `/${rubric.rules.maxPages}` : ""} trang
                    </span>
                  </td>

                  <td className="px-3 py-2.5">
                    <div className="flex flex-wrap gap-1">
                      {pageFail && (
                        <span className="inline-flex items-center gap-1 rounded bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700 border border-rose-200">
                          <FileWarning className="h-3 w-3" /> Vượt trang
                        </span>
                      )}
                      {hasScan && (
                        <span className="inline-flex items-center gap-1 rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 border border-amber-200">
                          <AlertTriangle className="h-3 w-3" /> MANUAL_REVIEW
                        </span>
                      )}
                      {advCount > 0 && (
                        <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900 border border-amber-300">
                          <ShieldAlert className="h-3 w-3" /> Cảnh báo tham khảo ({advCount})
                        </span>
                      )}
                      {!pageFail && !hasScan && advCount === 0 && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                          <CheckCircle2 className="h-3 w-3" /> Hợp lệ
                        </span>
                      )}
                    </div>
                  </td>

                  <td className="px-3 py-2.5">
                    {sub.evidenceMap ? (
                      <span
                        className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                          sub.evidenceMap.usage.provider === "demo-snapshot"
                            ? "bg-slate-100 text-slate-700"
                            : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                        }`}
                      >
                        {sub.evidenceMap.usage.provider === "demo-snapshot"
                          ? "Demo Snapshot"
                          : `Live AI (${sub.evidenceMap.usage.latencyMs}ms)`}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                        <Clock className="h-3 w-3" /> Chưa lập chỉ mục
                      </span>
                    )}
                  </td>

                  <td className="px-3 py-2.5 font-bold text-[#0D2438]">
                    {totalScore !== null ? `${totalScore}/100` : "—"}
                  </td>

                  <td className="px-3 py-2.5">
                    {sub.feedbackCard?.approvedByJudge ? (
                      <span className="inline-flex items-center gap-1 rounded bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                        <CheckCircle2 className="h-3 w-3" /> Đã duyệt
                      </span>
                    ) : sub.feedbackCard ? (
                      <span className="rounded bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                        Chờ BGK duyệt
                      </span>
                    ) : (
                      <span className="text-[11px] text-slate-400">Chưa tạo</span>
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

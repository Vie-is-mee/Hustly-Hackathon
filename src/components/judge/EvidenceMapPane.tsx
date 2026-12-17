"use client";

import React from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Crosshair,
  Info,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  X,
} from "lucide-react";
import {
  MANUAL_REVIEW_COPY,
  NOT_FOUND_COPY,
  type EvidenceItem,
  type EvidenceMapResult,
  type JudgeEvidenceDecision,
  type RubricSpec,
} from "@/lib/schemas";

interface EvidenceMapPaneProps {
  rubric: RubricSpec;
  evidenceMap: EvidenceMapResult;
  isStaleRubric: boolean;
  onReindex: () => void;
  onJumpToPage: (
    pageNumber: number,
    criterionName: string,
    quote: string
  ) => void;
  onSetEvidenceDecision: (
    criterionId: string,
    evidenceId: string,
    decision: JudgeEvidenceDecision
  ) => void;
}

export function EvidenceMapPane({
  rubric,
  evidenceMap,
  isStaleRubric,
  onReindex,
  onJumpToPage,
  onSetEvidenceDecision,
}: EvidenceMapPaneProps) {
  return (
    <div className="space-y-3">
      {/* Stale Rubric Invalidation Banner (P0 Fix #3) */}
      {isStaleRubric && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-900">
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <div>
              <div className="font-bold">
                Dữ liệu dẫn chứng đã cũ — Rubric vừa được thay đổi!
              </div>
              <div className="text-[11px] opacity-90">
                Evidence Map này được lập theo phiên bản Rubric trước. Hãy lập chỉ mục lại để đảm bảo tính so sánh công bằng giữa các đội.
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onReindex}
            className="inline-flex items-center gap-1 rounded-lg bg-rose-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-800"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Lập chỉ mục lại</span>
          </button>
        </div>
      )}

      {/* Neutrality & Measured Usage Banner */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[11px]">
        <div className="flex items-center gap-1.5 font-semibold text-[#0D2438]">
          <Sparkles className="h-3.5 w-3.5 text-[#F25C3B]" />
          <span>AI chỉ trích dẫn chứng nguyên văn · Tuyệt đối không đề xuất điểm</span>
        </div>
        <div className="flex items-center gap-2 text-slate-600">
          {evidenceMap.usage.provider === "demo-snapshot" ? (
            <span className="rounded bg-slate-200 px-1.5 py-0.5 font-bold text-slate-700">
              Demo Snapshot · SHA-256 Verified
            </span>
          ) : (
            <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-semibold text-emerald-800">
              Live · {evidenceMap.usage.modelName}
              {evidenceMap.usage.failoverFrom ? " (failover)" : ""} ·{" "}
              {evidenceMap.usage.inputTokens + evidenceMap.usage.outputTokens} tok ·{" "}
              {evidenceMap.usage.latencyMs}ms · $
              {evidenceMap.usage.estimatedCostUsd.toFixed(5)}
            </span>
          )}
        </div>
      </div>

      {/* Deterministic Preflight Alerts */}
      {evidenceMap.preflight.some((c) => c.status !== "pass") && (
        <div className="space-y-1.5">
          {evidenceMap.preflight
            .filter((c) => c.status !== "pass")
            .map((check) => (
              <div
                key={check.code}
                className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-xs ${
                  check.status === "fail"
                    ? "border-rose-200 bg-rose-50 text-rose-800"
                    : "border-amber-200 bg-amber-50 text-amber-900"
                }`}
              >
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <div>
                  <div className="font-semibold">{check.message}</div>
                  {check.detail && (
                    <div className="mt-0.5 text-[11px] opacity-90">{check.detail}</div>
                  )}
                </div>
              </div>
            ))}
        </div>
      )}

      {/* Advisory Prompt-Injection Flags */}
      {evidenceMap.advisoryFlags.length > 0 && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
          <div className="flex items-center gap-1.5 font-bold">
            <ShieldAlert className="h-4 w-4 text-amber-700" />
            <span>
              Cảnh báo tham khảo ({evidenceMap.advisoryFlags.length} cụm từ nghi can thiệp AI)
            </span>
          </div>
          <p className="mt-1 text-[11px] text-amber-900">
            {evidenceMap.advisoryFlags[0].note}
          </p>
          <div className="mt-2 space-y-1">
            {evidenceMap.advisoryFlags.map((f, idx) => (
              <button
                key={`${f.pattern}-${idx}`}
                type="button"
                onClick={() =>
                  onJumpToPage(f.pageNumber, "Cảnh báo tham khảo", f.excerpt)
                }
                className="flex w-full items-center justify-between rounded border border-amber-200 bg-white/80 px-2.5 py-1.5 text-left text-[11px] hover:bg-white"
              >
                <span className="truncate font-mono text-amber-950">
                  Trang {f.pageNumber}: “…{f.excerpt}…”
                </span>
                <span className="ml-2 shrink-0 font-semibold text-amber-800">
                  Định vị →
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Criteria Evidence List */}
      <div className={`space-y-2.5 ${isStaleRubric ? "opacity-60" : ""}`}>
        {rubric.criteria.map((criterion) => {
          const entry = evidenceMap.criteriaMap.find(
            (e) => e.criterionId === criterion.id
          );
          const status = entry?.status ?? "NOT_FOUND";
          const evidences: EvidenceItem[] = entry?.evidences ?? [];

          return (
            <div
              key={criterion.id}
              className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="rounded bg-[#0D2438] px-2 py-0.5 text-[11px] font-bold text-white">
                    {criterion.weight}%
                  </span>
                  <h3 className="font-display text-sm font-bold text-[#0D2438]">
                    {criterion.name}
                  </h3>
                </div>

                {status === "EVIDENCE_FOUND" && (
                  <span className="text-[11px] font-semibold text-emerald-700">
                    {evidences.length} trích dẫn xác minh
                  </span>
                )}
              </div>
              <p className="mt-1 text-[11px] text-slate-500">
                {criterion.description}
              </p>

              {status === "MANUAL_REVIEW_REQUIRED" && (
                <div className="mt-2.5 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50/80 px-3 py-2 text-xs text-amber-900">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{MANUAL_REVIEW_COPY}</span>
                </div>
              )}

              {status === "NOT_FOUND" && (
                <div className="mt-2.5 flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                  <span>{NOT_FOUND_COPY}</span>
                </div>
              )}

              {evidences.length > 0 && (
                <div className="mt-2.5 space-y-2">
                  {evidences.map((ev) => {
                    const isExact = ev.verification === "EXACT";
                    const decision =
                      ev.judgeDecision ??
                      (ev.judgeConfirmedRelevant ? "CONFIRMED" : "PENDING");
                    const isConfirmed = decision === "CONFIRMED";
                    const isRejected = decision === "REJECTED";
                    const isGoal = ev.claimType === "GOAL_OR_PLAN";

                    return (
                      <div
                        key={ev.id}
                        className={`rounded-lg border p-2.5 text-xs transition ${
                          isConfirmed
                            ? "border-emerald-300 bg-emerald-50/50"
                            : isRejected
                              ? "border-slate-200 bg-slate-100/80 opacity-60"
                              : "border-slate-200 bg-slate-50/60"
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                isExact
                                  ? "bg-emerald-100 text-emerald-800"
                                  : "bg-amber-100 text-amber-800"
                              }`}
                            >
                              {isExact ? (
                                <>
                                  <CheckCircle2 className="h-3 w-3" /> EXACT
                                  {ev.pageCorrected ? " · Tự sửa trang" : ""}
                                </>
                              ) : (
                                <>
                                  <AlertTriangle className="h-3 w-3" /> AMBIGUOUS
                                </>
                              )}
                            </span>

                            {/* Multi-page duplicate warning */}
                            {ev.duplicatePages && ev.matchedPages && (
                              <span
                                className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900"
                                title="Câu này xuất hiện lặp lại ở nhiều trang trong tài liệu"
                              >
                                Lặp trang {ev.matchedPages.join(", ")}
                              </span>
                            )}

                            {/* Neutral claim type distinction: Fact vs Goal/Plan */}
                            <span
                              className={`rounded px-1.5 py-0.5 text-[10px] font-semibold border ${
                                isGoal
                                  ? "border-indigo-200 bg-indigo-50 text-indigo-800"
                                  : "border-slate-200 bg-white text-slate-600"
                              }`}
                              title={
                                isGoal
                                  ? "Câu chứa từ khóa chỉ mục tiêu/dự kiến/kế hoạch — không mặc định là kết quả đã đạt được"
                                  : "Câu trình bày dữ kiện/hiện trạng/kết quả (BGK tự xác minh độ tin cậy)"
                              }
                            >
                              {isGoal ? "Mục tiêu / Dự kiến" : "Dữ kiện / Hiện trạng"}
                            </span>

                            <button
                              type="button"
                              onClick={() =>
                                onJumpToPage(ev.pageNumber, criterion.name, ev.quote)
                              }
                              className="inline-flex items-center gap-1 rounded border border-orange-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-[#F25C3B] hover:bg-orange-50"
                            >
                              <Crosshair className="h-3 w-3" />
                              <span>Định vị (Trang {ev.pageNumber})</span>
                            </button>
                          </div>

                          {/* Tri-state Judge Decision: Confirm / Reject */}
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={!isExact}
                              onClick={() =>
                                onSetEvidenceDecision(
                                  criterion.id,
                                  ev.id,
                                  isConfirmed ? "PENDING" : "CONFIRMED"
                                )
                              }
                              className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-bold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                                isConfirmed
                                  ? "bg-emerald-600 text-white"
                                  : "border border-slate-300 bg-white text-slate-600 hover:border-emerald-500 hover:text-emerald-700"
                              }`}
                              title={
                                isExact
                                  ? "Xác nhận liên quan (được phép trích vào Feedback Card)"
                                  : "Chỉ trích dẫn EXACT mới được đưa vào Feedback Card"
                              }
                            >
                              <Check className="h-3 w-3" /> Xác nhận
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onSetEvidenceDecision(
                                  criterion.id,
                                  ev.id,
                                  isRejected ? "PENDING" : "REJECTED"
                                )
                              }
                              className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-bold transition ${
                                isRejected
                                  ? "bg-rose-600 text-white"
                                  : "border border-slate-300 bg-white text-slate-500 hover:border-rose-400 hover:text-rose-700"
                              }`}
                              title="Bác bỏ trích dẫn không liên quan (loại khỏi Feedback Card)"
                            >
                              <X className="h-3 w-3" /> Bác bỏ
                            </button>
                          </div>
                        </div>

                        <p
                          className={`mt-1.5 leading-relaxed ${
                            isRejected ? "text-slate-500 line-through" : "text-slate-800"
                          }`}
                        >
                          “{ev.quote}”
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

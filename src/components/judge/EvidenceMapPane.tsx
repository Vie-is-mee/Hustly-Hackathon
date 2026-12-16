"use client";

import React from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Info,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import {
  MANUAL_REVIEW_COPY,
  NOT_FOUND_COPY,
  type EvidenceItem,
  type EvidenceMapResult,
  type RubricSpec,
} from "@/lib/schemas";

interface EvidenceMapPaneProps {
  rubric: RubricSpec;
  evidenceMap: EvidenceMapResult;
  onJumpToPage: (
    pageNumber: number,
    criterionName: string,
    quote: string
  ) => void;
  onToggleConfirmEvidence: (criterionId: string, evidenceId: string) => void;
}

export function EvidenceMapPane({
  rubric,
  evidenceMap,
  onJumpToPage,
  onToggleConfirmEvidence,
}: EvidenceMapPaneProps) {
  return (
    <div className="space-y-3">
      {/* Neutrality & Usage Banner */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[11px]">
        <div className="flex items-center gap-1.5 font-semibold text-[#0D2438]">
          <Sparkles className="h-3.5 w-3.5 text-[#F25C3B]" />
          <span>AI chỉ trích dẫn chứng nguyên văn · Tuyệt đối không đề xuất điểm</span>
        </div>
        <div className="flex items-center gap-2 text-slate-600">
          {evidenceMap.usage.provider === "demo-snapshot" ? (
            <span className="rounded bg-slate-200 px-1.5 py-0.5 font-bold text-slate-700">
              Demo Snapshot (Preset HACK@HUSTLY)
            </span>
          ) : (
            <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-semibold text-emerald-800">
              Live · {evidenceMap.usage.modelName} ·{" "}
              {evidenceMap.usage.inputTokens + evidenceMap.usage.outputTokens} tok · $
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
                className="flex w-full items-center justify-between rounded bg-white/80 px-2.5 py-1.5 text-left text-[11px] border border-amber-200 hover:bg-white"
              >
                <span className="truncate font-mono text-amber-950">
                  Trang {f.pageNumber}: “…{f.excerpt}…”
                </span>
                <span className="ml-2 shrink-0 font-semibold text-amber-800">
                  Mở trang →
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Criteria Evidence List */}
      <div className="space-y-2.5">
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

              {/* Status handling (strict anti-false-negative copy!) */}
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
                    return (
                      <div
                        key={ev.id}
                        className={`rounded-lg border p-2.5 text-xs transition ${
                          ev.judgeConfirmedRelevant
                            ? "border-emerald-300 bg-emerald-50/50"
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
                                  {ev.matchedPages
                                    ? ` (Trang ${ev.matchedPages.join(", ")})`
                                    : ""}
                                </>
                              )}
                            </span>

                            <button
                              type="button"
                              onClick={() =>
                                onJumpToPage(ev.pageNumber, criterion.name, ev.quote)
                              }
                              className="inline-flex items-center gap-0.5 rounded bg-white px-2 py-0.5 text-[11px] font-semibold text-[#F25C3B] border border-orange-200 hover:bg-orange-50"
                            >
                              Nhảy tới Trang {ev.pageNumber}
                              <ArrowUpRight className="h-3 w-3" />
                            </button>
                          </div>

                          <label
                            className={`flex items-center gap-1.5 text-[11px] font-medium ${
                              isExact
                                ? "cursor-pointer text-slate-700"
                                : "cursor-not-allowed text-slate-400"
                            }`}
                            title={
                              isExact
                                ? "Chỉ những trích dẫn được BGK xác nhận liên quan mới được phép đưa vào Feedback Card"
                                : "Trích dẫn AMBIGUOUS không thể tự động đưa vào Feedback Card"
                            }
                          >
                            <input
                              type="checkbox"
                              disabled={!isExact}
                              checked={ev.judgeConfirmedRelevant}
                              onChange={() =>
                                onToggleConfirmEvidence(criterion.id, ev.id)
                              }
                              className="h-3.5 w-3.5 rounded border-slate-300 accent-emerald-600"
                            />
                            <span>BGK xác nhận liên quan</span>
                          </label>
                        </div>

                        <p className="mt-1.5 leading-relaxed text-slate-800">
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

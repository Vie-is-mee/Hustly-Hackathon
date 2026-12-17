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
      {/* Stale Rubric Invalidation Banner */}
      {isStaleRubric && (
        <div className="h-alert h-alert-red flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <div className="font-bold">
                Dữ liệu dẫn chứng đã cũ — Rubric vừa được thay đổi
              </div>
              <div className="mt-0.5 text-[11px] opacity-90">
                Evidence Map này được lập theo phiên bản Rubric trước. Hãy lập chỉ
                mục lại để đảm bảo tính so sánh công bằng giữa các đội.
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onReindex}
            className="h-btn h-btn-white px-3.5 py-2 text-xs"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Lập chỉ mục lại</span>
          </button>
        </div>
      )}

      {/* Neutrality & Measured Usage Banner */}
      <div className="h-panel flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-[11px]">
        <div className="flex items-center gap-1.5 font-semibold text-[var(--h-ink)]">
          <Sparkles className="h-3.5 w-3.5 text-[var(--h-coral-text)]" />
          <span>
            AI chỉ trích dẫn chứng nguyên văn · Tuyệt đối không đề xuất điểm
          </span>
        </div>
        <div>
          {evidenceMap.usage.provider === "demo-snapshot" ? (
            <span className="h-pill text-[10.5px]">
              Demo Snapshot · SHA-256 Verified
            </span>
          ) : (
            <span className="h-pill h-pill-green font-num text-[10.5px]">
              Live · {evidenceMap.usage.modelName}
              {evidenceMap.usage.failoverFrom ? " (failover)" : ""} ·{" "}
              {evidenceMap.usage.inputTokens + evidenceMap.usage.outputTokens} tok
              · {evidenceMap.usage.latencyMs}ms · $
              {evidenceMap.usage.estimatedCostUsd.toFixed(5)}
            </span>
          )}
        </div>
      </div>

      {/* Deterministic Preflight Alerts */}
      {evidenceMap.preflight.some((c) => c.status !== "pass") && (
        <div className="space-y-2">
          {evidenceMap.preflight
            .filter((c) => c.status !== "pass")
            .map((check) => (
              <div
                key={check.code}
                className={`h-alert flex items-start gap-2.5 px-4 py-2.5 text-xs ${
                  check.status === "fail" ? "h-alert-red" : "h-alert-amber"
                }`}
              >
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <div>
                  <div className="font-semibold">{check.message}</div>
                  {check.detail && (
                    <div className="mt-0.5 text-[11px] opacity-90">
                      {check.detail}
                    </div>
                  )}
                </div>
              </div>
            ))}
        </div>
      )}

      {/* Advisory Prompt-Injection Flags */}
      {evidenceMap.advisoryFlags.length > 0 && (
        <div className="h-alert h-alert-amber p-4 text-xs">
          <div className="flex items-center gap-1.5 font-bold">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            <span>
              Cảnh báo tham khảo ({evidenceMap.advisoryFlags.length} cụm từ nghi
              can thiệp AI)
            </span>
          </div>
          <p className="mt-1 text-[11px] opacity-90">
            {evidenceMap.advisoryFlags[0].note}
          </p>
          <div className="mt-2.5 space-y-1.5">
            {evidenceMap.advisoryFlags.map((f, idx) => (
              <button
                key={`${f.pattern}-${idx}`}
                type="button"
                onClick={() =>
                  onJumpToPage(f.pageNumber, "Cảnh báo tham khảo", f.excerpt)
                }
                className="flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-[11px] transition-colors hover:border-[var(--h-amber)]"
                style={{
                  borderColor: "var(--h-amber-border)",
                  backgroundColor: "var(--h-surface)",
                  color: "var(--h-ink)",
                }}
              >
                <span className="truncate font-mono text-[10.5px]">
                  Trang {f.pageNumber}: “…{f.excerpt}…”
                </span>
                <span className="shrink-0 font-semibold text-[var(--h-amber-text)]">
                  Định vị →
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Criteria Evidence List */}
      <div className={`space-y-3 ${isStaleRubric ? "opacity-60" : ""}`}>
        {rubric.criteria.map((criterion) => {
          const entry = evidenceMap.criteriaMap.find(
            (e) => e.criterionId === criterion.id
          );
          const status = entry?.status ?? "NOT_FOUND";
          const evidences: EvidenceItem[] = entry?.evidences ?? [];

          return (
            <div key={criterion.id} className="h-card p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="h-pill font-num font-bold text-[var(--h-ink)]">
                    {criterion.weight}%
                  </span>
                  <h3 className="font-display text-sm font-bold text-[var(--h-ink)]">
                    {criterion.name}
                  </h3>
                </div>

                {status === "EVIDENCE_FOUND" && (
                  <span className="font-num text-[11px] font-semibold text-[var(--h-green-text)]">
                    {evidences.length} trích dẫn xác minh
                  </span>
                )}
              </div>
              <p className="mt-1.5 text-xs text-[var(--h-ink-muted)]">
                {criterion.description}
              </p>

              {status === "MANUAL_REVIEW_REQUIRED" && (
                <div className="h-alert h-alert-amber mt-3 flex items-start gap-2 px-3.5 py-2.5 text-xs">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{MANUAL_REVIEW_COPY}</span>
                </div>
              )}

              {status === "NOT_FOUND" && (
                <div className="h-panel mt-3 flex items-start gap-2 px-3.5 py-2.5 text-xs text-[var(--h-ink-2)]">
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--h-ink-muted)]" />
                  <span>{NOT_FOUND_COPY}</span>
                </div>
              )}

              {evidences.length > 0 && (
                <div className="mt-3 space-y-2.5">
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
                        className={`rounded-2xl border p-3 text-xs transition-all ${
                          isRejected ? "opacity-55" : ""
                        }`}
                        style={{
                          borderColor: isConfirmed
                            ? "var(--h-green-border)"
                            : "var(--h-border)",
                          backgroundColor: isConfirmed
                            ? "var(--h-green-soft)"
                            : "var(--h-surface-2)",
                        }}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`h-pill text-[10px] font-bold ${
                                isExact ? "h-pill-green" : "h-pill-amber"
                              }`}
                            >
                              {isExact ? (
                                <>
                                  <CheckCircle2 className="h-3 w-3" /> EXACT
                                  {ev.pageCorrected ? " · Tự sửa trang" : ""}
                                </>
                              ) : (
                                <>
                                  <AlertTriangle className="h-3 w-3" />{" "}
                                  AMBIGUOUS
                                </>
                              )}
                            </span>

                            {ev.duplicatePages && ev.matchedPages && (
                              <span
                                className="h-pill h-pill-amber font-num text-[10px]"
                                title="Câu này xuất hiện lặp lại ở nhiều trang trong tài liệu"
                              >
                                Lặp trang {ev.matchedPages.join(", ")}
                              </span>
                            )}

                            <span
                              className={`h-pill text-[10px] ${
                                isGoal ? "h-pill-blue" : ""
                              }`}
                              title={
                                isGoal
                                  ? "Câu chứa từ khóa chỉ mục tiêu/dự kiến/kế hoạch — không mặc định là kết quả đã đạt được"
                                  : "Câu trình bày dữ kiện/hiện trạng/kết quả (BGK tự xác minh độ tin cậy)"
                              }
                            >
                              {isGoal
                                ? "Mục tiêu / Dự kiến"
                                : "Dữ kiện / Hiện trạng"}
                            </span>

                            <button
                              type="button"
                              onClick={() =>
                                onJumpToPage(
                                  ev.pageNumber,
                                  criterion.name,
                                  ev.quote
                                )
                              }
                              className="h-btn h-btn-coral-soft font-num px-2.5 py-1 text-[10.5px]"
                            >
                              <Crosshair className="h-3 w-3" />
                              <span>Định vị (Trang {ev.pageNumber})</span>
                            </button>
                          </div>

                          {/* Tri-state Judge Decision: Confirm / Reject */}
                          <div className="flex items-center gap-1.5">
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
                              className="h-btn px-2.5 py-1 text-[10.5px]"
                              style={
                                isConfirmed
                                  ? {
                                      backgroundColor: "var(--h-green-solid)",
                                      color: "#ffffff",
                                      border: "1px solid transparent",
                                    }
                                  : {
                                      backgroundColor: "var(--h-surface)",
                                      color: "var(--h-ink-2)",
                                      border: "1px solid var(--h-border-strong)",
                                    }
                              }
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
                              className="h-btn px-2.5 py-1 text-[10.5px]"
                              style={
                                isRejected
                                  ? {
                                      backgroundColor: "var(--h-red-solid)",
                                      color: "#ffffff",
                                      border: "1px solid transparent",
                                    }
                                  : {
                                      backgroundColor: "var(--h-surface)",
                                      color: "var(--h-ink-muted)",
                                      border: "1px solid var(--h-border-strong)",
                                    }
                              }
                              title="Bác bỏ trích dẫn không liên quan (loại khỏi Feedback Card)"
                            >
                              <X className="h-3 w-3" /> Bác bỏ
                            </button>
                          </div>
                        </div>

                        <p
                          className={`mt-2 leading-relaxed ${
                            isRejected
                              ? "text-[var(--h-ink-muted)] line-through"
                              : "text-[var(--h-ink)]"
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

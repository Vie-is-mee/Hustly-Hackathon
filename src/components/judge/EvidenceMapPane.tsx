"use client";

import React, { useMemo } from "react";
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
  type AdvisoryFlag,
  type EvidenceItem,
  type EvidenceMapResult,
  type JudgeEvidenceDecision,
  type RubricSpec,
} from "@/lib/schemas";

interface EvidenceMapPaneProps {
  rubric: RubricSpec;
  evidenceMap: EvidenceMapResult;
  scores: Record<string, number>;
  onScoreChange: (criterionId: string, score: number) => void;
  activeQuoteText?: string;
  isStaleRubric: boolean;
  onReindex: () => void;
  onJumpToPage: (
    pageNumber: number,
    criterionName: string,
    quote: string,
    variant: "exact" | "ambiguous" | "advisory"
  ) => void;
  onSetEvidenceDecision: (
    criterionId: string,
    evidenceId: string,
    decision: JudgeEvidenceDecision
  ) => void;
}

/** Deduplicate overlapping heuristic regex excerpts on the same page for calmer UI. */
function groupAdvisoryFlags(flags: AdvisoryFlag[]) {
  const byPage = new Map<number, AdvisoryFlag[]>();
  for (const f of flags) {
    const arr = byPage.get(f.pageNumber) ?? [];
    arr.push(f);
    byPage.set(f.pageNumber, arr);
  }
  return Array.from(byPage.entries()).map(([pageNumber, items]) => ({
    pageNumber,
    primary: items.reduce((longest, cur) =>
      cur.excerpt.length > longest.excerpt.length ? cur : longest
    ),
    patterns: Array.from(new Set(items.map((i) => i.pattern))),
    count: items.length,
  }));
}

export function EvidenceMapPane({
  rubric,
  evidenceMap,
  scores,
  onScoreChange,
  activeQuoteText,
  isStaleRubric,
  onReindex,
  onJumpToPage,
  onSetEvidenceDecision,
}: EvidenceMapPaneProps) {
  const groupedAdvisory = useMemo(
    () => groupAdvisoryFlags(evidenceMap.advisoryFlags),
    [evidenceMap.advisoryFlags]
  );

  return (
    <div className="space-y-3.5">
      {/* Stale Rubric Invalidation Banner */}
      {isStaleRubric && (
        <div
          role="alert"
          className="h-alert h-alert-red flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <div>
              <div className="font-bold">
                Dữ liệu dẫn chứng đã cũ — Rubric vừa được thay đổi
              </div>
              <div className="mt-0.5">
                Hãy lập chỉ mục lại để đảm bảo tính so sánh công bằng giữa các
                đội.
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onReindex}
            className="h-btn h-btn-white px-3.5 py-2 text-xs"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Lập chỉ mục lại</span>
          </button>
        </div>
      )}

      {/* Neutrality & Measured Usage Banner */}
      <div className="h-panel-flat flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs">
        <div className="flex items-center gap-1.5 font-semibold text-[var(--h-ink)]">
          <Sparkles
            className="h-3.5 w-3.5 shrink-0 text-[var(--h-coral-text)]"
            aria-hidden="true"
          />
          <span>
            AI chỉ trích dẫn chứng nguyên văn · Không đề xuất điểm
          </span>
        </div>
        <div>
          {evidenceMap.usage.provider === "demo-snapshot" ? (
            <span className="h-tag">Snapshot · Đã xác thực</span>
          ) : (
            <span className="h-tag h-tag-green font-num">
              Live · {evidenceMap.usage.modelName}
              {evidenceMap.usage.failoverFrom ? " (dự phòng)" : ""} ·{" "}
              {evidenceMap.usage.latencyMs}ms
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
                role={check.status === "fail" ? "alert" : "status"}
                className={`h-alert flex items-start gap-2.5 px-4 py-2.5 text-xs ${
                  check.status === "fail" ? "h-alert-red" : "h-alert-amber"
                }`}
              >
                <AlertTriangle
                  className="mt-0.5 h-3.5 w-3.5 shrink-0"
                  aria-hidden="true"
                />
                <div>
                  <div className="font-semibold">{check.message}</div>
                  {check.detail && <div className="mt-0.5">{check.detail}</div>}
                </div>
              </div>
            ))}
        </div>
      )}

      {/* Deduplicated Advisory Flags (1 grouped item per page instead of 5 overlapping lines) */}
      {groupedAdvisory.length > 0 && (
        <div role="status" className="h-alert h-alert-amber p-4 text-xs">
          <div className="flex items-center gap-1.5 font-bold">
            <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Cảnh báo tham khảo ({groupedAdvisory.length} trang có cụm từ nghi
              chỉ thị lạ)
            </span>
          </div>
          <p className="mt-1">
            {evidenceMap.advisoryFlags[0].note}
          </p>
          <div className="mt-2.5 space-y-2">
            {groupedAdvisory.map((g) => (
              <div
                key={g.pageNumber}
                className="rounded-xl border px-3 py-2.5"
                style={{
                  borderColor: "var(--h-amber-border)",
                  backgroundColor: "var(--h-surface)",
                  color: "var(--h-ink)",
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-num min-w-0 flex-1 truncate font-mono text-xs">
                    Trang {g.pageNumber}: “…{g.primary.excerpt}…”
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onJumpToPage(
                        g.pageNumber,
                        "Cảnh báo tham khảo",
                        g.primary.excerpt,
                        "advisory"
                      )
                    }
                    className="h-btn h-btn-ghost px-3 py-1 text-xs"
                  >
                    Định vị →
                  </button>
                </div>
                {g.count > 1 && (
                  <div className="mt-1.5 text-xs text-[var(--h-ink-muted)]">
                    Gộp {g.count} dấu hiệu trùng vùng: {g.patterns.join(", ")}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Rubric-linked Criteria Cards: Evidence + Inline 1-5 Scoring on the SAME axis */}
      <div className={`space-y-3.5 ${isStaleRubric ? "opacity-75" : ""}`}>
        {rubric.criteria.map((criterion) => {
          const entry = evidenceMap.criteriaMap.find(
            (e) => e.criterionId === criterion.id
          );
          const status = entry?.status ?? "NOT_FOUND";
          const evidences: EvidenceItem[] = entry?.evidences ?? [];
          const exactCount = evidences.filter(
            (e) => e.verification === "EXACT"
          ).length;
          const ambCount = evidences.length - exactCount;
          const scoreVal = scores[criterion.id];

          return (
            <section
              key={criterion.id}
              aria-labelledby={`crit-heading-${criterion.id}`}
              className="h-card p-4 sm:p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="h-tag font-num font-bold text-[var(--h-ink)]">
                      {criterion.weight}%
                    </span>
                    <h2
                      id={`crit-heading-${criterion.id}`}
                      className="font-display text-sm font-bold text-[var(--h-ink)]"
                    >
                      {criterion.name}
                    </h2>
                    {status === "EVIDENCE_FOUND" && (
                      <span className="font-num text-xs font-medium text-[var(--h-green-text)]">
                        {exactCount} khớp nguyên văn
                        {ambCount > 0 ? ` · ${ambCount} cần xem lại` : ""}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 max-w-[62ch] text-xs text-[var(--h-ink-muted)]">
                    {criterion.description}
                  </p>
                </div>

                {/* Inline 1-5 Judge Score Radiogroup (eliminates 1,400px Memory Bridge!) */}
                <div
                  role="radiogroup"
                  aria-label={`Chấm điểm ${criterion.name} từ 1 đến 5`}
                  className="flex items-center gap-1"
                >
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      role="radio"
                      aria-checked={scoreVal === n}
                      data-active={scoreVal === n ? "true" : "false"}
                      onClick={() => onScoreChange(criterion.id, n)}
                      className="h-score-btn"
                      aria-label={`${n} trên 5`}
                      title={
                        n === 1
                          ? `1 — Yếu: ${criterion.anchor1}`
                          : n === 3
                            ? `3 — Đạt: ${criterion.anchor3}`
                            : n === 5
                              ? `5 — Xuất sắc: ${criterion.anchor5}`
                              : `Mức ${n}`
                      }
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>

              {/* Readable anchor guide (wraps naturally, never trapped in hover-only title) */}
              <div className="mt-2.5 grid grid-cols-1 gap-1.5 text-xs text-[var(--h-ink-muted)] sm:grid-cols-3">
                <div className="line-clamp-2">
                  <strong className="text-[var(--h-ink-2)]">1:</strong>{" "}
                  {criterion.anchor1}
                </div>
                <div className="line-clamp-2">
                  <strong className="text-[var(--h-ink-2)]">3:</strong>{" "}
                  {criterion.anchor3}
                </div>
                <div className="line-clamp-2">
                  <strong className="text-[var(--h-ink-2)]">5:</strong>{" "}
                  {criterion.anchor5}
                </div>
              </div>

              {status === "MANUAL_REVIEW_REQUIRED" && (
                <div className="h-alert h-alert-amber mt-3 flex items-start gap-2 px-3.5 py-2.5 text-xs">
                  <AlertTriangle
                    className="mt-0.5 h-3.5 w-3.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{MANUAL_REVIEW_COPY}</span>
                </div>
              )}

              {status === "NOT_FOUND" && (
                <div className="h-panel-flat mt-3 flex items-start gap-2 px-3.5 py-2.5 text-xs text-[var(--h-ink-2)]">
                  <Info
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--h-ink-muted)]"
                    aria-hidden="true"
                  />
                  <span>{NOT_FOUND_COPY}</span>
                </div>
              )}

              {evidences.length > 0 && (
                <div className="mt-3.5 space-y-2.5">
                  {evidences.map((ev) => {
                    const isExact = ev.verification === "EXACT";
                    const decision =
                      ev.judgeDecision ??
                      (ev.judgeConfirmedRelevant ? "CONFIRMED" : "PENDING");
                    const isConfirmed = decision === "CONFIRMED";
                    const isRejected = decision === "REJECTED";
                    const isGoal = ev.claimType === "GOAL_OR_PLAN";
                    const isLocated = activeQuoteText === ev.quote;

                    return (
                      <div
                        key={ev.id}
                        className="rounded-2xl border p-3.5 text-xs transition-colors"
                        style={{
                          borderColor: isLocated
                            ? "var(--h-coral-border)"
                            : isConfirmed
                              ? "var(--h-green-border)"
                              : "var(--h-border)",
                          backgroundColor: isConfirmed
                            ? "var(--h-green-soft)"
                            : "var(--h-surface-2)",
                        }}
                      >
                        {/* Row 1: Flat non-interactive metadata tags */}
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`h-tag font-bold ${
                              isExact ? "h-tag-green" : "h-tag-amber"
                            }`}
                          >
                            {isExact ? (
                              <>
                                <CheckCircle2
                                  className="h-3 w-3"
                                  aria-hidden="true"
                                />{" "}
                                EXACT
                                {ev.pageCorrected ? " · Tự sửa trang" : ""}
                              </>
                            ) : (
                              <>
                                <AlertTriangle
                                  className="h-3 w-3"
                                  aria-hidden="true"
                                />{" "}
                                AMBIGUOUS
                              </>
                            )}
                          </span>

                          {ev.duplicatePages && ev.matchedPages && (
                            <span className="h-tag h-tag-amber font-num">
                              Lặp trang {ev.matchedPages.join(", ")}
                            </span>
                          )}

                          <span
                            className={`h-tag ${isGoal ? "h-tag-blue" : ""}`}
                          >
                            {isGoal
                              ? "Mục tiêu / Dự kiến"
                              : "Dữ kiện / Hiện trạng"}
                          </span>

                          {isRejected && (
                            <span className="h-tag h-tag-red">Đã bác bỏ</span>
                          )}
                        </div>

                        {/* Quote body (no opacity-55 on wrapper so all buttons stay >= 4.5:1!) */}
                        <p
                          className={`mt-2 max-w-[66ch] leading-relaxed ${
                            isRejected
                              ? "text-[var(--h-ink-muted)] line-through"
                              : "text-[var(--h-ink)]"
                          }`}
                        >
                          “{ev.quote}”
                        </p>

                        {/* Row 2: Distinct clickable action bar (min-height >= 30px) */}
                        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                          <button
                            type="button"
                            aria-pressed={isLocated}
                            onClick={() =>
                              onJumpToPage(
                                ev.pageNumber,
                                criterion.name,
                                ev.quote,
                                isExact ? "exact" : "ambiguous"
                              )
                            }
                            className="h-btn h-btn-coral-soft font-num px-3 py-1 text-xs"
                          >
                            <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>
                              {isLocated ? "Đang xem" : "Định vị"} (Trang{" "}
                              {ev.pageNumber})
                            </span>
                          </button>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={!isExact}
                              aria-pressed={isConfirmed}
                              aria-label={`Xác nhận trích dẫn của tiêu chí ${criterion.name}`}
                              onClick={() =>
                                onSetEvidenceDecision(
                                  criterion.id,
                                  ev.id,
                                  isConfirmed ? "PENDING" : "CONFIRMED"
                                )
                              }
                              className="h-btn px-3 py-1 text-xs"
                              style={
                                isConfirmed
                                  ? {
                                      backgroundColor: "var(--h-green-solid)",
                                      color: "var(--h-on-solid)",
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
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />{" "}
                              Xác nhận
                            </button>
                            <button
                              type="button"
                              aria-pressed={isRejected}
                              aria-label={`Bác bỏ trích dẫn của tiêu chí ${criterion.name}`}
                              onClick={() =>
                                onSetEvidenceDecision(
                                  criterion.id,
                                  ev.id,
                                  isRejected ? "PENDING" : "REJECTED"
                                )
                              }
                              className="h-btn px-3 py-1 text-xs"
                              style={
                                isRejected
                                  ? {
                                      backgroundColor: "var(--h-red-solid)",
                                      color: "var(--h-on-solid)",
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
                              <X className="h-3.5 w-3.5" aria-hidden="true" /> Bác
                              bỏ
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}

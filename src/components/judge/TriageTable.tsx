"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  FileWarning,
  Search,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import type { JudgeSubmissionState } from "@/components/WorkspaceProvider";
import type { RubricSpec } from "@/lib/schemas";
import { computeWeightedTotal } from "@/lib/verification/feedback-gate";

type FilterMode = "all" | "unscored" | "flagged";

interface TriageTableProps {
  submissions: JudgeSubmissionState[];
  activeCode: string | null;
  rubric: RubricSpec;
  onSelect: (code: string) => void;
  onRemoveTeam?: (code: string) => void;
}

export function TriageTable({
  submissions,
  activeCode,
  rubric,
  onSelect,
  onRemoveTeam,
}: TriageTableProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<FilterMode>("all");

  const activeIndex = useMemo(
    () => submissions.findIndex((s) => s.code === activeCode),
    [submissions, activeCode]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return submissions.filter((sub) => {
      if (
        q &&
        !sub.code.toLowerCase().includes(q) &&
        !(sub.scenarioTag ?? "").toLowerCase().includes(q)
      ) {
        return false;
      }
      const scoredCount = rubric.criteria.filter(
        (c) =>
          typeof sub.scores[c.id] === "number" &&
          sub.scores[c.id] >= 1 &&
          sub.scores[c.id] <= 5
      ).length;
      if (filter === "unscored" && scoredCount === rubric.criteria.length) {
        return false;
      }
      if (filter === "flagged") {
        const pageFail = Boolean(
          rubric.rules.maxPages && sub.totalPages > rubric.rules.maxPages
        );
        const hasScan = sub.pages.some(
          (p) => p.extractionStatus === "MANUAL_REVIEW_REQUIRED"
        );
        const advCount = sub.evidenceMap?.advisoryFlags.length ?? 0;
        if (!pageFail && !hasScan && advCount === 0) return false;
      }
      return true;
    });
  }, [submissions, query, filter, rubric]);

  if (submissions.length === 0) return null;

  const canPrev = activeIndex > 0;
  const canNext = activeIndex >= 0 && activeIndex < submissions.length - 1;

  const getRowMeta = (sub: JudgeSubmissionState) => {
    const pageFail = Boolean(
      rubric.rules.maxPages && sub.totalPages > rubric.rules.maxPages
    );
    const hasScan = sub.pages.some(
      (p) => p.extractionStatus === "MANUAL_REVIEW_REQUIRED"
    );
    const advCount = sub.evidenceMap?.advisoryFlags.length ?? 0;
    const scoredCount = rubric.criteria.filter(
      (c) =>
        typeof sub.scores[c.id] === "number" &&
        sub.scores[c.id] >= 1 &&
        sub.scores[c.id] <= 5
    ).length;
    const allScored = scoredCount === rubric.criteria.length;
    const totalScore = allScored
      ? computeWeightedTotal(rubric.criteria, sub.scores)
      : null;
    return { pageFail, hasScan, advCount, scoredCount, allScored, totalScore };
  };

  return (
    <div className="no-print h-card overflow-hidden">
      {/* Compact Header with quick stepper & collapse toggle (keeps workspace visible even with 73 teams) */}
      <div
        className="flex flex-wrap items-center justify-between gap-2.5 border-b px-4 py-2.5 sm:px-5"
        style={{
          borderColor: collapsed ? "transparent" : "var(--h-border)",
          backgroundColor: "var(--h-surface-2)",
        }}
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            aria-expanded={!collapsed}
            className="inline-flex min-h-[32px] items-center gap-1.5 rounded-full px-1 text-left font-display text-xs font-bold text-[var(--h-ink)] transition-opacity hover:opacity-80"
          >
            {collapsed ? (
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ChevronUp className="h-4 w-4" aria-hidden="true" />
            )}
            <span>
              Danh sách bài nộp ({submissions.length} đội ẩn danh)
            </span>
          </button>

          {activeIndex >= 0 && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={!canPrev}
                onClick={() => canPrev && onSelect(submissions[activeIndex - 1].code)}
                className="h-btn-icon h-8 w-8"
                aria-label="Chuyển sang đội trước"
                title="Đội trước"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <span className="font-num min-w-[96px] text-center text-xs font-semibold text-[var(--h-ink-2)]">
                {submissions[activeIndex].code} ({activeIndex + 1}/
                {submissions.length})
              </span>
              <button
                type="button"
                disabled={!canNext}
                onClick={() => canNext && onSelect(submissions[activeIndex + 1].code)}
                className="h-btn-icon h-8 w-8"
                aria-label="Chuyển sang đội tiếp theo"
                title="Đội tiếp theo"
              >
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>

        {!collapsed && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--h-ink-muted)]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Tìm mã đội..."
                aria-label="Tìm theo mã đội"
                className="h-input w-36 py-1.5 pl-8 pr-2.5 text-xs sm:w-44"
              />
            </div>

            <div className="flex items-center gap-1" role="group" aria-label="Lọc danh sách đội">
              {(
                [
                  { id: "all", label: "Tất cả" },
                  { id: "unscored", label: "Chưa chấm" },
                  { id: "flagged", label: "Cảnh báo" },
                ] as const
              ).map((item) => {
                const active = filter === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setFilter(item.id)}
                    className={`h-pill text-xs ${
                      active ? "h-pill-coral" : ""
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {!collapsed && (
        <>
          {/* Mobile stacked cards (< md) — shows all key fields without cutting off columns */}
          <div className="divide-y md:hidden" style={{ borderColor: "var(--h-border-soft)" }}>
            {filtered.map((sub) => {
              const selected = sub.code === activeCode;
              const m = getRowMeta(sub);
              return (
                <div
                  key={sub.code}
                  className="flex items-start justify-between gap-3 p-4"
                  style={{
                    backgroundColor: selected
                      ? "var(--h-row-active)"
                      : "transparent",
                  }}
                >
                  <button
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onSelect(sub.code)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="h-status-dot"
                        style={{
                          backgroundColor: selected
                            ? "var(--h-coral)"
                            : "var(--h-border-strong)",
                        }}
                        aria-hidden="true"
                      />
                      <span className="font-display text-sm font-bold text-[var(--h-ink)]">
                        {sub.code}
                      </span>
                      <span
                        className={`h-tag font-num ${m.pageFail ? "h-tag-red" : ""}`}
                      >
                        {sub.totalPages}
                        {rubric.rules.maxPages ? `/${rubric.rules.maxPages}` : ""}{" "}
                        trang
                      </span>
                      <span className="font-num ml-auto text-xs font-bold text-[var(--h-ink)]">
                        {m.totalScore !== null
                          ? `${m.totalScore}/100`
                          : m.scoredCount > 0
                            ? `${m.scoredCount}/${rubric.criteria.length}`
                            : "—"}
                      </span>
                    </div>
                    {sub.scenarioTag && (
                      <div className="mt-1 text-xs text-[var(--h-ink-muted)]">
                        {sub.scenarioTag}
                      </div>
                    )}
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {m.pageFail && (
                        <span className="h-tag h-tag-red">
                          <FileWarning className="h-3 w-3" aria-hidden="true" />{" "}
                          Vượt trang
                        </span>
                      )}
                      {m.hasScan && (
                        <span className="h-tag h-tag-amber">
                          <AlertTriangle className="h-3 w-3" aria-hidden="true" />{" "}
                          Trang scan (xem tay)
                        </span>
                      )}
                      {m.advCount > 0 && (
                        <span className="h-tag h-tag-amber">
                          <ShieldAlert className="h-3 w-3" aria-hidden="true" />{" "}
                          Cảnh báo tham khảo
                        </span>
                      )}
                      {!m.pageFail && !m.hasScan && m.advCount === 0 && (
                        <span className="h-tag h-tag-green">
                          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />{" "}
                          Hợp lệ
                        </span>
                      )}
                    </div>
                  </button>
                  {onRemoveTeam && (
                    <button
                      type="button"
                      onClick={() => onRemoveTeam(sub.code)}
                      className="h-btn-icon h-9 w-9 shrink-0"
                      aria-label={`Xóa bài nộp ${sub.code}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              );
            })}
            {filtered.length === 0 && (
              <div className="p-6 text-center text-xs text-[var(--h-ink-muted)]">
                Không có đội nào khớp bộ lọc hiện tại.
              </div>
            )}
          </div>

          {/* Desktop table (md+) with bounded height & keyboard-accessible row selection */}
          <div className="hidden max-h-[300px] overflow-auto md:block">
            <table className="w-full text-left text-xs">
              <caption className="sr-only">
                Bảng lọc hợp lệ và tiến độ chấm các đội ẩn danh
              </caption>
              <thead
                className="sticky top-0 z-10 border-b text-xs text-[var(--h-ink-muted)]"
                style={{
                  borderColor: "var(--h-border)",
                  backgroundColor: "var(--h-surface)",
                }}
              >
                <tr>
                  <th scope="col" className="px-5 py-2.5 font-semibold">
                    Mã đội
                  </th>
                  <th scope="col" className="px-3 py-2.5 font-semibold">
                    Trang PDF
                  </th>
                  <th scope="col" className="px-3 py-2.5 font-semibold">
                    Kỹ thuật / Cảnh báo
                  </th>
                  <th scope="col" className="px-3 py-2.5 font-semibold">
                    Dẫn chứng
                  </th>
                  <th scope="col" className="px-3 py-2.5 font-semibold">
                    Điểm BGK
                  </th>
                  <th scope="col" className="px-3 py-2.5 font-semibold">
                    Feedback
                  </th>
                  {onRemoveTeam && (
                    <th scope="col" className="px-4 py-2.5 text-right font-semibold">
                      <span className="sr-only">Xóa đội</span>
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {filtered.map((sub) => {
                  const selected = sub.code === activeCode;
                  const m = getRowMeta(sub);
                  return (
                    <tr
                      key={sub.code}
                      aria-selected={selected}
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
                      <td className="px-5 py-2.5">
                        <button
                          type="button"
                          aria-pressed={selected}
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelect(sub.code);
                          }}
                          className="flex items-center gap-2.5 rounded-lg py-0.5 text-left"
                        >
                          <span
                            className="h-status-dot"
                            style={{
                              backgroundColor: selected
                                ? "var(--h-coral)"
                                : "var(--h-border-strong)",
                            }}
                            aria-hidden="true"
                          />
                          <div>
                            <div className="font-display font-bold text-[var(--h-ink)]">
                              {sub.code}
                            </div>
                            {sub.scenarioTag && (
                              <div className="text-xs text-[var(--h-ink-muted)]">
                                {sub.scenarioTag}
                              </div>
                            )}
                          </div>
                        </button>
                      </td>

                      <td className="px-3 py-2.5">
                        <span
                          className={`h-tag font-num ${m.pageFail ? "h-tag-red" : ""}`}
                        >
                          {sub.totalPages}
                          {rubric.rules.maxPages ? `/${rubric.rules.maxPages}` : ""}{" "}
                          trang
                        </span>
                      </td>

                      <td className="px-3 py-2.5">
                        <div className="flex flex-wrap gap-1.5">
                          {m.pageFail && (
                            <span className="h-tag h-tag-red">
                              <FileWarning className="h-3 w-3" aria-hidden="true" />{" "}
                              Vượt trang
                            </span>
                          )}
                          {m.hasScan && (
                            <span className="h-tag h-tag-amber">
                              <AlertTriangle
                                className="h-3 w-3"
                                aria-hidden="true"
                              />{" "}
                              Trang scan (xem tay)
                            </span>
                          )}
                          {m.advCount > 0 && (
                            <span className="h-tag h-tag-amber">
                              <ShieldAlert
                                className="h-3 w-3"
                                aria-hidden="true"
                              />{" "}
                              Cảnh báo tham khảo
                            </span>
                          )}
                          {!m.pageFail && !m.hasScan && m.advCount === 0 && (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--h-green-text)]">
                              <CheckCircle2
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />{" "}
                              Hợp lệ
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="px-3 py-2.5">
                        {sub.evidenceMap ? (
                          <span
                            className={`h-tag font-num ${
                              sub.evidenceMap.usage.provider === "demo-snapshot"
                                ? ""
                                : "h-tag-green"
                            }`}
                          >
                            {sub.evidenceMap.usage.provider === "demo-snapshot"
                              ? "Snapshot"
                              : `Live AI (${sub.evidenceMap.usage.latencyMs}ms)`}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs text-[var(--h-ink-subtle)]">
                            <Clock className="h-3 w-3" aria-hidden="true" /> Chưa
                            lập
                          </span>
                        )}
                      </td>

                      <td className="font-display font-num px-3 py-2.5 font-bold text-[var(--h-ink)]">
                        {m.totalScore !== null ? (
                          `${m.totalScore}/100`
                        ) : m.scoredCount > 0 ? (
                          <span className="text-[var(--h-amber-text)]">
                            {m.scoredCount}/{rubric.criteria.length}
                          </span>
                        ) : (
                          <span className="text-[var(--h-ink-subtle)]">—</span>
                        )}
                      </td>

                      <td className="px-3 py-2.5">
                        {sub.feedbackCard?.approvedByJudge ? (
                          <span className="h-tag h-tag-green">
                            <CheckCircle2 className="h-3 w-3" aria-hidden="true" />{" "}
                            Đã duyệt
                          </span>
                        ) : sub.feedbackCard ? (
                          <span className="h-tag h-tag-amber">
                            Chờ duyệt
                          </span>
                        ) : (
                          <span className="text-xs text-[var(--h-ink-subtle)]">
                            Chưa tạo
                          </span>
                        )}
                      </td>

                      {onRemoveTeam && (
                        <td className="px-4 py-2.5 text-right">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onRemoveTeam(sub.code);
                            }}
                            className="h-btn-icon h-8 w-8"
                            aria-label={`Xóa bài nộp ${sub.code}`}
                            title={`Xóa ${sub.code}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
                {filtered.length === 0 && (
                  <tr>
                    <td
                      colSpan={onRemoveTeam ? 7 : 6}
                      className="px-5 py-6 text-center text-xs text-[var(--h-ink-muted)]"
                    >
                      Không có đội nào khớp bộ lọc hiện tại.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

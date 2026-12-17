"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Download,
  Scale,
  ShieldAlert,
  Upload,
  Users,
  X,
} from "lucide-react";
import type { JudgeSubmissionState } from "@/components/WorkspaceProvider";
import {
  ExportedJudgeSessionSchema,
  type ExportedJudgeSession,
  type RubricSpec,
} from "@/lib/schemas";
import { buildLeaderboard, exportLeaderboardCsv } from "@/lib/decision-board";
import {
  DEMO_SECOND_JUDGE_SESSION,
  HACK_HUSTLY_SAMPLE_SUBMISSIONS,
} from "@/lib/presets/hack-hustly-2026";

const SAMPLE_CODES = new Set(HACK_HUSTLY_SAMPLE_SUBMISSIONS.map((s) => s.code));

interface RoundDecisionBoardProps {
  submissions: JudgeSubmissionState[];
  rubric: RubricSpec;
  judgeAlias: string;
  cutoffN: number;
  onCutoffNChange: (n: number) => void;
  secondJudge: ExportedJudgeSession | null;
  onSetSecondJudge: (s: ExportedJudgeSession | null) => void;
  onOpenTeam: (code: string) => void;
  onFillDemoJudge1Scores: () => void;
  onNotify?: (message: string) => void;
}

export function RoundDecisionBoard({
  submissions,
  rubric,
  judgeAlias,
  cutoffN,
  onCutoffNChange,
  secondJudge,
  onSetSecondJudge,
  onOpenTeam,
  onFillDemoJudge1Scores,
  onNotify,
}: RoundDecisionBoardProps) {
  const cutoffInputId = useId();
  const [importError, setImportError] = useState<string | null>(null);
  const [sampleMenuOpen, setSampleMenuOpen] = useState(false);
  const sampleMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!sampleMenuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (sampleMenuRef.current && !sampleMenuRef.current.contains(e.target as Node)) {
        setSampleMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSampleMenuOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [sampleMenuOpen]);

  const safeCutoff = Math.max(1, Math.min(Math.max(1, submissions.length), cutoffN));

  const { rows, cutoffAudit } = useMemo(
    () => buildLeaderboard(submissions, rubric, secondJudge, safeCutoff),
    [submissions, rubric, secondJudge, safeCutoff]
  );

  const scoredCount = rows.filter((r) => r.finalScore !== null).length;
  const totalDisagreements = rows.reduce(
    (s, r) => s + r.disagreements.length,
    0
  );
  const hasSampleTeams = useMemo(
    () => submissions.some((s) => SAMPLE_CODES.has(s.code)),
    [submissions]
  );

  const handleImportSecondJudge = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setImportError(null);
    try {
      const raw = JSON.parse(await file.text());
      const parsed = ExportedJudgeSessionSchema.safeParse(raw);
      if (!parsed.success) {
        setImportError(
          `Tệp JSON BGK #2 không hợp lệ: ${parsed.error.issues[0]?.message}`
        );
        return;
      }
      onSetSecondJudge(parsed.data);
      onNotify?.(`Đã nạp phiên đối chiếu của ${parsed.data.judgeAlias}.`);
    } catch {
      setImportError("Không thể đọc tệp JSON của BGK #2.");
    }
  };

  const handleExportCsv = () => {
    if (scoredCount === 0) return;
    const csv = exportLeaderboardCsv(
      rows,
      rubric,
      judgeAlias,
      secondJudge?.judgeAlias
    );
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `hustly-shortlist-top${safeCutoff}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify?.(`Đã xuất danh sách Top ${safeCutoff} dạng CSV.`);
  };

  if (submissions.length === 0) {
    return (
      <div className="h-dropzone p-10 text-center text-xs text-[var(--h-ink-muted)]">
        Hãy nạp bộ 5 bài mẫu HACK@HUSTLY hoặc tải lên bài nộp PDF để mở Bảng
        Quyết Định Vòng Loại.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Control Strip (single primary coral CTA: Xuất CSV Shortlist) */}
      <div className="h-card flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <h2 className="font-display text-base font-extrabold text-[var(--h-ink)]">
            Bảng Quyết Định Vòng Loại
          </h2>
          <p className="mt-1 max-w-[62ch] text-xs text-[var(--h-ink-muted)]">
            100% toán học tất định (0 AI can thiệp điểm).{" "}
            {safeCutoff < submissions.length ? (
              <em className="text-[var(--h-ink-2)]">
                Đối chiếu ranh giới giữa đội #{safeCutoff} và đội #{safeCutoff + 1}.
              </em>
            ) : (
              <em className="text-[var(--h-ink-2)]">
                Đang chọn toàn bộ {submissions.length} đội trong danh sách.
              </em>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="h-pill min-h-[38px] px-3 py-1 text-xs">
            <label
              htmlFor={cutoffInputId}
              className="text-[var(--h-ink-muted)]"
            >
              Ngưỡng Top
            </label>
            <input
              id={cutoffInputId}
              type="number"
              min={1}
              max={Math.max(1, submissions.length)}
              value={safeCutoff}
              onChange={(e) =>
                onCutoffNChange(
                  Math.max(
                    1,
                    Math.min(submissions.length, Number(e.target.value) || 1)
                  )
                )
              }
              className="font-num ml-1.5 h-7 w-12 rounded-full border px-1.5 text-center text-xs font-bold text-[var(--h-ink)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--h-focus-border)]"
              style={{
                borderColor: "var(--h-border-strong)",
                backgroundColor: "var(--h-surface)",
              }}
            />
          </div>

          {!secondJudge ? (
            <label className="h-btn h-btn-ghost cursor-pointer px-3.5 py-2 text-xs focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--h-focus-border)]">
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Nhập JSON BGK #2</span>
              <input
                type="file"
                accept=".json,application/json"
                onChange={handleImportSecondJudge}
                className="sr-only"
              />
            </label>
          ) : (
            <div className="h-pill h-pill-purple min-h-[36px] py-1 pl-3 pr-1.5 text-xs">
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              <span>So sánh: {secondJudge.judgeAlias}</span>
              <button
                type="button"
                onClick={() => onSetSecondJudge(null)}
                className="ml-1 inline-flex h-7 w-7 items-center justify-center rounded-full transition-opacity hover:opacity-75"
                aria-label={`Gỡ phiên so sánh ${secondJudge.judgeAlias}`}
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          {hasSampleTeams && (scoredCount === 0 || !secondJudge) && (
            <div ref={sampleMenuRef} className="relative">
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={sampleMenuOpen}
                onClick={() => setSampleMenuOpen((v) => !v)}
                className="h-btn h-btn-ghost px-3.5 py-2 text-xs"
              >
                <span>Dữ liệu mẫu</span>
              </button>
              {sampleMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 z-20 mt-2 w-60 rounded-2xl border p-1.5 shadow-xl"
                  style={{
                    backgroundColor: "var(--h-surface)",
                    borderColor: "var(--h-border-strong)",
                  }}
                >
                  {scoredCount === 0 && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setSampleMenuOpen(false);
                        onFillDemoJudge1Scores();
                      }}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium text-[var(--h-ink)] transition-colors hover:bg-[var(--h-surface-2)]"
                    >
                      <span>Điền điểm mẫu BGK #1</span>
                    </button>
                  )}
                  {!secondJudge && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setSampleMenuOpen(false);
                        onSetSecondJudge(DEMO_SECOND_JUDGE_SESSION);
                        onNotify?.("Đã nạp dữ liệu mẫu BGK #2 để đối chiếu.");
                      }}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium text-[var(--h-ink)] transition-colors hover:bg-[var(--h-surface-2)]"
                    >
                      <Users className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Nạp mẫu BGK #2 (có bất đồng)</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            disabled={scoredCount === 0}
            title={
              scoredCount === 0
                ? "Chấm đủ ít nhất 1 đội để xuất CSV"
                : "Tải xuống bảng xếp hạng dạng CSV (UTF-8)"
            }
            onClick={handleExportCsv}
            className="h-btn h-btn-coral px-4 py-2 text-xs"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Xuất CSV Shortlist</span>
          </button>
        </div>
      </div>

      {importError && (
        <div
          role="alert"
          className="h-alert h-alert-red flex items-center justify-between gap-2 px-4 py-2.5 text-xs"
        >
          <span>{importError}</span>
          <button
            type="button"
            onClick={() => setImportError(null)}
            className="inline-flex h-7 w-7 items-center justify-center rounded-full"
            aria-label="Đóng thông báo lỗi"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Unified KPI Strip */}
      <div className="h-card grid grid-cols-2 overflow-hidden sm:grid-cols-4">
        <div
          className="border-b border-r p-4 sm:border-b-0"
          style={{ borderColor: "var(--h-border)" }}
        >
          <div className="text-xs font-medium text-[var(--h-ink-muted)]">
            Đã chấm đủ
          </div>
          <div className="font-display font-num mt-1 text-2xl font-extrabold text-[var(--h-ink)]">
            {scoredCount} / {rows.length}
          </div>
        </div>
        <div
          className="border-b p-4 sm:border-b-0 sm:border-r"
          style={{ borderColor: "var(--h-border)" }}
        >
          <div className="text-xs font-medium text-[var(--h-ink-muted)]">
            Ngưỡng chọn
          </div>
          <div className="font-display font-num mt-1 text-2xl font-extrabold text-[var(--h-green-text)]">
            Top {safeCutoff}
          </div>
        </div>
        <div className="border-r p-4" style={{ borderColor: "var(--h-border)" }}>
          <div className="text-xs font-medium text-[var(--h-ink-muted)]">
            Tiêu chí lệch ≥ 2đ
          </div>
          <div
            className="font-display font-num mt-1 text-2xl font-extrabold"
            style={{
              color:
                totalDisagreements > 0
                  ? "var(--h-red-text)"
                  : "var(--h-ink-subtle)",
            }}
          >
            {secondJudge ? totalDisagreements : "—"}
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs font-medium text-[var(--h-ink-muted)]">
            Ranh giới #{safeCutoff} vs #{safeCutoff + 1}
          </div>
          <div
            className="font-display font-num mt-1.5 text-base font-extrabold"
            style={{
              color: cutoffAudit?.needsReReview
                ? "var(--h-amber-text)"
                : cutoffAudit
                  ? "var(--h-green-text)"
                  : "var(--h-ink-subtle)",
            }}
          >
            {cutoffAudit
              ? cutoffAudit.isTie
                ? "Đồng điểm · Chờ chốt"
                : cutoffAudit.needsReReview
                  ? `Cần hội ý (Δ ${cutoffAudit.margin}đ)`
                  : `Rõ ràng (Δ ${cutoffAudit.margin}đ)`
              : safeCutoff >= submissions.length
                ? "Chọn tất cả"
                : "Chưa đủ đội chấm"}
          </div>
        </div>
      </div>

      {/* Borderline Cutoff Audit Card (#N vs #N+1) */}
      {cutoffAudit && (
        <div
          className="h-card p-5"
          style={{
            borderColor: cutoffAudit.needsReReview
              ? "var(--h-amber-border)"
              : "var(--h-green-border)",
          }}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--h-ink-muted)]">
                <Scale
                  className="h-3.5 w-3.5 text-[var(--h-coral-text)]"
                  aria-hidden="true"
                />
                <span>
                  Biên bản đối chiếu ranh giới Top {cutoffAudit.cutoffN}
                </span>
              </div>
              <h3 className="font-display font-num mt-1.5 text-lg font-extrabold text-[var(--h-ink)]">
                {cutoffAudit.isTie ? (
                  <>
                    {cutoffAudit.lastIn.code} và {cutoffAudit.firstOut.code} đang{" "}
                    <span className="text-[var(--h-amber-text)]">
                      đồng điểm ({cutoffAudit.lastIn.finalScore}/100)
                    </span>{" "}
                    — xếp tạm theo số trích dẫn xác nhận / mã đội
                  </>
                ) : (
                  <>
                    Vì sao {cutoffAudit.lastIn.code} (
                    {cutoffAudit.lastIn.finalScore}/100) xếp trên{" "}
                    {cutoffAudit.firstOut.code} ({cutoffAudit.firstOut.finalScore}
                    /100)?{" "}
                    <span className="text-sm font-bold text-[var(--h-coral-text)]">
                      · Cách biệt {cutoffAudit.margin} điểm
                    </span>
                  </>
                )}
              </h3>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onOpenTeam(cutoffAudit.lastIn.code)}
                className="h-btn h-btn-ghost px-3.5 py-2 text-xs"
              >
                <span>Mở {cutoffAudit.lastIn.code}</span>
                <ArrowRight className="h-arrow h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onOpenTeam(cutoffAudit.firstOut.code)}
                className="h-btn h-btn-ghost px-3.5 py-2 text-xs"
              >
                <span>Mở {cutoffAudit.firstOut.code}</span>
                <ArrowRight className="h-arrow h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {cutoffAudit.reasons.length > 0 && (
            <ul className="h-alert h-alert-amber mt-3.5 space-y-1.5 px-4 py-3 text-xs font-medium">
              {cutoffAudit.reasons.map((r, i) => (
                <li key={i} className="flex items-start gap-2">
                  <AlertTriangle
                    className="mt-0.5 h-3.5 w-3.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{r}</span>
                </li>
              ))}
            </ul>
          )}

          {/* Side-by-side criterion comparison */}
          <div className="h-panel-flat mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <caption className="sr-only">
                So sánh điểm từng tiêu chí giữa hai đội tại ranh giới
              </caption>
              <thead
                className="border-b text-xs text-[var(--h-ink-muted)]"
                style={{ borderColor: "var(--h-border)" }}
              >
                <tr>
                  <th scope="col" className="px-4 py-2.5 font-semibold">
                    Tiêu chí (Trọng số)
                  </th>
                  <th
                    scope="col"
                    className="px-3 py-2.5 font-semibold"
                    style={{
                      color: cutoffAudit.isTie
                        ? "var(--h-amber-text)"
                        : "var(--h-green-text)",
                    }}
                  >
                    {cutoffAudit.isTie
                      ? `=${cutoffAudit.cutoffN} ${cutoffAudit.lastIn.code} (Hòa — chờ chốt)`
                      : `#${cutoffAudit.cutoffN} ${cutoffAudit.lastIn.code} (Đạt)`}
                    {secondJudge ? " · TB 2 BGK" : ""}
                  </th>
                  <th
                    scope="col"
                    className="px-3 py-2.5 font-semibold"
                    style={{
                      color: cutoffAudit.isTie
                        ? "var(--h-amber-text)"
                        : "var(--h-coral-text)",
                    }}
                  >
                    {cutoffAudit.isTie
                      ? `=${cutoffAudit.cutoffN} ${cutoffAudit.firstOut.code} (Hòa — chờ chốt)`
                      : `#${cutoffAudit.cutoffN + 1} ${cutoffAudit.firstOut.code} (Cận kề)`}
                    {secondJudge ? " · TB 2 BGK" : ""}
                  </th>
                  <th scope="col" className="px-3 py-2.5 font-semibold">
                    Chênh lệch
                  </th>
                  {secondJudge && (
                    <th scope="col" className="px-4 py-2.5 font-semibold">
                      Bất đồng 2 BGK
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {cutoffAudit.criterionDeltas.map((cd) => {
                  const dIn = cutoffAudit.lastIn.disagreements.find(
                    (d) => d.criterionId === cd.criterionId
                  );
                  const dOut = cutoffAudit.firstOut.disagreements.find(
                    (d) => d.criterionId === cd.criterionId
                  );
                  const inHigher = cd.diff !== null && cd.diff > 0;
                  const outHigher = cd.diff !== null && cd.diff < 0;
                  return (
                    <tr
                      key={cd.criterionId}
                      className="border-b last:border-b-0"
                      style={{ borderColor: "var(--h-border-soft)" }}
                    >
                      <td className="px-4 py-2.5 font-semibold text-[var(--h-ink)]">
                        {cd.criterionName}{" "}
                        <span className="font-num font-normal text-[var(--h-ink-muted)]">
                          ({cd.weight}%)
                        </span>
                      </td>
                      <td
                        className="font-num px-3 py-2.5 font-bold"
                        style={{
                          color: inHigher
                            ? "var(--h-green-text)"
                            : "var(--h-ink-2)",
                        }}
                      >
                        {cd.lastInAvg !== null ? `${cd.lastInAvg}/5` : "—"}
                      </td>
                      <td
                        className="font-num px-3 py-2.5 font-bold"
                        style={{
                          color: outHigher
                            ? "var(--h-green-text)"
                            : "var(--h-ink-2)",
                        }}
                      >
                        {cd.firstOutAvg !== null ? `${cd.firstOutAvg}/5` : "—"}
                      </td>
                      <td className="font-num px-3 py-2.5 font-bold">
                        {cd.diff === null ? (
                          <span className="text-[var(--h-ink-subtle)]">—</span>
                        ) : (
                          <span
                            style={{
                              color:
                                cd.diff > 0
                                  ? "var(--h-green-text)"
                                  : cd.diff < 0
                                    ? "var(--h-red-text)"
                                    : "var(--h-ink-subtle)",
                            }}
                          >
                            {cd.diff > 0 ? `+${cd.diff}` : cd.diff}
                          </span>
                        )}
                      </td>
                      {secondJudge && (
                        <td className="px-4 py-2.5 text-xs">
                          <div className="flex flex-wrap gap-1.5">
                            {dIn && (
                              <span className="h-tag h-tag-red font-num">
                                {cutoffAudit.lastIn.code}: {dIn.score1} vs{" "}
                                {dIn.score2}
                              </span>
                            )}
                            {dOut && (
                              <span className="h-tag h-tag-red font-num">
                                {cutoffAudit.firstOut.code}: {dOut.score1} vs{" "}
                                {dOut.score2}
                              </span>
                            )}
                            {!dIn && !dOut && (
                              <span className="text-[var(--h-ink-subtle)]">
                                Đồng thuận
                              </span>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Full Leaderboard Table */}
      <div className="h-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <caption className="sr-only">
              Bảng xếp hạng đầy đủ các đội và bất đồng giữa Ban Giám Khảo
            </caption>
            <thead
              className="border-b text-xs text-[var(--h-ink-muted)]"
              style={{
                borderColor: "var(--h-border)",
                backgroundColor: "var(--h-surface-2)",
              }}
            >
              <tr>
                <th scope="col" className="px-5 py-3 font-semibold">
                  Hạng
                </th>
                <th scope="col" className="px-3 py-3 font-semibold">
                  Mã đội
                </th>
                <th scope="col" className="px-3 py-3 font-semibold">
                  {judgeAlias}
                </th>
                {secondJudge && (
                  <th scope="col" className="px-3 py-3 font-semibold">
                    {secondJudge.judgeAlias}
                  </th>
                )}
                <th scope="col" className="px-3 py-3 font-semibold">
                  Điểm TB
                </th>
                <th scope="col" className="px-3 py-3 font-semibold">
                  Bất đồng / Cảnh báo công bằng
                </th>
                <th scope="col" className="px-3 py-3 font-semibold">
                  Trích dẫn xác nhận
                </th>
                <th scope="col" className="px-5 py-3 font-semibold">
                  Thao tác
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, idx) => {
                const position = idx + 1;
                const showCutoffDivider =
                  position === safeCutoff && rows[idx + 1]?.finalScore !== null;
                const isTieAtCutoff = Boolean(
                  cutoffAudit?.isTie &&
                    (r.code === cutoffAudit.lastIn.code ||
                      r.code === cutoffAudit.firstOut.code)
                );
                return (
                  <React.Fragment key={r.code}>
                    <tr
                      className="border-b transition-colors last:border-b-0"
                      style={{
                        borderColor: "var(--h-border-soft)",
                        backgroundColor: isTieAtCutoff
                          ? "var(--h-amber-soft)"
                          : r.inShortlist
                            ? "var(--h-row-good)"
                            : "transparent",
                      }}
                    >
                      <td className="font-display font-num px-5 py-3 font-extrabold">
                        {r.rank !== null ? (
                          <span
                            className="inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-xs"
                            style={
                              isTieAtCutoff
                                ? {
                                    backgroundColor: "var(--h-amber-soft)",
                                    color: "var(--h-amber-text)",
                                    border: "1px solid var(--h-amber-border)",
                                  }
                                : r.inShortlist
                                  ? {
                                      backgroundColor: "var(--h-green-solid)",
                                      color: "var(--h-on-solid)",
                                    }
                                  : {
                                      backgroundColor: "var(--h-surface-3)",
                                      color: "var(--h-ink-2)",
                                    }
                            }
                          >
                            {r.isTied ? `=${r.rank}` : r.rank}
                          </span>
                        ) : (
                          <span className="text-[var(--h-ink-subtle)]">—</span>
                        )}
                      </td>
                      <td className="font-display px-3 py-3 font-bold text-[var(--h-ink)]">
                        {r.code}
                      </td>
                      <td className="font-num px-3 py-3 font-semibold text-[var(--h-ink-2)]">
                        {r.judge1Score !== null
                          ? `${r.judge1Score}/100`
                          : "Chưa đủ"}
                      </td>
                      {secondJudge && (
                        <td className="font-num px-3 py-3 font-semibold text-[var(--h-purple-text)]">
                          {r.judge2Score !== null ? `${r.judge2Score}/100` : "—"}
                        </td>
                      )}
                      <td className="font-display font-num px-3 py-3 text-sm font-extrabold text-[var(--h-ink)]">
                        {r.finalScore !== null ? `${r.finalScore}/100` : "—"}
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex flex-wrap gap-1.5">
                          {r.disagreements.map((d) => (
                            <span
                              key={d.criterionId}
                              className="h-tag h-tag-red font-num"
                            >
                              Lệch {d.criterionName}: {d.score1} vs {d.score2}
                            </span>
                          ))}
                          {r.hasScanOrParseWarning && (
                            <span
                              className="h-tag h-tag-amber"
                              title="Không tự động xếp loại yếu chỉ vì trang scan/ít ký tự"
                            >
                              <AlertTriangle
                                className="h-3 w-3"
                                aria-hidden="true"
                              />{" "}
                              Trang scan (xem tay)
                            </span>
                          )}
                          {r.hasPageLimitFail && (
                            <span className="h-tag h-tag-red">Vượt trang</span>
                          )}
                          {r.isStaleRubric && (
                            <span className="h-tag h-tag-red">Rubric cũ</span>
                          )}
                          {r.hasAdvisoryFlags && (
                            <span className="h-tag h-tag-amber">
                              <ShieldAlert
                                className="h-3 w-3"
                                aria-hidden="true"
                              />{" "}
                              Cảnh báo tham khảo
                            </span>
                          )}
                          {r.disagreements.length === 0 &&
                            !r.hasScanOrParseWarning &&
                            !r.hasPageLimitFail &&
                            !r.isStaleRubric &&
                            !r.hasAdvisoryFlags && (
                              <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--h-green-text)]">
                                <CheckCircle2
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />{" "}
                                Không bất đồng
                              </span>
                            )}
                        </div>
                      </td>
                      <td className="font-num px-3 py-3 text-[var(--h-ink-2)]">
                        <strong className="text-[var(--h-ink)]">
                          {r.confirmedQuotesCount}
                        </strong>{" "}
                        trích dẫn
                      </td>
                      <td className="px-5 py-3">
                        <button
                          type="button"
                          onClick={() => onOpenTeam(r.code)}
                          className="h-btn h-btn-ghost px-3 py-1.5 text-xs"
                        >
                          <span>Mở chi tiết</span>
                          <ArrowRight
                            className="h-arrow h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                        </button>
                      </td>
                    </tr>
                    {showCutoffDivider && (
                      <tr>
                        <td
                          colSpan={secondJudge ? 8 : 7}
                          className="px-4 py-1.5 text-center text-[11px] font-bold uppercase tracking-wider"
                          style={{
                            backgroundColor: "var(--h-cutoff-bg)",
                            color: "var(--h-cutoff-ink)",
                            borderTop: "1px solid var(--h-coral-border)",
                            borderBottom: "1px solid var(--h-coral-border)",
                          }}
                        >
                          {cutoffAudit?.isTie
                            ? `Vạch cắt tạm Top ${safeCutoff} (đang đồng điểm — chờ BGK chốt)`
                            : `Vạch cắt Top ${safeCutoff} · Dưới ngưỡng tuyển`}
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

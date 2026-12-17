"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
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
import { DEMO_SECOND_JUDGE_SESSION } from "@/lib/presets/hack-hustly-2026";

interface RoundDecisionBoardProps {
  submissions: JudgeSubmissionState[];
  rubric: RubricSpec;
  judgeAlias: string;
  secondJudge: ExportedJudgeSession | null;
  onSetSecondJudge: (s: ExportedJudgeSession | null) => void;
  onOpenTeam: (code: string) => void;
  onFillDemoJudge1Scores: () => void;
}

export function RoundDecisionBoard({
  submissions,
  rubric,
  judgeAlias,
  secondJudge,
  onSetSecondJudge,
  onOpenTeam,
  onFillDemoJudge1Scores,
}: RoundDecisionBoardProps) {
  const [cutoffN, setCutoffN] = useState<number>(2);
  const [importError, setImportError] = useState<string | null>(null);

  const { rows, cutoffAudit } = useMemo(
    () => buildLeaderboard(submissions, rubric, secondJudge, cutoffN),
    [submissions, rubric, secondJudge, cutoffN]
  );

  const scoredCount = rows.filter((r) => r.finalScore !== null).length;
  const totalDisagreements = rows.reduce(
    (s, r) => s + r.disagreements.length,
    0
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
          `File JSON BGK #2 không hợp lệ: ${parsed.error.issues[0]?.message}`
        );
        return;
      }
      onSetSecondJudge(parsed.data);
    } catch {
      setImportError("Không thể đọc file JSON của BGK #2.");
    }
  };

  const handleExportCsv = () => {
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
    a.download = `hustly-shortlist-top${cutoffN}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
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
      {/* Control Strip */}
      <div className="h-card flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <h2 className="font-display text-base font-extrabold text-[var(--h-ink)]">
            Bảng Quyết Định Vòng Loại (Round Decision Board)
          </h2>
          <p className="mt-1 text-xs text-[var(--h-ink-muted)]">
            100% toán học tất định (0 AI can thiệp điểm). Trả lời minh bạch:{" "}
            <em className="text-[var(--h-ink-2)]">
              “Vì sao đội #{cutoffN} được chọn còn đội #{cutoffN + 1} bị loại?”
            </em>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="h-pill px-3 py-1.5 text-xs">
            <span className="text-[var(--h-ink-muted)]">Ngưỡng chọn Top</span>
            <input
              type="number"
              min={1}
              max={Math.max(1, submissions.length)}
              value={cutoffN}
              onChange={(e) =>
                setCutoffN(
                  Math.max(
                    1,
                    Math.min(submissions.length, Number(e.target.value) || 1)
                  )
                )
              }
              aria-label="Số đội được chọn vào vòng trong"
              className="font-num ml-1 w-11 rounded-full border px-1.5 py-0.5 text-center text-xs font-bold text-[var(--h-ink)] focus:outline-none"
              style={{
                borderColor: "var(--h-border-strong)",
                backgroundColor: "var(--h-surface)",
              }}
            />
          </div>

          {scoredCount === 0 && (
            <button
              type="button"
              onClick={onFillDemoJudge1Scores}
              className="h-btn h-btn-coral-soft px-3.5 py-2 text-xs"
              title="Chỉ dùng để xem thử nhanh bảng xếp hạng & ranh giới; bạn vẫn có thể tự sửa từng điểm"
            >
              Điền điểm mẫu BGK #1
            </button>
          )}

          {!secondJudge ? (
            <>
              <button
                type="button"
                onClick={() => onSetSecondJudge(DEMO_SECOND_JUDGE_SESSION)}
                className="h-btn h-btn-white px-4 py-2 text-xs"
              >
                <Users className="h-3.5 w-3.5" />
                <span>Nạp mẫu BGK #2 (Demo bất đồng)</span>
              </button>
              <label className="h-btn h-btn-ghost cursor-pointer px-3.5 py-2 text-xs">
                <Upload className="h-3.5 w-3.5" />
                <span>Nhập JSON BGK #2</span>
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={handleImportSecondJudge}
                  className="hidden"
                />
              </label>
            </>
          ) : (
            <div className="h-pill h-pill-purple py-1.5 pl-3 pr-2 text-xs">
              <Users className="h-3.5 w-3.5" />
              <span>Đang so sánh: {secondJudge.judgeAlias}</span>
              <button
                type="button"
                onClick={() => onSetSecondJudge(null)}
                className="ml-1 inline-flex h-5 w-5 items-center justify-center rounded-full transition-opacity hover:opacity-75"
                aria-label="Gỡ BGK #2"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={handleExportCsv}
            className="h-btn h-btn-coral px-4 py-2 text-xs"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Xuất CSV Shortlist</span>
          </button>
        </div>
      </div>

      {importError && (
        <div className="h-alert h-alert-red px-4 py-2.5 text-xs">
          {importError}
        </div>
      )}

      {/* Unified KPI Strip (tabular tiles divided by hairlines) */}
      <div className="h-card grid grid-cols-2 overflow-hidden sm:grid-cols-4">
        <div
          className="border-b border-r p-4 sm:border-b-0"
          style={{ borderColor: "var(--h-border)" }}
        >
          <div className="text-[11px] font-medium text-[var(--h-ink-muted)]">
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
          <div className="text-[11px] font-medium text-[var(--h-ink-muted)]">
            Ngưỡng chọn
          </div>
          <div className="font-display font-num mt-1 text-2xl font-extrabold text-[var(--h-green-text)]">
            Top {cutoffN}
          </div>
        </div>
        <div
          className="border-r p-4"
          style={{ borderColor: "var(--h-border)" }}
        >
          <div className="text-[11px] font-medium text-[var(--h-ink-muted)]">
            Tiêu chí lệch ≥ 2đ (2 BGK)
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
          <div className="text-[11px] font-medium text-[var(--h-ink-muted)]">
            Ranh giới #{cutoffN} vs #{cutoffN + 1}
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
              ? cutoffAudit.needsReReview
                ? `Cần hội ý (Δ ${cutoffAudit.margin}đ)`
                : `Rõ ràng (Δ ${cutoffAudit.margin}đ)`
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
                <Scale className="h-3.5 w-3.5 text-[var(--h-coral-text)]" />
                <span>
                  Biên bản Bảo vệ Ranh giới: #{cutoffAudit.cutoffN} (
                  {cutoffAudit.lastIn.code}) vs #{cutoffAudit.cutoffN + 1} (
                  {cutoffAudit.firstOut.code})
                </span>
              </div>
              <h3 className="font-display font-num mt-1.5 text-lg font-extrabold text-[var(--h-ink)]">
                Vì sao {cutoffAudit.lastIn.code} (
                {cutoffAudit.lastIn.finalScore}/100) đang xếp trên{" "}
                {cutoffAudit.firstOut.code} ({cutoffAudit.firstOut.finalScore}
                /100)?{" "}
                <span className="text-sm font-bold text-[var(--h-coral-text)]">
                  Cách biệt {cutoffAudit.margin} điểm
                </span>
              </h3>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onOpenTeam(cutoffAudit.lastIn.code)}
                className="h-btn h-btn-ghost px-3.5 py-2 text-xs"
              >
                <span>Mở {cutoffAudit.lastIn.code}</span>
                <ArrowUpRight className="h-arrow h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onOpenTeam(cutoffAudit.firstOut.code)}
                className="h-btn h-btn-ghost px-3.5 py-2 text-xs"
              >
                <span>Mở {cutoffAudit.firstOut.code}</span>
                <ArrowUpRight className="h-arrow h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {cutoffAudit.reasons.length > 0 && (
            <ul className="h-alert h-alert-amber mt-3.5 space-y-1.5 px-4 py-3 text-xs font-medium">
              {cutoffAudit.reasons.map((r, i) => (
                <li key={i} className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{r}</span>
                </li>
              ))}
            </ul>
          )}

          {/* Side-by-side criterion comparison */}
          <div
            className="mt-4 overflow-x-auto rounded-2xl border"
            style={{
              borderColor: "var(--h-border)",
              backgroundColor: "var(--h-surface-2)",
            }}
          >
            <table className="w-full text-left text-xs">
              <thead
                className="border-b text-[11px] text-[var(--h-ink-muted)]"
                style={{ borderColor: "var(--h-border)" }}
              >
                <tr>
                  <th className="px-4 py-2.5 font-semibold">
                    Tiêu chí (Trọng số)
                  </th>
                  <th className="px-3 py-2.5 font-semibold text-[var(--h-green-text)]">
                    #{cutoffAudit.cutoffN} {cutoffAudit.lastIn.code} (Đạt)
                  </th>
                  <th className="px-3 py-2.5 font-semibold text-[var(--h-coral-text)]">
                    #{cutoffAudit.cutoffN + 1} {cutoffAudit.firstOut.code} (Cận
                    kề)
                  </th>
                  <th className="px-3 py-2.5 font-semibold">Chênh lệch</th>
                  {secondJudge && (
                    <th className="px-4 py-2.5 font-semibold">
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
                      <td className="font-num px-3 py-2.5 font-bold text-[var(--h-green-text)]">
                        {cd.lastInAvg !== null ? `${cd.lastInAvg}/5` : "—"}
                      </td>
                      <td className="font-num px-3 py-2.5 font-bold text-[var(--h-ink-2)]">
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
                        <td className="px-4 py-2.5 text-[11px]">
                          <div className="flex flex-wrap gap-1.5">
                            {dIn && (
                              <span className="h-pill h-pill-red font-num text-[10px]">
                                {cutoffAudit.lastIn.code}: {dIn.score1} vs{" "}
                                {dIn.score2}
                              </span>
                            )}
                            {dOut && (
                              <span className="h-pill h-pill-red font-num text-[10px]">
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
            <thead
              className="border-b text-[11px] text-[var(--h-ink-muted)]"
              style={{
                borderColor: "var(--h-border)",
                backgroundColor: "var(--h-surface-2)",
              }}
            >
              <tr>
                <th className="px-5 py-3 font-semibold">Hạng</th>
                <th className="px-3 py-3 font-semibold">Mã đội</th>
                <th className="px-3 py-3 font-semibold">{judgeAlias}</th>
                {secondJudge && (
                  <th className="px-3 py-3 font-semibold">BGK #2</th>
                )}
                <th className="px-3 py-3 font-semibold">Điểm TB</th>
                <th className="px-3 py-3 font-semibold">
                  Bất đồng / Cảnh báo công bằng
                </th>
                <th className="px-3 py-3 font-semibold">Trích dẫn xác nhận</th>
                <th className="px-5 py-3 font-semibold">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, idx) => {
                const showCutoffDivider =
                  r.rank === cutoffN && rows[idx + 1]?.rank !== null;
                return (
                  <React.Fragment key={r.code}>
                    <tr
                      className="border-b transition-colors last:border-b-0"
                      style={{
                        borderColor: "var(--h-border-soft)",
                        backgroundColor: r.inShortlist
                          ? "var(--h-row-good)"
                          : "transparent",
                      }}
                    >
                      <td className="font-display font-num px-5 py-3 font-extrabold">
                        {r.rank !== null ? (
                          <span
                            className="inline-flex h-6 w-6 items-center justify-center rounded-full text-xs"
                            style={
                              r.inShortlist
                                ? {
                                    backgroundColor: "var(--h-green-solid)",
                                    color: "#ffffff",
                                  }
                                : {
                                    backgroundColor: "var(--h-surface-3)",
                                    color: "var(--h-ink-2)",
                                  }
                            }
                          >
                            {r.rank}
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
                        {r.finalScore !== null ? `${r.finalScore}` : "—"}
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex flex-wrap gap-1.5">
                          {r.disagreements.map((d) => (
                            <span
                              key={d.criterionId}
                              className="h-pill h-pill-red font-num text-[10px]"
                            >
                              Lệch {d.criterionName}: {d.score1} vs {d.score2}
                            </span>
                          ))}
                          {r.hasScanOrParseWarning && (
                            <span
                              className="h-pill h-pill-amber text-[10px]"
                              title="Không tự động xếp loại yếu chỉ vì trang scan/lỗi parse"
                            >
                              <AlertTriangle className="h-3 w-3" /> PDF Scan (xem
                              tay)
                            </span>
                          )}
                          {r.hasPageLimitFail && (
                            <span className="h-pill h-pill-red text-[10px]">
                              Vượt trang
                            </span>
                          )}
                          {r.isStaleRubric && (
                            <span className="h-pill h-pill-red text-[10px]">
                              Rubric cũ
                            </span>
                          )}
                          {r.hasAdvisoryFlags && (
                            <span className="h-pill h-pill-amber text-[10px]">
                              <ShieldAlert className="h-3 w-3" /> Advisory
                            </span>
                          )}
                          {r.disagreements.length === 0 &&
                            !r.hasScanOrParseWarning &&
                            !r.hasPageLimitFail &&
                            !r.isStaleRubric &&
                            !r.hasAdvisoryFlags && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--h-green-text)]">
                                <CheckCircle2 className="h-3.5 w-3.5" /> Sạch
                              </span>
                            )}
                        </div>
                      </td>
                      <td className="font-num px-3 py-3 text-[var(--h-ink-2)]">
                        <strong className="text-[var(--h-ink)]">
                          {r.confirmedQuotesCount}
                        </strong>{" "}
                        quote
                      </td>
                      <td className="px-5 py-3">
                        <button
                          type="button"
                          onClick={() => onOpenTeam(r.code)}
                          className="h-btn h-btn-ghost px-3 py-1 text-[11px]"
                        >
                          <span>Mở chi tiết</span>
                          <ArrowUpRight className="h-arrow h-3 w-3" />
                        </button>
                      </td>
                    </tr>
                    {showCutoffDivider && (
                      <tr>
                        <td
                          colSpan={secondJudge ? 8 : 7}
                          className="px-4 py-1.5 text-center text-[10.5px] font-bold uppercase tracking-widest"
                          style={{
                            backgroundColor: "var(--h-cutoff-bg)",
                            color: "var(--h-cutoff-ink)",
                            borderTop: "1px solid var(--h-coral-border)",
                            borderBottom: "1px solid var(--h-coral-border)",
                          }}
                        >
                          Vạch cắt Top {cutoffN} (Đạt ngưỡng tuyển) · Dưới ngưỡng
                          tuyển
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

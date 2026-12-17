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
  const totalDisagreements = rows.reduce((s, r) => s + r.disagreements.length, 0);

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
      <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-xs text-slate-500">
        Hãy nạp bộ 5 bài mẫu HACK@HUSTLY hoặc tải lên bài nộp PDF để mở Bảng Quyết Định Vòng Loại.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Control Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div>
          <h2 className="font-display text-base font-extrabold text-[#0D2438]">
            Bảng Quyết Định Vòng Loại (Round Decision Board)
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            100% toán học tất định (0 AI can thiệp điểm). Giúp BTC trả lời minh bạch:{" "}
            <em>“Vì sao đội #{cutoffN} được chọn còn đội #{cutoffN + 1} bị loại?”</em>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs">
            <span className="font-semibold text-slate-600">Ngưỡng chọn Top:</span>
            <input
              type="number"
              min={1}
              max={Math.max(1, submissions.length)}
              value={cutoffN}
              onChange={(e) =>
                setCutoffN(Math.max(1, Math.min(submissions.length, Number(e.target.value) || 1)))
              }
              className="w-12 rounded border border-slate-300 bg-white px-1.5 py-0.5 text-center font-bold text-[#0D2438]"
            />
          </div>

          {scoredCount === 0 && (
            <button
              type="button"
              onClick={onFillDemoJudge1Scores}
              className="rounded-lg border border-orange-200 bg-orange-50 px-3 py-1.5 text-xs font-bold text-[#F25C3B] hover:bg-orange-100"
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
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D2438] px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-800"
              >
                <Users className="h-3.5 w-3.5" />
                <span>Nạp mẫu BGK #2 (Demo bất đồng)</span>
              </button>
              <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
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
            <div className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-900">
              <Users className="h-3.5 w-3.5" />
              <span>Đang so sánh: {secondJudge.judgeAlias}</span>
              <button
                type="button"
                onClick={() => onSetSecondJudge(null)}
                className="ml-1 rounded p-0.5 hover:bg-indigo-100"
                aria-label="Gỡ BGK #2"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#F25C3B] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#d94828]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Xuất CSV Shortlist</span>
          </button>
        </div>
      </div>

      {importError && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs text-rose-800">
          {importError}
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <div className="text-[11px] font-semibold text-slate-500">Đã chấm đủ</div>
          <div className="mt-1 font-display text-xl font-extrabold text-[#0D2438]">
            {scoredCount} / {rows.length}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <div className="text-[11px] font-semibold text-slate-500">Ngưỡng chọn</div>
          <div className="mt-1 font-display text-xl font-extrabold text-emerald-700">
            Top {cutoffN}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <div className="text-[11px] font-semibold text-slate-500">
            Tiêu chí lệch ≥ 2đ (2 BGK)
          </div>
          <div
            className={`mt-1 font-display text-xl font-extrabold ${
              totalDisagreements > 0 ? "text-rose-600" : "text-slate-400"
            }`}
          >
            {secondJudge ? totalDisagreements : "—"}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <div className="text-[11px] font-semibold text-slate-500">
            Ranh giới #{cutoffN} vs #{cutoffN + 1}
          </div>
          <div
            className={`mt-1 font-display text-base font-extrabold ${
              cutoffAudit?.needsReReview
                ? "text-amber-700"
                : cutoffAudit
                  ? "text-emerald-700"
                  : "text-slate-400"
            }`}
          >
            {cutoffAudit
              ? cutoffAudit.needsReReview
                ? `Cần hội ý (Δ ${cutoffAudit.margin}đ)`
                : `Rõ ràng (Δ ${cutoffAudit.margin}đ)`
              : "Chưa đủ đội chấm"}
          </div>
        </div>
      </div>

      {/* CRITICAL KILLER FEATURE: Borderline Cutoff Audit Card (#N vs #N+1) */}
      {cutoffAudit && (
        <div
          className={`rounded-2xl border p-5 shadow-xs ${
            cutoffAudit.needsReReview
              ? "border-amber-300 bg-amber-50/50"
              : "border-emerald-200 bg-emerald-50/40"
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#0D2438] border border-slate-200">
                <Scale className="h-3.5 w-3.5 text-[#F25C3B]" />
                <span>
                  Biên bản Bảo vệ Ranh giới: #{cutoffAudit.cutoffN} ({cutoffAudit.lastIn.code}) vs #{cutoffAudit.cutoffN + 1} ({cutoffAudit.firstOut.code})
                </span>
              </div>
              <h3 className="mt-2 font-display text-base font-extrabold text-[#0D2438]">
                Vì sao {cutoffAudit.lastIn.code} ({cutoffAudit.lastIn.finalScore}/100) đang xếp trên{" "}
                {cutoffAudit.firstOut.code} ({cutoffAudit.firstOut.finalScore}/100)?{" "}
                <span className="text-sm font-bold text-[#F25C3B]">
                  (Cách biệt {cutoffAudit.margin} điểm)
                </span>
              </h3>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => onOpenTeam(cutoffAudit.lastIn.code)}
                className="rounded-lg bg-white px-2.5 py-1.5 text-xs font-bold text-[#0D2438] border border-slate-200 hover:bg-slate-50"
              >
                Mở {cutoffAudit.lastIn.code} →
              </button>
              <button
                type="button"
                onClick={() => onOpenTeam(cutoffAudit.firstOut.code)}
                className="rounded-lg bg-white px-2.5 py-1.5 text-xs font-bold text-[#0D2438] border border-slate-200 hover:bg-slate-50"
              >
                Mở {cutoffAudit.firstOut.code} →
              </button>
            </div>
          </div>

          {cutoffAudit.reasons.length > 0 && (
            <ul className="mt-3 space-y-1 text-xs font-semibold text-amber-950">
              {cutoffAudit.reasons.map((r, i) => (
                <li key={i} className="flex items-start gap-1.5">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" />
                  <span>{r}</span>
                </li>
              ))}
            </ul>
          )}

          {/* Side-by-side criterion comparison */}
          <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-100 bg-slate-50 text-[11px] text-slate-600">
                <tr>
                  <th className="px-3 py-2 font-semibold">Tiêu chí (Trọng số)</th>
                  <th className="px-3 py-2 font-semibold text-emerald-800">
                    #{cutoffAudit.cutoffN} {cutoffAudit.lastIn.code} (Đạt)
                  </th>
                  <th className="px-3 py-2 font-semibold text-rose-800">
                    #{cutoffAudit.cutoffN + 1} {cutoffAudit.firstOut.code} (Cận kề)
                  </th>
                  <th className="px-3 py-2 font-semibold">Chênh lệch</th>
                  {secondJudge && (
                    <th className="px-3 py-2 font-semibold">Bất đồng 2 BGK</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {cutoffAudit.criterionDeltas.map((cd) => {
                  const dIn = cutoffAudit.lastIn.disagreements.find(
                    (d) => d.criterionId === cd.criterionId
                  );
                  const dOut = cutoffAudit.firstOut.disagreements.find(
                    (d) => d.criterionId === cd.criterionId
                  );
                  return (
                    <tr key={cd.criterionId}>
                      <td className="px-3 py-2 font-semibold text-slate-800">
                        {cd.criterionName}{" "}
                        <span className="font-normal text-slate-400">
                          ({cd.weight}%)
                        </span>
                      </td>
                      <td className="px-3 py-2 font-bold text-emerald-700">
                        {cd.lastInAvg !== null ? `${cd.lastInAvg}/5` : "—"}
                      </td>
                      <td className="px-3 py-2 font-bold text-slate-700">
                        {cd.firstOutAvg !== null ? `${cd.firstOutAvg}/5` : "—"}
                      </td>
                      <td className="px-3 py-2 font-bold">
                        {cd.diff === null ? (
                          "—"
                        ) : (
                          <span
                            className={
                              cd.diff > 0
                                ? "text-emerald-700"
                                : cd.diff < 0
                                  ? "text-rose-700"
                                  : "text-slate-400"
                            }
                          >
                            {cd.diff > 0 ? `+${cd.diff}` : cd.diff}
                          </span>
                        )}
                      </td>
                      {secondJudge && (
                        <td className="px-3 py-2 text-[11px]">
                          {dIn && (
                            <span className="mr-1 inline-block rounded bg-rose-100 px-1.5 py-0.5 font-bold text-rose-800">
                              {cutoffAudit.lastIn.code}: {dIn.score1} vs {dIn.score2}
                            </span>
                          )}
                          {dOut && (
                            <span className="inline-block rounded bg-rose-100 px-1.5 py-0.5 font-bold text-rose-800">
                              {cutoffAudit.firstOut.code}: {dOut.score1} vs {dOut.score2}
                            </span>
                          )}
                          {!dIn && !dOut && (
                            <span className="text-slate-400">Đồng thuận</span>
                          )}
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
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] text-slate-600">
              <tr>
                <th className="px-4 py-2.5 font-bold">Hạng</th>
                <th className="px-3 py-2.5 font-bold">Mã đội</th>
                <th className="px-3 py-2.5 font-bold">{judgeAlias}</th>
                {secondJudge && (
                  <th className="px-3 py-2.5 font-bold">BGK #2</th>
                )}
                <th className="px-3 py-2.5 font-bold">Điểm TB</th>
                <th className="px-3 py-2.5 font-bold">Bất đồng / Cảnh báo công bằng</th>
                <th className="px-3 py-2.5 font-bold">Trích dẫn xác nhận</th>
                <th className="px-3 py-2.5 font-bold">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r, idx) => {
                const showCutoffDivider =
                  r.rank === cutoffN && rows[idx + 1]?.rank !== null;
                return (
                  <React.Fragment key={r.code}>
                    <tr className={r.inShortlist ? "bg-emerald-50/25" : "bg-white"}>
                      <td className="px-4 py-2.5 font-display font-extrabold text-[#0D2438]">
                        {r.rank !== null ? (
                          <span
                            className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs ${
                              r.inShortlist
                                ? "bg-emerald-600 text-white"
                                : "bg-slate-200 text-slate-700"
                            }`}
                          >
                            {r.rank}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 font-bold text-[#0D2438]">
                        {r.code}
                      </td>
                      <td className="px-3 py-2.5 font-semibold text-slate-700">
                        {r.judge1Score !== null ? `${r.judge1Score}/100` : "Chưa đủ"}
                      </td>
                      {secondJudge && (
                        <td className="px-3 py-2.5 font-semibold text-indigo-700">
                          {r.judge2Score !== null ? `${r.judge2Score}/100` : "—"}
                        </td>
                      )}
                      <td className="px-3 py-2.5 font-display text-sm font-extrabold text-[#0D2438]">
                        {r.finalScore !== null ? `${r.finalScore}` : "—"}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex flex-wrap gap-1">
                          {r.disagreements.map((d) => (
                            <span
                              key={d.criterionId}
                              className="inline-flex items-center gap-1 rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-800"
                            >
                              Lệch {d.criterionName}: {d.score1} vs {d.score2}
                            </span>
                          ))}
                          {r.hasScanOrParseWarning && (
                            <span
                              className="inline-flex items-center gap-1 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-900"
                              title="Không tự động xếp loại yếu chỉ vì trang scan/lỗi parse"
                            >
                              <AlertTriangle className="h-3 w-3" /> PDF Scan (xem tay)
                            </span>
                          )}
                          {r.hasPageLimitFail && (
                            <span className="rounded bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700 border border-rose-200">
                              Vượt trang
                            </span>
                          )}
                          {r.isStaleRubric && (
                            <span className="rounded bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700 border border-rose-200">
                              Rubric cũ
                            </span>
                          )}
                          {r.hasAdvisoryFlags && (
                            <span className="inline-flex items-center gap-0.5 rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 border border-amber-200">
                              <ShieldAlert className="h-3 w-3" /> Advisory
                            </span>
                          )}
                          {r.disagreements.length === 0 &&
                            !r.hasScanOrParseWarning &&
                            !r.hasPageLimitFail &&
                            !r.isStaleRubric &&
                            !r.hasAdvisoryFlags && (
                              <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700">
                                <CheckCircle2 className="h-3 w-3" /> Sạch
                              </span>
                            )}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-slate-600">
                        <strong>{r.confirmedQuotesCount}</strong> quote
                      </td>
                      <td className="px-3 py-2.5">
                        <button
                          type="button"
                          onClick={() => onOpenTeam(r.code)}
                          className="inline-flex items-center gap-0.5 font-semibold text-[#F25C3B] hover:underline"
                        >
                          Mở chi tiết <ArrowUpRight className="h-3 w-3" />
                        </button>
                      </td>
                    </tr>
                    {showCutoffDivider && (
                      <tr>
                        <td
                          colSpan={secondJudge ? 8 : 7}
                          className="bg-[#0D2438] px-4 py-1 text-center text-[10px] font-bold uppercase tracking-widest text-white"
                        >
                          ▲ Vạch cắt Top {cutoffN} (Đạt ngưỡng tuyển) · ▼ Dưới ngưỡng tuyển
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

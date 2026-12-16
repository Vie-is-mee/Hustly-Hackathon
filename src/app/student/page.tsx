"use client";

import React, { useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  FileUp,
  HelpCircle,
  Loader2,
  Lock,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useWorkspace } from "@/components/WorkspaceProvider";
import {
  MAX_REQUEST_JSON_BYTES,
  type StudentSparringResult,
} from "@/lib/schemas";
import {
  extractPdfFileClient,
  extractPdfUrlClient,
} from "@/lib/pdf/client-extractor";
import { validateUrlSyntaxClient } from "@/lib/verification/preflight-rules";
import { measureJsonBytes } from "@/lib/canonical-hash";

export default function StudentPreflightPage() {
  const {
    rubric,
    aiMode,
    setAiMode,
    recordUsage,
    studentDraft,
    setStudentDraft,
    clearStudentSession,
  } = useWorkspace();

  const [loadingSample, setLoadingSample] = useState(false);
  const [running, setRunning] = useState(false);
  const [errorBanner, setErrorBanner] = useState<{
    message: string;
    canSwitchSnapshot?: boolean;
  } | null>(null);

  const runSparring = async (
    draft = studentDraft,
    explicitMode?: "live" | "snapshot"
  ) => {
    if (!draft) return;
    const modeToUse = explicitMode ?? aiMode;
    setRunning(true);
    setErrorBanner(null);

    const payload = {
      rubric,
      pages: draft.pages,
      mode: modeToUse,
    };

    const bytes = measureJsonBytes(payload);
    if (bytes > MAX_REQUEST_JSON_BYTES) {
      setErrorBanner({
        message: `Payload (${(bytes / 1024).toFixed(1)}KB) vượt giới hạn 250KB của MVP.`,
      });
      setRunning(false);
      return;
    }

    try {
      const res = await fetch("/api/student/sparring", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorBanner({
          message: data.message || "Không thể chạy phản biện bản nháp.",
          canSwitchSnapshot: Boolean(data.canUsePresetSnapshot),
        });
        return;
      }

      const result = data as StudentSparringResult;
      recordUsage(result.usage);
      setStudentDraft((prev) => (prev ? { ...prev, sparringResult: result } : prev));
    } catch {
      setErrorBanner({
        message: "Lỗi kết nối khi gọi API phản biện bản nháp.",
      });
    } finally {
      setRunning(false);
    }
  };

  const handleLoadSampleDraft = async (
    code: "TEAM-03" | "TEAM-01",
    sampleUrl: string
  ) => {
    setLoadingSample(true);
    setErrorBanner(null);
    try {
      const extracted = await extractPdfUrlClient(
        `/samples/${code}.pdf`,
        `${code}.pdf`
      );
      const nextDraft = {
        fileName: `${code}.pdf`,
        pages: extracted.pages,
        totalPages: extracted.totalPages,
        pdfBytes: extracted.pdfBytes,
        prototypeUrl: sampleUrl,
      };
      setStudentDraft(nextDraft);
      await runSparring(nextDraft, aiMode);
    } catch (err) {
      setErrorBanner({
        message:
          err instanceof Error ? err.message : "Không thể tải bản nháp mẫu.",
      });
    } finally {
      setLoadingSample(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setErrorBanner(null);
    try {
      const extracted = await extractPdfFileClient(file);
      setStudentDraft({
        fileName: file.name,
        pages: extracted.pages,
        totalPages: extracted.totalPages,
        pdfBytes: extracted.pdfBytes,
        prototypeUrl: studentDraft?.prototypeUrl ?? "",
      });
    } catch {
      setErrorBanner({
        message: "Không thể đọc file PDF. Hãy đảm bảo đây là text-PDF hợp lệ.",
      });
    }
  };

  const urlCheck = studentDraft
    ? validateUrlSyntaxClient(studentDraft.prototypeUrl)
    : null;

  return (
    <div className="mx-auto max-w-5xl space-y-4 px-4 py-5 sm:px-6">
      {/* Workflow Separation Banner */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-display text-lg font-extrabold text-[#0D2438]">
                Student Private Preflight & Rubric Sparring
              </h1>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800 border border-emerald-200">
                <Lock className="h-3 w-3" /> Riêng tư · Tách biệt với BGK
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-600">
              Hoạt động ngay trên cả các cuộc thi nộp link ngoài. Kiểm tra lỗi kỹ thuật, phát hiện lỗ hổng dẫn chứng theo{" "}
              <strong>{rubric.competitionTitle}</strong> và tập duyệt 3 câu hỏi xoáy BGK trước deadline. Dữ liệu chỉ nằm trong phiên trình duyệt này, không chuyển sang luồng chấm thi.
            </p>
          </div>

          {studentDraft && (
            <button
              type="button"
              onClick={() => {
                clearStudentSession();
                setErrorBanner(null);
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Xóa bản nháp</span>
            </button>
          )}
        </div>

        {/* Upload & Quick Sample Controls */}
        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="md:col-span-6">
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-5 text-center transition hover:border-[#F25C3B] hover:bg-orange-50/30">
              <FileUp className="h-5 w-5 text-[#F25C3B]" />
              <span className="mt-1.5 text-xs font-bold text-[#0D2438]">
                {studentDraft
                  ? `Đang mở: ${studentDraft.fileName} (${studentDraft.totalPages} trang)`
                  : "Tải lên bản nháp PDF (≤ 20 trang, ≤ 60.000 ký tự)"}
              </span>
              <span className="mt-0.5 text-[11px] text-slate-500">
                Bấm để chọn text-PDF từ máy tính (xử lý cục bộ, không lưu server)
              </span>
              <input
                type="file"
                accept=".pdf,application/pdf"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>
          </div>

          <div className="flex flex-col justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 md:col-span-6">
            <div>
              <div className="text-xs font-bold text-[#0D2438]">
                Hoặc thử nhanh với bản nháp mẫu HACK@HUSTLY
              </div>
              <p className="mt-0.5 text-[11px] text-slate-500">
                So sánh bản nháp lỗi (2 trang + thiếu phỏng vấn) và bản nháp đạt chuẩn.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={loadingSample || running}
                onClick={() =>
                  handleLoadSampleDraft(
                    "TEAM-03",
                    "https://drive.google.com/drive/folders/demo-private-check"
                  )
                }
                className="rounded-lg bg-[#0D2438] px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                Thử bản lỗi (TEAM-03 · 2 trang)
              </button>
              <button
                type="button"
                disabled={loadingSample || running}
                onClick={() =>
                  handleLoadSampleDraft(
                    "TEAM-01",
                    "https://hustly-demo.vercel.app"
                  )
                }
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
              >
                Thử bản chuẩn (TEAM-01)
              </button>
            </div>
          </div>
        </div>

        {/* Client-side URL Syntax Check (Zero SSRF!) */}
        {studentDraft && (
          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/50 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-bold text-[#0D2438]">
                Kiểm tra cú pháp link Prototype / Google Drive (Chạy tại trình duyệt · Không SSRF)
              </label>
              {studentDraft.prototypeUrl.trim().startsWith("http") && (
                <a
                  href={studentDraft.prototypeUrl.trim()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#F25C3B] hover:underline"
                >
                  <span>Mở tab mới tự kiểm tra quyền</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              <input
                type="url"
                value={studentDraft.prototypeUrl}
                onChange={(e) =>
                  setStudentDraft((prev) =>
                    prev ? { ...prev, prototypeUrl: e.target.value } : prev
                  )
                }
                placeholder="https://your-prototype.vercel.app hoặc https://drive.google.com/..."
                className="min-w-[260px] flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-[#0D2438] focus:outline-none"
              />
              <button
                type="button"
                disabled={running}
                onClick={() => runSparring()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#F25C3B] px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#d94828] disabled:opacity-50"
              >
                {running ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                <span>
                  Chạy Phản biện Bản nháp ({aiMode === "live" ? "Live AI" : "Snapshot"})
                </span>
              </button>
            </div>
            {urlCheck && (
              <div
                className={`mt-2 flex items-start gap-2 rounded-lg border px-3 py-2 text-xs ${
                  urlCheck.status === "pass"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : urlCheck.status === "warn"
                      ? "border-amber-200 bg-amber-50 text-amber-900"
                      : "border-rose-200 bg-rose-50 text-rose-800"
                }`}
              >
                {urlCheck.status === "pass" ? (
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                ) : (
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                )}
                <div>
                  <div className="font-semibold">{urlCheck.message}</div>
                  {urlCheck.detail && (
                    <div className="text-[11px] opacity-90">{urlCheck.detail}</div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {errorBanner && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorBanner.message}</span>
          </div>
          {errorBanner.canSwitchSnapshot && studentDraft && (
            <button
              type="button"
              onClick={() => {
                setAiMode("snapshot");
                runSparring(studentDraft, "snapshot");
              }}
              className="rounded-lg bg-[#0D2438] px-3 py-1.5 text-xs font-bold text-white"
            >
              Xem bằng Demo Snapshot
            </button>
          )}
        </div>
      )}

      {/* Results */}
      {studentDraft?.sparringResult && (
        <div className="space-y-4">
          {/* 1. Deterministic Preflight Checklist */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-sm font-bold text-[#0D2438]">
                1. Kiểm tra Kỹ thuật Tất định (Zero-LLM · Chặn lỗi loại oan)
              </h2>
              <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                {studentDraft.sparringResult.usage.provider === "demo-snapshot"
                  ? "Demo Snapshot"
                  : `Live AI · ${studentDraft.sparringResult.usage.inputTokens + studentDraft.sparringResult.usage.outputTokens} tok`}
              </span>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {studentDraft.sparringResult.preflight.map((c) => (
                <div
                  key={c.code}
                  className={`flex items-start gap-2 rounded-lg border px-3 py-2.5 text-xs ${
                    c.status === "pass"
                      ? "border-emerald-200 bg-emerald-50/60 text-emerald-900"
                      : c.status === "warn"
                        ? "border-amber-200 bg-amber-50/70 text-amber-950"
                        : "border-rose-200 bg-rose-50 text-rose-900"
                  }`}
                >
                  {c.status === "pass" ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  ) : (
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  )}
                  <div>
                    <div className="font-semibold">{c.message}</div>
                    {c.detail && (
                      <div className="mt-0.5 text-[11px] opacity-90">{c.detail}</div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 2. 3 Mock Judge Q&A Stress-Test Questions */}
          {studentDraft.sparringResult.mockJudgeQuestions.length > 0 && (
            <div className="rounded-xl border border-orange-200 bg-orange-50/50 p-4 shadow-xs">
              <div className="flex items-center gap-2">
                <HelpCircle className="h-4 w-4 text-[#F25C3B]" />
                <h2 className="font-display text-sm font-bold text-[#0D2438]">
                  2. Ba câu hỏi xoáy giả lập Q&A từ Ban Giám Khảo
                </h2>
              </div>
              <div className="mt-3 grid grid-cols-1 gap-2.5 md:grid-cols-3">
                {studentDraft.sparringResult.mockJudgeQuestions.map((q, idx) => {
                  const cName =
                    rubric.criteria.find((c) => c.id === q.criterionId)?.name ??
                    q.criterionId;
                  return (
                    <div
                      key={idx}
                      className="rounded-lg border border-orange-200/80 bg-white p-3 text-xs"
                    >
                      <span className="rounded bg-[#0D2438] px-1.5 py-0.5 text-[10px] font-bold text-white">
                        Câu {idx + 1} · {cName}
                      </span>
                      <p className="mt-2 font-bold leading-snug text-[#0D2438]">
                        “{q.question}”
                      </p>
                      <p className="mt-1.5 text-[11px] text-slate-600">
                        <strong>Vì sao BGK hỏi:</strong> {q.whyJudgeAsks}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 3. Rubric Evidence Gaps (NO AI score, NO rewriting!) */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <h2 className="font-display text-sm font-bold text-[#0D2438]">
              3. Đối chiếu khoảng trống dẫn chứng theo từng tiêu chí Rubric
            </h2>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Hệ thống không chấm điểm dự đoán và không viết hộ bài — chỉ chỉ rõ dẫn chứng đã có và điểm cần tự củng cố so với mức 5/5.
            </p>

            <div className="mt-3 space-y-2.5">
              {rubric.criteria.map((c) => {
                const gap = studentDraft.sparringResult?.criterionGaps.find(
                  (g) => g.criterionId === c.id
                );
                return (
                  <div
                    key={c.id}
                    className="rounded-lg border border-slate-200 p-3.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-[#0D2438] px-2 py-0.5 text-[11px] font-bold text-white">
                          {c.weight}%
                        </span>
                        <span className="font-display font-bold text-[#0D2438]">
                          {c.name}
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-500">
                        Mức 5: {c.anchor5}
                      </span>
                    </div>

                    {gap && gap.verifiedQuotes.length > 0 ? (
                      <div className="mt-2 rounded bg-emerald-50/60 px-2.5 py-2 text-[11px] text-slate-700 border border-emerald-100">
                        <strong className="text-emerald-800">
                          Dẫn chứng tìm thấy (Trang {gap.verifiedQuotes[0].pageNumber}):
                        </strong>{" "}
                        “{gap.verifiedQuotes[0].quote}”
                      </div>
                    ) : (
                      <div className="mt-2 rounded bg-amber-50/70 px-2.5 py-2 text-[11px] font-medium text-amber-900 border border-amber-200">
                        Chưa tìm thấy dẫn chứng nguyên văn cho tiêu chí này trong bản nháp.
                      </div>
                    )}

                    {gap && gap.missingElements.length > 0 && (
                      <ul className="mt-2 list-disc space-y-1 pl-4 text-slate-700">
                        {gap.missingElements.map((m, i) => (
                          <li key={i}>{m}</li>
                        ))}
                      </ul>
                    )}

                    {gap?.selfCheckPrompt && (
                      <p className="mt-2 text-[11px] font-medium text-[#0D2438]">
                        → Gợi ý tự rà soát: {gap.selfCheckPrompt}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

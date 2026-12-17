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
    <div className="mx-auto max-w-5xl space-y-5 px-4 py-6 sm:px-6">
      {/* Workflow Separation Card */}
      <div className="h-card p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-display text-xl font-extrabold text-[var(--h-ink)]">
                Student Private Preflight
              </h1>
              <span className="h-pill h-pill-green">
                <Lock className="h-3 w-3" /> Riêng tư · Tách biệt với BGK
              </span>
            </div>
            <p className="mt-1.5 max-w-3xl text-xs leading-relaxed text-[var(--h-ink-2)]">
              Hoạt động ngay trên cả các cuộc thi nộp link ngoài. Kiểm tra lỗi
              kỹ thuật, phát hiện lỗ hổng dẫn chứng theo{" "}
              <strong className="text-[var(--h-ink)]">
                {rubric.competitionTitle}
              </strong>{" "}
              và tập duyệt 3 câu hỏi xoáy BGK trước deadline. Dữ liệu chỉ nằm
              trong phiên trình duyệt này, không chuyển sang luồng chấm thi.
            </p>
          </div>

          {studentDraft && (
            <button
              type="button"
              onClick={() => {
                clearStudentSession();
                setErrorBanner(null);
              }}
              className="h-btn h-btn-danger px-3.5 py-2 text-xs"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Xóa bản nháp</span>
            </button>
          )}
        </div>

        {/* Upload & Quick Sample Controls */}
        <div className="mt-5 grid grid-cols-1 gap-3.5 md:grid-cols-12">
          <div className="md:col-span-6">
            <label className="h-dropzone flex h-full cursor-pointer flex-col items-center justify-center px-5 py-6 text-center">
              <div
                className="flex h-10 w-10 items-center justify-center rounded-2xl border"
                style={{
                  backgroundColor: "var(--h-coral-soft)",
                  borderColor: "var(--h-coral-border)",
                  color: "var(--h-coral-text)",
                }}
              >
                <FileUp className="h-5 w-5" />
              </div>
              <span className="font-display mt-2.5 text-xs font-bold text-[var(--h-ink)]">
                {studentDraft
                  ? `Đang mở: ${studentDraft.fileName} (${studentDraft.totalPages} trang)`
                  : "Tải lên bản nháp PDF (≤ 20 trang, ≤ 60.000 ký tự)"}
              </span>
              <span className="mt-1 text-[11px] text-[var(--h-ink-muted)]">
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

          <div className="h-panel flex flex-col justify-between gap-3.5 p-4 md:col-span-6">
            <div>
              <div className="font-display text-xs font-bold text-[var(--h-ink)]">
                Hoặc thử nhanh với bản nháp mẫu HACK@HUSTLY
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-[var(--h-ink-muted)]">
                So sánh bản nháp lỗi (vượt 2 trang + thiếu phỏng vấn) và bản nháp
                đạt chuẩn trong một cú bấm.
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
                className="h-btn h-btn-white px-4 py-2 text-xs"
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
                className="h-btn h-btn-ghost px-4 py-2 text-xs"
              >
                Thử bản chuẩn (TEAM-01)
              </button>
            </div>
          </div>
        </div>

        {/* Client-side URL Syntax Check (Hustlyspace signature rounded-full embedded pill bar) */}
        {studentDraft && (
          <div
            className="mt-5 border-t pt-5"
            style={{ borderColor: "var(--h-border)" }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-semibold text-[var(--h-ink)]">
                Kiểm tra cú pháp link Prototype / Google Drive (Chạy tại trình
                duyệt · Không SSRF)
              </label>
              {studentDraft.prototypeUrl.trim().startsWith("http") && (
                <a
                  href={studentDraft.prototypeUrl.trim()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--h-coral-text)] transition-opacity hover:opacity-80"
                >
                  <span>Mở tab mới tự kiểm tra quyền</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>

            <div className="h-pill-bar mt-2.5">
              <input
                type="url"
                value={studentDraft.prototypeUrl}
                onChange={(e) =>
                  setStudentDraft((prev) =>
                    prev ? { ...prev, prototypeUrl: e.target.value } : prev
                  )
                }
                placeholder="https://your-prototype.vercel.app hoặc https://drive.google.com/..."
                aria-label="Liên kết Prototype hoặc Google Drive"
                className="min-w-[220px] flex-1 bg-transparent px-1 py-2 text-xs text-[var(--h-ink)] focus:outline-none"
              />
              <button
                type="button"
                disabled={running}
                onClick={() => runSparring()}
                className="h-btn h-btn-coral px-5 py-2.5 text-xs"
              >
                {running ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                <span>
                  Chạy Phản biện ({aiMode === "live" ? "Live AI" : "Snapshot"})
                </span>
              </button>
            </div>

            {urlCheck && (
              <div
                className={`h-alert mt-3 flex items-start gap-2.5 px-4 py-2.5 text-xs ${
                  urlCheck.status === "pass"
                    ? "h-alert-green"
                    : urlCheck.status === "warn"
                      ? "h-alert-amber"
                      : "h-alert-red"
                }`}
              >
                {urlCheck.status === "pass" ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                ) : (
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                )}
                <div>
                  <div className="font-semibold">{urlCheck.message}</div>
                  {urlCheck.detail && (
                    <div className="mt-0.5 text-[11px] opacity-90">
                      {urlCheck.detail}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {errorBanner && (
        <div className="h-alert h-alert-red flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs">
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
              className="h-btn h-btn-white px-3.5 py-1.5 text-xs"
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
          <div className="h-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-sm font-bold text-[var(--h-ink)]">
                1. Kiểm tra Kỹ thuật Tất định (Zero-LLM · Chặn lỗi loại oan)
              </h2>
              <span className="h-pill font-num text-[10.5px]">
                {studentDraft.sparringResult.usage.provider === "demo-snapshot"
                  ? "Demo Snapshot"
                  : `Live AI · ${
                      studentDraft.sparringResult.usage.inputTokens +
                      studentDraft.sparringResult.usage.outputTokens
                    } tok`}
              </span>
            </div>

            <div className="mt-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {studentDraft.sparringResult.preflight.map((c) => (
                <div
                  key={c.code}
                  className={`h-alert flex items-start gap-2.5 px-3.5 py-3 text-xs ${
                    c.status === "pass"
                      ? "h-alert-green"
                      : c.status === "warn"
                        ? "h-alert-amber"
                        : "h-alert-red"
                  }`}
                >
                  {c.status === "pass" ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  ) : (
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  )}
                  <div>
                    <div className="font-semibold">{c.message}</div>
                    {c.detail && (
                      <div className="mt-0.5 text-[11px] opacity-90">
                        {c.detail}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 2. 3 Mock Judge Q&A Stress-Test Questions */}
          {studentDraft.sparringResult.mockJudgeQuestions.length > 0 && (
            <div
              className="h-card p-5"
              style={{ borderColor: "var(--h-coral-border)" }}
            >
              <div className="flex items-center gap-2">
                <HelpCircle className="h-4 w-4 text-[var(--h-coral-text)]" />
                <h2 className="font-display text-sm font-bold text-[var(--h-ink)]">
                  2. Ba câu hỏi xoáy giả lập Q&amp;A từ Ban Giám Khảo
                </h2>
              </div>
              <div className="mt-3.5 grid grid-cols-1 gap-3 md:grid-cols-3">
                {studentDraft.sparringResult.mockJudgeQuestions.map(
                  (q, idx) => {
                    const cName =
                      rubric.criteria.find((c) => c.id === q.criterionId)
                        ?.name ?? q.criterionId;
                    return (
                      <div
                        key={idx}
                        className="h-panel flex flex-col justify-between p-4 text-xs"
                      >
                        <div>
                          <span className="h-pill h-pill-coral text-[10px]">
                            Câu {idx + 1} · {cName}
                          </span>
                          <p className="font-display mt-2.5 font-bold leading-snug text-[var(--h-ink)]">
                            “{q.question}”
                          </p>
                        </div>
                        <p className="mt-3 text-[11px] leading-relaxed text-[var(--h-ink-2)]">
                          <strong className="text-[var(--h-ink)]">
                            Vì sao BGK hỏi:
                          </strong>{" "}
                          {q.whyJudgeAsks}
                        </p>
                      </div>
                    );
                  }
                )}
              </div>
            </div>
          )}

          {/* 3. Rubric Evidence Gaps (NO AI score, NO rewriting!) */}
          <div className="h-card p-5">
            <h2 className="font-display text-sm font-bold text-[var(--h-ink)]">
              3. Đối chiếu khoảng trống dẫn chứng theo từng tiêu chí Rubric
            </h2>
            <p className="mt-1 text-[11px] text-[var(--h-ink-muted)]">
              Hệ thống không chấm điểm dự đoán và không viết hộ bài — chỉ chỉ rõ
              dẫn chứng đã có và điểm cần tự củng cố so với mức 5/5.
            </p>

            <div className="mt-4 space-y-3">
              {rubric.criteria.map((c) => {
                const gap = studentDraft.sparringResult?.criterionGaps.find(
                  (g) => g.criterionId === c.id
                );
                return (
                  <div key={c.id} className="h-panel p-4 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="h-pill font-num font-bold text-[var(--h-ink)]">
                          {c.weight}%
                        </span>
                        <span className="font-display font-bold text-[var(--h-ink)]">
                          {c.name}
                        </span>
                      </div>
                      <span className="text-[11px] text-[var(--h-ink-muted)]">
                        Mức 5: {c.anchor5}
                      </span>
                    </div>

                    {gap && gap.verifiedQuotes.length > 0 ? (
                      <div className="h-alert h-alert-green mt-2.5 px-3.5 py-2.5 text-[11.5px] leading-relaxed">
                        <strong>
                          Dẫn chứng tìm thấy (Trang{" "}
                          {gap.verifiedQuotes[0].pageNumber}):
                        </strong>{" "}
                        <span className="text-[var(--h-ink)]">
                          “{gap.verifiedQuotes[0].quote}”
                        </span>
                      </div>
                    ) : (
                      <div className="h-alert h-alert-amber mt-2.5 px-3.5 py-2.5 text-[11.5px] font-medium">
                        Chưa tìm thấy dẫn chứng nguyên văn cho tiêu chí này trong
                        bản nháp.
                      </div>
                    )}

                    {gap && gap.missingElements.length > 0 && (
                      <ul className="mt-2.5 list-disc space-y-1 pl-4 text-[var(--h-ink-2)]">
                        {gap.missingElements.map((m, i) => (
                          <li key={i}>{m}</li>
                        ))}
                      </ul>
                    )}

                    {gap?.selfCheckPrompt && (
                      <p className="mt-2.5 text-[11.5px] font-medium text-[var(--h-coral-text)]">
                        Gợi ý tự rà soát: {gap.selfCheckPrompt}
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

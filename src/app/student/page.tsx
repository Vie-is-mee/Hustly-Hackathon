"use client";

import React, { useId, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  FileUp,
  HelpCircle,
  Loader2,
  Lock,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useWorkspace } from "@/components/WorkspaceProvider";
import {
  MAX_PAGES_PER_PDF,
  MAX_REQUEST_JSON_BYTES,
  type StudentSparringResult,
} from "@/lib/schemas";
import {
  extractPdfFileClient,
  extractPdfUrlClient,
} from "@/lib/pdf/client-extractor";
import {
  runDeterministicPreflight,
  validateUrlSyntaxClient,
} from "@/lib/verification/preflight-rules";
import { measureJsonBytes } from "@/lib/canonical-hash";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";

export default function StudentPreflightPage() {
  const urlInputId = useId();
  const {
    rubric,
    aiMode,
    setAiMode,
    health,
    recordUsage,
    studentDraft,
    setStudentDraft,
    clearStudentSession,
  } = useWorkspace();

  const [loadingSample, setLoadingSample] = useState<"TEAM-03" | "TEAM-01" | null>(
    null
  );
  const [dragging, setDragging] = useState(false);
  const [running, setRunning] = useState(false);
  const [copiedChecklist, setCopiedChecklist] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [errorBanner, setErrorBanner] = useState<{
    message: string;
    canSwitchSnapshot?: boolean;
  } | null>(null);

  // Instant client-side deterministic preflight — never waits on or breaks behind AI API!
  const instantPreflight = useMemo(() => {
    if (!studentDraft) return [];
    return runDeterministicPreflight(rubric.rules, studentDraft.pages);
  }, [studentDraft, rubric.rules]);

  const isStaleRubric = Boolean(
    studentDraft?.sparringResult &&
      rubric.versionHash &&
      studentDraft.sparringResult.rubricVersionHash !== rubric.versionHash
  );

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
        message: `Dung lượng văn bản (${(bytes / 1024).toFixed(1)}KB) vượt giới hạn 250KB. Hãy rút gọn tài liệu trước khi phân tích AI.`,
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
      setStudentDraft((prev) =>
        prev ? { ...prev, sparringResult: result } : prev
      );
    } catch {
      setErrorBanner({
        message: "Lỗi kết nối khi gọi dịch vụ phân tích bản nháp.",
      });
    } finally {
      setRunning(false);
    }
  };

  const handleLoadSampleDraft = async (
    code: "TEAM-03" | "TEAM-01",
    sampleUrl: string
  ) => {
    setLoadingSample(code);
    setErrorBanner(null);
    try {
      const extracted = await extractPdfUrlClient(
        `/samples/${code}.pdf`,
        `${code}.pdf`
      );
      const nextDraft = {
        fileName: `${code}.pdf`,
        presetPdfUrl: `/samples/${code}.pdf`,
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
      setLoadingSample(null);
    }
  };

  const processFile = async (file: File | undefined) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".pdf")) {
      setErrorBanner({
        message: "Chỉ hỗ trợ tệp định dạng .pdf. Vui lòng chọn lại.",
      });
      return;
    }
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
        message:
          "Không thể đọc tệp PDF. Hãy đảm bảo tệp không bị hỏng, không có mật khẩu và có thể bôi đen chữ.",
      });
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    await processFile(file);
  };

  const urlCheck = studentDraft
    ? validateUrlSyntaxClient(studentDraft.prototypeUrl)
    : null;

  const handleCopyChecklist = async () => {
    if (!studentDraft) return;
    const lines = [
      `# Checklist tự kiểm tra — ${studentDraft.fileName}`,
      `Cuộc thi: ${rubric.competitionTitle}`,
      "",
      "## 1. Kiểm tra kỹ thuật",
      ...instantPreflight.map(
        (c) => `- [${c.status === "pass" ? "x" : " "}] ${c.message}`
      ),
    ];
    if (studentDraft.sparringResult) {
      lines.push("", "## 2. Câu hỏi xoáy dự kiến từ BGK");
      studentDraft.sparringResult.mockJudgeQuestions.forEach((q, i) => {
        lines.push(`${i + 1}. ${q.question}`);
      });
      lines.push("", "## 3. Điểm cần bổ sung theo Rubric");
      rubric.criteria.forEach((c) => {
        const gap = studentDraft.sparringResult?.criterionGaps.find(
          (g) => g.criterionId === c.id
        );
        lines.push(`- **${c.name} (${c.weight}%):**`);
        if (gap && gap.missingElements.length > 0) {
          gap.missingElements.forEach((m) => lines.push(`  - [ ] ${m}`));
        } else {
          lines.push("  - [x] Đã có dẫn chứng cơ bản, rà soát lại độ thuyết phục.");
        }
      });
    }
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopiedChecklist(true);
      setTimeout(() => setCopiedChecklist(false), 1800);
    } catch {
      setErrorBanner({
        message: "Trình duyệt chặn quyền sao chép tự động.",
      });
    }
  };

  const providerLabel = health.provider
    ? `${health.provider.toUpperCase()} (${health.model})`
    : "dịch vụ AI";

  const preflightList =
    studentDraft?.sparringResult?.preflight ?? instantPreflight;

  return (
    <div className="mx-auto max-w-5xl space-y-5 px-4 py-6 sm:px-6">
      {/* Workflow Separation & Upload Card */}
      <div className="h-card p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-display text-xl font-extrabold text-[var(--h-ink)]">
                Student Private Preflight
              </h1>
              <span className="h-pill h-pill-green">
                <Lock className="h-3 w-3" aria-hidden="true" /> Riêng tư · Tách
                biệt với BGK
              </span>
            </div>
            <p className="mt-1.5 max-w-[64ch] text-xs leading-relaxed text-[var(--h-ink-2)]">
              Hoạt động ngay cả với các cuộc thi nộp link ngoài. Tệp PDF gốc
              luôn giữ tại máy;{" "}
              {aiMode === "live" ? (
                <>
                  khi bạn bấm phân tích <strong>Live AI</strong>, chỉ phần văn bản
                  đã trích được gửi tạm thời (không lưu trữ) tới{" "}
                  <strong>{providerLabel}</strong> — tuyệt đối không chuyển sang
                  luồng chấm của BGK.
                </>
              ) : (
                <>
                  đang ở chế độ <strong>Snapshot ngoại tuyến</strong>, không gửi
                  dữ liệu ra ngoài.
                </>
              )}
            </p>
          </div>

          {studentDraft && (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="h-btn h-btn-danger px-3.5 py-2 text-xs"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Xóa bản nháp</span>
            </button>
          )}
        </div>

        {/* Upload Dropzone (real drag-and-drop + primary CTA) & Flat Sample Strip */}
        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-12">
          <div
            data-dragging={dragging ? "true" : "false"}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                setDragging(false);
              }
            }}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              processFile(e.dataTransfer.files?.[0]);
            }}
            className="h-dropzone flex flex-col items-center justify-center px-5 py-6 text-center md:col-span-7"
          >
            <div
              className="flex h-10 w-10 items-center justify-center rounded-2xl border"
              style={{
                backgroundColor: "var(--h-coral-soft)",
                borderColor: "var(--h-coral-border)",
                color: "var(--h-coral-text)",
              }}
            >
              <FileUp className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="font-display mt-2.5 text-sm font-bold text-[var(--h-ink)]">
              {studentDraft
                ? `Đang mở: ${studentDraft.fileName} (${studentDraft.totalPages} trang)`
                : "Kéo-thả bản nháp PDF vào đây"}
            </div>
            <p className="mt-1 max-w-[46ch] text-xs text-[var(--h-ink-muted)]">
              Hỗ trợ đọc tối đa {MAX_PAGES_PER_PDF} trang (PDF có thể chọn chữ) ·
              Quy định rubric hiện tại:{" "}
              <strong className="text-[var(--h-ink-2)]">
                {rubric.rules.maxPages
                  ? `≤ ${rubric.rules.maxPages} trang`
                  : "không giới hạn"}
              </strong>
              .
            </p>
            <label className="h-btn h-btn-white mt-4 cursor-pointer px-4 py-2 text-xs focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--h-focus-border)]">
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {studentDraft ? "Chọn tệp PDF khác" : "Chọn tệp PDF từ máy"}
              </span>
              <input
                type="file"
                accept=".pdf,application/pdf"
                onChange={handleFileUpload}
                className="sr-only"
              />
            </label>
          </div>

          <div
            className="flex flex-col justify-between gap-3.5 border-t pt-4 md:col-span-5 md:border-l md:border-t-0 md:pl-5 md:pt-0"
            style={{ borderColor: "var(--h-border)" }}
          >
            <div>
              <h2 className="font-display text-xs font-bold text-[var(--h-ink)]">
                Hoặc thử nhanh với bản nháp mẫu
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[var(--h-ink-muted)]">
                So sánh bản 2/1 trang (vượt giới hạn 1 trang, thiếu phỏng vấn) và
                bản đạt chuẩn của HACK@HUSTLY.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={loadingSample !== null || running}
                onClick={() =>
                  handleLoadSampleDraft(
                    "TEAM-03",
                    "https://drive.google.com/drive/folders/demo-private-check"
                  )
                }
                className="h-btn h-btn-ghost px-3.5 py-2 text-xs"
              >
                {loadingSample === "TEAM-03" && (
                  <Loader2
                    className="h-3.5 w-3.5 animate-spin"
                    aria-hidden="true"
                  />
                )}
                <span>Thử bản mẫu lỗi (2/1 trang)</span>
              </button>
              <button
                type="button"
                disabled={loadingSample !== null || running}
                onClick={() =>
                  handleLoadSampleDraft(
                    "TEAM-01",
                    "https://hustly-demo.vercel.app"
                  )
                }
                className="h-btn h-btn-ghost px-3.5 py-2 text-xs"
              >
                {loadingSample === "TEAM-01" && (
                  <Loader2
                    className="h-3.5 w-3.5 animate-spin"
                    aria-hidden="true"
                  />
                )}
                <span>Thử bản chuẩn (TEAM-01)</span>
              </button>
            </div>
          </div>
        </div>

        {/* Separated Actions: URL Syntax Check (client-only) + PDF AI Sparring CTA */}
        {studentDraft && (
          <div
            className="mt-5 space-y-4 border-t pt-5"
            style={{ borderColor: "var(--h-border)" }}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs font-bold text-[var(--h-ink)]">
                  Bước 1 · Phân tích nội dung bản nháp PDF theo Rubric
                </div>
                <p className="mt-0.5 text-xs text-[var(--h-ink-muted)]">
                  Chỉ đối chiếu tệp <strong>{studentDraft.fileName}</strong> (không
                  truy cập liên kết bên dưới).
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyChecklist}
                  className="h-btn h-btn-ghost px-3.5 py-2 text-xs"
                >
                  {copiedChecklist ? (
                    <Check
                      className="h-3.5 w-3.5 text-[var(--h-green-text)]"
                      aria-hidden="true"
                    />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>
                    {copiedChecklist ? "Đã sao chép" : "Sao chép checklist"}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={running}
                  onClick={() => runSparring()}
                  className="h-btn h-btn-coral px-5 py-2.5 text-xs"
                >
                  {running ? (
                    <Loader2
                      className="h-3.5 w-3.5 animate-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>
                    Chạy phản biện PDF ({aiMode === "live" ? "Live AI" : "Snapshot"})
                  </span>
                </button>
              </div>
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor={urlInputId}
                  className="text-xs font-semibold text-[var(--h-ink)]"
                >
                  Bước 2 (tùy chọn) · Kiểm tra định dạng link Prototype / Google
                  Drive (ngay trên trình duyệt)
                </label>
                {studentDraft.prototypeUrl.trim().startsWith("http") && (
                  <a
                    href={studentDraft.prototypeUrl.trim()}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[30px] items-center gap-1 rounded-full px-2 text-xs font-semibold text-[var(--h-coral-text)] hover:underline"
                  >
                    <span>Mở tab mới tự kiểm tra quyền</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                )}
              </div>

              <div className="h-pill-bar mt-2">
                <input
                  id={urlInputId}
                  type="url"
                  value={studentDraft.prototypeUrl}
                  onChange={(e) =>
                    setStudentDraft((prev) =>
                      prev ? { ...prev, prototypeUrl: e.target.value } : prev
                    )
                  }
                  placeholder="https://your-prototype.vercel.app hoặc https://drive.google.com/..."
                  className="min-w-[200px] flex-1 bg-transparent py-2 text-xs text-[var(--h-ink)] focus:outline-none"
                />
                {urlCheck && studentDraft.prototypeUrl.trim() && (
                  <span
                    className={`h-tag ${
                      urlCheck.status === "pass"
                        ? "h-tag-green"
                        : urlCheck.status === "warn"
                          ? "h-tag-amber"
                          : "h-tag-red"
                    }`}
                  >
                    {urlCheck.status === "pass"
                      ? "Định dạng hợp lệ"
                      : urlCheck.status === "warn"
                        ? "Cần kiểm tra quyền"
                        : "Sai định dạng"}
                  </span>
                )}
              </div>

              {urlCheck && studentDraft.prototypeUrl.trim() && (
                <div
                  role="status"
                  className={`h-alert mt-2.5 flex items-start gap-2.5 px-4 py-2.5 text-xs ${
                    urlCheck.status === "pass"
                      ? "h-alert-green"
                      : urlCheck.status === "warn"
                        ? "h-alert-amber"
                        : "h-alert-red"
                  }`}
                >
                  {urlCheck.status === "pass" ? (
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0"
                      aria-hidden="true"
                    />
                  ) : (
                    <AlertTriangle
                      className="mt-0.5 h-4 w-4 shrink-0"
                      aria-hidden="true"
                    />
                  )}
                  <div>
                    <div className="font-semibold">{urlCheck.message}</div>
                    {urlCheck.detail && (
                      <div className="mt-0.5">{urlCheck.detail}</div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Empty-state "Preflight Boarding Pass": shows active rubric before uploading */}
      {!studentDraft && (
        <section
          aria-labelledby="boarding-pass-heading"
          className="h-card p-5 sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <h2
                id="boarding-pass-heading"
                className="font-display text-sm font-bold text-[var(--h-ink)]"
              >
                Bài nháp sẽ được kiểm tra theo bộ tiêu chí này
              </h2>
              <p className="mt-0.5 text-pretty text-xs text-[var(--h-ink-muted)]">
                {rubric.competitionTitle} ·{" "}
                {rubric.rules.maxPages
                  ? `Giới hạn ${rubric.rules.maxPages} trang`
                  : "Không giới hạn số trang"}{" "}
                · Kiểm tra lỗi kỹ thuật tức thì trên máy trước khi phân tích&nbsp;AI.
              </p>
            </div>
            <Link
              href="/rubric"
              className="inline-flex min-h-[32px] items-center gap-1 rounded-full px-2 text-xs font-semibold text-[var(--h-coral-text)] hover:underline"
            >
              <span>Xem / sửa Rubric</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {rubric.criteria.map((c) => (
              <div key={c.id} className="h-panel-flat p-3.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display font-bold text-[var(--h-ink)]">
                    {c.name}
                  </span>
                  <span className="h-tag font-num font-bold text-[var(--h-ink)]">
                    {c.weight}%
                  </span>
                </div>
                <p className="mt-1.5 line-clamp-2 text-[var(--h-ink-2)]">
                  {c.description}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {errorBanner && (
        <div
          role="alert"
          className="h-alert h-alert-red flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorBanner.message}</span>
          </div>
          <div className="flex items-center gap-2">
            {errorBanner.canSwitchSnapshot && studentDraft && (
              <button
                type="button"
                onClick={() => {
                  setAiMode("snapshot");
                  runSparring(studentDraft, "snapshot");
                }}
                className="h-btn h-btn-white px-3.5 py-1.5 text-xs"
              >
                Xem bằng Snapshot
              </button>
            )}
            <button
              type="button"
              onClick={() => setErrorBanner(null)}
              className="inline-flex h-7 w-7 items-center justify-center rounded-full"
              aria-label="Đóng thông báo lỗi"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {isStaleRubric && (
        <div
          role="status"
          className="h-alert h-alert-amber flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs"
        >
          <span>
            Rubric vừa được thay đổi sau lần phân tích trước. Hãy bấm chạy lại
            phản biện PDF để cập nhật khoảng trống mới nhất.
          </span>
          <button
            type="button"
            disabled={running}
            onClick={() => runSparring()}
            className="h-btn h-btn-white px-3.5 py-1.5 text-xs"
          >
            Chạy lại ngay
          </button>
        </div>
      )}

      {/* 1. Instant Deterministic Preflight Checklist (renders as soon as PDF is loaded!) */}
      {studentDraft && preflightList.length > 0 && (
        <section className="h-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold text-[var(--h-ink)]">
              1. Kiểm tra kỹ thuật tức thì (chạy trên máy · chặn lỗi loại oan)
            </h2>
            <span className="h-tag font-num">
              {studentDraft.sparringResult
                ? studentDraft.sparringResult.usage.provider === "demo-snapshot"
                  ? "Snapshot"
                  : `Live AI · ${
                      studentDraft.sparringResult.usage.inputTokens +
                      studentDraft.sparringResult.usage.outputTokens
                    } tok`
                : "Chưa chạy AI"}
            </span>
          </div>

          <div className="mt-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {preflightList.map((c) => (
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
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0"
                    aria-hidden="true"
                  />
                ) : (
                  <AlertTriangle
                    className="mt-0.5 h-4 w-4 shrink-0"
                    aria-hidden="true"
                  />
                )}
                <div>
                  <div className="font-semibold">{c.message}</div>
                  {c.detail && <div className="mt-0.5">{c.detail}</div>}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* AI Sparring Results */}
      {studentDraft?.sparringResult && (
        <div className="space-y-4">
          {studentDraft.sparringResult.mockJudgeQuestions.length > 0 && (
            <section
              className="h-card p-5"
              style={{ borderColor: "var(--h-coral-border)" }}
            >
              <div className="flex items-center gap-2">
                <HelpCircle
                  className="h-4 w-4 text-[var(--h-coral-text)]"
                  aria-hidden="true"
                />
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
                        className="h-panel-flat flex flex-col justify-between p-4 text-xs"
                      >
                        <div>
                          <span className="h-tag h-tag-coral">
                            Câu {idx + 1} · {cName}
                          </span>
                          <p className="font-display mt-2.5 font-bold leading-snug text-[var(--h-ink)]">
                            “{q.question}”
                          </p>
                        </div>
                        <p className="mt-3 text-xs leading-relaxed text-[var(--h-ink-2)]">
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
            </section>
          )}

          <section className="h-card p-5">
            <h2 className="font-display text-sm font-bold text-[var(--h-ink)]">
              3. Đối chiếu khoảng trống dẫn chứng theo từng tiêu chí Rubric
            </h2>
            <p className="mt-1 max-w-[64ch] text-xs text-[var(--h-ink-muted)]">
              Hệ thống không chấm điểm dự đoán và không viết hộ bài — chỉ chỉ rõ
              dẫn chứng đã có và điểm cần tự củng cố so với mức 5/5.
            </p>

            <div className="mt-4 space-y-3">
              {rubric.criteria.map((c) => {
                const gap = studentDraft.sparringResult?.criterionGaps.find(
                  (g) => g.criterionId === c.id
                );
                return (
                  <div key={c.id} className="h-panel-flat p-4 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="h-tag font-num font-bold text-[var(--h-ink)]">
                          {c.weight}%
                        </span>
                        <span className="font-display font-bold text-[var(--h-ink)]">
                          {c.name}
                        </span>
                      </div>
                      <span className="text-xs text-[var(--h-ink-muted)]">
                        Mức 5: {c.anchor5}
                      </span>
                    </div>

                    {gap && gap.verifiedQuotes.length > 0 ? (
                      <div className="mt-2.5 space-y-2">
                        {gap.verifiedQuotes.map((vq, qi) => (
                          <div
                            key={qi}
                            className="h-alert h-alert-green px-3.5 py-2.5 text-xs leading-relaxed"
                          >
                            <strong>
                              Dẫn chứng {gap.verifiedQuotes.length > 1 ? `#${qi + 1} ` : ""}
                              (Trang {vq.pageNumber}):
                            </strong>{" "}
                            <span className="text-[var(--h-ink)]">
                              “{vq.quote}”
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="h-alert h-alert-amber mt-2.5 px-3.5 py-2.5 text-xs font-medium">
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
                      <p className="mt-2.5 text-xs font-medium text-[var(--h-coral-text)]">
                        Gợi ý tự rà soát: {gap.selfCheckPrompt}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      <ConfirmDialog
        open={confirmClear}
        title="Xóa bản nháp hiện tại?"
        description="Bản nháp PDF và toàn bộ kết quả phản biện trong phiên này sẽ bị xóa khỏi trình duyệt."
        confirmLabel="Xóa bản nháp"
        tone="danger"
        onConfirm={() => {
          setConfirmClear(false);
          clearStudentSession();
          setErrorBanner(null);
        }}
        onCancel={() => setConfirmClear(false)}
      />
    </div>
  );
}

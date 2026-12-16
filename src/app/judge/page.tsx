"use client";

import React, { useMemo, useState } from "react";
import {
  Download,
  FolderOpen,
  Loader2,
  Play,
  Sparkles,
  Timer,
  Trash2,
  Upload,
  AlertCircle,
} from "lucide-react";
import {
  useWorkspace,
  type JudgeSubmissionState,
} from "@/components/WorkspaceProvider";
import {
  MAX_BATCH_FILES_MVP,
  MAX_REQUEST_JSON_BYTES,
  type EvidenceMapResult,
  type FeedbackCard,
} from "@/lib/schemas";
import {
  extractPdfFileClient,
  extractPdfUrlClient,
} from "@/lib/pdf/client-extractor";
import { measureJsonBytes } from "@/lib/canonical-hash";
import { computeWeightedTotal } from "@/lib/verification/feedback-gate";
import { HACK_HUSTLY_SAMPLE_SUBMISSIONS } from "@/lib/presets/hack-hustly-2026";
import { PdfPageViewer } from "@/components/pdf/PdfPageViewer";
import { TriageTable } from "@/components/judge/TriageTable";
import { EvidenceMapPane } from "@/components/judge/EvidenceMapPane";
import { JudgeScoringPad } from "@/components/judge/JudgeScoringPad";
import { FeedbackPrintModal } from "@/components/judge/FeedbackPrintModal";

export default function JudgeWorkbenchPage() {
  const {
    rubric,
    aiMode,
    setAiMode,
    recordUsage,
    judgeSubmissions,
    setJudgeSubmissions,
    activeJudgeCode,
    setActiveJudgeCode,
    judgeAlias,
    setJudgeAlias,
    clearJudgeSession,
  } = useWorkspace();

  const [loadingPreset, setLoadingPreset] = useState(false);
  const [analyzingCode, setAnalyzingCode] = useState<string | null>(null);
  const [generatingFeedback, setGeneratingFeedback] = useState(false);
  const [errorBanner, setErrorBanner] = useState<{
    message: string;
    canSwitchSnapshot?: boolean;
  } | null>(null);
  const [viewerPage, setViewerPage] = useState(1);
  const [activeQuoteBanner, setActiveQuoteBanner] = useState<{
    criterionName: string;
    quote: string;
    pageNumber: number;
  } | null>(null);
  const [feedbackModalOpen, setFeedbackModalOpen] = useState(false);

  const activeSub = useMemo(
    () => judgeSubmissions.find((s) => s.code === activeJudgeCode) ?? null,
    [judgeSubmissions, activeJudgeCode]
  );

  // Run Evidence Map for a single submission (Invariant #3: each PDF sent in its own request!)
  const analyzeSubmission = async (
    sub: JudgeSubmissionState,
    explicitMode?: "live" | "snapshot"
  ) => {
    const modeToUse = explicitMode ?? aiMode;
    setErrorBanner(null);
    setAnalyzingCode(sub.code);

    const payload = {
      submissionCode: sub.code,
      rubric,
      pages: sub.pages,
      mode: modeToUse,
    };

    const bytes = measureJsonBytes(payload);
    if (bytes > MAX_REQUEST_JSON_BYTES) {
      setErrorBanner({
        message: `Bài ${sub.code} có dung lượng JSON ${(bytes / 1024).toFixed(1)}KB vượt giới hạn 250KB.`,
      });
      setAnalyzingCode(null);
      return;
    }

    try {
      const res = await fetch("/api/judge/evidence-map", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorBanner({
          message: data.message || "Không thể trích xuất Evidence Map.",
          canSwitchSnapshot: Boolean(data.canUsePresetSnapshot),
        });
        return;
      }

      const evMap = data as EvidenceMapResult;
      recordUsage(evMap.usage);

      setJudgeSubmissions((prev) =>
        prev.map((item) =>
          item.code === sub.code
            ? {
                ...item,
                evidenceMap: evMap,
                reviewStartedAt: item.reviewStartedAt ?? Date.now(),
              }
            : item
        )
      );
    } catch {
      setErrorBanner({
        message: "Lỗi kết nối tới server API. Vui lòng thử lại.",
      });
    } finally {
      setAnalyzingCode(null);
    }
  };

  // 1-Click load 5 official anonymized HACK@HUSTLY sample PDFs
  const handleLoadPresetCohort = async () => {
    setLoadingPreset(true);
    setErrorBanner(null);
    try {
      const loaded: JudgeSubmissionState[] = [];
      for (const sample of HACK_HUSTLY_SAMPLE_SUBMISSIONS) {
        const extracted = await extractPdfUrlClient(
          sample.pdfUrl,
          `${sample.code}.pdf`
        );
        loaded.push({
          code: sample.code,
          fileName: `${sample.code}.pdf`,
          scenarioTag: sample.scenarioTag,
          pages: extracted.pages,
          totalPages: extracted.totalPages,
          pdfBytes: extracted.pdfBytes,
          scores: {},
          quickNotesText: "",
        });
      }
      setJudgeSubmissions(loaded);
      setActiveJudgeCode(loaded[0].code);
      setViewerPage(1);
      setActiveQuoteBanner(null);

      // Immediately index the first sample so judges see the Aha! moment right away
      await analyzeSubmission(loaded[0], aiMode);
    } catch (err) {
      setErrorBanner({
        message:
          err instanceof Error ? err.message : "Không thể tải bộ 5 bài mẫu.",
      });
    } finally {
      setLoadingPreset(false);
    }
  };

  // Multi-PDF upload (<= 5 files, anonymized codes TEAM-U1..TEAM-U5)
  const handleUploadPdfs = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []).filter((f) =>
      f.name.toLowerCase().endsWith(".pdf")
    );
    e.target.value = "";
    if (files.length === 0) return;

    if (files.length > MAX_BATCH_FILES_MVP) {
      setErrorBanner({
        message: `MVP hỗ trợ tải tối đa ${MAX_BATCH_FILES_MVP} file PDF mỗi lượt (bạn vừa chọn ${files.length} file).`,
      });
      return;
    }

    setErrorBanner(null);
    const added: JudgeSubmissionState[] = [];
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      const extracted = await extractPdfFileClient(f);
      const code = `TEAM-U${judgeSubmissions.length + i + 1}`;
      added.push({
        code,
        fileName: f.name,
        scenarioTag: extracted.truncatedWarning
          ? "Vượt giới hạn trang/ký tự"
          : "Tải lên thủ công",
        pages: extracted.pages,
        totalPages: extracted.totalPages,
        pdfBytes: extracted.pdfBytes,
        scores: {},
        quickNotesText: "",
      });
    }

    setJudgeSubmissions((prev) => [...prev, ...added]);
    setActiveJudgeCode(added[0].code);
    setViewerPage(1);
    setActiveQuoteBanner(null);
  };

  const handleToggleConfirmEvidence = (criterionId: string, evidenceId: string) => {
    if (!activeSub?.evidenceMap) return;
    setJudgeSubmissions((prev) =>
      prev.map((item) => {
        if (item.code !== activeSub.code || !item.evidenceMap) return item;
        return {
          ...item,
          evidenceMap: {
            ...item.evidenceMap,
            criteriaMap: item.evidenceMap.criteriaMap.map((cm) => {
              if (cm.criterionId !== criterionId) return cm;
              return {
                ...cm,
                evidences: cm.evidences.map((ev) =>
                  ev.id === evidenceId && ev.verification === "EXACT"
                    ? { ...ev, judgeConfirmedRelevant: !ev.judgeConfirmedRelevant }
                    : ev
                ),
              };
            }),
          },
        };
      })
    );
  };

  const confirmedEvidences = useMemo(() => {
    if (!activeSub?.evidenceMap) return [];
    return activeSub.evidenceMap.criteriaMap
      .flatMap((c) => c.evidences)
      .filter((e) => e.verification === "EXACT" && e.judgeConfirmedRelevant);
  }, [activeSub]);

  const handleGenerateFeedback = async () => {
    if (!activeSub) return;
    setErrorBanner(null);
    setGeneratingFeedback(true);

    const quickNotes = activeSub.quickNotesText
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    const weightedTotal = computeWeightedTotal(rubric.criteria, activeSub.scores);

    try {
      const res = await fetch("/api/judge/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rubric,
          pages: activeSub.pages,
          mode: aiMode,
          evaluation: {
            submissionCode: activeSub.code,
            judgeAlias: judgeAlias.trim() || "BGK #1",
            scores: activeSub.scores,
            weightedTotal,
            quickNotes,
            confirmedEvidences,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorBanner({
          message: data.message || "Không thể tổng hợp Feedback Card.",
          canSwitchSnapshot: Boolean(data.canUseSnapshotFeedback),
        });
        return;
      }

      const card = data as FeedbackCard;
      recordUsage(card.usage);

      setJudgeSubmissions((prev) =>
        prev.map((item) =>
          item.code === activeSub.code
            ? {
                ...item,
                feedbackCard: card,
                reviewCompletedMs: item.reviewStartedAt
                  ? Date.now() - item.reviewStartedAt
                  : undefined,
              }
            : item
        )
      );
      setFeedbackModalOpen(true);
    } catch {
      setErrorBanner({
        message: "Lỗi kết nối khi tạo Feedback Card.",
      });
    } finally {
      setGeneratingFeedback(false);
    }
  };

  const handleExportSessionJson = () => {
    const exportPayload = {
      exportedAt: new Date().toISOString(),
      workspaceNotice:
        "Single-device, single-session MVP export (chỉ chứa dữ liệu đánh giá ẩn danh, không kèm file PDF nhị phân).",
      rubricTitle: rubric.competitionTitle,
      rubricVersionHash: rubric.versionHash,
      judgeAlias,
      evaluations: judgeSubmissions.map((s) => ({
        code: s.code,
        fileName: s.fileName,
        totalPages: s.totalPages,
        scores: s.scores,
        quickNotes: s.quickNotesText,
        reviewDurationSec: s.reviewCompletedMs
          ? Math.round(s.reviewCompletedMs / 1000)
          : null,
        feedbackApproved: Boolean(s.feedbackCard?.approvedByJudge),
        feedbackCard: s.feedbackCard ?? null,
      })),
    };
    const blob = new Blob([JSON.stringify(exportPayload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `hustly-judge-session-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto max-w-[1440px] space-y-4 px-4 py-5 sm:px-6">
      {/* Top Action Header */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-display text-lg font-extrabold text-[#0D2438]">
              Judge Workbench · Bàn làm việc Dẫn chứng & Phản hồi
            </h1>
            <span className="rounded-full bg-orange-50 px-2.5 py-0.5 text-[11px] font-bold text-[#F25C3B] border border-orange-200">
              Zero Migration
            </span>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            Rubric đang dùng: <strong className="text-slate-700">{rubric.competitionTitle}</strong> · Phiên làm việc trên trình duyệt (single-device, tách biệt hoàn toàn với tab Sinh viên).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={loadingPreset}
            onClick={handleLoadPresetCohort}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#F25C3B] px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#d94828] disabled:opacity-50"
          >
            {loadingPreset ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <FolderOpen className="h-3.5 w-3.5" />
            )}
            <span>Nạp 5 bài mẫu HACK@HUSTLY</span>
          </button>

          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
            <Upload className="h-3.5 w-3.5" />
            <span>Tải 1–5 PDF ẩn danh</span>
            <input
              type="file"
              accept=".pdf,application/pdf"
              multiple
              onChange={handleUploadPdfs}
              className="hidden"
            />
          </label>

          {judgeSubmissions.length > 0 && (
            <>
              <button
                type="button"
                onClick={handleExportSessionJson}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
                title="Xuất kết quả phiên đánh giá sang JSON"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Xuất JSON</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  clearJudgeSession();
                  setActiveQuoteBanner(null);
                  setErrorBanner(null);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Xóa phiên</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Error / Fail-closed Notice */}
      {errorBanner && (
        <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorBanner.message}</span>
          </div>
          {errorBanner.canSwitchSnapshot && activeSub && (
            <button
              type="button"
              onClick={() => {
                setAiMode("snapshot");
                analyzeSubmission(activeSub, "snapshot");
              }}
              className="rounded-lg bg-[#0D2438] px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-800"
            >
              Chạy bằng Demo Snapshot ngay
            </button>
          )}
        </div>
      )}

      {/* Triage Table */}
      <TriageTable
        submissions={judgeSubmissions}
        activeCode={activeJudgeCode}
        rubric={rubric}
        onSelect={(code) => {
          setActiveJudgeCode(code);
          setViewerPage(1);
          setActiveQuoteBanner(null);
        }}
      />

      {/* Empty State */}
      {!activeSub ? (
        <div className="no-print flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-orange-50 text-[#F25C3B]">
            <Sparkles className="h-6 w-6" />
          </div>
          <h2 className="mt-4 font-display text-base font-bold text-[#0D2438]">
            Bắt đầu trải nghiệm Bàn làm việc BGK trong 1 cú bấm
          </h2>
          <p className="mt-1.5 max-w-lg text-xs leading-relaxed text-slate-600">
            Nhấn <strong>“Nạp 5 bài mẫu HACK@HUSTLY”</strong> để thử đủ 5 kịch bản thực chiến (bài mạnh, bài thiếu Insight, bài vượt 2 trang & lặp câu, bài chứa Prompt Injection ẩn, bài sơ sài) hoặc tải lên file text-PDF của riêng bạn.
          </p>
          <button
            type="button"
            disabled={loadingPreset}
            onClick={handleLoadPresetCohort}
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#0D2438] px-5 py-2.5 text-xs font-bold text-white hover:bg-slate-800"
          >
            {loadingPreset ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Play className="h-4 w-4" />
            )}
            <span>Nạp bộ 5 đội mẫu HACK@HUSTLY ngay</span>
          </button>
        </div>
      ) : (
        /* Split-Screen Core Workbench */
        <div className="no-print grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* LEFT PANE: Evidence Map + Human Judge Scoring Pad */}
          <div className="space-y-4 lg:col-span-6">
            {/* Active Team Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-2xs">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-display text-base font-extrabold text-[#0D2438]">
                    {activeSub.code}
                  </span>
                  <span className="text-xs text-slate-500">
                    ({activeSub.fileName} · {activeSub.totalPages} trang)
                  </span>
                </div>
                {activeSub.reviewCompletedMs && (
                  <div className="mt-0.5 flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                    <Timer className="h-3 w-3" />
                    <span>
                      Thời gian hoàn tất chấm & tạo feedback đo thực tế:{" "}
                      {Math.max(1, Math.round(activeSub.reviewCompletedMs / 1000))} giây
                    </span>
                  </div>
                )}
              </div>

              <button
                type="button"
                disabled={analyzingCode === activeSub.code}
                onClick={() => analyzeSubmission(activeSub)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D2438] px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {analyzingCode === activeSub.code ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5 text-[#F25C3B]" />
                )}
                <span>
                  {activeSub.evidenceMap
                    ? `Chạy lại Evidence Map (${aiMode === "live" ? "Live AI" : "Snapshot"})`
                    : `Lập chỉ mục Dẫn chứng (${aiMode === "live" ? "Live AI" : "Snapshot"})`}
                </span>
              </button>
            </div>

            {activeSub.evidenceMap ? (
              <EvidenceMapPane
                rubric={rubric}
                evidenceMap={activeSub.evidenceMap}
                onJumpToPage={(pageNumber, criterionName, quote) => {
                  setViewerPage(pageNumber);
                  setActiveQuoteBanner({ criterionName, quote, pageNumber });
                }}
                onToggleConfirmEvidence={handleToggleConfirmEvidence}
              />
            ) : (
              <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-600">
                Nhấn <strong>“Lập chỉ mục Dẫn chứng”</strong> ở trên để trích xuất nguyên văn các đoạn liên quan theo 6 tiêu chí Rubric (tuyệt đối không chấm điểm thay BGK).
              </div>
            )}

            <JudgeScoringPad
              rubric={rubric}
              judgeAlias={judgeAlias}
              onJudgeAliasChange={setJudgeAlias}
              scores={activeSub.scores}
              onScoreChange={(criterionId, score) => {
                setJudgeSubmissions((prev) =>
                  prev.map((item) =>
                    item.code === activeSub.code
                      ? {
                          ...item,
                          scores: { ...item.scores, [criterionId]: score },
                        }
                      : item
                  )
                );
              }}
              quickNotesText={activeSub.quickNotesText}
              onQuickNotesChange={(text) => {
                setJudgeSubmissions((prev) =>
                  prev.map((item) =>
                    item.code === activeSub.code
                      ? { ...item, quickNotesText: text }
                      : item
                  )
                );
              }}
              confirmedCount={confirmedEvidences.length}
              generating={generatingFeedback}
              onGenerateFeedback={handleGenerateFeedback}
              hasExistingFeedback={Boolean(activeSub.feedbackCard)}
              onOpenFeedbackModal={() => setFeedbackModalOpen(true)}
            />
          </div>

          {/* RIGHT PANE: Sticky PDF Page-Jump Viewer */}
          <div className="lg:col-span-6">
            <div className="lg:sticky lg:top-16 lg:h-[calc(100vh-5.5rem)]">
              <PdfPageViewer
                pdfBytes={activeSub.pdfBytes}
                fileName={activeSub.fileName}
                currentPage={viewerPage}
                totalPages={activeSub.totalPages}
                onPageChange={(p) => setViewerPage(p)}
                activeQuoteBanner={activeQuoteBanner}
              />
            </div>
          </div>
        </div>
      )}

      {/* Human-in-the-Loop Feedback Approval & Print Modal */}
      {feedbackModalOpen && activeSub?.feedbackCard && (
        <FeedbackPrintModal
          card={activeSub.feedbackCard}
          judgeAlias={judgeAlias.trim() || "BGK #1"}
          onUpdateCard={(updated) => {
            setJudgeSubmissions((prev) =>
              prev.map((item) =>
                item.code === activeSub.code
                  ? { ...item, feedbackCard: updated }
                  : item
              )
            );
          }}
          onClose={() => setFeedbackModalOpen(false)}
        />
      )}
    </div>
  );
}

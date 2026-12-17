"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Download,
  FileUp,
  FolderOpen,
  Info,
  Layers,
  Loader2,
  Play,
  Scale,
  Sparkles,
  Square,
  Timer,
  Trash2,
  Trophy,
  Upload,
} from "lucide-react";
import {
  useWorkspace,
  type JudgeSubmissionState,
} from "@/components/WorkspaceProvider";
import {
  ExportedJudgeSessionSchema,
  MAX_BATCH_FILES_MVP,
  MAX_REQUEST_JSON_BYTES,
  type EvidenceMapResult,
  type FeedbackCard,
  type JudgeEvidenceDecision,
} from "@/lib/schemas";
import {
  extractPdfFileClient,
  extractPdfUrlClient,
} from "@/lib/pdf/client-extractor";
import { measureJsonBytes } from "@/lib/canonical-hash";
import { computeWeightedTotal } from "@/lib/verification/feedback-gate";
import { buildLeaderboard } from "@/lib/decision-board";
import { HACK_HUSTLY_SAMPLE_SUBMISSIONS } from "@/lib/presets/hack-hustly-2026";
import { PdfPageViewer } from "@/components/pdf/PdfPageViewer";
import { TriageTable } from "@/components/judge/TriageTable";
import { EvidenceMapPane } from "@/components/judge/EvidenceMapPane";
import { JudgeScoringPad } from "@/components/judge/JudgeScoringPad";
import { FeedbackPrintModal } from "@/components/judge/FeedbackPrintModal";
import { RoundDecisionBoard } from "@/components/judge/RoundDecisionBoard";
import { PrivacyIntegrationModal } from "@/components/judge/PrivacyIntegrationModal";

const DEMO_JUDGE1_SCORES: Record<
  string,
  { scores: Record<string, number>; notes: string }
> = {
  "TEAM-01": {
    scores: {
      feasibility: 5,
      insight: 4,
      vision: 4,
      creativity: 4,
      product_understanding: 5,
      prototype_ai: 5,
    },
    notes:
      "Bám sát nỗi đau thật của cả SV & BTC, có số liệu khảo sát 10 SV và 4 CLB.\nCần bổ sung phép đo thời gian chấm thực tế trước/sau ở Demo Day.",
  },
  "TEAM-02": {
    scores: {
      feasibility: 4,
      insight: 4, // Deliberately diverges >=2 from BGK #2 (score 2) to showcase Cutoff Audit!
      vision: 3,
      creativity: 3,
      product_understanding: 3,
      prototype_ai: 3,
    },
    notes:
      "Ý tưởng không gian làm việc nhóm gọn gàng, khả thi trong 2 tháng.\nTuy nhiên cần thêm bằng chứng khảo sát thay vì giả định chủ quan.",
  },
  "TEAM-03": {
    scores: {
      feasibility: 4, // Deliberately diverges >=2 from BGK #2 (score 2) to showcase Cutoff Audit!
      insight: 2,
      vision: 4,
      creativity: 4,
      product_understanding: 4,
      prototype_ai: 3,
    },
    notes:
      "Tận dụng 77,8% cuộc thi đã kết thúc là góc nhìn tốt, nhưng bài vượt 2 trang A4 và chưa phỏng vấn người dùng.",
  },
  "TEAM-04": {
    scores: {
      feasibility: 3,
      insight: 2,
      vision: 3,
      creativity: 2,
      product_understanding: 3,
      prototype_ai: 2,
    },
    notes:
      "Giải pháp tạo FAQ/post còn cơ bản. Lưu ý phát hiện cảnh báo tham khảo prompt injection ở trang 1.",
  },
  "TEAM-05": {
    scores: {
      feasibility: 2,
      insight: 1,
      vision: 1,
      creativity: 1,
      product_understanding: 2,
      prototype_ai: 1,
    },
    notes:
      "Chỉ gắn chatbot tìm cuộc thi chưa giải quyết được gốc rễ; thu phí VIP sinh viên mâu thuẫn với định vị miễn phí của Hustly.",
  },
};

export default function JudgeWorkbenchPage() {
  const {
    rubric,
    aiMode,
    setAiMode,
    health,
    recordUsage,
    judgeSubmissions,
    setJudgeSubmissions,
    activeJudgeCode,
    setActiveJudgeCode,
    judgeAlias,
    setJudgeAlias,
    secondJudgeSession,
    setSecondJudgeSession,
    restoredFromStorage,
    clearJudgeSession,
  } = useWorkspace();

  const [subTab, setSubTab] = useState<"workbench" | "decision">("workbench");
  const [loadingPreset, setLoadingPreset] = useState(false);
  const [analyzingCode, setAnalyzingCode] = useState<string | null>(null);
  const [batchProgress, setBatchProgress] = useState<{
    done: number;
    total: number;
    running: boolean;
  } | null>(null);
  const batchCancelRef = useRef(false);
  // Race-condition guard: maps submissionCode -> monotonic request sequence ID
  const reqSeqRef = useRef<Map<string, number>>(new Map());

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
    nonce: number;
  } | null>(null);
  const [feedbackModalOpen, setFeedbackModalOpen] = useState(false);
  const [privacyModalOpen, setPrivacyModalOpen] = useState(false);

  const activeSub = useMemo(
    () => judgeSubmissions.find((s) => s.code === activeJudgeCode) ?? null,
    [judgeSubmissions, activeJudgeCode]
  );

  const isActiveStaleRubric = Boolean(
    activeSub?.evidenceMap &&
      rubric.versionHash &&
      activeSub.evidenceMap.rubricVersionHash !== rubric.versionHash
  );

  const { cutoffAudit } = useMemo(
    () => buildLeaderboard(judgeSubmissions, rubric, secondJudgeSession, 2),
    [judgeSubmissions, rubric, secondJudgeSession]
  );

  // Run Evidence Map for a single submission with race-condition protection (P0 Fix)
  const analyzeSubmission = async (
    sub: JudgeSubmissionState,
    explicitMode?: "live" | "snapshot"
  ): Promise<boolean> => {
    const modeToUse = explicitMode ?? aiMode;
    const seq = (reqSeqRef.current.get(sub.code) ?? 0) + 1;
    reqSeqRef.current.set(sub.code, seq);
    const snapshotRubricHash = rubric.versionHash;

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
      if (reqSeqRef.current.get(sub.code) === seq) setAnalyzingCode(null);
      return false;
    }

    try {
      const res = await fetch("/api/judge/evidence-map", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      // Discard stale late-arriving response if a newer request was fired for this team
      if (reqSeqRef.current.get(sub.code) !== seq) return false;

      if (!res.ok) {
        setErrorBanner({
          message: `[${sub.code}] ${data.message || "Không thể trích xuất Evidence Map."}`,
          canSwitchSnapshot: Boolean(data.canUsePresetSnapshot),
        });
        return false;
      }

      const evMap = data as EvidenceMapResult;
      recordUsage(evMap.usage);

      setJudgeSubmissions((prev) =>
        prev.map((item) => {
          if (item.code !== sub.code) return item;
          // Guard against rubric changing mid-flight
          if (snapshotRubricHash && evMap.rubricVersionHash !== snapshotRubricHash) {
            return item;
          }
          return {
            ...item,
            evidenceMap: evMap,
            reviewStartedAt: item.reviewStartedAt ?? Date.now(),
          };
        })
      );
      return true;
    } catch {
      if (reqSeqRef.current.get(sub.code) === seq) {
        setErrorBanner({
          message: `[${sub.code}] Lỗi kết nối tới server API.`,
        });
      }
      return false;
    } finally {
      if (reqSeqRef.current.get(sub.code) === seq) {
        setAnalyzingCode((cur) => (cur === sub.code ? null : cur));
      }
    }
  };

  // Batch Run All with bounded concurrency = 2 + cancel (Upgrade ③)
  const handleBatchRunAll = async (explicitMode?: "live" | "snapshot") => {
    const targets = judgeSubmissions.filter(
      (s) =>
        !s.evidenceMap ||
        (rubric.versionHash &&
          s.evidenceMap.rubricVersionHash !== rubric.versionHash)
    );
    const list = targets.length > 0 ? targets : judgeSubmissions;
    if (list.length === 0) return;

    setErrorBanner(null);
    batchCancelRef.current = false;
    setBatchProgress({ done: 0, total: list.length, running: true });

    const CONCURRENCY = 2;
    let cursor = 0;
    let doneCount = 0;

    const worker = async () => {
      while (!batchCancelRef.current) {
        const idx = cursor++;
        if (idx >= list.length) break;
        const ok = await analyzeSubmission(list[idx], explicitMode);
        doneCount += 1;
        setBatchProgress({ done: doneCount, total: list.length, running: true });
        if (!ok && (explicitMode ?? aiMode) === "live") {
          // Stop batch gracefully on quota/auth error instead of spamming retries
          batchCancelRef.current = true;
          break;
        }
      }
    };

    await Promise.all(
      Array.from({ length: Math.min(CONCURRENCY, list.length) }, () => worker())
    );
    setBatchProgress(null);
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
          presetPdfUrl: sample.pdfUrl,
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

  // Multi-PDF upload (<= 8 files, anonymized codes TEAM-U1..)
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

  // Tri-state Judge Evidence Decision handler (PENDING / CONFIRMED / REJECTED)
  const handleSetEvidenceDecision = (
    criterionId: string,
    evidenceId: string,
    decision: JudgeEvidenceDecision
  ) => {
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
                evidences: cm.evidences.map((ev) => {
                  if (ev.id !== evidenceId) return ev;
                  if (decision === "CONFIRMED" && ev.verification !== "EXACT") {
                    return ev;
                  }
                  return {
                    ...ev,
                    judgeDecision: decision,
                    judgeConfirmedRelevant: decision === "CONFIRMED",
                  };
                }),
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
      .filter(
        (e) =>
          e.verification === "EXACT" &&
          e.judgeDecision !== "REJECTED" &&
          e.judgeConfirmedRelevant
      );
  }, [activeSub]);

  const handleGenerateFeedback = async () => {
    if (!activeSub || isActiveStaleRubric) return;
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
      schemaVersion: 1 as const,
      exportedAt: new Date().toISOString(),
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
        evidenceMap: s.evidenceMap ?? null,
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

  // Zod-validated Import JSON Session (P0 Fix #4)
  const handleImportSessionJson = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setErrorBanner(null);
    try {
      const raw = JSON.parse(await file.text());
      const parsed = ExportedJudgeSessionSchema.safeParse(raw);
      if (!parsed.success) {
        setErrorBanner({
          message: `File JSON phiên chấm không hợp lệ: ${parsed.error.issues[0]?.message}`,
        });
        return;
      }

      const data = parsed.data;
      setJudgeAlias(data.judgeAlias);

      if (judgeSubmissions.length === 0) {
        const presetMap = new Map(
          HACK_HUSTLY_SAMPLE_SUBMISSIONS.map((p) => [p.code, p])
        );
        const restored: JudgeSubmissionState[] = [];
        for (const ev of data.evaluations) {
          const preset = presetMap.get(ev.code);
          let pdfBytes: Uint8Array = new Uint8Array(0);
          let pages = [] as JudgeSubmissionState["pages"];
          let totalPages = ev.totalPages ?? 1;
          if (preset) {
            const ext = await extractPdfUrlClient(preset.pdfUrl, `${preset.code}.pdf`);
            pdfBytes = ext.pdfBytes;
            pages = ext.pages;
            totalPages = ext.totalPages;
          }
          restored.push({
            code: ev.code,
            fileName: ev.fileName || `${ev.code}.pdf`,
            scenarioTag: preset?.scenarioTag ?? "Nhập từ JSON",
            presetPdfUrl: preset?.pdfUrl,
            pages,
            totalPages,
            pdfBytes,
            scores: ev.scores,
            quickNotesText: ev.quickNotes ?? "",
            feedbackCard: ev.feedbackCard ?? undefined,
            evidenceMap: ev.evidenceMap ?? undefined,
            reviewCompletedMs: ev.reviewDurationSec
              ? ev.reviewDurationSec * 1000
              : undefined,
          });
        }
        setJudgeSubmissions(restored);
        if (restored[0]) setActiveJudgeCode(restored[0].code);
      } else {
        const evalMap = new Map(data.evaluations.map((ev) => [ev.code, ev]));
        setJudgeSubmissions((prev) =>
          prev.map((item) => {
            const imported = evalMap.get(item.code);
            if (!imported) return item;
            return {
              ...item,
              scores: imported.scores,
              quickNotesText: imported.quickNotes ?? "",
              feedbackCard: imported.feedbackCard ?? item.feedbackCard,
              evidenceMap: imported.evidenceMap ?? item.evidenceMap,
            };
          })
        );
      }
    } catch {
      setErrorBanner({ message: "Không thể đọc file JSON phiên chấm." });
    }
  };

  const handleFillDemoJudge1Scores = () => {
    setJudgeSubmissions((prev) =>
      prev.map((item) => {
        const demo = DEMO_JUDGE1_SCORES[item.code];
        if (!demo) return item;
        return {
          ...item,
          scores: { ...demo.scores },
          quickNotesText: demo.notes,
        };
      })
    );
  };

  const providerLabel = health.provider
    ? `${health.provider.toUpperCase()} (${health.model})`
    : "Chế độ Demo Snapshot (chưa gắn API key)";

  return (
    <div className="mx-auto max-w-[1440px] space-y-4 px-4 py-5 sm:px-6">
      {/* Top Action Header */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-lg font-extrabold text-[#0D2438]">
              Judge Workbench · Bàn làm việc Dẫn chứng & Quyết định
            </h1>
            <button
              type="button"
              onClick={() => setPrivacyModalOpen(true)}
              className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-100"
            >
              <Info className="h-3 w-3 text-[#F25C3B]" />
              <span>Minh bạch dữ liệu & Tích hợp Hustly</span>
            </button>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            Rubric: <strong className="text-slate-700">{rubric.competitionTitle}</strong> · Tự lưu tạm trong phiên (<code>sessionStorage</code> chống mất khi F5).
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
            <span>Tải 1–{MAX_BATCH_FILES_MVP} PDF</span>
            <input
              type="file"
              accept=".pdf,application/pdf"
              multiple
              onChange={handleUploadPdfs}
              className="hidden"
            />
          </label>

          <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100">
            <FileUp className="h-3.5 w-3.5" />
            <span>Nhập JSON</span>
            <input
              type="file"
              accept=".json,application/json"
              onChange={handleImportSessionJson}
              className="hidden"
            />
          </label>

          {judgeSubmissions.length > 0 && (
            <>
              <button
                type="button"
                onClick={handleExportSessionJson}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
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

      {/* Sub-navigation Tabs + Batch Run Controls */}
      {judgeSubmissions.length > 0 && (
        <div className="no-print flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-2xs">
            <button
              type="button"
              onClick={() => setSubTab("workbench")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                subTab === "workbench"
                  ? "bg-[#0D2438] text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <Scale className="h-3.5 w-3.5" />
              <span>Chấm chi tiết (Evidence Map & PDF)</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab("decision")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                subTab === "decision"
                  ? "bg-[#0D2438] text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <Trophy className="h-3.5 w-3.5" />
              <span>Bảng Quyết Định Vòng Loại (Top-N)</span>
              {cutoffAudit?.needsReReview && (
                <span className="rounded-full bg-[#F25C3B] px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                  Cần hội ý
                </span>
              )}
            </button>
          </div>

          <div className="flex items-center gap-2">
            {batchProgress?.running ? (
              <div className="inline-flex items-center gap-2 rounded-lg border border-orange-200 bg-orange-50 px-3 py-1.5 text-xs font-bold text-[#0D2438]">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#F25C3B]" />
                <span>
                  Đang chạy hàng loạt: {batchProgress.done}/{batchProgress.total} đội (concurrency = 2)
                </span>
                <button
                  type="button"
                  onClick={() => {
                    batchCancelRef.current = true;
                  }}
                  className="inline-flex items-center gap-0.5 rounded bg-rose-600 px-2 py-0.5 text-[10px] text-white hover:bg-rose-700"
                >
                  <Square className="h-2.5 w-2.5" /> Hủy
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => handleBatchRunAll()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-[#0D2438] hover:bg-slate-50"
              >
                <Layers className="h-3.5 w-3.5 text-[#F25C3B]" />
                <span>
                  Lập chỉ mục tất cả ({judgeSubmissions.length} đội ·{" "}
                  {aiMode === "live" ? "Live AI" : "Snapshot"})
                </span>
              </button>
            )}
          </div>
        </div>
      )}

      {restoredFromStorage && judgeSubmissions.length > 0 && (
        <div className="no-print rounded-lg border border-emerald-200 bg-emerald-50/70 px-3.5 py-2 text-[11px] font-medium text-emerald-900">
          ✓ Đã tự động phục hồi phiên chấm từ <code>sessionStorage</code> (chống mất dữ liệu khi tải lại trang).
        </div>
      )}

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
                setErrorBanner(null);
                analyzeSubmission(activeSub, "snapshot");
              }}
              className="rounded-lg bg-[#0D2438] px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-800"
            >
              Chạy bằng Demo Snapshot ngay
            </button>
          )}
        </div>
      )}

      {subTab === "decision" ? (
        <RoundDecisionBoard
          submissions={judgeSubmissions}
          rubric={rubric}
          judgeAlias={judgeAlias}
          secondJudge={secondJudgeSession}
          onSetSecondJudge={setSecondJudgeSession}
          onFillDemoJudge1Scores={handleFillDemoJudge1Scores}
          onOpenTeam={(code) => {
            setActiveJudgeCode(code);
            setViewerPage(1);
            setActiveQuoteBanner(null);
            setSubTab("workbench");
          }}
        />
      ) : (
        <>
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

          {!activeSub ? (
            <div className="no-print flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-orange-50 text-[#F25C3B]">
                <Sparkles className="h-6 w-6" />
              </div>
              <h2 className="mt-4 font-display text-base font-bold text-[#0D2438]">
                Bắt đầu trải nghiệm Bàn làm việc BGK trong 1 cú bấm
              </h2>
              <p className="mt-1.5 max-w-lg text-xs leading-relaxed text-slate-600">
                Nhấn <strong>“Nạp 5 bài mẫu HACK@HUSTLY”</strong> để thử đủ 5 kịch bản (bài chuẩn, bài thiếu Insight, bài vượt 2 trang & lặp câu, bài chứa Prompt Injection ẩn, bài sơ sài) cùng <strong>tô sáng dẫn chứng trực tiếp trên PDF</strong> và <strong>Bảng Quyết Định Vòng Loại (#N vs #N+1)</strong>.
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
            <div className="no-print grid grid-cols-1 gap-4 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-6">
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
                          Thời gian hoàn tất chấm & tạo feedback:{" "}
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
                        ? `Chạy lại (${aiMode === "live" ? "Live AI" : "Snapshot"})`
                        : `Lập chỉ mục Dẫn chứng (${aiMode === "live" ? "Live AI" : "Snapshot"})`}
                    </span>
                  </button>
                </div>

                {activeSub.evidenceMap ? (
                  <EvidenceMapPane
                    rubric={rubric}
                    evidenceMap={activeSub.evidenceMap}
                    isStaleRubric={isActiveStaleRubric}
                    onReindex={() => analyzeSubmission(activeSub)}
                    onJumpToPage={(pageNumber, criterionName, quote) => {
                      setViewerPage(pageNumber);
                      setActiveQuoteBanner({
                        criterionName,
                        quote,
                        pageNumber,
                        nonce: Date.now(),
                      });
                    }}
                    onSetEvidenceDecision={handleSetEvidenceDecision}
                  />
                ) : (
                  <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-600">
                    Nhấn <strong>“Lập chỉ mục Dẫn chứng”</strong> (hoặc <em>Lập chỉ mục tất cả</em>) để trích xuất nguyên văn các đoạn liên quan theo Rubric (0 điểm AI).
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
                  isStaleRubric={isActiveStaleRubric}
                  generating={generatingFeedback}
                  onGenerateFeedback={handleGenerateFeedback}
                  hasExistingFeedback={Boolean(activeSub.feedbackCard)}
                  onOpenFeedbackModal={() => setFeedbackModalOpen(true)}
                />
              </div>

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
        </>
      )}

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

      {privacyModalOpen && (
        <PrivacyIntegrationModal
          providerLabel={providerLabel}
          onClose={() => setPrivacyModalOpen(false)}
        />
      )}
    </div>
  );
}

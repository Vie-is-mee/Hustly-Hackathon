"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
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
  X,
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
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";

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
      "Tận dụng 77,8% cuộc thi đã kết thúc là góc nhìn tốt, nhưng bài 2/1 trang (vượt giới hạn 1 trang) và chưa phỏng vấn người dùng.",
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

function formatDuration(ms: number): string {
  const totalSec = Math.max(1, Math.round(ms / 1000));
  if (totalSec < 60) return `${totalSec} giây`;
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) return `${h} giờ ${m} phút`;
  return `${m} phút ${s} giây`;
}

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
    dismissRestoredBanner,
    storageWarning,
    dismissStorageWarning,
    clearJudgeSession,
  } = useWorkspace();

  const [subTab, setSubTab] = useState<"workbench" | "decision">("workbench");
  const [cutoffN, setCutoffN] = useState<number>(2);
  const [loadingPreset, setLoadingPreset] = useState(false);
  const [sessionMenuOpen, setSessionMenuOpen] = useState(false);
  const sessionMenuRef = useRef<HTMLDivElement | null>(null);
  const [uploadingPdfs, setUploadingPdfs] = useState(false);
  const [draggingEmpty, setDraggingEmpty] = useState(false);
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
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [confirmState, setConfirmState] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    tone?: "danger" | "primary";
    onConfirm: () => void;
  } | null>(null);
  const pdfWrapperRef = useRef<HTMLDivElement | null>(null);
  const evidenceTopRef = useRef<HTMLDivElement | null>(null);

  const [viewerPage, setViewerPage] = useState(1);
  const [activeQuoteBanner, setActiveQuoteBanner] = useState<{
    criterionName: string;
    quote: string;
    pageNumber: number;
    variant?: "exact" | "ambiguous" | "advisory";
    nonce: number;
  } | null>(null);
  const [feedbackModalOpen, setFeedbackModalOpen] = useState(false);
  const [privacyModalOpen, setPrivacyModalOpen] = useState(false);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((cur) => (cur === msg ? null : cur));
    }, 4000);
  };

  React.useEffect(() => {
    if (!sessionMenuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (
        sessionMenuRef.current &&
        !sessionMenuRef.current.contains(e.target as Node)
      ) {
        setSessionMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSessionMenuOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [sessionMenuOpen]);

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
    () => buildLeaderboard(judgeSubmissions, rubric, secondJudgeSession, cutoffN),
    [judgeSubmissions, rubric, secondJudgeSession, cutoffN]
  );

  const pendingIndexCount = useMemo(
    () =>
      judgeSubmissions.filter(
        (s) =>
          !s.evidenceMap ||
          (rubric.versionHash &&
            s.evidenceMap.rubricVersionHash !== rubric.versionHash)
      ).length,
    [judgeSubmissions, rubric.versionHash]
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
      const loaded: JudgeSubmissionState[] = await Promise.all(
        HACK_HUSTLY_SAMPLE_SUBMISSIONS.map(async (sample) => {
          const extracted = await extractPdfUrlClient(
            sample.pdfUrl,
            `${sample.code}.pdf`
          );
          return {
            code: sample.code,
            fileName: `${sample.code}.pdf`,
            scenarioTag: sample.scenarioTag,
            presetPdfUrl: sample.pdfUrl,
            pages: extracted.pages,
            totalPages: extracted.totalPages,
            pdfBytes: extracted.pdfBytes,
            scores: {},
            quickNotesText: "",
          };
        })
      );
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

  // Multi-PDF upload (<= 8 files/batch, anonymized displayed codes TEAM-U1..)
  const processPdfFiles = async (rawFiles: File[]) => {
    if (rawFiles.length === 0) return;
    const pdfs = rawFiles.filter((f) => f.name.toLowerCase().endsWith(".pdf"));
    const ignored = rawFiles.length - pdfs.length;

    if (pdfs.length === 0) {
      setErrorBanner({
        message: "Chỉ hỗ trợ tệp định dạng .pdf. Vui lòng chọn lại.",
      });
      return;
    }

    if (pdfs.length > MAX_BATCH_FILES_MVP) {
      setErrorBanner({
        message: `Mỗi lượt tải hỗ trợ tối đa ${MAX_BATCH_FILES_MVP} tệp PDF (bạn vừa chọn ${pdfs.length} tệp). Bạn có thể tải thêm thành nhiều lượt.`,
      });
      return;
    }

    setErrorBanner(null);
    setUploadingPdfs(true);
    const added: JudgeSubmissionState[] = [];
    const failedNames: string[] = [];
    const existingNums = judgeSubmissions
      .map((s) => /^TEAM-U(\d+)$/.exec(s.code)?.[1])
      .filter(Boolean)
      .map(Number);
    let nextNum = existingNums.length > 0 ? Math.max(...existingNums) + 1 : 1;

    try {
      for (const f of pdfs) {
        try {
          const extracted = await extractPdfFileClient(f);
          const code = `TEAM-U${nextNum++}`;
          added.push({
            code,
            fileName: `${code}.pdf`,
            originalFileName: f.name,
            scenarioTag: extracted.truncatedWarning
              ? "Vượt giới hạn trang/ký tự"
              : "Tải lên thủ công",
            pages: extracted.pages,
            totalPages: extracted.totalPages,
            pdfBytes: extracted.pdfBytes,
            scores: {},
            quickNotesText: "",
          });
        } catch {
          failedNames.push(f.name);
        }
      }
    } finally {
      setUploadingPdfs(false);
    }

    if (added.length > 0) {
      setJudgeSubmissions((prev) => [...prev, ...added]);
      setActiveJudgeCode(added[0].code);
      setViewerPage(1);
      setActiveQuoteBanner(null);
      showToast(`Đã tải lên ${added.length} bài nộp ẩn danh.`);
    }

    if (failedNames.length > 0 || ignored > 0) {
      const parts: string[] = [];
      if (failedNames.length > 0) {
        parts.push(
          `Không đọc được ${failedNames.length} tệp (có thể hỏng hoặc có mật khẩu): ${failedNames.join(", ")}.`
        );
      }
      if (ignored > 0) {
        parts.push(`Đã bỏ qua ${ignored} tệp không phải PDF.`);
      }
      setErrorBanner({ message: parts.join(" ") });
    }
  };

  const handleUploadPdfs = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    await processPdfFiles(files);
  };

  // Re-attach original PDF bytes after F5 without creating a duplicate team row
  const handleReattachPdf = async (code: string, file: File) => {
    setErrorBanner(null);
    try {
      const extracted = await extractPdfFileClient(file);
      setJudgeSubmissions((prev) =>
        prev.map((item) =>
          item.code === code
            ? {
                ...item,
                pdfBytes: extracted.pdfBytes,
                originalFileName: file.name,
              }
            : item
        )
      );
      showToast(`Đã gắn lại hình ảnh PDF cho ${code}.`);
    } catch {
      setErrorBanner({
        message: `Không thể đọc tệp ${file.name}. Vui lòng chọn đúng tệp PDF hợp lệ.`,
      });
    }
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
      const applyImport = async () => {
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
              const ext = await extractPdfUrlClient(
                preset.pdfUrl,
                `${preset.code}.pdf`
              );
              pdfBytes = ext.pdfBytes;
              pages = ext.pages;
              totalPages = ext.totalPages;
            }
            restored.push({
              code: ev.code,
              fileName: `${ev.code}.pdf`,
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
        showToast(`Đã nhập phiên chấm của ${data.judgeAlias}.`);
      };

      if (judgeSubmissions.length > 0) {
        setConfirmState({
          title: "Ghi đè điểm chấm hiện tại?",
          description: `Nhập phiên JSON của "${data.judgeAlias}" sẽ cập nhật lại điểm và ghi chú của các đội trùng mã trong phiên này.`,
          confirmLabel: "Nhập và ghi đè",
          tone: "primary",
          onConfirm: () => {
            setConfirmState(null);
            applyImport();
          },
        });
      } else {
        await applyImport();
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

  const requestLoadPresetCohort = () => {
    if (judgeSubmissions.length > 0) {
      setConfirmState({
        title: "Thay thế phiên chấm bằng 5 bài mẫu?",
        description: `Bạn đang có ${judgeSubmissions.length} bài nộp trong phiên này. Tải lại 5 bài mẫu sẽ xóa toàn bộ điểm và ghi chú chưa xuất.`,
        confirmLabel: "Tải lại 5 bài mẫu",
        tone: "danger",
        onConfirm: () => {
          setConfirmState(null);
          handleLoadPresetCohort();
        },
      });
    } else {
      handleLoadPresetCohort();
    }
  };

  const requestClearSession = () => {
    setConfirmState({
      title: "Xóa toàn bộ phiên chấm hiện tại?",
      description: `Thao tác này sẽ xóa ${judgeSubmissions.length} bài nộp, toàn bộ điểm số, ghi chú và Feedback Card chưa xuất. Không thể hoàn tác.`,
      confirmLabel: "Xóa toàn bộ phiên",
      tone: "danger",
      onConfirm: () => {
        setConfirmState(null);
        clearJudgeSession();
        setActiveQuoteBanner(null);
        setErrorBanner(null);
        showToast("Đã xóa phiên chấm hiện tại.");
      },
    });
  };

  const requestRemoveTeam = (code: string) => {
    setConfirmState({
      title: `Xóa bài nộp ${code}?`,
      description: `Điểm số, ghi chú và Feedback Card của ${code} sẽ bị xóa khỏi phiên này.`,
      confirmLabel: `Xóa ${code}`,
      tone: "danger",
      onConfirm: () => {
        setConfirmState(null);
        setJudgeSubmissions((prev) => {
          const next = prev.filter((s) => s.code !== code);
          if (activeJudgeCode === code) {
            setActiveJudgeCode(next[0]?.code ?? null);
            setViewerPage(1);
            setActiveQuoteBanner(null);
          }
          return next;
        });
        showToast(`Đã xóa ${code} khỏi danh sách.`);
      },
    });
  };

  const requestGenerateFeedback = () => {
    if (activeSub?.feedbackCard) {
      setConfirmState({
        title: "Tạo lại nháp Feedback Card?",
        description:
          "Nội dung bạn đã chỉnh sửa tay và trạng thái duyệt của phiếu hiện tại sẽ bị thay thế bằng bản nháp mới.",
        confirmLabel: "Tạo lại bản nháp",
        tone: "primary",
        onConfirm: () => {
          setConfirmState(null);
          handleGenerateFeedback();
        },
      });
    } else {
      handleGenerateFeedback();
    }
  };

  const hasUnloadedUploadedPdf = judgeSubmissions.some(
    (s) => !s.presetPdfUrl && s.pdfBytes.byteLength === 0
  );

  return (
    <div className="mx-auto max-w-[1440px] space-y-4 px-4 py-5 sm:px-6">
      {/* Compact Single-Row Top Action Header (<= 3 primary buttons; rest grouped in Phiên chấm menu) */}
      <div className="no-print h-card flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-lg font-extrabold text-[var(--h-ink)] sm:text-xl">
              Judge Workbench
            </h1>
            <button
              type="button"
              onClick={() => setPrivacyModalOpen(true)}
              className="h-pill hover:border-[var(--h-border-strong)] hover:text-[var(--h-ink)]"
            >
              <Info
                className="h-3.5 w-3.5 text-[var(--h-coral-text)]"
                aria-hidden="true"
              />
              <span>Minh bạch dữ liệu</span>
            </button>
          </div>
          <p className="mt-0.5 text-xs text-[var(--h-ink-muted)]">
            Rubric:{" "}
            <strong className="font-semibold text-[var(--h-ink-2)]">
              {rubric.competitionTitle}
            </strong>{" "}
            · Tự lưu tạm trên tab này (
            <span className="h-code">sessionStorage</span>).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label
            className={`h-btn cursor-pointer px-4 py-2 text-xs focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--h-focus-border)] ${
              judgeSubmissions.length === 0 ? "h-btn-white" : "h-btn-ghost"
            }`}
          >
            {uploadingPdfs ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>Tải PDF (≤{MAX_BATCH_FILES_MVP}/lượt)</span>
            <input
              type="file"
              accept=".pdf,application/pdf"
              multiple
              disabled={uploadingPdfs}
              onChange={handleUploadPdfs}
              className="sr-only"
            />
          </label>

          {judgeSubmissions.length === 0 && (
            <button
              type="button"
              disabled={loadingPreset}
              onClick={requestLoadPresetCohort}
              className="h-btn h-btn-coral px-4 py-2 text-xs"
            >
              {loadingPreset ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>Nạp 5 bài mẫu HACK@HUSTLY</span>
            </button>
          )}

          <div ref={sessionMenuRef} className="relative">
            <button
              type="button"
              aria-haspopup="menu"
              aria-expanded={sessionMenuOpen}
              onClick={() => setSessionMenuOpen((v) => !v)}
              className="h-btn h-btn-ghost px-4 py-2 text-xs"
            >
              <span>Phiên chấm</span>
            </button>
            {sessionMenuOpen && (
              <div
                role="menu"
                className="absolute right-0 z-30 mt-2 w-56 rounded-2xl border p-1.5 shadow-xl"
                style={{
                  backgroundColor: "var(--h-surface)",
                  borderColor: "var(--h-border-strong)",
                }}
              >
                {judgeSubmissions.length > 0 && (
                  <button
                    type="button"
                    role="menuitem"
                    disabled={loadingPreset}
                    onClick={() => {
                      setSessionMenuOpen(false);
                      requestLoadPresetCohort();
                    }}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium text-[var(--h-ink)] transition-colors hover:bg-[var(--h-surface-2)]"
                  >
                    <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Nạp lại 5 bài mẫu</span>
                  </button>
                )}
                <label
                  role="menuitem"
                  className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[var(--h-ink)] transition-colors hover:bg-[var(--h-surface-2)] focus-within:outline focus-within:outline-2 focus-within:outline-[var(--h-focus-border)]"
                >
                  <FileUp className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Nhập JSON phiên chấm</span>
                  <input
                    type="file"
                    accept=".json,application/json"
                    onChange={(e) => {
                      setSessionMenuOpen(false);
                      handleImportSessionJson(e);
                    }}
                    className="sr-only"
                  />
                </label>
                {judgeSubmissions.length > 0 && (
                  <>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setSessionMenuOpen(false);
                        handleExportSessionJson();
                        showToast("Đã xuất tệp sao lưu JSON.");
                      }}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium text-[var(--h-ink)] transition-colors hover:bg-[var(--h-surface-2)]"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Xuất JSON sao lưu</span>
                    </button>
                    <div
                      className="my-1 border-t"
                      style={{ borderColor: "var(--h-border-soft)" }}
                    />
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setSessionMenuOpen(false);
                        requestClearSession();
                      }}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold text-[var(--h-red-text)] transition-colors hover:bg-[var(--h-red-soft)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Xóa toàn bộ phiên</span>
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Sub-navigation Tabs (proper tablist ARIA + clean hairline on <lg wrap + compact mobile labels) */}
      {judgeSubmissions.length > 0 && (
        <div className="no-print flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div
            role="tablist"
            aria-label="Chế độ xem Judge Workbench"
            onKeyDown={(e) => {
              if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
                e.preventDefault();
                setSubTab((t) => (t === "workbench" ? "decision" : "workbench"));
              }
            }}
            className="flex items-center gap-5 border-b md:flex-1"
            style={{ borderColor: "var(--h-border)" }}
          >
            <button
              type="button"
              role="tab"
              id="tab-workbench"
              aria-selected={subTab === "workbench"}
              aria-controls="panel-workbench"
              onClick={() => setSubTab("workbench")}
              data-active={subTab === "workbench" ? "true" : "false"}
              className="h-pool-tab"
            >
              <Scale className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="sm:hidden">Chấm bài</span>
              <span className="hidden sm:inline">
                Chấm chi tiết (Dẫn chứng &amp; PDF)
              </span>
            </button>
            <button
              type="button"
              role="tab"
              id="tab-decision"
              aria-selected={subTab === "decision"}
              aria-controls="panel-decision"
              onClick={() => setSubTab("decision")}
              data-active={subTab === "decision" ? "true" : "false"}
              className="h-pool-tab"
            >
              <Trophy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="sm:hidden">Quyết định</span>
              <span className="hidden sm:inline">
                Bảng Quyết Định (Top {cutoffN})
              </span>
              {cutoffAudit?.needsReReview && (
                <span
                  className="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-bold"
                  style={{
                    backgroundColor: "var(--h-badge-danger-bg)",
                    color: "var(--h-badge-danger-ink)",
                  }}
                >
                  Cần hội ý
                </span>
              )}
            </button>
          </div>

          {subTab === "workbench" && (
            <div className="flex items-center gap-2 md:pb-1">
              {batchProgress?.running ? (
                <div className="h-pill h-pill-coral font-num py-1.5 pl-3 pr-1.5 text-xs">
                  <Loader2
                    className="h-3.5 w-3.5 animate-spin"
                    aria-hidden="true"
                  />
                  <span>
                    Đang chạy: {batchProgress.done}/{batchProgress.total} đội
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      batchCancelRef.current = true;
                    }}
                    className="h-btn ml-1 px-2.5 py-1 text-xs"
                    style={{
                      backgroundColor: "var(--h-red-solid)",
                      color: "var(--h-on-solid)",
                    }}
                  >
                    <Square className="h-2.5 w-2.5" aria-hidden="true" /> Hủy
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => handleBatchRunAll()}
                  className={`h-btn px-4 py-2 text-xs ${
                    pendingIndexCount > 0 ? "h-btn-white" : "h-btn-ghost"
                  }`}
                >
                  <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {pendingIndexCount > 0
                      ? `Lập chỉ mục ${pendingIndexCount} đội còn lại (${aiMode === "live" ? "Live AI" : "Snapshot"})`
                      : `Chạy lại tất cả (${judgeSubmissions.length} đội)`}
                  </span>
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {toastMsg && (
        <div
          role="status"
          className="no-print h-alert h-alert-green flex items-center justify-between gap-2 px-4 py-2.5 text-xs font-medium"
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            {toastMsg}
          </span>
          <button
            type="button"
            onClick={() => setToastMsg(null)}
            className="inline-flex h-7 w-7 items-center justify-center rounded-full"
            aria-label="Đóng thông báo"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {storageWarning && (
        <div
          role="alert"
          className="no-print h-alert h-alert-amber flex items-center justify-between gap-2 px-4 py-2.5 text-xs font-medium"
        >
          <span>{storageWarning}</span>
          <button
            type="button"
            onClick={dismissStorageWarning}
            className="inline-flex h-7 w-7 items-center justify-center rounded-full"
            aria-label="Đóng cảnh báo bộ nhớ"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {restoredFromStorage && judgeSubmissions.length > 0 && (
        <div
          role="status"
          className="no-print h-alert h-alert-green flex items-center justify-between gap-2 px-4 py-2.5 text-xs font-medium"
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Đã tự động phục hồi phiên chấm từ tab trình duyệt.
              {hasUnloadedUploadedPdf
                ? " Với các tệp PDF tự tải lên, bấm nút Gắn lại file PDF trong khung xem nếu cần xem ảnh trang."
                : ""}
            </span>
          </span>
          <button
            type="button"
            onClick={dismissRestoredBanner}
            className="inline-flex h-7 w-7 items-center justify-center rounded-full"
            aria-label="Đóng thông báo phục hồi"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {errorBanner && (
        <div
          role="alert"
          className="no-print h-alert h-alert-red flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorBanner.message}</span>
          </div>
          <div className="flex items-center gap-2">
            {errorBanner.canSwitchSnapshot && activeSub && (
              <button
                type="button"
                onClick={() => {
                  setAiMode("snapshot");
                  setErrorBanner(null);
                  analyzeSubmission(activeSub, "snapshot");
                }}
                className="h-btn h-btn-white px-3.5 py-1.5 text-xs"
              >
                Chạy bằng Snapshot ngay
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

      {subTab === "decision" ? (
        <div
          id="panel-decision"
          role="tabpanel"
          aria-labelledby="tab-decision"
        >
          <RoundDecisionBoard
            submissions={judgeSubmissions}
            rubric={rubric}
            judgeAlias={judgeAlias}
            cutoffN={cutoffN}
            onCutoffNChange={setCutoffN}
            secondJudge={secondJudgeSession}
            onSetSecondJudge={setSecondJudgeSession}
            onFillDemoJudge1Scores={() => {
              handleFillDemoJudge1Scores();
              showToast("Đã điền điểm mẫu BGK #1 cho các đội mẫu.");
            }}
            onNotify={showToast}
            onOpenTeam={(code) => {
              setActiveJudgeCode(code);
              setViewerPage(1);
              setActiveQuoteBanner(null);
              setSubTab("workbench");
            }}
          />
        </div>
      ) : (
        <div
          id="panel-workbench"
          role="tabpanel"
          aria-labelledby="tab-workbench"
          className="space-y-4"
        >
          <TriageTable
            submissions={judgeSubmissions}
            activeCode={activeJudgeCode}
            rubric={rubric}
            onRemoveTeam={requestRemoveTeam}
            onSelect={(code) => {
              setActiveJudgeCode(code);
              setViewerPage(1);
              setActiveQuoteBanner(null);
            }}
          />

          {!activeSub ? (
            <div
              data-dragging={draggingEmpty ? "true" : "false"}
              onDragOver={(e) => {
                e.preventDefault();
                setDraggingEmpty(true);
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                  setDraggingEmpty(false);
                }
              }}
              onDrop={(e) => {
                e.preventDefault();
                setDraggingEmpty(false);
                const dropped = Array.from(e.dataTransfer.files ?? []);
                processPdfFiles(dropped);
              }}
              className="no-print h-dropzone flex flex-col items-center justify-center px-6 py-16 text-center"
            >
              <h2 className="font-display text-lg font-bold text-[var(--h-ink)]">
                Kéo-thả bài nộp PDF vào đây hoặc nạp 5 đội mẫu
              </h2>
              <p className="mt-2 max-w-[58ch] text-xs leading-relaxed text-[var(--h-ink-2)]">
                Bộ mẫu HACK@HUSTLY gồm đủ 5 tình huống: bài chuẩn, bài thiếu
                Insight, bài 2/1 trang (vượt giới hạn 1 trang), bài có cụm từ nghi
                chỉ thị lạ, và bài bằng chứng còn mỏng — kèm tô sáng trực tiếp
                trên PDF và bảng quyết định Top-N.
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  disabled={loadingPreset}
                  onClick={requestLoadPresetCohort}
                  className="h-btn h-btn-white px-5 py-2.5 text-xs"
                >
                  {loadingPreset ? (
                    <Loader2
                      className="h-4 w-4 animate-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <Play className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>Nạp bộ 5 đội mẫu HACK@HUSTLY</span>
                </button>
                <label className="h-btn h-btn-ghost cursor-pointer px-4 py-2.5 text-xs focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--h-focus-border)]">
                  <Upload className="h-4 w-4" aria-hidden="true" />
                  <span>Chọn tệp PDF từ máy</span>
                  <input
                    type="file"
                    accept=".pdf,application/pdf"
                    multiple
                    onChange={handleUploadPdfs}
                    className="sr-only"
                  />
                </label>
              </div>
            </div>
          ) : (
            <div className="no-print grid grid-cols-1 gap-4 lg:grid-cols-12">
              <div ref={evidenceTopRef} className="space-y-4 lg:col-span-6">
                <div className="h-card flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-base font-extrabold text-[var(--h-ink)]">
                        {activeSub.code}
                      </span>
                      <span className="font-num text-xs text-[var(--h-ink-muted)]">
                        {activeSub.fileName} · {activeSub.totalPages} trang
                      </span>
                    </div>
                    {activeSub.reviewCompletedMs && (
                      <div className="font-num mt-0.5 flex items-center gap-1 text-xs font-medium text-[var(--h-green-text)]">
                        <Timer className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          Hoàn tất chấm trong{" "}
                          {formatDuration(activeSub.reviewCompletedMs)}
                        </span>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={analyzingCode === activeSub.code}
                    onClick={() => analyzeSubmission(activeSub)}
                    className={`h-btn px-4 py-2 text-xs ${
                      activeSub.evidenceMap ? "h-btn-ghost" : "h-btn-white"
                    }`}
                  >
                    {analyzingCode === activeSub.code ? (
                      <Loader2
                        className="h-3.5 w-3.5 animate-spin"
                        aria-hidden="true"
                      />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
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
                    activeQuoteText={activeQuoteBanner?.quote}
                    isStaleRubric={isActiveStaleRubric}
                    onReindex={() => analyzeSubmission(activeSub)}
                    onJumpToPage={(pageNumber, criterionName, quote, variant) => {
                      setViewerPage(pageNumber);
                      setActiveQuoteBanner({
                        criterionName,
                        quote,
                        pageNumber,
                        variant,
                        nonce: Date.now(),
                      });
                      if (
                        typeof window !== "undefined" &&
                        window.innerWidth < 1024 &&
                        pdfWrapperRef.current
                      ) {
                        const reduced = window.matchMedia(
                          "(prefers-reduced-motion: reduce)"
                        ).matches;
                        pdfWrapperRef.current.scrollIntoView({
                          behavior: reduced ? "auto" : "smooth",
                          block: "start",
                        });
                      }
                    }}
                    onSetEvidenceDecision={handleSetEvidenceDecision}
                  />
                ) : (
                  <div className="h-card p-6 text-center text-xs text-[var(--h-ink-2)]">
                    Nhấn{" "}
                    <strong className="text-[var(--h-ink)]">
                      “Lập chỉ mục Dẫn chứng”
                    </strong>{" "}
                    để trích xuất nguyên văn các đoạn liên quan theo Rubric (0
                    điểm AI).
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
                  hasEvidenceMap={Boolean(activeSub.evidenceMap)}
                  isStaleRubric={isActiveStaleRubric}
                  onScrollToReindex={() =>
                    evidenceTopRef.current?.scrollIntoView({ behavior: "smooth" })
                  }
                  generating={generatingFeedback}
                  onGenerateFeedback={requestGenerateFeedback}
                  hasExistingFeedback={Boolean(activeSub.feedbackCard)}
                  onOpenFeedbackModal={() => setFeedbackModalOpen(true)}
                />
              </div>

              <div ref={pdfWrapperRef} className="lg:col-span-6">
                <div className="lg:sticky lg:top-20 lg:h-[calc(100vh-6rem)]">
                  <PdfPageViewer
                    pdfBytes={activeSub.pdfBytes}
                    fileName={activeSub.fileName}
                    originalFileName={activeSub.originalFileName}
                    currentPage={viewerPage}
                    totalPages={activeSub.totalPages}
                    onPageChange={(p) => setViewerPage(p)}
                    onReattachPdf={(file) =>
                      handleReattachPdf(activeSub.code, file)
                    }
                    onClearBanner={() => setActiveQuoteBanner(null)}
                    activeQuoteBanner={activeQuoteBanner}
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {feedbackModalOpen && activeSub?.feedbackCard && (
        <FeedbackPrintModal
          card={activeSub.feedbackCard}
          judgeAlias={judgeAlias.trim() || "BGK #1"}
          rubric={rubric}
          scores={activeSub.scores}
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

      {confirmState && (
        <ConfirmDialog
          open
          title={confirmState.title}
          description={confirmState.description}
          confirmLabel={confirmState.confirmLabel}
          tone={confirmState.tone}
          onConfirm={confirmState.onConfirm}
          onCancel={() => setConfirmState(null)}
        />
      )}
    </div>
  );
}

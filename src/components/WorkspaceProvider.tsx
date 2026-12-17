"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useRef,
} from "react";
import type {
  EvidenceMapResult,
  ExportedJudgeSession,
  FeedbackCard,
  PageContent,
  RubricSpec,
  StudentSparringResult,
} from "@/lib/schemas";
import { RubricSpecSchema } from "@/lib/schemas";
import {
  HACK_HUSTLY_PRESET_RUBRIC,
  HACK_HUSTLY_SAMPLE_SUBMISSIONS,
} from "@/lib/presets/hack-hustly-2026";
import { computeRubricVersionHash } from "@/lib/canonical-hash";
import { extractPdfUrlClient } from "@/lib/pdf/client-extractor";

const JUDGE_SESSION_KEY = "hrl_judge_session_v2";
const STUDENT_SESSION_KEY = "hrl_student_draft_v1";
const RUBRIC_SESSION_KEY = "hrl_rubric_session_v2";
const AI_MODE_SESSION_KEY = "hrl_ai_mode_v1";
const THEME_STORAGE_KEY = "hrl_theme_v1";

export type UiTheme = "dark" | "light";

export interface JudgeSubmissionState {
  code: string;
  fileName: string;
  /** Original uploaded file name kept only for F5 re-attach hint; never displayed during blind judging. */
  originalFileName?: string;
  scenarioTag?: string;
  presetPdfUrl?: string;
  pages: PageContent[];
  totalPages: number;
  pdfBytes: Uint8Array;
  evidenceMap?: EvidenceMapResult;
  scores: Record<string, number>;
  quickNotesText: string;
  feedbackCard?: FeedbackCard;
  reviewStartedAt?: number;
  reviewCompletedMs?: number;
}

export interface StudentDraftState {
  fileName: string;
  presetPdfUrl?: string;
  pages: PageContent[];
  totalPages: number;
  pdfBytes: Uint8Array;
  prototypeUrl: string;
  sparringResult?: StudentSparringResult;
}

export interface HealthStatus {
  checked: boolean;
  provider: "groq" | "gemini" | null;
  groqConfigured: boolean;
  geminiConfigured: boolean;
  redisConfigured: boolean;
  quotaReady: boolean;
  liveReady: boolean;
  model: string;
}

export interface SessionTelemetry {
  totalCalls: number;
  totalInputTokens: number;
  totalOutputTokens: number;
  totalCostUsd: number;
}

interface WorkspaceContextValue {
  rubric: RubricSpec;
  setRubric: (next: RubricSpec) => Promise<void>;

  aiMode: "live" | "snapshot";
  setAiMode: (mode: "live" | "snapshot") => void;
  health: HealthStatus;

  theme: UiTheme;
  toggleTheme: () => void;

  telemetry: SessionTelemetry;
  recordUsage: (usage: {
    provider: string;
    inputTokens: number;
    outputTokens: number;
    estimatedCostUsd: number;
  }) => void;

  // Workflow 1: Judge Workbench (Workflow-Separated + sessionStorage recovery across F5)
  judgeSubmissions: JudgeSubmissionState[];
  setJudgeSubmissions: React.Dispatch<React.SetStateAction<JudgeSubmissionState[]>>;
  activeJudgeCode: string | null;
  setActiveJudgeCode: (code: string | null) => void;
  judgeAlias: string;
  setJudgeAlias: (alias: string) => void;
  secondJudgeSession: ExportedJudgeSession | null;
  setSecondJudgeSession: (s: ExportedJudgeSession | null) => void;
  restoredFromStorage: boolean;
  dismissRestoredBanner: () => void;
  storageWarning: string | null;
  dismissStorageWarning: () => void;
  clearJudgeSession: () => void;

  // Workflow 2: Student Private Preflight (Strictly separated ephemeral slice)
  studentDraft: StudentDraftState | null;
  setStudentDraft: React.Dispatch<React.SetStateAction<StudentDraftState | null>>;
  clearStudentSession: () => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [rubric, setRubricState] = useState<RubricSpec>(HACK_HUSTLY_PRESET_RUBRIC);
  const [aiMode, setAiModeState] = useState<"live" | "snapshot">("snapshot");
  const [theme, setTheme] = useState<UiTheme>("dark");
  const [health, setHealth] = useState<HealthStatus>({
    checked: false,
    provider: null,
    groqConfigured: false,
    geminiConfigured: false,
    redisConfigured: false,
    quotaReady: false,
    liveReady: false,
    model: "gemini-3.5-flash-lite",
  });
  const [telemetry, setTelemetry] = useState<SessionTelemetry>({
    totalCalls: 0,
    totalInputTokens: 0,
    totalOutputTokens: 0,
    totalCostUsd: 0,
  });

  const [judgeSubmissions, setJudgeSubmissions] = useState<JudgeSubmissionState[]>([]);
  const [activeJudgeCode, setActiveJudgeCode] = useState<string | null>(null);
  const [judgeAlias, setJudgeAlias] = useState<string>("BGK #1");
  const [secondJudgeSession, setSecondJudgeSession] =
    useState<ExportedJudgeSession | null>(null);
  const [restoredFromStorage, setRestoredFromStorage] = useState(false);
  const [storageWarning, setStorageWarning] = useState<string | null>(null);
  const [studentDraft, setStudentDraft] = useState<StudentDraftState | null>(null);

  const hydratedRef = useRef(false);

  const setAiMode = useCallback((mode: "live" | "snapshot") => {
    setAiModeState(mode);
    try {
      window.sessionStorage.setItem(AI_MODE_SESSION_KEY, mode);
    } catch {
      // ignore
    }
  }, []);

  // Sync optional light/dark theme (default: dark, matching hustlyspace.com)
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === "light" || saved === "dark") {
        setTheme(saved);
        document.documentElement.dataset.theme = saved;
      } else {
        document.documentElement.dataset.theme = "dark";
      }
    } catch {
      document.documentElement.dataset.theme = "dark";
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next: UiTheme = prev === "dark" ? "light" : "dark";
      document.documentElement.dataset.theme = next;
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  // Restore saved rubric & judge session across F5 (P0 Fix #4)
  useEffect(() => {
    let active = true;

    async function hydrate() {
      try {
        const savedRubricRaw = window.sessionStorage.getItem(RUBRIC_SESSION_KEY);
        if (savedRubricRaw) {
          const parsedRubric = RubricSpecSchema.safeParse(JSON.parse(savedRubricRaw));
          if (parsedRubric.success && active) {
            const versionHash = await computeRubricVersionHash(
              parsedRubric.data.criteria,
              parsedRubric.data.rules
            );
            setRubricState({ ...parsedRubric.data, versionHash });
          }
        } else {
          const versionHash = await computeRubricVersionHash(
            HACK_HUSTLY_PRESET_RUBRIC.criteria,
            HACK_HUSTLY_PRESET_RUBRIC.rules
          );
          if (active) setRubricState((prev) => ({ ...prev, versionHash }));
        }
      } catch {
        const versionHash = await computeRubricVersionHash(
          HACK_HUSTLY_PRESET_RUBRIC.criteria,
          HACK_HUSTLY_PRESET_RUBRIC.rules
        );
        if (active) setRubricState((prev) => ({ ...prev, versionHash }));
      }

      try {
        const savedJudgeRaw = window.sessionStorage.getItem(JUDGE_SESSION_KEY);
        if (savedJudgeRaw) {
          const parsed = JSON.parse(savedJudgeRaw) as {
            judgeAlias?: string;
            activeJudgeCode?: string | null;
            submissions?: Array<Omit<JudgeSubmissionState, "pdfBytes">>;
            secondJudgeSession?: ExportedJudgeSession | null;
          };
          if (Array.isArray(parsed.submissions) && parsed.submissions.length > 0) {
            const presetMap = new Map(
              HACK_HUSTLY_SAMPLE_SUBMISSIONS.map((p) => [p.code, p.pdfUrl])
            );
            const restored = await Promise.all(
              parsed.submissions.map(async (item) => {
                const pdfUrl = item.presetPdfUrl ?? presetMap.get(item.code);
                let pdfBytes: Uint8Array = new Uint8Array(0);
                if (pdfUrl) {
                  try {
                    const ext = await extractPdfUrlClient(pdfUrl, item.fileName);
                    pdfBytes = ext.pdfBytes;
                  } catch {
                    // Keep text/scores even if sample PDF fetch fails temporarily
                  }
                }
                return {
                  ...item,
                  presetPdfUrl: pdfUrl,
                  pdfBytes,
                  scores: item.scores ?? {},
                  quickNotesText: item.quickNotesText ?? "",
                } as JudgeSubmissionState;
              })
            );
            if (active && restored.length > 0) {
              setJudgeSubmissions(restored);
              setActiveJudgeCode(parsed.activeJudgeCode ?? restored[0].code);
              if (parsed.judgeAlias) setJudgeAlias(parsed.judgeAlias);
              if (parsed.secondJudgeSession) {
                setSecondJudgeSession(parsed.secondJudgeSession);
              }
              setRestoredFromStorage(true);
            }
          }
        }
      } catch {
        // Ignore malformed sessionStorage
      }
      try {
        const savedStudentRaw = window.sessionStorage.getItem(STUDENT_SESSION_KEY);
        if (savedStudentRaw && active) {
          const parsedStudent = JSON.parse(savedStudentRaw) as Omit<
            StudentDraftState,
            "pdfBytes"
          >;
          if (parsedStudent && Array.isArray(parsedStudent.pages) && parsedStudent.pages.length > 0) {
            setStudentDraft({
              ...parsedStudent,
              pdfBytes: new Uint8Array(0),
            });
          }
        }
      } catch {
        // ignore malformed student draft
      } finally {
        hydratedRef.current = true;
      }
    }

    hydrate();

    fetch("/api/health")
      .then((r) => r.json())
      .then((d) => {
        if (!active) return;
        const liveReady = Boolean(d.liveReady);
        setHealth({
          checked: true,
          provider: d.provider ?? null,
          groqConfigured: Boolean(d.groqConfigured),
          geminiConfigured: Boolean(d.geminiConfigured),
          redisConfigured: Boolean(d.redisConfigured),
          quotaReady: Boolean(d.quotaReady),
          liveReady,
          model: d.model || "gemini-3.5-flash-lite",
        });
        let savedMode: string | null = null;
        try {
          savedMode = window.sessionStorage.getItem(AI_MODE_SESSION_KEY);
        } catch {
          savedMode = null;
        }
        if (savedMode === "live" || savedMode === "snapshot") {
          setAiModeState(savedMode);
        } else {
          setAiModeState(liveReady ? "live" : "snapshot");
        }
      })
      .catch(() => {
        if (active) setHealth((prev) => ({ ...prev, checked: true }));
      });

    return () => {
      active = false;
    };
  }, []);

  // Persist judge session metadata (excluding heavy binary PDF bytes) to sessionStorage
  useEffect(() => {
    if (!hydratedRef.current) return;
    try {
      if (judgeSubmissions.length === 0) {
        window.sessionStorage.removeItem(JUDGE_SESSION_KEY);
        return;
      }
      const serializable = {
        judgeAlias,
        activeJudgeCode,
        secondJudgeSession,
        submissions: judgeSubmissions.map((s) => ({
          code: s.code,
          fileName: s.fileName,
          originalFileName: s.originalFileName,
          scenarioTag: s.scenarioTag,
          presetPdfUrl: s.presetPdfUrl,
          pages: s.pages,
          totalPages: s.totalPages,
          evidenceMap: s.evidenceMap,
          scores: s.scores,
          quickNotesText: s.quickNotesText,
          feedbackCard: s.feedbackCard,
          reviewStartedAt: s.reviewStartedAt,
          reviewCompletedMs: s.reviewCompletedMs,
        })),
      };
      window.sessionStorage.setItem(JUDGE_SESSION_KEY, JSON.stringify(serializable));
      setStorageWarning(null);
    } catch {
      setStorageWarning(
        "Bộ nhớ tạm của trình duyệt đã đầy — hãy bấm Xuất JSON để sao lưu điểm chấm trước khi tải lại trang."
      );
    }
  }, [judgeSubmissions, activeJudgeCode, judgeAlias, secondJudgeSession]);

  // Persist student draft metadata (excluding heavy binary PDF bytes) across F5
  useEffect(() => {
    if (!hydratedRef.current) return;
    try {
      if (!studentDraft) {
        window.sessionStorage.removeItem(STUDENT_SESSION_KEY);
        return;
      }
      const serializable = {
        fileName: studentDraft.fileName,
        presetPdfUrl: studentDraft.presetPdfUrl,
        pages: studentDraft.pages,
        totalPages: studentDraft.totalPages,
        prototypeUrl: studentDraft.prototypeUrl,
        sparringResult: studentDraft.sparringResult,
      };
      window.sessionStorage.setItem(STUDENT_SESSION_KEY, JSON.stringify(serializable));
    } catch {
      // ignore quota overflow for student draft
    }
  }, [studentDraft]);

  const setRubric = useCallback(async (next: RubricSpec) => {
    const versionHash = await computeRubricVersionHash(next.criteria, next.rules);
    const updated = { ...next, versionHash };
    setRubricState(updated);
    try {
      window.sessionStorage.setItem(RUBRIC_SESSION_KEY, JSON.stringify(updated));
    } catch {
      // ignore
    }
  }, []);

  const recordUsage = useCallback(
    (usage: {
      provider: string;
      inputTokens: number;
      outputTokens: number;
      estimatedCostUsd: number;
    }) => {
      if (usage.provider === "demo-snapshot") return;
      setTelemetry((prev) => ({
        totalCalls: prev.totalCalls + 1,
        totalInputTokens: prev.totalInputTokens + usage.inputTokens,
        totalOutputTokens: prev.totalOutputTokens + usage.outputTokens,
        totalCostUsd: Number((prev.totalCostUsd + usage.estimatedCostUsd).toFixed(6)),
      }));
    },
    []
  );

  const clearJudgeSession = useCallback(() => {
    setJudgeSubmissions([]);
    setActiveJudgeCode(null);
    setSecondJudgeSession(null);
    setRestoredFromStorage(false);
    try {
      window.sessionStorage.removeItem(JUDGE_SESSION_KEY);
    } catch {
      // ignore
    }
  }, []);

  const clearStudentSession = useCallback(() => {
    setStudentDraft(null);
    try {
      window.sessionStorage.removeItem(STUDENT_SESSION_KEY);
    } catch {
      // ignore
    }
  }, []);

  const dismissRestoredBanner = useCallback(() => setRestoredFromStorage(false), []);
  const dismissStorageWarning = useCallback(() => setStorageWarning(null), []);

  return (
    <WorkspaceContext.Provider
      value={{
        rubric,
        setRubric,
        aiMode,
        setAiMode,
        health,
        theme,
        toggleTheme,
        telemetry,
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
        studentDraft,
        setStudentDraft,
        clearStudentSession,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error("useWorkspace must be used inside WorkspaceProvider");
  }
  return ctx;
}

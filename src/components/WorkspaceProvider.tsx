"use client";

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import type {
  EvidenceMapResult,
  FeedbackCard,
  PageContent,
  RubricSpec,
  StudentSparringResult,
} from "@/lib/schemas";
import { HACK_HUSTLY_PRESET_RUBRIC } from "@/lib/presets/hack-hustly-2026";
import { computeRubricVersionHash } from "@/lib/canonical-hash";

export interface JudgeSubmissionState {
  code: string;
  fileName: string;
  scenarioTag?: string;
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
  pages: PageContent[];
  totalPages: number;
  pdfBytes: Uint8Array;
  prototypeUrl: string;
  sparringResult?: StudentSparringResult;
}

export interface HealthStatus {
  checked: boolean;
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
  // Active shared RubricSpec (single rubric across both workflows)
  rubric: RubricSpec;
  setRubric: (next: RubricSpec) => Promise<void>;

  // Live vs Snapshot execution mode (transparent, never silently switches)
  aiMode: "live" | "snapshot";
  setAiMode: (mode: "live" | "snapshot") => void;
  health: HealthStatus;

  // Measured token/cost telemetry across live session
  telemetry: SessionTelemetry;
  recordUsage: (usage: {
    provider: string;
    inputTokens: number;
    outputTokens: number;
    estimatedCostUsd: number;
  }) => void;

  // Workflow 1: Judge Workbench (Isolated in-memory slice)
  judgeSubmissions: JudgeSubmissionState[];
  setJudgeSubmissions: React.Dispatch<React.SetStateAction<JudgeSubmissionState[]>>;
  activeJudgeCode: string | null;
  setActiveJudgeCode: (code: string | null) => void;
  judgeAlias: string;
  setJudgeAlias: (alias: string) => void;
  clearJudgeSession: () => void;

  // Workflow 2: Student Private Preflight (Completely isolated in-memory slice)
  studentDraft: StudentDraftState | null;
  setStudentDraft: React.Dispatch<React.SetStateAction<StudentDraftState | null>>;
  clearStudentSession: () => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [rubric, setRubricState] = useState<RubricSpec>(HACK_HUSTLY_PRESET_RUBRIC);
  const [aiMode, setAiMode] = useState<"live" | "snapshot">("snapshot");
  const [health, setHealth] = useState<HealthStatus>({
    checked: false,
    geminiConfigured: false,
    redisConfigured: false,
    quotaReady: false,
    liveReady: false,
    model: "gemini-2.5-flash",
  });
  const [telemetry, setTelemetry] = useState<SessionTelemetry>({
    totalCalls: 0,
    totalInputTokens: 0,
    totalOutputTokens: 0,
    totalCostUsd: 0,
  });

  // Strictly separated workflow slices (Workflow Separation — Single-Device, Single-Session)
  const [judgeSubmissions, setJudgeSubmissions] = useState<JudgeSubmissionState[]>([]);
  const [activeJudgeCode, setActiveJudgeCode] = useState<string | null>(null);
  const [judgeAlias, setJudgeAlias] = useState<string>("BGK #1");
  const [studentDraft, setStudentDraft] = useState<StudentDraftState | null>(null);

  useEffect(() => {
    computeRubricVersionHash(
      HACK_HUSTLY_PRESET_RUBRIC.criteria,
      HACK_HUSTLY_PRESET_RUBRIC.rules
    ).then((versionHash) => {
      setRubricState((prev) => ({ ...prev, versionHash }));
    });

    fetch("/api/health")
      .then((r) => r.json())
      .then((d) => {
        const liveReady = Boolean(d.liveReady);
        setHealth({
          checked: true,
          geminiConfigured: Boolean(d.geminiConfigured),
          redisConfigured: Boolean(d.redisConfigured),
          quotaReady: Boolean(d.quotaReady),
          liveReady,
          model: d.model || "gemini-2.5-flash",
        });
        // Auto-select Live AI if server is fully configured, else Snapshot mode for instant zero-config testing
        setAiMode(liveReady ? "live" : "snapshot");
      })
      .catch(() => {
        setHealth((prev) => ({ ...prev, checked: true }));
      });
  }, []);

  const setRubric = useCallback(async (next: RubricSpec) => {
    const versionHash = await computeRubricVersionHash(next.criteria, next.rules);
    setRubricState({ ...next, versionHash });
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
  }, []);

  const clearStudentSession = useCallback(() => {
    setStudentDraft(null);
  }, []);

  return (
    <WorkspaceContext.Provider
      value={{
        rubric,
        setRubric,
        aiMode,
        setAiMode,
        health,
        telemetry,
        recordUsage,
        judgeSubmissions,
        setJudgeSubmissions,
        activeJudgeCode,
        setActiveJudgeCode,
        judgeAlias,
        setJudgeAlias,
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

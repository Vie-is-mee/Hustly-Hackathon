"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useWorkspace } from "@/components/WorkspaceProvider";
import { RubricSpecSchema, type RubricCriterion } from "@/lib/schemas";
import {
  BUSINESS_CASE_PRESET_RUBRIC,
  HACK_HUSTLY_PRESET_RUBRIC,
} from "@/lib/presets/hack-hustly-2026";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";

const MAX_CRITERIA = 12;

function serializeForDirty(r: typeof HACK_HUSTLY_PRESET_RUBRIC) {
  return JSON.stringify({
    competitionTitle: r.competitionTitle,
    rules: r.rules,
    criteria: r.criteria,
  });
}

export default function RubricEditorPage() {
  const titleInputId = useId();
  const maxPagesInputId = useId();
  const { rubric, setRubric, judgeSubmissions } = useWorkspace();

  const [draft, setDraft] = useState(rubric);
  const [statusMsg, setStatusMsg] = useState<{
    type: "ok" | "error";
    text: string;
    undoCriteria?: RubricCriterion[];
  } | null>(null);
  const [pendingPreset, setPendingPreset] = useState<
    typeof HACK_HUSTLY_PRESET_RUBRIC | null
  >(null);

  const isDirty = useMemo(
    () => serializeForDirty(draft) !== serializeForDirty(rubric),
    [draft, rubric]
  );
  const isDirtyRef = useRef(isDirty);
  isDirtyRef.current = isDirty;

  // Only overwrite draft when user has no unsaved edits
  useEffect(() => {
    if (!isDirtyRef.current) {
      setDraft(rubric);
    }
  }, [rubric]);

  // Warn before closing tab with unsaved rubric edits
  useEffect(() => {
    if (!isDirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [isDirty]);

  const weightSum = draft.criteria.reduce(
    (s, c) => s + Number(c.weight || 0),
    0
  );

  const applyPreset = async (preset: typeof HACK_HUSTLY_PRESET_RUBRIC) => {
    setDraft(preset);
    await setRubric(preset);
    setStatusMsg({
      type: "ok",
      text: `Đã nạp và áp dụng bộ Rubric: ${preset.competitionTitle}.`,
    });
  };

  const requestApplyPreset = (preset: typeof HACK_HUSTLY_PRESET_RUBRIC) => {
    if (isDirty || judgeSubmissions.some((s) => s.evidenceMap)) {
      setPendingPreset(preset);
    } else {
      applyPreset(preset);
    }
  };

  const handleSave = async () => {
    const parsed = RubricSpecSchema.safeParse(draft);
    if (!parsed.success) {
      setStatusMsg({
        type: "error",
        text: parsed.error.issues[0]?.message || "Rubric chưa hợp lệ.",
      });
      return;
    }
    await setRubric(parsed.data);
    setStatusMsg({
      type: "ok",
      text: "Đã khóa Rubric và đồng bộ cho cả Student Preflight & Judge Workbench.",
    });
  };

  const updateCriterion = (idx: number, patch: Partial<RubricCriterion>) => {
    setDraft((prev) => ({
      ...prev,
      criteria: prev.criteria.map((c, i) =>
        i === idx ? { ...c, ...patch } : c
      ),
    }));
  };

  const handleDeleteCriterion = (idx: number) => {
    const prevList = draft.criteria;
    const removed = prevList[idx];
    setDraft((p) => ({
      ...p,
      criteria: p.criteria.filter((_, i) => i !== idx),
    }));
    setStatusMsg({
      type: "ok",
      text: `Đã xóa tiêu chí "${removed?.name || idx + 1}".`,
      undoCriteria: prevList,
    });
  };

  const handleExportJson = () => {
    const target = isDirty ? draft : rubric;
    const blob = new Blob([JSON.stringify(target, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${target.id || "rubric"}${isDirty ? "-draft" : ""}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg({
      type: "ok",
      text: isDirty
        ? "Đã xuất bản nháp đang chỉnh sửa (chưa lưu vào hệ thống)."
        : "Đã xuất tệp Rubric JSON đang áp dụng.",
    });
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const text = await file.text();
      const raw = JSON.parse(text);
      const parsed = RubricSpecSchema.safeParse(raw);
      if (!parsed.success) {
        setStatusMsg({
          type: "error",
          text: `Tệp JSON chưa đúng cấu trúc Rubric: ${parsed.error.issues[0]?.message}`,
        });
        return;
      }
      setDraft(parsed.data);
      await setRubric(parsed.data);
      setStatusMsg({ type: "ok", text: "Đã nhập và áp dụng Rubric JSON hợp lệ." });
    } catch {
      setStatusMsg({ type: "error", text: "Tệp JSON không đúng định dạng." });
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-5 px-4 pb-24 pt-6 sm:px-6">
      <div className="h-card p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="font-display text-xl font-extrabold text-[var(--h-ink)]">
              Rubric Editor
            </h1>
            <p className="mt-1 max-w-[60ch] text-xs leading-relaxed text-[var(--h-ink-2)]">
              Một bộ tiêu chí dùng chung cho cả hai giao diện sinh viên và BGK.
              Chọn mẫu HACK@HUSTLY 2026 hoặc tùy chỉnh theo thể lệ cuộc thi của
              bạn.
            </p>
            {rubric.versionHash && (
              <p className="mt-1.5 font-mono text-xs text-[var(--h-ink-muted)]">
                Mã phiên bản: {rubric.versionHash.slice(0, 16)}…
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => requestApplyPreset(HACK_HUSTLY_PRESET_RUBRIC)}
              className="h-btn h-btn-white px-4 py-2 text-xs"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Mẫu HACK@HUSTLY 2026</span>
            </button>
            <button
              type="button"
              onClick={() => requestApplyPreset(BUSINESS_CASE_PRESET_RUBRIC)}
              className="h-btn h-btn-ghost px-3.5 py-2 text-xs"
            >
              Mẫu Business Case
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              className="h-btn h-btn-ghost px-3.5 py-2 text-xs"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Xuất JSON</span>
            </button>
            <label className="h-btn h-btn-ghost cursor-pointer px-3.5 py-2 text-xs focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--h-focus-border)]">
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Nhập JSON</span>
              <input
                type="file"
                accept=".json,application/json"
                onChange={handleImportJson}
                className="sr-only"
              />
            </label>
          </div>
        </div>

        {statusMsg && (
          <div
            role={statusMsg.type === "error" ? "alert" : "status"}
            className={`h-alert mt-4 flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs ${
              statusMsg.type === "ok" ? "h-alert-green" : "h-alert-red"
            }`}
          >
            <div className="flex items-center gap-2">
              {statusMsg.type === "ok" ? (
                <CheckCircle2
                  className="h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
              ) : (
                <AlertTriangle
                  className="h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
              )}
              <span>{statusMsg.text}</span>
            </div>
            <div className="flex items-center gap-2">
              {statusMsg.undoCriteria && (
                <button
                  type="button"
                  onClick={() => {
                    const restore = statusMsg.undoCriteria!;
                    setDraft((p) => ({ ...p, criteria: restore }));
                    setStatusMsg(null);
                  }}
                  className="font-bold underline"
                >
                  Hoàn tác
                </button>
              )}
              <button
                type="button"
                onClick={() => setStatusMsg(null)}
                className="inline-flex h-7 w-7 items-center justify-center rounded-full"
                aria-label="Đóng thông báo"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {/* General Competition Rules */}
        <div
          className="mt-5 grid grid-cols-1 gap-3.5 border-t pt-5 sm:grid-cols-12"
          style={{ borderColor: "var(--h-border)" }}
        >
          <div className="sm:col-span-7">
            <label
              htmlFor={titleInputId}
              className="block text-xs font-semibold text-[var(--h-ink-2)]"
            >
              Tên cuộc thi
            </label>
            <input
              id={titleInputId}
              type="text"
              value={draft.competitionTitle}
              onChange={(e) =>
                setDraft((p) => ({ ...p, competitionTitle: e.target.value }))
              }
              className="h-input mt-1.5 px-3.5 py-2 text-xs font-semibold"
            />
          </div>
          <div className="sm:col-span-2">
            <label
              htmlFor={maxPagesInputId}
              className="block text-xs font-semibold text-[var(--h-ink-2)]"
            >
              Giới hạn trang PDF
            </label>
            <input
              id={maxPagesInputId}
              type="number"
              min={1}
              max={20}
              value={draft.rules.maxPages ?? ""}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  rules: {
                    ...p.rules,
                    maxPages: e.target.value ? Number(e.target.value) : undefined,
                  },
                }))
              }
              className="h-input font-num mt-1.5 px-3.5 py-2 text-xs font-semibold"
            />
          </div>
          <div className="flex items-end sm:col-span-3">
            <div
              className={`h-pill font-num min-h-[38px] w-full justify-center py-2 text-xs font-bold ${
                weightSum === 100 ? "h-pill-green" : "h-pill-red"
              }`}
            >
              {weightSum === 100 && (
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>
                Tổng trọng số: {weightSum}%
                {weightSum === 100 ? "" : " (phải = 100%)"}
              </span>
            </div>
          </div>
        </div>

        {/* Criteria List — separated by crisp hairlines (avoids nested-cards) */}
        <div
          className="mt-6 divide-y border-t"
          style={{ borderColor: "var(--h-border)" }}
        >
          {draft.criteria.map((c, idx) => {
            const base = `crit-${c.id}-${idx}`;
            return (
              <div
                key={c.id}
                className="py-5 text-xs first:pt-5 last:pb-1"
                style={{ borderColor: "var(--h-border-soft)" }}
              >
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                  <div className="sm:col-span-4">
                    <label
                      htmlFor={`${base}-name`}
                      className="block text-xs font-medium text-[var(--h-ink-muted)]"
                    >
                      Tên tiêu chí #{idx + 1}
                    </label>
                    <input
                      id={`${base}-name`}
                      type="text"
                      value={c.name}
                      onChange={(e) =>
                        updateCriterion(idx, { name: e.target.value })
                      }
                      className="h-input mt-1 px-3 py-2 font-bold"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label
                      htmlFor={`${base}-weight`}
                      className="block text-xs font-medium text-[var(--h-ink-muted)]"
                    >
                      Trọng số (%)
                    </label>
                    <input
                      id={`${base}-weight`}
                      type="number"
                      min={1}
                      max={100}
                      value={c.weight}
                      onChange={(e) =>
                        updateCriterion(idx, { weight: Number(e.target.value) })
                      }
                      className="h-input font-num mt-1 px-3 py-2 font-bold text-[var(--h-coral-text)]"
                    />
                  </div>
                  <div className="sm:col-span-5">
                    <label
                      htmlFor={`${base}-desc`}
                      className="block text-xs font-medium text-[var(--h-ink-muted)]"
                    >
                      Câu hỏi / mô tả đánh giá
                    </label>
                    <textarea
                      id={`${base}-desc`}
                      rows={2}
                      value={c.description}
                      onChange={(e) =>
                        updateCriterion(idx, { description: e.target.value })
                      }
                      className="h-input mt-1 resize-y px-3 py-2 leading-relaxed text-[var(--h-ink-2)]"
                    />
                  </div>
                  <div className="flex items-start justify-end sm:col-span-1 sm:pt-6">
                    <button
                      type="button"
                      disabled={draft.criteria.length <= 1}
                      onClick={() => handleDeleteCriterion(idx)}
                      className="h-btn-icon h-9 w-9"
                      aria-label={`Xóa tiêu chí ${c.name || idx + 1}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label
                      htmlFor={`${base}-a1`}
                      className="block text-xs font-medium text-[var(--h-ink-muted)]"
                    >
                      Mức 1 (Yếu)
                    </label>
                    <textarea
                      id={`${base}-a1`}
                      rows={2}
                      value={c.anchor1}
                      onChange={(e) =>
                        updateCriterion(idx, { anchor1: e.target.value })
                      }
                      className="h-input mt-1 resize-y px-3 py-2 text-xs leading-relaxed text-[var(--h-ink-2)]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor={`${base}-a3`}
                      className="block text-xs font-medium text-[var(--h-ink-muted)]"
                    >
                      Mức 3 (Đạt)
                    </label>
                    <textarea
                      id={`${base}-a3`}
                      rows={2}
                      value={c.anchor3}
                      onChange={(e) =>
                        updateCriterion(idx, { anchor3: e.target.value })
                      }
                      className="h-input mt-1 resize-y px-3 py-2 text-xs leading-relaxed text-[var(--h-ink-2)]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor={`${base}-a5`}
                      className="block text-xs font-medium text-[var(--h-ink-muted)]"
                    >
                      Mức 5 (Xuất sắc)
                    </label>
                    <textarea
                      id={`${base}-a5`}
                      rows={2}
                      value={c.anchor5}
                      onChange={(e) =>
                        updateCriterion(idx, { anchor5: e.target.value })
                      }
                      className="h-input mt-1 resize-y px-3 py-2 text-xs leading-relaxed text-[var(--h-ink-2)]"
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            disabled={draft.criteria.length >= MAX_CRITERIA}
            onClick={() => {
              const uniqueId = `criterion_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
              setDraft((p) => ({
                ...p,
                criteria: [
                  ...p.criteria,
                  {
                    id: uniqueId,
                    name: `Tiêu chí mới ${p.criteria.length + 1}`,
                    weight: 10,
                    description: "Mô tả ngắn tiêu chí đánh giá",
                    anchor1: "Yếu",
                    anchor3: "Đạt",
                    anchor5: "Xuất sắc",
                  },
                ],
              }));
            }}
            className="h-btn h-btn-ghost px-4 py-2.5 text-xs"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              Thêm tiêu chí ({draft.criteria.length}/{MAX_CRITERIA})
            </span>
          </button>

          <button
            type="button"
            disabled={weightSum !== 100}
            onClick={handleSave}
            className="h-btn h-btn-coral px-5 py-2.5 text-xs"
          >
            Lưu &amp; Áp dụng Rubric
          </button>
        </div>
      </div>

      {/* Sticky save bar when there are unsaved changes */}
      {isDirty && (
        <div
          role="status"
          className="fixed bottom-4 left-1/2 z-30 flex w-[calc(100%-2rem)] max-w-3xl -translate-x-1/2 flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 shadow-2xl backdrop-blur-xl"
          style={{
            backgroundColor: "var(--h-header-bg)",
            borderColor: "var(--h-border-strong)",
          }}
        >
          <div className="text-xs text-[var(--h-ink)]">
            <strong>Có thay đổi chưa lưu.</strong>{" "}
            <span className="text-[var(--h-ink-muted)]">
              {weightSum === 100
                ? "Lưu mới sẽ đánh dấu lại dẫn chứng đã lập là Rubric cũ."
                : `Tổng trọng số hiện là ${weightSum}% (cần 100%).`}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setDraft(rubric)}
              className="h-btn h-btn-ghost px-3.5 py-2 text-xs"
            >
              Hủy thay đổi
            </button>
            <button
              type="button"
              disabled={weightSum !== 100}
              onClick={handleSave}
              className="h-btn h-btn-coral px-4 py-2 text-xs"
            >
              Lưu &amp; Áp dụng
            </button>
          </div>
        </div>
      )}

      {pendingPreset && (
        <ConfirmDialog
          open
          title="Áp dụng bộ Rubric mẫu mới?"
          description={`Thay thế bằng "${pendingPreset.competitionTitle}" sẽ bỏ các chỉnh sửa chưa lưu và đánh dấu các dẫn chứng đã lập trong Judge Workbench là Rubric cũ.`}
          confirmLabel="Áp dụng mẫu này"
          tone="primary"
          onConfirm={() => {
            const p = pendingPreset;
            setPendingPreset(null);
            applyPreset(p);
          }}
          onCancel={() => setPendingPreset(null)}
        />
      )}
    </div>
  );
}

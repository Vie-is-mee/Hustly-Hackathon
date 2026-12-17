"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
} from "lucide-react";
import { useWorkspace } from "@/components/WorkspaceProvider";
import { RubricSpecSchema, type RubricCriterion } from "@/lib/schemas";
import {
  BUSINESS_CASE_PRESET_RUBRIC,
  HACK_HUSTLY_PRESET_RUBRIC,
} from "@/lib/presets/hack-hustly-2026";

export default function RubricEditorPage() {
  const { rubric, setRubric } = useWorkspace();
  const [draft, setDraft] = useState(rubric);
  const [statusMsg, setStatusMsg] = useState<{
    type: "ok" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    setDraft(rubric);
  }, [rubric.versionHash]);

  const weightSum = draft.criteria.reduce((s, c) => s + Number(c.weight || 0), 0);

  const applyPreset = async (preset: typeof HACK_HUSTLY_PRESET_RUBRIC) => {
    setDraft(preset);
    await setRubric(preset);
    setStatusMsg({
      type: "ok",
      text: `Đã nạp và áp dụng bộ Rubric: ${preset.competitionTitle}`,
    });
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
      text: "Đã khóa Rubric và cập nhật canonical SHA-256 hash cho cả 2 luồng Student & Judge!",
    });
  };

  const updateCriterion = (idx: number, patch: Partial<RubricCriterion>) => {
    setDraft((prev) => ({
      ...prev,
      criteria: prev.criteria.map((c, i) => (i === idx ? { ...c, ...patch } : c)),
    }));
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(rubric, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${rubric.id || "rubric"}.json`;
    a.click();
    URL.revokeObjectURL(url);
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
          text: `JSON không đạt chuẩn RubricSpecSchema: ${parsed.error.issues[0]?.message}`,
        });
        return;
      }
      setDraft(parsed.data);
      await setRubric(parsed.data);
      setStatusMsg({ type: "ok", text: "Đã nhập Rubric JSON hợp lệ!" });
    } catch {
      setStatusMsg({ type: "error", text: "File JSON không đúng định dạng." });
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-5 px-4 py-6 sm:px-6">
      <div className="h-card p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="font-display text-xl font-extrabold text-[var(--h-ink)]">
              Rubric Editor
            </h1>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[var(--h-ink-2)]">
              Một bộ tiêu chí xuyên suốt cả hai giao diện Student &amp; Judge.
              Chọn bộ chuẩn HACK@HUSTLY 2026 hoặc tùy chỉnh cho cuộc thi khác.
              Bản Production (Tháng 1) sẽ nối trực tiếp từ tính năng AI đọc
              Booklet PDF sẵn có của Hustly.
            </p>
            {rubric.versionHash && (
              <p className="mt-1.5 font-mono text-[10.5px] text-[var(--h-ink-muted)]">
                Canonical SHA-256: {rubric.versionHash.slice(0, 24)}…
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => applyPreset(HACK_HUSTLY_PRESET_RUBRIC)}
              className="h-btn h-btn-white px-4 py-2 text-xs"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Preset HACK@HUSTLY 2026</span>
            </button>
            <button
              type="button"
              onClick={() => applyPreset(BUSINESS_CASE_PRESET_RUBRIC)}
              className="h-btn h-btn-ghost px-3.5 py-2 text-xs"
            >
              Preset Business Case
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              className="h-btn h-btn-ghost px-3.5 py-2 text-xs"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export</span>
            </button>
            <label className="h-btn h-btn-ghost cursor-pointer px-3.5 py-2 text-xs">
              <Upload className="h-3.5 w-3.5" />
              <span>Import JSON</span>
              <input
                type="file"
                accept=".json,application/json"
                onChange={handleImportJson}
                className="hidden"
              />
            </label>
          </div>
        </div>

        {statusMsg && (
          <div
            className={`h-alert mt-4 flex items-center gap-2 px-4 py-2.5 text-xs ${
              statusMsg.type === "ok" ? "h-alert-green" : "h-alert-red"
            }`}
          >
            {statusMsg.type === "ok" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertTriangle className="h-4 w-4 shrink-0" />
            )}
            <span>{statusMsg.text}</span>
          </div>
        )}

        {/* General Competition Rules (modeled on hustlyspace /create-competition) */}
        <div
          className="mt-5 grid grid-cols-1 gap-3.5 border-t pt-5 sm:grid-cols-12"
          style={{ borderColor: "var(--h-border)" }}
        >
          <div className="sm:col-span-7">
            <label className="block text-[11px] font-semibold text-[var(--h-ink-2)]">
              Tên cuộc thi
            </label>
            <input
              type="text"
              value={draft.competitionTitle}
              onChange={(e) =>
                setDraft((p) => ({ ...p, competitionTitle: e.target.value }))
              }
              className="h-input mt-1.5 px-3.5 py-2 text-xs font-semibold"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[11px] font-semibold text-[var(--h-ink-2)]">
              Giới hạn trang PDF
            </label>
            <input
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
              className={`h-pill font-num w-full justify-center py-2 text-xs font-bold ${
                weightSum === 100 ? "h-pill-green" : "h-pill-red"
              }`}
            >
              {weightSum === 100 && <CheckCircle2 className="h-3.5 w-3.5" />}
              <span>
                Tổng trọng số: {weightSum}%
                {weightSum === 100 ? "" : " (phải = 100%)"}
              </span>
            </div>
          </div>
        </div>

        {/* Criteria List */}
        <div className="mt-5 space-y-3">
          {draft.criteria.map((c, idx) => (
            <div key={`${c.id}-${idx}`} className="h-panel p-4 text-xs">
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                <input
                  type="text"
                  value={c.name}
                  onChange={(e) => updateCriterion(idx, { name: e.target.value })}
                  placeholder="Tên tiêu chí"
                  aria-label={`Tên tiêu chí ${idx + 1}`}
                  className="h-input px-3 py-2 font-bold sm:col-span-4"
                />
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={c.weight}
                  onChange={(e) =>
                    updateCriterion(idx, { weight: Number(e.target.value) })
                  }
                  aria-label={`Trọng số tiêu chí ${idx + 1}`}
                  className="h-input font-num px-3 py-2 font-bold text-[var(--h-coral-text)] sm:col-span-2"
                />
                <input
                  type="text"
                  value={c.description}
                  title={c.description}
                  onChange={(e) =>
                    updateCriterion(idx, { description: e.target.value })
                  }
                  placeholder="Mô tả tiêu chí"
                  aria-label={`Mô tả tiêu chí ${idx + 1}`}
                  className="h-input px-3 py-2 text-[var(--h-ink-2)] sm:col-span-5"
                />
                <div className="flex items-center justify-end sm:col-span-1">
                  <button
                    type="button"
                    disabled={draft.criteria.length <= 1}
                    onClick={() =>
                      setDraft((p) => ({
                        ...p,
                        criteria: p.criteria.filter((_, i) => i !== idx),
                      }))
                    }
                    className="h-btn-icon h-8 w-8"
                    aria-label="Xóa tiêu chí"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
                <input
                  type="text"
                  value={c.anchor1}
                  title={c.anchor1}
                  onChange={(e) =>
                    updateCriterion(idx, { anchor1: e.target.value })
                  }
                  placeholder="Mức 1 — Yếu"
                  className="h-input px-3 py-1.5 text-[11px] text-[var(--h-ink-2)]"
                />
                <input
                  type="text"
                  value={c.anchor3}
                  title={c.anchor3}
                  onChange={(e) =>
                    updateCriterion(idx, { anchor3: e.target.value })
                  }
                  placeholder="Mức 3 — Đạt"
                  className="h-input px-3 py-1.5 text-[11px] text-[var(--h-ink-2)]"
                />
                <input
                  type="text"
                  value={c.anchor5}
                  title={c.anchor5}
                  onChange={(e) =>
                    updateCriterion(idx, { anchor5: e.target.value })
                  }
                  placeholder="Mức 5 — Xuất sắc"
                  className="h-input px-3 py-1.5 text-[11px] text-[var(--h-ink-2)]"
                />
              </div>
            </div>
          ))}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() =>
              setDraft((p) => ({
                ...p,
                criteria: [
                  ...p.criteria,
                  {
                    id: `criterion_${p.criteria.length + 1}`,
                    name: `Tiêu chí mới ${p.criteria.length + 1}`,
                    weight: 10,
                    description: "Mô tả ngắn tiêu chí đánh giá",
                    anchor1: "Yếu",
                    anchor3: "Đạt",
                    anchor5: "Xuất sắc",
                  },
                ],
              }))
            }
            className="h-btn h-btn-ghost px-4 py-2.5 text-xs"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Thêm tiêu chí</span>
          </button>

          <button
            type="button"
            disabled={weightSum !== 100}
            onClick={handleSave}
            className="h-btn h-btn-coral px-5 py-2.5 text-xs"
          >
            Lưu &amp; Áp dụng Rubric cho toàn hệ thống
          </button>
        </div>
      </div>
    </div>
  );
}

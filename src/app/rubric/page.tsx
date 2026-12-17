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
    <div className="mx-auto max-w-5xl space-y-4 px-4 py-5 sm:px-6">
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="font-display text-lg font-extrabold text-[#0D2438]">
              Rubric Editor · 1 Rubric xuyên suốt 2 giao diện
            </h1>
            <p className="mt-0.5 text-xs text-slate-500">
              Chọn bộ tiêu chí chuẩn HACK@HUSTLY 2026 hoặc tùy chỉnh cho cuộc thi khác. Phiên bản Production (Tháng 1) sẽ nối trực tiếp từ tính năng AI đọc Booklet PDF sẵn có của Hustly.
            </p>
            {rubric.versionHash && (
              <p className="mt-1 font-mono text-[10px] text-slate-400">
                Canonical SHA-256: {rubric.versionHash.slice(0, 24)}…
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => applyPreset(HACK_HUSTLY_PRESET_RUBRIC)}
              className="inline-flex items-center gap-1 rounded-lg bg-[#0D2438] px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-800"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Preset HACK@HUSTLY 2026</span>
            </button>
            <button
              type="button"
              onClick={() => applyPreset(BUSINESS_CASE_PRESET_RUBRIC)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Preset Business Case
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export</span>
            </button>
            <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100">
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
            className={`mt-3 flex items-center gap-2 rounded-lg border px-3 py-2 text-xs ${
              statusMsg.type === "ok"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-rose-200 bg-rose-50 text-rose-800"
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

        {/* General Competition Rules */}
        <div className="mt-4 grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-12">
          <div className="sm:col-span-7">
            <label className="block text-[11px] font-bold text-slate-600">
              Tên cuộc thi
            </label>
            <input
              type="text"
              value={draft.competitionTitle}
              onChange={(e) =>
                setDraft((p) => ({ ...p, competitionTitle: e.target.value }))
              }
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-800 focus:border-[#0D2438] focus:outline-none"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[11px] font-bold text-slate-600">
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
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-800"
            />
          </div>
          <div className="flex items-end sm:col-span-3">
            <div
              className={`w-full rounded-lg border px-3 py-1.5 text-center text-xs font-bold ${
                weightSum === 100
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-rose-200 bg-rose-50 text-rose-700"
              }`}
            >
              Tổng trọng số: {weightSum}% {weightSum === 100 ? "✓" : "(phải = 100%)"}
            </div>
          </div>
        </div>

        {/* Criteria List */}
        <div className="mt-4 space-y-2.5">
          {draft.criteria.map((c, idx) => (
            <div
              key={`${c.id}-${idx}`}
              className="rounded-xl border border-slate-200 bg-slate-50/50 p-3 text-xs"
            >
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                <input
                  type="text"
                  value={c.name}
                  onChange={(e) => updateCriterion(idx, { name: e.target.value })}
                  placeholder="Tên tiêu chí"
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-bold text-[#0D2438] sm:col-span-4"
                />
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={c.weight}
                  onChange={(e) =>
                    updateCriterion(idx, { weight: Number(e.target.value) })
                  }
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-bold text-[#F25C3B] sm:col-span-2"
                />
                <input
                  type="text"
                  value={c.description}
                  onChange={(e) =>
                    updateCriterion(idx, { description: e.target.value })
                  }
                  placeholder="Mô tả tiêu chí"
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-slate-700 sm:col-span-5"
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
                    className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30"
                    aria-label="Xóa tiêu chí"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
                <input
                  type="text"
                  value={c.anchor1}
                  onChange={(e) => updateCriterion(idx, { anchor1: e.target.value })}
                  placeholder="Mức 1 — Yếu"
                  className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] text-slate-600"
                />
                <input
                  type="text"
                  value={c.anchor3}
                  onChange={(e) => updateCriterion(idx, { anchor3: e.target.value })}
                  placeholder="Mức 3 — Đạt"
                  className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] text-slate-600"
                />
                <input
                  type="text"
                  value={c.anchor5}
                  onChange={(e) => updateCriterion(idx, { anchor5: e.target.value })}
                  placeholder="Mức 5 — Xuất sắc"
                  className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] text-slate-600"
                />
              </div>
            </div>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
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
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Thêm tiêu chí</span>
          </button>

          <button
            type="button"
            disabled={weightSum !== 100}
            onClick={handleSave}
            className="rounded-lg bg-[#F25C3B] px-5 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#d94828] disabled:cursor-not-allowed disabled:opacity-45"
          >
            Lưu & Áp dụng Rubric cho toàn hệ thống
          </button>
        </div>
      </div>
    </div>
  );
}

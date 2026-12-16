"use client";

import React, { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut, FileText } from "lucide-react";

interface PdfPageViewerProps {
  pdfBytes: Uint8Array;
  fileName: string;
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  activeQuoteBanner?: {
    criterionName: string;
    quote: string;
    pageNumber: number;
  } | null;
}

let pdfWorkerReady = false;

export function PdfPageViewer({
  pdfBytes,
  fileName,
  currentPage,
  totalPages,
  onPageChange,
  activeQuoteBanner,
}: PdfPageViewerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [scale, setScale] = useState<number>(1.05);
  const [rendering, setRendering] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useState<boolean>(false);

  useEffect(() => {
    if (activeQuoteBanner) {
      setFlash(true);
      const timer = setTimeout(() => setFlash(false), 900);
      return () => clearTimeout(timer);
    }
  }, [activeQuoteBanner]);

  useEffect(() => {
    let cancelled = false;
    let renderTask: { cancel?: () => void } | null = null;

    async function renderPage() {
      if (!canvasRef.current || !pdfBytes || pdfBytes.byteLength === 0) return;
      setRendering(true);
      setError(null);
      try {
        const pdfjs = await import("pdfjs-dist");
        if (!pdfWorkerReady) {
          pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
          pdfWorkerReady = true;
        }
        const loadingTask = pdfjs.getDocument({ data: pdfBytes.slice() });
        const pdf = await loadingTask.promise;
        if (cancelled) return;

        const safePage = Math.max(1, Math.min(currentPage, pdf.numPages));
        const page = await pdf.getPage(safePage);
        if (cancelled) return;

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const viewport = page.getViewport({ scale });
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        canvas.width = Math.floor(viewport.width * dpr);
        canvas.height = Math.floor(viewport.height * dpr);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const task = page.render({ canvasContext: ctx, viewport });
        renderTask = task;
        await task.promise;
      } catch (err) {
        if (!cancelled) {
          const msg = err instanceof Error ? err.message : "Lỗi hiển thị trang PDF";
          if (!msg.toLowerCase().includes("cancel")) {
            setError(msg);
          }
        }
      } finally {
        if (!cancelled) setRendering(false);
      }
    }

    renderPage();
    return () => {
      cancelled = true;
      renderTask?.cancel?.();
    };
  }, [pdfBytes, currentPage, scale]);

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <FileText className="h-4 w-4 shrink-0 text-[#0D2438]" />
          <span className="truncate text-xs font-semibold text-slate-800">
            {fileName}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={currentPage <= 1}
            onClick={() => onPageChange(currentPage - 1)}
            className="rounded border border-slate-200 bg-white p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
            aria-label="Trang trước"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <span className="min-w-[78px] text-center text-xs font-semibold text-slate-700">
            Trang {currentPage} / {totalPages}
          </span>
          <button
            type="button"
            disabled={currentPage >= totalPages}
            onClick={() => onPageChange(currentPage + 1)}
            className="rounded border border-slate-200 bg-white p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
            aria-label="Trang sau"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>

          <div className="mx-1 h-4 w-px bg-slate-200" />

          <button
            type="button"
            onClick={() => setScale((s) => Math.max(0.75, Number((s - 0.15).toFixed(2))))}
            className="rounded border border-slate-200 bg-white p-1 text-slate-600 hover:bg-slate-100"
            aria-label="Thu nhỏ"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <span className="w-10 text-center text-[11px] font-medium text-slate-600">
            {Math.round(scale * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setScale((s) => Math.min(1.6, Number((s + 0.15).toFixed(2))))}
            className="rounded border border-slate-200 bg-white p-1 text-slate-600 hover:bg-slate-100"
            aria-label="Phóng to"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Active Quote Verification Banner (replaces brittle DOM character highlight cleanly!) */}
      {activeQuoteBanner && (
        <div
          className={`border-b px-3.5 py-2.5 text-xs transition-colors duration-500 ${
            flash
              ? "border-[#F25C3B] bg-orange-50"
              : "border-amber-200 bg-amber-50/70"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-[#0D2438]">
              Đang đối chiếu · {activeQuoteBanner.criterionName} (Trang{" "}
              {activeQuoteBanner.pageNumber})
            </span>
            <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 border border-amber-200">
              Trích nguyên văn từ PDF
            </span>
          </div>
          <p className="mt-1 italic leading-relaxed text-slate-800">
            “{activeQuoteBanner.quote}”
          </p>
        </div>
      )}

      {/* Canvas Container */}
      <div className="relative flex-1 overflow-auto bg-slate-100/90 p-4">
        {error ? (
          <div className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-xs text-rose-700">
            {error}
          </div>
        ) : (
          <div className="flex justify-center">
            <div
              className={`relative rounded border bg-white shadow-sm transition-all ${
                flash ? "ring-2 ring-[#F25C3B]" : "border-slate-200"
              }`}
            >
              <canvas ref={canvasRef} className="block" />
              {rendering && (
                <div className="absolute inset-0 flex items-center justify-center bg-white/60 text-xs font-medium text-slate-600">
                  Đang dựng trang {currentPage}...
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

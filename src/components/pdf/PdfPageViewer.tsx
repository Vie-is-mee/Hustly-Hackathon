"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  FileText,
  Crosshair,
} from "lucide-react";
import { normalizePreservingNumbers } from "@/lib/verification/quote-verifier";

interface HighlightRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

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
    nonce?: number;
  } | null;
}

type PdfDocHandle = {
  numPages: number;
  getPage: (n: number) => Promise<any>;
  destroy: () => Promise<void>;
};

let pdfWorkerReady = false;

/**
 * Computes safe item-level bounding boxes on the rendered PDF canvas for a target quote.
 * Matches contiguous normalized word tokens across PDF.js text items so multi-line wraps
 * highlight cleanly even on dense 1-page A4 Founder Memos. Returns [] if not confidently matched
 * (never draws misleading highlights on the wrong sentence!).
 */
function locateQuoteRects(
  items: any[],
  quote: string,
  viewport: { convertToViewportRectangle: (rect: number[]) => number[] }
): HighlightRect[] {
  const quoteTokens = normalizePreservingNumbers(quote)
    .replace(/[^\p{L}\p{N}-]+/gu, " ")
    .split(/\s+/)
    .filter(Boolean);

  if (quoteTokens.length < 2) return [];

  const stream: Array<{ token: string; itemIdx: number }> = [];
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    if (!("str" in it) || !it.str.trim()) continue;
    const words = normalizePreservingNumbers(it.str)
      .replace(/[^\p{L}\p{N}-]+/gu, " ")
      .split(/\s+/)
      .filter(Boolean);
    for (const w of words) {
      stream.push({ token: w, itemIdx: i });
    }
  }

  if (stream.length === 0) return [];

  // Find longest contiguous match window (starting with full quote, sliding down to anchor prefix/suffix of >= 4 tokens)
  const targetLen = Math.min(quoteTokens.length, 40);
  const needle = quoteTokens.slice(0, targetLen);
  let matchedItemIndices: Set<number> | null = null;

  // Try exact contiguous match of full needle
  for (let s = 0; s <= stream.length - needle.length; s++) {
    let ok = true;
    for (let k = 0; k < needle.length; k++) {
      if (stream[s + k].token !== needle[k]) {
        ok = false;
        break;
      }
    }
    if (ok) {
      matchedItemIndices = new Set<number>();
      for (let k = 0; k < needle.length; k++) {
        matchedItemIndices.add(stream[s + k].itemIdx);
      }
      break;
    }
  }

  // Fallback: match best 4-token anchor run if quote spans unusual punctuation
  if (!matchedItemIndices && needle.length >= 4) {
    const anchor = needle.slice(0, 4);
    for (let s = 0; s <= stream.length - 4; s++) {
      if (
        stream[s].token === anchor[0] &&
        stream[s + 1].token === anchor[1] &&
        stream[s + 2].token === anchor[2] &&
        stream[s + 3].token === anchor[3]
      ) {
        matchedItemIndices = new Set<number>();
        const end = Math.min(stream.length, s + needle.length);
        for (let k = s; k < end; k++) {
          matchedItemIndices.add(stream[k].itemIdx);
        }
        break;
      }
    }
  }

  if (!matchedItemIndices || matchedItemIndices.size === 0) return [];

  const rects: HighlightRect[] = [];
  for (const idx of matchedItemIndices) {
    const it = items[idx];
    if (!Array.isArray(it.transform) || it.transform.length < 6) continue;
    const tx = it.transform[4];
    const ty = it.transform[5];
    const fontHeight = Math.max(
      Math.hypot(it.transform[2], it.transform[3]),
      it.height || 10
    );
    const width = Math.max(it.width || 12, 8);
    const [x1, y1, x2, y2] = viewport.convertToViewportRectangle([
      tx - 1,
      ty - 2,
      tx + width + 1,
      ty + fontHeight + 1,
    ]);
    rects.push({
      left: Math.min(x1, x2),
      top: Math.min(y1, y2),
      width: Math.abs(x2 - x1),
      height: Math.abs(y2 - y1),
    });
  }

  return rects;
}

export function PdfPageViewer({
  pdfBytes,
  fileName,
  currentPage,
  totalPages,
  onPageChange,
  activeQuoteBanner,
}: PdfPageViewerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const docCacheRef = useRef<{ bytes: Uint8Array; doc: PdfDocHandle } | null>(null);

  const [scale, setScale] = useState<number>(1.05);
  const [rendering, setRendering] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useState<boolean>(false);
  const [highlightRects, setHighlightRects] = useState<HighlightRect[]>([]);
  const [highlightStatus, setHighlightStatus] = useState<
    "idle" | "located" | "banner_only"
  >("idle");
  const [docReadyTick, setDocReadyTick] = useState(0);

  // Cache PDFDocumentProxy per pdfBytes reference (prevents flicker & re-parsing on zoom/page jump!)
  useEffect(() => {
    let cancelled = false;

    async function loadDoc() {
      if (!pdfBytes || pdfBytes.byteLength === 0) {
        if (docCacheRef.current) {
          docCacheRef.current.doc.destroy().catch(() => {});
          docCacheRef.current = null;
        }
        setDocReadyTick((t) => t + 1);
        return;
      }
      if (docCacheRef.current?.bytes === pdfBytes) return;

      const prev = docCacheRef.current;
      docCacheRef.current = null;
      if (prev) prev.doc.destroy().catch(() => {});

      try {
        const pdfjs = await import("pdfjs-dist");
        if (!pdfWorkerReady) {
          pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
          pdfWorkerReady = true;
        }
        const doc = (await pdfjs.getDocument({ data: pdfBytes.slice() })
          .promise) as unknown as PdfDocHandle;
        if (cancelled) {
          doc.destroy().catch(() => {});
          return;
        }
        docCacheRef.current = { bytes: pdfBytes, doc };
        setDocReadyTick((t) => t + 1);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Không thể mở tệp PDF."
          );
        }
      }
    }

    loadDoc();
    return () => {
      cancelled = true;
    };
  }, [pdfBytes]);

  useEffect(() => {
    return () => {
      if (docCacheRef.current) {
        docCacheRef.current.doc.destroy().catch(() => {});
        docCacheRef.current = null;
      }
    };
  }, []);

  // Flash cue when judge clicks an Evidence Card
  useEffect(() => {
    if (activeQuoteBanner) {
      setFlash(true);
      const timer = setTimeout(() => setFlash(false), 1100);
      return () => clearTimeout(timer);
    }
    setHighlightRects([]);
    setHighlightStatus("idle");
  }, [activeQuoteBanner]);

  // Render active page + compute item-level bounding-box overlay + auto-scroll
  useEffect(() => {
    let cancelled = false;
    let renderTask: { cancel?: () => void } | null = null;

    async function renderPage() {
      const cached = docCacheRef.current;
      if (!cached || !canvasRef.current) return;

      setRendering(true);
      setError(null);
      try {
        const safePage = Math.max(1, Math.min(currentPage, cached.doc.numPages));
        const page = await cached.doc.getPage(safePage);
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
        if (cancelled) return;

        // Compute visual bounding-box highlight for active quote on this page
        if (activeQuoteBanner && activeQuoteBanner.pageNumber === safePage) {
          const textContent = await page.getTextContent();
          if (cancelled) return;
          const rects = locateQuoteRects(
            textContent.items,
            activeQuoteBanner.quote,
            viewport
          );
          setHighlightRects(rects);
          if (rects.length > 0) {
            setHighlightStatus("located");
            const minTop = Math.min(...rects.map((r) => r.top));
            if (scrollContainerRef.current) {
              scrollContainerRef.current.scrollTo({
                top: Math.max(0, minTop - 90),
                behavior: "smooth",
              });
            }
          } else {
            setHighlightStatus("banner_only");
          }
        } else {
          setHighlightRects([]);
          setHighlightStatus("idle");
        }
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
  }, [docReadyTick, currentPage, scale, activeQuoteBanner]);

  const missingBinary = !pdfBytes || pdfBytes.byteLength === 0;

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

      {/* Active Quote Verification Banner */}
      {activeQuoteBanner && (
        <div
          className={`border-b px-3.5 py-2.5 text-xs transition-colors duration-500 ${
            flash
              ? "border-[#F25C3B] bg-orange-50"
              : "border-amber-200 bg-amber-50/70"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-bold text-[#0D2438]">
              <Crosshair className="h-3.5 w-3.5 text-[#F25C3B]" />
              {activeQuoteBanner.criterionName} · Trang {activeQuoteBanner.pageNumber}
            </span>
            <span
              className={`rounded px-1.5 py-0.5 text-[10px] font-bold border ${
                highlightStatus === "located"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-amber-200 bg-white text-amber-800"
              }`}
            >
              {highlightStatus === "located"
                ? `Đã tô sáng trực tiếp (${highlightRects.length} dòng)`
                : "Đã xác minh trên trang — đối chiếu bằng mắt"}
            </span>
          </div>
          <p className="mt-1 italic leading-relaxed text-slate-800">
            “{activeQuoteBanner.quote}”
          </p>
        </div>
      )}

      {/* Canvas Container + Bounding-Box Overlay */}
      <div
        ref={scrollContainerRef}
        className="relative flex-1 overflow-auto bg-slate-100/90 p-4"
      >
        {missingBinary ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-center text-xs text-amber-900">
            <p className="font-bold">
              Phiên chấm đã được phục hồi sau khi tải lại trang (F5)
            </p>
            <p className="mt-1 text-[11px]">
              Điểm số, ghi chú và Evidence Map của file tải lên thủ công này vẫn còn nguyên. Để xem lại hình ảnh PDF gốc, hãy tải lại file <strong>{fileName}</strong>.
            </p>
          </div>
        ) : error ? (
          <div className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-xs text-rose-700">
            {error}
          </div>
        ) : (
          <div className="flex justify-center">
            <div
              className={`relative inline-block rounded border bg-white shadow-sm transition-all ${
                flash ? "ring-2 ring-[#F25C3B]" : "border-slate-200"
              }`}
            >
              <canvas ref={canvasRef} className="block" />

              {/* Item-level translucent highlight rectangles directly over matched lines */}
              {highlightRects.length > 0 && (
                <div className="pointer-events-none absolute inset-0 overflow-hidden">
                  {highlightRects.map((r, i) => (
                    <div
                      key={i}
                      style={{
                        left: `${r.left}px`,
                        top: `${r.top}px`,
                        width: `${r.width}px`,
                        height: `${r.height}px`,
                      }}
                      className={`absolute rounded-xs transition-opacity duration-500 ${
                        flash
                          ? "bg-[#F25C3B]/35 ring-1 ring-[#F25C3B]/70"
                          : "bg-amber-300/40 ring-1 ring-amber-500/40"
                      }`}
                    />
                  ))}
                </div>
              )}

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

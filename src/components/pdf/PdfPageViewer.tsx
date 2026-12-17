"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Crosshair,
  FileText,
  Loader2,
  Maximize2,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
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
  originalFileName?: string;
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  onReattachPdf?: (file: File) => void;
  onClearBanner?: () => void;
  activeQuoteBanner?: {
    criterionName: string;
    quote: string;
    pageNumber: number;
    variant?: "exact" | "ambiguous" | "advisory";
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
  originalFileName,
  currentPage,
  totalPages,
  onPageChange,
  onReattachPdf,
  onClearBanner,
  activeQuoteBanner,
}: PdfPageViewerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const docCacheRef = useRef<{ bytes: Uint8Array; doc: PdfDocHandle } | null>(
    null
  );
  const pageTextCacheRef = useRef<{
    doc: PdfDocHandle;
    pageNumber: number;
    items: any[];
  } | null>(null);
  const lastViewportRef = useRef<{
    pageNumber: number;
    scale: number;
    viewport: any;
  } | null>(null);

  const [scale, setScale] = useState<number>(1.0);
  const [fitMode, setFitMode] = useState<boolean>(true);
  const [pageBaseWidth, setPageBaseWidth] = useState<number>(595);
  const [loadingDoc, setLoadingDoc] = useState<boolean>(false);
  const [rendering, setRendering] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useState<boolean>(false);
  const [highlightRects, setHighlightRects] = useState<HighlightRect[]>([]);
  const [highlightStatus, setHighlightStatus] = useState<
    "idle" | "located" | "banner_only"
  >("idle");
  const [docReadyTick, setDocReadyTick] = useState(0);
  const [renderTick, setRenderTick] = useState(0);

  // Auto-fit PDF width to container via ResizeObserver so 0px is silently clipped at 1024/768/390px
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el || !fitMode) return;
    const recompute = () => {
      const avail = el.clientWidth - 32;
      if (avail <= 120 || pageBaseWidth <= 0) return;
      const next = Math.max(0.5, Math.min(1.6, Number((avail / pageBaseWidth).toFixed(2))));
      setScale((prev) => (Math.abs(prev - next) >= 0.02 ? next : prev));
    };
    recompute();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(recompute);
    ro.observe(el);
    return () => ro.disconnect();
  }, [fitMode, pageBaseWidth]);

  // Cache PDFDocumentProxy per pdfBytes reference
  useEffect(() => {
    let cancelled = false;

    async function loadDoc() {
      if (!pdfBytes || pdfBytes.byteLength === 0) {
        if (docCacheRef.current) {
          docCacheRef.current.doc.destroy().catch(() => {});
          docCacheRef.current = null;
        }
        pageTextCacheRef.current = null;
        setLoadingDoc(false);
        setDocReadyTick((t) => t + 1);
        return;
      }
      if (docCacheRef.current?.bytes === pdfBytes) return;

      const prev = docCacheRef.current;
      docCacheRef.current = null;
      pageTextCacheRef.current = null;
      if (prev) prev.doc.destroy().catch(() => {});

      setLoadingDoc(true);
      setError(null);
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
        try {
          const p1 = await doc.getPage(1);
          const vp1 = p1.getViewport({ scale: 1 });
          if (!cancelled && vp1?.width) setPageBaseWidth(vp1.width);
        } catch {
          // keep default A4 width
        }
        setDocReadyTick((t) => t + 1);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Không thể mở tệp PDF."
          );
        }
      } finally {
        if (!cancelled) setLoadingDoc(false);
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

  // Render active page canvas (decoupled from activeQuoteBanner so switching quotes on same page never flickers!)
  useEffect(() => {
    let cancelled = false;
    let renderTask: { cancel?: () => void } | null = null;

    async function renderPage() {
      const cached = docCacheRef.current;
      if (!cached || !canvasRef.current) return;

      setRendering(true);
      setError(null);
      try {
        const safePage = Math.max(
          1,
          Math.min(currentPage, cached.doc.numPages)
        );
        const page = await cached.doc.getPage(safePage);
        if (cancelled) return;

        const baseVp = page.getViewport({ scale: 1 });
        if (baseVp?.width && Math.abs(baseVp.width - pageBaseWidth) > 2) {
          setPageBaseWidth(baseVp.width);
        }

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

        if (
          pageTextCacheRef.current?.doc !== cached.doc ||
          pageTextCacheRef.current?.pageNumber !== safePage
        ) {
          const textContent = await page.getTextContent();
          if (cancelled) return;
          pageTextCacheRef.current = {
            doc: cached.doc,
            pageNumber: safePage,
            items: textContent.items,
          };
        }
        lastViewportRef.current = { pageNumber: safePage, scale, viewport };
        setRenderTick((t) => t + 1);
      } catch (err) {
        if (!cancelled) {
          const msg =
            err instanceof Error ? err.message : "Lỗi hiển thị trang PDF";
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [docReadyTick, currentPage, scale]);

  // Compute bounding-box overlay without redrawing canvas
  useEffect(() => {
    const vpInfo = lastViewportRef.current;
    const textInfo = pageTextCacheRef.current;
    if (
      !activeQuoteBanner ||
      !vpInfo ||
      !textInfo ||
      vpInfo.pageNumber !== activeQuoteBanner.pageNumber ||
      textInfo.pageNumber !== activeQuoteBanner.pageNumber
    ) {
      setHighlightRects([]);
      setHighlightStatus(activeQuoteBanner ? "banner_only" : "idle");
      return;
    }
    const rects = locateQuoteRects(
      textInfo.items,
      activeQuoteBanner.quote,
      vpInfo.viewport
    );
    setHighlightRects(rects);
    if (rects.length > 0) {
      setHighlightStatus("located");
      const minTop = Math.min(...rects.map((r) => r.top));
      if (scrollContainerRef.current) {
        const reduced =
          typeof window !== "undefined" &&
          window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        scrollContainerRef.current.scrollTo({
          top: Math.max(0, minTop - 90),
          behavior: reduced ? "auto" : "smooth",
        });
      }
    } else {
      setHighlightStatus("banner_only");
    }
  }, [activeQuoteBanner, renderTick]);

  const missingBinary = !pdfBytes || pdfBytes.byteLength === 0;

  return (
    <div className="h-card flex h-full flex-col overflow-hidden">
      {/* Toolbar */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2.5"
        style={{
          borderColor: "var(--h-border)",
          backgroundColor: "var(--h-surface-2)",
        }}
      >
        <div className="flex min-w-0 items-center gap-2">
          <FileText className="h-4 w-4 shrink-0 text-[var(--h-coral-text)]" />
          <span className="truncate text-xs font-semibold text-[var(--h-ink)]">
            {fileName}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={currentPage <= 1}
            onClick={() => onPageChange(currentPage - 1)}
            className="h-btn-icon h-7 w-7"
            aria-label="Trang trước"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <span className="font-num min-w-[82px] text-center text-xs font-semibold text-[var(--h-ink-2)]">
            Trang {currentPage} / {totalPages}
          </span>
          <button
            type="button"
            disabled={currentPage >= totalPages}
            onClick={() => onPageChange(currentPage + 1)}
            className="h-btn-icon h-7 w-7"
            aria-label="Trang sau"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>

          <div
            className="mx-1 h-4 w-px"
            style={{ backgroundColor: "var(--h-border-strong)" }}
          />

          <button
            type="button"
            disabled={scale <= 0.5}
            onClick={() => {
              setFitMode(false);
              setScale((s) => Math.max(0.5, Number((s - 0.15).toFixed(2))));
            }}
            className="h-btn-icon h-8 w-8"
            aria-label="Thu nhỏ"
          >
            <ZoomOut className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <span className="font-num w-11 text-center text-xs font-semibold text-[var(--h-ink-muted)]">
            {Math.round(scale * 100)}%
          </span>
          <button
            type="button"
            disabled={scale >= 1.8}
            onClick={() => {
              setFitMode(false);
              setScale((s) => Math.min(1.8, Number((s + 0.15).toFixed(2))));
            }}
            className="h-btn-icon h-8 w-8"
            aria-label="Phóng to"
          >
            <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setFitMode(true)}
            aria-pressed={fitMode}
            className="h-btn-icon h-8 w-8"
            title="Tự vừa chiều rộng khung xem"
            aria-label="Vừa chiều rộng khung xem"
          >
            <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Active Quote Verification Banner */}
      {activeQuoteBanner && (
        <div
          role="status"
          className="border-b px-4 py-3 text-xs transition-colors duration-300"
          style={{
            borderColor: flash
              ? "var(--h-coral-border)"
              : "var(--h-amber-border)",
            backgroundColor: flash
              ? "var(--h-coral-soft)"
              : "var(--h-amber-soft)",
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-num inline-flex items-center gap-1.5 font-bold text-[var(--h-ink)]">
              <Crosshair
                className="h-3.5 w-3.5 text-[var(--h-coral-text)]"
                aria-hidden="true"
              />
              {activeQuoteBanner.criterionName} · Trang{" "}
              {activeQuoteBanner.pageNumber}
            </span>
            <div className="flex items-center gap-1.5">
              <span
                className={`h-tag font-num ${
                  highlightStatus === "located" ? "h-tag-green" : "h-tag-amber"
                }`}
              >
                {highlightStatus === "located"
                  ? `Đã tô sáng trực tiếp (${highlightRects.length} dòng)`
                  : activeQuoteBanner.variant === "advisory" ||
                      activeQuoteBanner.variant === "ambiguous"
                    ? "Không tự tô sáng được — vui lòng đối chiếu trang gốc"
                    : "Đã đối chiếu trên trang — vui lòng kiểm tra bằng mắt"}
              </span>
              {onClearBanner && (
                <button
                  type="button"
                  onClick={onClearBanner}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[var(--h-ink-2)] transition-colors hover:bg-black/10"
                  aria-label="Đóng thanh định vị trích dẫn"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
          <p className="mt-1.5 italic leading-relaxed text-[var(--h-ink)]">
            “{activeQuoteBanner.quote}”
          </p>
        </div>
      )}

      {/* Canvas Container + Bounding-Box Overlay (shrink-0 + mx-auto avoids silent clipping at narrow widths) */}
      <div
        ref={scrollContainerRef}
        className="relative flex-1 overflow-auto p-4"
        style={{ backgroundColor: "var(--h-pdf-stage)" }}
      >
        {missingBinary ? (
          <div className="h-alert h-alert-amber mx-auto max-w-md p-5 text-center text-xs">
            <p className="font-bold">
              Phiên chấm đã được phục hồi sau khi tải lại trang
            </p>
            <p className="mt-1.5 leading-relaxed">
              Điểm số, ghi chú và dẫn chứng vẫn còn nguyên. Để xem lại hình ảnh
              PDF gốc của đội này (tệp gốc:{" "}
              <strong>{originalFileName || fileName}</strong>), hãy gắn lại trực
              tiếp mà không tạo dòng trùng:
            </p>
            {onReattachPdf && (
              <label className="h-btn h-btn-white mt-4 cursor-pointer px-4 py-2 text-xs focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--h-focus-border)]">
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Gắn lại file PDF</span>
                <input
                  type="file"
                  accept=".pdf,application/pdf"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = "";
                    if (f) onReattachPdf(f);
                  }}
                  className="sr-only"
                />
              </label>
            )}
          </div>
        ) : error ? (
          <div role="alert" className="h-alert h-alert-red p-4 text-xs">
            {error}
          </div>
        ) : (
          <div className="min-w-full">
            <div
              className="relative mx-auto w-fit shrink-0 overflow-hidden rounded-lg bg-white shadow-xl transition-shadow"
              style={{
                boxShadow: flash
                  ? "0 0 0 2px var(--h-highlight-ring), 0 18px 36px -18px rgba(0,0,0,0.65)"
                  : "0 0 0 1px rgba(0,0,0,0.16), 0 18px 36px -18px rgba(0,0,0,0.6)",
              }}
            >
              <canvas
                ref={canvasRef}
                role="img"
                aria-label={`Trang ${currentPage} trên ${totalPages} của tệp ${fileName}`}
                className="block"
              />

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
                        backgroundColor: flash
                          ? "var(--h-highlight-flash)"
                          : "rgba(252, 211, 77, 0.45)",
                        boxShadow: flash
                          ? "0 0 0 1px var(--h-highlight-flash-ring)"
                          : "0 0 0 1px rgba(245, 158, 11, 0.48)",
                      }}
                      className="absolute rounded-xs transition-opacity duration-300"
                    />
                  ))}
                </div>
              )}

              {(loadingDoc || rendering) && (
                <div className="absolute inset-0 flex min-h-[240px] min-w-[240px] items-center justify-center gap-2 bg-white/80 text-xs font-medium text-slate-800">
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>
                    {loadingDoc
                      ? "Đang mở tệp PDF..."
                      : `Đang dựng trang ${currentPage}...`}
                  </span>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

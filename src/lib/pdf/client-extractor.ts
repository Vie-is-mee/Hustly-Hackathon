"use client";

import {
  MAX_CHARS_PER_PDF,
  MAX_PAGES_PER_PDF,
  type PageContent,
} from "@/lib/schemas";
import { classifyPageExtraction } from "@/lib/verification/preflight-rules";

export interface ExtractedPdfBundle {
  fileName: string;
  pages: PageContent[];
  totalPages: number;
  totalChars: number;
  pdfBytes: Uint8Array;
  truncatedWarning?: string;
}

let pdfjsPromise: Promise<typeof import("pdfjs-dist")> | null = null;

function getPdfJs() {
  if (!pdfjsPromise) {
    pdfjsPromise = import("pdfjs-dist").then((pdfjs) => {
      pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
      return pdfjs;
    });
  }
  return pdfjsPromise;
}

export async function extractPdfBytesClient(
  bytes: Uint8Array,
  fileName: string
): Promise<ExtractedPdfBundle> {
  const pdfjs = await getPdfJs();
  // Copy buffer because pdfjs transfers/detaches the underlying ArrayBuffer to worker
  const pdfBytesCopy = new Uint8Array(bytes);
  const loadingTask = pdfjs.getDocument({ data: bytes.slice() });
  const pdf = await loadingTask.promise;

  let actualTotalPages = 0;
  const pages: PageContent[] = [];

  try {
    actualTotalPages = pdf.numPages;
    const pagesToRead = Math.min(actualTotalPages, MAX_PAGES_PER_PDF);

    for (let i = 1; i <= pagesToRead; i++) {
      const page = await pdf.getPage(i);
      const textContent = await page.getTextContent();
      const strings: string[] = [];
      let lastY: number | null = null;

      for (const item of textContent.items) {
        if ("str" in item) {
          const y = Array.isArray(item.transform) ? item.transform[5] : null;
          if (lastY !== null && y !== null && Math.abs(y - lastY) > 4) {
            strings.push("\n");
          } else if (strings.length > 0 && !strings[strings.length - 1].endsWith("\n")) {
            strings.push(" ");
          }
          strings.push(item.str);
          lastY = y;
        }
      }

      pages.push(classifyPageExtraction(i, strings.join("")));
    }
  } finally {
    await pdf.destroy().catch(() => {});
  }

  const totalChars = pages.reduce((sum, p) => sum + p.charCount, 0);
  let truncatedWarning: string | undefined;
  if (actualTotalPages > MAX_PAGES_PER_PDF) {
    truncatedWarning = `Tài liệu có ${actualTotalPages} trang, vượt giới hạn ${MAX_PAGES_PER_PDF} trang của MVP (hệ thống chỉ đọc ${MAX_PAGES_PER_PDF} trang đầu).`;
  } else if (totalChars > MAX_CHARS_PER_PDF) {
    truncatedWarning = `Tổng số ký tự (${totalChars.toLocaleString("vi-VN")}) vượt giới hạn ${MAX_CHARS_PER_PDF.toLocaleString("vi-VN")} ký tự.`;
  }

  return {
    fileName,
    pages,
    totalPages: actualTotalPages,
    totalChars,
    pdfBytes: pdfBytesCopy,
    truncatedWarning,
  };
}

export async function extractPdfFileClient(file: File): Promise<ExtractedPdfBundle> {
  const buf = await file.arrayBuffer();
  return extractPdfBytesClient(new Uint8Array(buf), file.name);
}

export async function extractPdfUrlClient(
  url: string,
  fileName: string
): Promise<ExtractedPdfBundle> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Không thể tải file mẫu ${fileName} (HTTP ${res.status}).`);
  }
  const buf = await res.arrayBuffer();
  return extractPdfBytesClient(new Uint8Array(buf), fileName);
}

"use client";

import React from "react";
import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto flex min-h-[calc(100dvh-5rem)] max-w-2xl flex-col items-center justify-center px-4 py-16 text-center">
      <div
        className="flex h-12 w-12 items-center justify-center rounded-2xl border"
        style={{
          backgroundColor: "var(--h-red-soft)",
          borderColor: "var(--h-red-border)",
          color: "var(--h-red-text)",
        }}
      >
        <AlertTriangle className="h-6 w-6" aria-hidden="true" />
      </div>

      <h1 className="font-display mt-5 text-2xl font-extrabold text-[var(--h-ink)] sm:text-3xl">
        Đã xảy ra sự cố hiển thị
      </h1>
      <p className="mt-2.5 max-w-[52ch] text-sm leading-relaxed text-[var(--h-ink-2)]">
        Dữ liệu phiên chấm đã lưu tạm trên trình duyệt của bạn vẫn được giữ an
        toàn. Hãy thử tải lại khu vực này hoặc quay về trang tổng quan.
      </p>

      <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
        <button
          type="button"
          onClick={reset}
          className="h-btn h-btn-white px-5 py-2.5 text-xs"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Thử lại</span>
        </button>
        <Link href="/" className="h-btn h-btn-ghost px-4 py-2.5 text-xs">
          <span>Về trang tổng quan</span>
        </Link>
      </div>
    </div>
  );
}

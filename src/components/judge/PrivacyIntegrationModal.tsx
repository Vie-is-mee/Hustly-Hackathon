"use client";

import React from "react";
import { Lock, Plug, Server, ShieldCheck, X } from "lucide-react";

interface PrivacyIntegrationModalProps {
  providerLabel: string;
  onClose: () => void;
}

export function PrivacyIntegrationModal({
  providerLabel,
  onClose,
}: PrivacyIntegrationModalProps) {
  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm"
      style={{ backgroundColor: "var(--h-backdrop)" }}
      role="dialog"
      aria-modal="true"
      aria-label="Minh bạch dữ liệu và kiến trúc tích hợp Hustlyspace"
    >
      <div
        className="h-modal flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-[24px] border shadow-2xl"
        style={{
          backgroundColor: "var(--h-surface)",
          borderColor: "var(--h-border-strong)",
        }}
      >
        <div
          className="flex items-center justify-between gap-3 border-b px-6 py-4"
          style={{
            borderColor: "var(--h-border)",
            backgroundColor: "var(--h-surface-2)",
          }}
        >
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-4 w-4 text-[var(--h-green-text)]" />
            <h2 className="font-display text-sm font-bold text-[var(--h-ink)]">
              Minh bạch Dữ liệu &amp; Kiến trúc Cắm thẳng vào hustlyspace.com
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-btn-icon h-8 w-8 shrink-0"
            aria-label="Đóng"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-6 text-xs leading-relaxed text-[var(--h-ink-2)]">
          <div className="h-alert h-alert-green p-4">
            <div className="flex items-center gap-1.5 font-bold">
              <Lock className="h-3.5 w-3.5" />
              <span>1. Dữ liệu nào được gửi ra ngoài khi bấm Live AI?</span>
            </div>
            <ul className="mt-2 list-disc space-y-1.5 pl-4 text-[11.5px] text-[var(--h-ink)]">
              <li>
                <strong>File PDF nhị phân gốc KHÔNG rời khỏi trình duyệt:</strong>{" "}
                <span className="h-code">pdfjs-dist</span> chỉ trích văn bản các
                trang <span className="h-code">TEXT_OK</span> và gửi JSON ẩn danh
                (<span className="h-code">TEAM-01</span>, tối đa 250KB) tới
                endpoint API hiện tại (<strong>{providerLabel}</strong>).
              </li>
              <li>
                <strong>Không lưu trữ trên server MVP:</strong> Các API route
                chạy stateless. Điểm chấm và ghi chú chỉ lưu tạm trong{" "}
                <span className="h-code">sessionStorage</span> trên chính trình
                duyệt của bạn (tự xóa khi đóng tab hoặc bấm <em>Xóa phiên</em>).
              </li>
              <li>
                <strong>Khuyến nghị bảo mật cho BTC:</strong> Nên ẩn danh tên
                thật, email hoặc SĐT đội thi trước khi tải lên. Ở bản Production
                (Tháng 2–3), hệ thống bổ sung phân quyền server-side RBAC, hợp
                đồng Zero-Data-Retention với nhà cung cấp LLM và lịch tự xóa sau
                sự kiện.
              </li>
            </ul>
          </div>

          <div>
            <div className="flex items-center gap-1.5 font-bold text-[var(--h-ink)]">
              <Plug className="h-3.5 w-3.5 text-[var(--h-coral-text)]" />
              <span>
                2. Ba điểm cắm trực tiếp vào hustlyspace.com (Next.js App Router)
              </span>
            </div>
            <div className="mt-2.5 grid grid-cols-1 gap-2.5 text-[11px] sm:grid-cols-3">
              <div className="h-panel p-3.5">
                <div className="font-mono text-[10px] font-semibold text-[var(--h-coral-text)]">
                  /create-competition
                </div>
                <div className="mt-1.5 font-bold text-[var(--h-ink)]">
                  Rubric Snapshot
                </div>
                <p className="mt-1 text-[var(--h-ink-2)]">
                  Mở rộng AI đọc Booklet PDF sẵn có của Hustly để sinh &amp; khóa{" "}
                  <span className="h-code">RubricSpec</span> (tổng = 100%).
                </p>
              </div>
              <div className="h-panel p-3.5">
                <div className="font-mono text-[10px] font-semibold text-[var(--h-green-text)]">
                  /c/&lt;shortCode&gt;
                </div>
                <div className="mt-1.5 font-bold text-[var(--h-ink)]">
                  Student Preflight
                </div>
                <p className="mt-1 text-[var(--h-ink-2)]">
                  Gắn ngay nút kiểm tra bản nháp trên cả 83% cuộc thi link ngoài
                  để giữ sinh viên quay lại suốt tuần làm bài.
                </p>
              </div>
              <div className="h-panel p-3.5">
                <div className="font-mono text-[10px] font-semibold text-[var(--h-purple-text)]">
                  /pool?tab=rounds
                </div>
                <div className="mt-1.5 font-bold text-[var(--h-ink)]">
                  Judge &amp; Decision Board
                </div>
                <p className="mt-1 text-[var(--h-ink-2)]">
                  Thay thế chỗ nút <span className="h-code">View submission</span>{" "}
                  đang gãy; hỗ trợ chốt Top-N và gửi Feedback Card qua SSE
                  notification sẵn có.
                </p>
              </div>
            </div>
          </div>

          <div className="h-panel flex items-start gap-2.5 px-3.5 py-2.5 text-[11px] text-[var(--h-ink-muted)]">
            <Server className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              <strong className="text-[var(--h-ink-2)]">
                Ghi chú <span className="h-code">npm audit</span>:
              </strong>{" "}
              Cảnh báo <span className="h-code">postcss</span> trong Next 15 chỉ
              phát sinh ở bước build CSS (không nhận CSS từ người dùng); cảnh báo{" "}
              <span className="h-code">zod</span> được giảm thiểu bằng việc chặn
              cứng kích thước raw payload <span className="h-code">250KB</span>{" "}
              trước khi gọi Zod parser.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

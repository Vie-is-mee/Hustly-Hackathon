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
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            <h2 className="font-display text-sm font-bold text-[#0D2438]">
              Minh bạch Dữ liệu & Kiến trúc Cắm thẳng vào hustlyspace.com
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-500 hover:bg-slate-200"
            aria-label="Đóng"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5 text-xs leading-relaxed text-slate-700">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5">
            <div className="flex items-center gap-1.5 font-bold text-emerald-900">
              <Lock className="h-3.5 w-3.5" />
              <span>1. Dữ liệu nào được gửi ra ngoài khi bấm Live AI?</span>
            </div>
            <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[11px] text-emerald-950">
              <li>
                <strong>File PDF nhị phân gốc KHÔNG rời khỏi trình duyệt:</strong> <code>pdfjs-dist</code> chỉ trích văn bản các trang <code>TEXT_OK</code> và gửi JSON ẩn danh (<code>TEAM-01</code>, tối đa 250KB) tới endpoint API hiện tại (<strong>{providerLabel}</strong>).
              </li>
              <li>
                <strong>Không lưu trữ trên server MVP:</strong> Các API route chạy stateless. Điểm chấm và ghi chú chỉ lưu tạm trong <code>sessionStorage</code> trên chính trình duyệt của bạn (tự xóa khi đóng tab hoặc bấm <em>Xóa phiên</em>).
              </li>
              <li>
                <strong>Khuyến nghị bảo mật cho BTC:</strong> Nên ẩn danh tên thật / email / SĐT đội thi trước khi tải lên. Ở bản Production (Tháng 2–3), hệ thống bổ sung phân quyền server-side RBAC, hợp đồng Zero-Data-Retention với nhà cung cấp LLM và lịch tự xóa sau sự kiện.
              </li>
            </ul>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <div className="flex items-center gap-1.5 font-bold text-[#0D2438]">
              <Plug className="h-3.5 w-3.5 text-[#F25C3B]" />
              <span>2. Ba điểm cắm trực tiếp vào hustlyspace.com (Next.js App Router)</span>
            </div>
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3 text-[11px]">
              <div className="rounded-lg border border-slate-200 bg-white p-2.5">
                <div className="font-mono text-[10px] font-bold text-[#F25C3B]">
                  /create-competition
                </div>
                <div className="mt-1 font-bold text-[#0D2438]">Rubric Snapshot</div>
                <p className="mt-0.5 text-slate-600">
                  Mở rộng AI đọc Booklet PDF sẵn có của Hustly để sinh & khóa <code>RubricSpec</code> (tổng = 100%).
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-2.5">
                <div className="font-mono text-[10px] font-bold text-emerald-700">
                  /c/&lt;shortCode&gt;
                </div>
                <div className="mt-1 font-bold text-[#0D2438]">Student Preflight</div>
                <p className="mt-0.5 text-slate-600">
                  Gắn ngay nút kiểm tra bản nháp trên cả 83% cuộc thi link ngoài để giữ sinh viên quay lại suốt tuần làm bài.
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-2.5">
                <div className="font-mono text-[10px] font-bold text-[#0D2438]">
                  /pool?tab=rounds
                </div>
                <div className="mt-1 font-bold text-[#0D2438]">Judge & Decision Board</div>
                <p className="mt-0.5 text-slate-600">
                  Thay thế chỗ nút <code>View submission</code> đang gãy; hỗ trợ chốt Top-N và gửi Feedback Card qua SSE notification sẵn có.
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-[11px] text-slate-600">
            <Server className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span>
              <strong>Ghi chú <code>npm audit</code>:</strong> Cảnh báo <code>postcss</code> trong Next 15 chỉ phát sinh ở bước build CSS (không nhận CSS từ người dùng); cảnh báo <code>zod</code> được giảm thiểu bằng việc chặn cứng kích thước raw payload <code>250KB</code> trước khi gọi Zod parser.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

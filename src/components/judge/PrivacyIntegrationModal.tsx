"use client";

import React, { useId } from "react";
import { Lock, Plug, Server, ShieldCheck, X } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { useWorkspace } from "@/components/WorkspaceProvider";

interface PrivacyIntegrationModalProps {
  providerLabel: string;
  onClose: () => void;
}

export function PrivacyIntegrationModal({
  providerLabel,
  onClose,
}: PrivacyIntegrationModalProps) {
  const titleId = useId();
  const { telemetry } = useWorkspace();

  return (
    <Modal onClose={onClose} labelledBy={titleId} panelClassName="max-w-2xl">
      <div
        className="flex items-center justify-between gap-3 border-b px-6 py-4"
        style={{
          borderColor: "var(--h-border)",
          backgroundColor: "var(--h-surface-2)",
        }}
      >
        <div className="flex items-center gap-2.5">
          <ShieldCheck
            className="h-4 w-4 shrink-0 text-[var(--h-green-text)]"
            aria-hidden="true"
          />
          <h2
            id={titleId}
            className="font-display text-sm font-bold text-[var(--h-ink)]"
          >
            Minh bạch dữ liệu &amp; Tích hợp hustlyspace.com
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="h-btn-icon h-9 w-9 shrink-0"
          aria-label="Đóng cửa sổ minh bạch dữ liệu"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto p-6 text-xs leading-relaxed text-[var(--h-ink-2)]">
        <div className="h-alert h-alert-green p-4">
          <div className="flex items-center gap-1.5 font-bold">
            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>1. Dữ liệu được xử lý thế nào?</span>
          </div>
          <ul className="mt-2 list-disc space-y-1.5 pl-4 text-xs text-[var(--h-ink)]">
            <li>
              <strong>Tệp PDF gốc không rời khỏi máy của bạn:</strong> Trình
              duyệt tự trích phần chữ từ các trang có văn bản; khi bạn chọn{" "}
              <strong>Live AI</strong>, chỉ phần văn bản ẩn danh (tối đa 250KB)
              được gửi tạm thời tới dịch vụ AI hiện tại (
              <strong>{providerLabel}</strong>) để tìm trích dẫn.
            </li>
            <li>
              <strong>Không lưu trữ trên máy chủ:</strong> Điểm chấm và ghi chú
              chỉ lưu tạm trên tab trình duyệt hiện tại (tự xóa khi đóng tab hoặc
              bấm <em>Xóa phiên</em>). Nên bấm <em>Xuất JSON</em> để sao lưu nếu
              chấm dài.
            </li>
            <li>
              <strong>Khuyến nghị cho BTC:</strong> Nên ẩn danh tên thật, email
              hoặc số điện thoại thí sinh trong nội dung bài trước khi tải lên.
            </li>
          </ul>
        </div>

        <div>
          <div className="flex items-center gap-1.5 font-bold text-[var(--h-ink)]">
            <Plug
              className="h-3.5 w-3.5 text-[var(--h-coral-text)]"
              aria-hidden="true"
            />
            <span>2. Ba điểm tích hợp trực tiếp vào hustlyspace.com</span>
          </div>
          <div className="mt-3 grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
            <div className="h-panel-flat p-3.5">
              <div className="font-mono text-xs font-semibold text-[var(--h-coral-text)]">
                /create-competition
              </div>
              <div className="mt-1.5 font-bold text-[var(--h-ink)]">
                Rubric Snapshot
              </div>
              <p className="mt-1 text-[var(--h-ink-2)]">
                Mở rộng tính năng AI đọc Booklet PDF sẵn có để sinh và khóa bộ
                tiêu chí (tổng = 100%).
              </p>
            </div>
            <div className="h-panel-flat p-3.5">
              <div className="font-mono text-xs font-semibold text-[var(--h-green-text)]">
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
            <div className="h-panel-flat p-3.5">
              <div className="font-mono text-xs font-semibold text-[var(--h-purple-text)]">
                /pool?tab=rounds
              </div>
              <div className="mt-1.5 font-bold text-[var(--h-ink)]">
                Judge &amp; Decision Board
              </div>
              <p className="mt-1 text-[var(--h-ink-2)]">
                Thay thế vị trí nút <span className="h-code">View submission</span>{" "}
                đang gãy; hỗ trợ chốt Top-N và gửi Feedback Card qua thông báo
                sẵn có.
              </p>
            </div>
          </div>
        </div>

        {/* Collapsible technical notes so normal judges aren't hit with audit jargon */}
        <details
          className="rounded-2xl border p-3.5 text-xs"
          style={{
            borderColor: "var(--h-border)",
            backgroundColor: "var(--h-surface-2)",
          }}
        >
          <summary className="flex items-center gap-2 font-semibold text-[var(--h-ink)]">
            <Server className="h-3.5 w-3.5 text-[var(--h-ink-muted)]" aria-hidden="true" />
            <span>Chi tiết kỹ thuật &amp; thống kê phiên (dành cho BTC / BGK kỹ thuật)</span>
          </summary>
          <div className="mt-3 space-y-2 text-[var(--h-ink-2)]">
            <p className="font-num">
              <strong>Thống kê phiên Live AI:</strong> {telemetry.totalCalls} lượt
              gọi ·{" "}
              {(
                telemetry.totalInputTokens + telemetry.totalOutputTokens
              ).toLocaleString("vi-VN")}{" "}
              token · chi phí đơn vị tham khảo $
              {telemetry.totalCostUsd.toFixed(5)} (đang chạy Free Tier).
            </p>
            <p>
              <strong>Ghi chú kiểm tra gói:</strong> Cảnh báo{" "}
              <span className="h-code">postcss</span> trong Next.js 15 chỉ nằm ở
              bước build CSS (không nhận CSS từ người dùng); cảnh báo{" "}
              <span className="h-code">zod</span> được giảm thiểu bằng việc chặn
              cứng kích thước payload thô <span className="h-code">250KB</span>{" "}
              trước khi phân tích.
            </p>
            <p>
              <strong>Lộ trình sản xuất (Tháng 2–3):</strong> Bổ sung phân quyền
              RBAC phía máy chủ, lưu trữ cơ sở dữ liệu theo cuộc thi, cam kết
              Zero-Data-Retention với nhà cung cấp LLM và lịch tự xóa sau sự kiện.
            </p>
          </div>
        </details>
      </div>
    </Modal>
  );
}

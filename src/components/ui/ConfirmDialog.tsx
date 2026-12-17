"use client";

import React, { useId } from "react";
import { AlertTriangle, X } from "lucide-react";
import { Modal } from "@/components/ui/Modal";

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "danger" | "primary";
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Xác nhận",
  cancelLabel = "Hủy",
  tone = "danger",
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const titleId = useId();

  return (
    <Modal open={open} onClose={onCancel} labelledBy={titleId} panelClassName="max-w-md">
      <div className="p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border"
              style={
                tone === "danger"
                  ? {
                      backgroundColor: "var(--h-red-soft)",
                      borderColor: "var(--h-red-border)",
                      color: "var(--h-red-text)",
                    }
                  : {
                      backgroundColor: "var(--h-amber-soft)",
                      borderColor: "var(--h-amber-border)",
                      color: "var(--h-amber-text)",
                    }
              }
            >
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2
                id={titleId}
                className="font-display text-base font-bold text-[var(--h-ink)]"
              >
                {title}
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--h-ink-2)]">
                {description}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="h-btn-icon h-8 w-8 shrink-0"
            aria-label="Đóng hộp thoại xác nhận"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="h-btn h-btn-ghost px-4 py-2 text-xs"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`h-btn px-4 py-2 text-xs ${
              tone === "danger" ? "h-btn-danger" : "h-btn-white"
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </Modal>
  );
}

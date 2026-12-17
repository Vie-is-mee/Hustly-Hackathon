"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Database, Moon, Sun } from "lucide-react";
import { useWorkspace } from "@/components/WorkspaceProvider";

const NAV_ITEMS = [
  { href: "/", label: "Tổng quan", shortLabel: "Tổng quan" },
  { href: "/judge", label: "Judge Workbench", shortLabel: "Judge" },
  { href: "/student", label: "Student Preflight", shortLabel: "Student" },
  { href: "/rubric", label: "Rubric Editor", shortLabel: "Rubric" },
];

function HustlyWingMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 28"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M3 24.5C10.5 22.8 20.5 17.6 31.5 9.2L11.8 2.5C8.6 9.8 5.6 17.1 3 24.5Z"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <path
        d="M6.2 23.6L14.9 3.6M10.1 22.2L18.4 4.8M14.3 20.4L21.9 6.0M18.8 18.0L25.4 7.2M23.5 15.0L28.7 8.3"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
        opacity="0.88"
      />
    </svg>
  );
}

export function TopNav() {
  const pathname = usePathname();
  const { aiMode, setAiMode, health, theme, toggleTheme, telemetry } =
    useWorkspace();

  const providerLabel = health.provider
    ? `${health.provider.toUpperCase()} · ${health.model}`
    : "Chưa gắn API key";

  return (
    <header
      className="no-print sticky top-0 z-40 border-b backdrop-blur-xl"
      style={{
        backgroundColor: "var(--h-header-bg)",
        borderColor: "var(--h-border)",
      }}
    >
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 sm:px-6 lg:grid lg:grid-cols-[1fr_auto_1fr]">
        {/* Brand (mirroring hustlyspace.com fan mark + stacked wordmark) */}
        <div className="flex items-center gap-3 py-2.5 lg:py-0">
          <Link
            href="/"
            className="group inline-flex items-center gap-2.5 rounded-xl py-1 pr-1 text-[var(--h-ink)] transition-opacity hover:opacity-90"
          >
            <HustlyWingMark className="h-7 w-9 shrink-0 transition-transform duration-300 group-hover:-rotate-3" />
            <div className="flex flex-col leading-[1.02]">
              <span className="font-display text-[15px] font-extrabold tracking-tight text-[var(--h-ink)]">
                hustly
              </span>
              <span className="font-display text-[13.5px] font-normal tracking-tight text-[var(--h-ink-2)]">
                space
              </span>
            </div>
          </Link>

          <span
            className="hidden h-5 w-px sm:inline-block"
            style={{ backgroundColor: "var(--h-border-strong)" }}
          />

          <span className="h-pill h-pill-purple hidden sm:inline-flex">
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: "var(--h-purple)" }}
            />
            Rubric Loop
          </span>
        </div>

        {/* Centered Navigation (hustlyspace active bottom underline) */}
        <nav
          aria-label="Điều hướng chính"
          className="order-3 flex w-full items-center justify-between gap-3 border-t sm:justify-start sm:gap-6 lg:order-2 lg:w-auto lg:justify-center lg:gap-7 lg:border-t-0"
          style={{ borderColor: "var(--h-border-soft)" }}
        >
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                data-active={active ? "true" : "false"}
                className="h-nav-link shrink-0"
              >
                <span className="sm:hidden">{item.shortLabel}</span>
                <span className="hidden sm:inline">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Right Controls: telemetry pill, Live/Snapshot switch, theme circle */}
        <div className="order-2 flex items-center justify-end gap-2 py-2.5 lg:order-3 lg:py-0">
          {telemetry.totalCalls > 0 && (
            <div
              className="h-pill font-num hidden xl:inline-flex"
              title="Tổng token và chi phí tham khảo đo thực tế từ API trong phiên này"
            >
              <Database className="h-3 w-3 text-[var(--h-ink-muted)]" />
              <span>
                {telemetry.totalCalls} call ·{" "}
                {(
                  telemetry.totalInputTokens + telemetry.totalOutputTokens
                ).toLocaleString("vi-VN")}{" "}
                tok · ${telemetry.totalCostUsd.toFixed(5)}
              </span>
            </div>
          )}

          <div className="h-seg" role="group" aria-label="Chế độ xử lý AI">
            <button
              type="button"
              onClick={() => setAiMode("live")}
              data-active={aiMode === "live" ? "live" : "false"}
              className="h-seg-btn"
              title={
                health.liveReady
                  ? `Đang kết nối Live AI (${providerLabel})`
                  : "Cấu hình API key Gemini hoặc Groq trong .env.local để bật Live AI"
              }
            >
              {health.checked && health.liveReady ? (
                <span className="h-live-dot" aria-hidden="true" />
              ) : (
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{
                    backgroundColor: health.checked
                      ? "var(--h-amber)"
                      : "var(--h-ink-subtle)",
                  }}
                  aria-hidden="true"
                />
              )}
              <span>Live AI</span>
            </button>
            <button
              type="button"
              onClick={() => setAiMode("snapshot")}
              data-active={aiMode === "snapshot" ? "snapshot" : "false"}
              className="h-seg-btn"
              title="Chế độ Demo Snapshot độc lập (khóa SHA-256 cho 5 bài mẫu HACK@HUSTLY)"
            >
              Snapshot
            </button>
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            className="h-btn-icon h-9 w-9 shrink-0"
            aria-label={
              theme === "dark"
                ? "Chuyển sang giao diện sáng"
                : "Chuyển sang giao diện tối"
            }
            title={
              theme === "dark" ? "Chuyển giao diện sáng" : "Chuyển giao diện tối"
            }
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}

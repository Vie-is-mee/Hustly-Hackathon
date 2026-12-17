"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Moon, Sun } from "lucide-react";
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
  const { aiMode, setAiMode, health, theme, toggleTheme } = useWorkspace();

  const showAiSwitch = pathname === "/judge" || pathname === "/student";
  const providerLabel = health.provider
    ? `${health.provider.toUpperCase()} (${health.model})`
    : "chưa kết nối";
  const isLiveActive = aiMode === "live";

  return (
    <header
      className="no-print sticky top-0 z-40 border-b backdrop-blur-xl"
      style={{
        backgroundColor: "var(--h-header-bg)",
        borderColor: "var(--h-border)",
      }}
    >
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 sm:px-6 lg:grid lg:grid-cols-[1fr_auto_1fr]">
        {/* Brand (hustlyspace.com fan mark + stacked wordmark) */}
        <div className="flex items-center gap-3 py-2 lg:py-0">
          <Link
            href="/"
            aria-label="Hustly Rubric Loop — về trang tổng quan"
            className="group inline-flex min-h-[40px] items-center gap-2.5 rounded-xl py-1 pr-1 text-[var(--h-ink)] transition-opacity hover:opacity-90"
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
            className="hidden h-5 w-px sm:inline-block lg:hidden xl:inline-block"
            style={{ backgroundColor: "var(--h-border-strong)" }}
            aria-hidden="true"
          />

          <span className="h-pill h-pill-purple hidden sm:inline-flex lg:hidden xl:inline-flex">
            <span
              className="h-status-dot"
              style={{ backgroundColor: "var(--h-purple)" }}
              aria-hidden="true"
            />
            Rubric Loop
          </span>
        </div>

        {/* Centered Navigation */}
        <nav
          aria-label="Điều hướng chính"
          className="order-3 flex w-full items-center justify-between gap-2 border-t sm:justify-start sm:gap-6 lg:order-2 lg:w-auto lg:justify-center lg:gap-6 lg:border-t-0"
          style={{ borderColor: "var(--h-border-soft)" }}
        >
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                data-active={active ? "true" : "false"}
                className="h-nav-link shrink-0"
              >
                <span className="sm:hidden">{item.shortLabel}</span>
                <span className="hidden sm:inline">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Right Controls: AI mode switch (only on AI routes) + theme circle */}
        <div className="order-2 flex items-center justify-end gap-2.5 py-2 lg:order-3 lg:py-0">
          {showAiSwitch && (
            <div className="h-seg" role="group" aria-label="Chế độ xử lý AI">
              <button
                type="button"
                onClick={() => setAiMode("live")}
                aria-pressed={isLiveActive}
                data-active={isLiveActive ? "true" : "false"}
                className="h-seg-btn"
                title={
                  health.liveReady
                    ? `Phân tích trực tiếp bằng AI (${providerLabel})`
                    : "Chế độ AI trực tiếp chưa được cấu hình — bấm Snapshot để xem dữ liệu mẫu"
                }
              >
                <span
                  className="h-status-dot"
                  style={{
                    backgroundColor: !isLiveActive
                      ? "var(--h-ink-subtle)"
                      : health.liveReady
                        ? "var(--h-green)"
                        : health.checked
                          ? "var(--h-amber)"
                          : "var(--h-ink-subtle)",
                  }}
                  aria-hidden="true"
                />
                <span>Live AI</span>
              </button>
              <button
                type="button"
                onClick={() => setAiMode("snapshot")}
                aria-pressed={!isLiveActive}
                data-active={!isLiveActive ? "true" : "false"}
                className="h-seg-btn"
                title="Dùng kết quả mẫu đã xác thực sẵn cho 5 đội HACK@HUSTLY (chạy ngoại tuyến)"
              >
                Snapshot
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={toggleTheme}
            className="h-btn-icon h-10 w-10 shrink-0"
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
              <Sun className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}

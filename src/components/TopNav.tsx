"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Scale, ShieldCheck, SlidersHorizontal, Sparkles, Database } from "lucide-react";
import { useWorkspace } from "@/components/WorkspaceProvider";

const NAV_ITEMS = [
  { href: "/judge", label: "Judge Workbench", sub: "BTC & BGK", icon: Scale },
  { href: "/student", label: "Student Preflight", sub: "Nháp riêng tư", icon: ShieldCheck },
  { href: "/rubric", label: "Rubric Editor", sub: "Thang chấm", icon: SlidersHorizontal },
];

export function TopNav() {
  const pathname = usePathname();
  const { aiMode, setAiMode, health, telemetry } = useWorkspace();

  const providerLabel = health.provider
    ? `${health.provider.toUpperCase()} · ${health.model}`
    : "Chưa gắn API key";

  return (
    <header className="no-print sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0D2438] text-sm font-extrabold text-white">
              H
            </span>
            <div className="leading-tight">
              <div className="flex items-center gap-1.5 font-display text-sm font-bold text-[#0D2438]">
                hustly<span className="text-[#F25C3B]">.rubric</span>
                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-600">
                  v2.1
                </span>
              </div>
              <p className="text-[11px] text-slate-500">
                AI tìm dẫn chứng · BGK giữ phán quyết
              </p>
            </div>
          </Link>

          <nav className="flex items-center gap-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? "bg-[#0D2438] text-white"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{item.label}</span>
                  <span
                    className={`hidden text-[10px] md:inline ${
                      active ? "text-slate-300" : "text-slate-400"
                    }`}
                  >
                    · {item.sub}
                  </span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2.5">
          {telemetry.totalCalls > 0 && (
            <div
              className="hidden items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-600 lg:flex"
              title="Tổng token và chi phí tham khảo đo thực tế từ API trong phiên này"
            >
              <Database className="h-3 w-3 text-slate-400" />
              <span>
                {telemetry.totalCalls} call ·{" "}
                {(telemetry.totalInputTokens + telemetry.totalOutputTokens).toLocaleString("vi-VN")} tok · $
                {telemetry.totalCostUsd.toFixed(5)}
              </span>
            </div>
          )}

          <div className="flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-semibold">
            <button
              type="button"
              onClick={() => setAiMode("live")}
              className={`flex items-center gap-1 rounded-md px-2.5 py-1 transition ${
                aiMode === "live"
                  ? "bg-[#F25C3B] text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
              title={
                health.liveReady
                  ? `Đang kết nối Live AI (${providerLabel})`
                  : "Điền GROQ_API_KEY (hoặc GEMINI_API_KEY) vào .env.local để bật Live AI"
              }
            >
              <Sparkles className="h-3 w-3" />
              <span>Live AI</span>
              {health.checked && (
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    health.liveReady ? "bg-emerald-300" : "bg-amber-200"
                  }`}
                />
              )}
            </button>
            <button
              type="button"
              onClick={() => setAiMode("snapshot")}
              className={`rounded-md px-2.5 py-1 transition ${
                aiMode === "snapshot"
                  ? "bg-[#0D2438] text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
              title="Chế độ Demo Snapshot độc lập (khóa SHA-256 cho 5 bài mẫu HACK@HUSTLY)"
            >
              Snapshot
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}

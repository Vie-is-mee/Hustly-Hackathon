import Link from "next/link";
import { ArrowLeft, Compass } from "lucide-react";

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[calc(100dvh-5rem)] max-w-2xl flex-col items-center justify-center px-4 py-16 text-center">
      <div
        className="flex h-12 w-12 items-center justify-center rounded-2xl border"
        style={{
          backgroundColor: "var(--h-coral-soft)",
          borderColor: "var(--h-coral-border)",
          color: "var(--h-coral-text)",
        }}
      >
        <Compass className="h-6 w-6" aria-hidden="true" />
      </div>

      <h1 className="font-display font-num mt-5 text-3xl font-extrabold text-[var(--h-ink)] sm:text-4xl">
        Không tìm thấy trang (404)
      </h1>
      <p className="mt-3 max-w-[52ch] text-sm leading-relaxed text-[var(--h-ink-2)]">
        Đường dẫn bạn truy cập không tồn tại hoặc đã được di chuyển. Hãy chọn một
        trong các không gian làm việc của Hustly Rubric Loop bên dưới.
      </p>

      <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5">
        <Link href="/" className="h-btn h-btn-white px-5 py-2.5 text-xs">
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Về trang tổng quan</span>
        </Link>
        <Link href="/judge" className="h-btn h-btn-ghost px-4 py-2.5 text-xs">
          <span>Judge Workbench</span>
        </Link>
        <Link href="/student" className="h-btn h-btn-ghost px-4 py-2.5 text-xs">
          <span>Student Preflight</span>
        </Link>
        <Link href="/rubric" className="h-btn h-btn-ghost px-4 py-2.5 text-xs">
          <span>Rubric Editor</span>
        </Link>
      </div>
    </div>
  );
}

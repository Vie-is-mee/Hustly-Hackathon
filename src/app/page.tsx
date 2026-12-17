import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Scale,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";

export default function HomePage() {
  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6">
      {/* Editorial Hero */}
      <section className="rounded-2xl border border-slate-200 bg-white p-7 shadow-xs sm:p-10">
        <div className="inline-flex items-center gap-2 rounded-full border border-orange-200 bg-orange-50 px-3 py-1 text-xs font-bold text-[#F25C3B]">
          <span>HACK@HUSTLY 2026 · Hướng 01 ENHANCE</span>
        </div>

        <h1 className="mt-4 max-w-3xl font-display text-2xl font-extrabold tracking-tight text-[#0D2438] sm:text-4xl sm:leading-tight">
          AI tìm dẫn chứng. BGK giữ quyền phán quyết. Sinh viên nhận phản hồi có căn cứ.
        </h1>

        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-600">
          <strong>Hustly Rubric Loop</strong> khép kín vòng đời hậu-đăng-ký của{" "}
          <span className="font-semibold text-slate-800">hustlyspace.com</span> mà không ép BTC bỏ Google Forms/Drive: sinh viên kiểm tra bản nháp riêng tư theo đúng rubric trước hạn nộp, còn BGK truy xuất nguyên văn dẫn chứng kèm số trang gốc rồi duyệt Feedback Card cho 100% đội thi.
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Link
            href="/judge"
            className="inline-flex items-center gap-2 rounded-xl bg-[#F25C3B] px-5 py-3 text-sm font-bold text-white shadow-xs transition hover:bg-[#d94828]"
          >
            <Scale className="h-4 w-4" />
            <span>Mở Judge Workbench (Nạp 5 đội mẫu HACK@HUSTLY)</span>
            <ArrowRight className="h-4 w-4" />
          </Link>

          <Link
            href="/student"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-bold text-[#0D2438] transition hover:bg-slate-50"
          >
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            <span>Thử Student Private Preflight</span>
          </Link>
        </div>

        {/* Live Audit Grounding Strip */}
        <div className="mt-8 grid grid-cols-1 gap-3 border-t border-slate-100 pt-6 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
            <div className="font-display text-2xl font-extrabold text-[#0D2438]">
              3,7% <span className="text-xs font-semibold text-slate-500">(1/27 BTC ngoài)</span>
            </div>
            <p className="mt-1 text-xs text-slate-600">
              Tỷ lệ cuộc thi đang hoạt động dùng <code>hustly buddy</code> native — vì Hustly mới dừng ở form đăng ký, bỏ trống khâu chấm thi & phản hồi.
            </p>
          </div>
          <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
            <div className="font-display text-2xl font-extrabold text-[#F25C3B]">
              0,02% – 0,07%
            </div>
            <p className="mt-1 text-xs text-slate-600">
              Chuyển đổi từ lượt xem vào Pool ở các cuộc thi link ngoài (4.6K views → 1 người) vì sinh viên bấm sang Google Form là rời nền tảng.
            </p>
          </div>
          <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
            <div className="font-display text-2xl font-extrabold text-[#0D2438]">
              12 giờ <span className="text-xs font-semibold text-slate-500">· 73 đội</span>
            </div>
            <p className="mt-1 text-xs text-slate-600">
              Áp lực chấm bài vòng loại và lời hứa gửi <em>Judge Feedback</em> cho 100% thí sinh ngay trong chính cuộc thi HACK@HUSTLY.
            </p>
          </div>
        </div>
      </section>

      {/* 3 Modules Overview */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Link
          href="/judge"
          className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs transition hover:border-[#F25C3B]"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50 text-[#F25C3B]">
            <Scale className="h-5 w-5" />
          </div>
          <h2 className="mt-3 font-display text-base font-bold text-[#0D2438] group-hover:text-[#F25C3B]">
            1. Judge Workbench (BTC & BGK)
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
            Bảng lọc hợp lệ, Evidence Map trung lập (phân biệt Dữ kiện vs Mục tiêu, tô sáng trực tiếp trên PDF), Bảng Quyết Định Top-N so sánh bất đồng 2 BGK (#8 vs #9), xuất CSV và duyệt Feedback Card chuẩn A4.
          </p>
        </Link>

        <Link
          href="/student"
          className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs transition hover:border-[#0D2438]"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <h2 className="mt-3 font-display text-base font-bold text-[#0D2438]">
            2. Student Private Preflight
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
            Kiểm tra bản nháp riêng tư (Workflow Separation) trên cả cuộc thi link ngoài: bắt lỗi số trang, định dạng URL phía client, chỉ lỗ hổng dẫn chứng theo rubric và 3 câu hỏi xoáy BGK.
          </p>
        </Link>

        <Link
          href="/rubric"
          className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs transition hover:border-[#0D2438]"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-[#0D2438]">
            <SlidersHorizontal className="h-5 w-5" />
          </div>
          <h2 className="mt-3 font-display text-base font-bold text-[#0D2438]">
            3. Rubric Editor & Presets
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
            Nạp sẵn bộ tiêu chí HACK@HUSTLY 2026 (`25/20/20/15/10/10`) và mẫu Business Case, tùy chỉnh trọng số = 100%, Export/Import JSON chuẩn Zod với mã băm SHA-256 thống nhất.
          </p>
        </Link>
      </section>

      {/* Honest Guardrails Strip */}
      <section className="rounded-xl border border-slate-200 bg-slate-50 p-5 text-xs text-slate-600">
        <div className="font-bold text-[#0D2438]">
          Minh bạch phạm vi kỹ thuật & An toàn dữ liệu của bản MVP:
        </div>
        <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
            <span>
              <strong>0% trích dẫn bịa:</strong> Mọi đoạn trích AI đều qua bộ xác thực nguyên văn (<code>EXACT / AMBIGUOUS / UNVERIFIED</code>); thiếu dẫn chứng luôn ghi trung lập <em>“Chưa tìm thấy dẫn chứng trong tài liệu — BGK cần tự kiểm tra”</em>.
            </span>
          </div>
          <div className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
            <span>
              <strong>0 SSRF & 0 PII thật:</strong> Không fetch URL tùy ý phía server; chỉ dùng 5 bài nộp giả lập ẩn danh; phiên trình duyệt độc lập (single-device, single-session) có chế độ <code>Demo Snapshot</code> độc lập khi offline.
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}

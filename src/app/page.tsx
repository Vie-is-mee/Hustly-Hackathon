import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Crosshair,
  Scale,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";

export default function HomePage() {
  return (
    <div className="mx-auto max-w-[1280px] px-4 pb-16 pt-10 sm:px-6 sm:pt-14 lg:pt-16">
      {/* Hero: 2-column balanced layout, single primary CTA + calm secondary CTA */}
      <section className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
        <div className="h-enter lg:col-span-6">
          <h1 className="font-display text-balance text-3xl font-extrabold leading-[1.12] tracking-[-0.02em] text-[var(--h-ink)] sm:text-[2.75rem]">
            AI tìm dẫn chứng. BGK giữ phán quyết. Sinh viên nhận phản hồi có căn cứ.
          </h1>

          <p className="mt-5 max-w-[60ch] text-pretty text-[15px] leading-relaxed text-[var(--h-ink-2)]">
            <strong className="font-semibold text-[var(--h-ink)]">
              Hustly Rubric Loop
            </strong>{" "}
            khép kín vòng đời hậu-đăng-ký của{" "}
            <span className="font-medium text-[var(--h-ink)]">
              hustlyspace.com
            </span>{" "}
            mà không ép BTC bỏ Google Forms hay Drive. Sinh viên tự kiểm tra bản
            nháp riêng tư theo đúng rubric trước hạn nộp; BGK đối chiếu trích dẫn
            nguyên văn kèm số trang gốc rồi duyệt Feedback Card cho 100% đội thi.
          </p>

          <div className="mt-8 flex flex-col items-stretch gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <Link
              href="/judge"
              className="h-btn h-btn-white w-full justify-between py-2 pl-5 pr-2 text-sm sm:w-fit sm:justify-center"
            >
              <span>Mở Judge Workbench</span>
              <span
                className="flex h-8 w-8 items-center justify-center rounded-full"
                style={{
                  backgroundColor: "var(--h-cta-ink)",
                  color: "var(--h-cta-bg)",
                }}
              >
                <ArrowRight className="h-arrow h-4 w-4" aria-hidden="true" />
              </span>
            </Link>

            <Link
              href="/student"
              className="h-btn h-btn-coral-soft w-full px-5 py-3 text-sm sm:w-fit"
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>Thử Student Preflight</span>
            </Link>
          </div>

          <p className="mt-4 max-w-[60ch] text-xs text-[var(--h-ink-muted)]">
            Nạp sẵn 5 bài mẫu ẩn danh HACK@HUSTLY · Không cần đăng nhập · Hỗ trợ
            chế độ Snapshot chạy ngoại tuyến.
          </p>
        </div>

        {/* Embedded Hustlyspace Pool Upgrade Preview (real TEAM-03 vs TEAM-02 criteria & quote) */}
        <div className="h-enter h-enter-delay-1 lg:col-span-6">
          <div className="h-card overflow-hidden">
            <div
              className="flex items-center justify-between gap-3 border-b px-5"
              style={{
                borderColor: "var(--h-border)",
                backgroundColor: "var(--h-surface-2)",
              }}
            >
              <div className="flex items-center gap-5 overflow-x-auto text-xs">
                <span className="py-3 font-medium text-[var(--h-ink-muted)]">
                  Teams
                </span>
                <span className="relative inline-flex items-center gap-1.5 py-3 font-semibold text-[var(--h-ink)]">
                  <span>Rounds &amp; Judge</span>
                  <span
                    className="font-num inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold"
                    style={{
                      backgroundColor: "var(--h-badge-danger-bg)",
                      color: "var(--h-badge-danger-ink)",
                    }}
                  >
                    5
                  </span>
                  <span
                    className="absolute bottom-0 left-0 right-0 h-[2px] rounded-full"
                    style={{ backgroundColor: "var(--h-coral)" }}
                  />
                </span>
                <span className="hidden py-3 font-medium text-[var(--h-ink-muted)] sm:inline">
                  My team
                </span>
              </div>

              <span className="h-pill h-pill-purple shrink-0">
                <span
                  className="h-status-dot"
                  style={{ backgroundColor: "var(--h-purple)" }}
                  aria-hidden="true"
                />
                hustly buddy
              </span>
            </div>

            {/* Flat hairline-divided content inside preview frame (no nested bordered boxes) */}
            <div className="divide-y p-5" style={{ borderColor: "var(--h-border-soft)" }}>
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4">
                <div>
                  <div className="text-xs font-medium text-[var(--h-ink-muted)]">
                    Ranh giới vòng loại · Điểm mẫu BGK #1
                  </div>
                  <div className="font-display font-num mt-0.5 text-base font-bold text-[var(--h-ink)]">
                    #2 TEAM-03 (70đ) vs #3 TEAM-02 (69đ)
                  </div>
                </div>
                <span className="h-tag h-tag-amber font-num">
                  <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                  Cách biệt 1đ · Cần hội ý
                </span>
              </div>

              {/* Exact real rubric criteria for TEAM-03 vs TEAM-02 */}
              <div className="py-2">
                <div
                  className="grid grid-cols-[1fr_auto_auto] items-center gap-4 border-b py-2 text-xs font-medium text-[var(--h-ink-muted)]"
                  style={{ borderColor: "var(--h-border-soft)" }}
                >
                  <span>Tiêu chí đối chiếu</span>
                  <span>TEAM-03</span>
                  <span>TEAM-02</span>
                </div>
                <div
                  className="grid grid-cols-[1fr_auto_auto] items-center gap-4 border-b py-2.5 text-xs"
                  style={{ borderColor: "var(--h-border-soft)" }}
                >
                  <span className="font-medium text-[var(--h-ink)]">
                    Insight{" "}
                    <span className="font-num text-[var(--h-ink-muted)]">(20%)</span>
                  </span>
                  <span className="font-num font-bold text-[var(--h-ink-2)]">2/5</span>
                  <span className="font-num font-bold text-[var(--h-green-text)]">4/5</span>
                </div>
                <div
                  className="grid grid-cols-[1fr_auto_auto] items-center gap-4 border-b py-2.5 text-xs"
                  style={{ borderColor: "var(--h-border-soft)" }}
                >
                  <span className="font-medium text-[var(--h-ink)]">
                    Tầm nhìn{" "}
                    <span className="font-num text-[var(--h-ink-muted)]">(20%)</span>
                  </span>
                  <span className="font-num font-bold text-[var(--h-green-text)]">4/5</span>
                  <span className="font-num font-bold text-[var(--h-ink-2)]">3/5</span>
                </div>
                <div className="grid grid-cols-[1fr_auto_auto] items-center gap-4 py-2.5 text-xs">
                  <span className="font-medium text-[var(--h-ink)]">
                    Sáng tạo{" "}
                    <span className="font-num text-[var(--h-ink-muted)]">(15%)</span>
                  </span>
                  <span className="font-num font-bold text-[var(--h-green-text)]">4/5</span>
                  <span className="font-num font-bold text-[var(--h-ink-2)]">3/5</span>
                </div>
              </div>

              {/* Verbatim quote from TEAM-03 (matching the comparison above) */}
              <div className="py-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="h-tag h-tag-green">
                      <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                      EXACT
                    </span>
                    <span className="h-tag">Dữ kiện / Hiện trạng</span>
                  </div>
                  <span className="font-num inline-flex items-center gap-1 text-xs font-semibold text-[var(--h-ink-2)]">
                    <Crosshair
                      className="h-3.5 w-3.5 text-[var(--h-coral-text)]"
                      aria-hidden="true"
                    />
                    TEAM-03 · Trang 2
                  </span>
                </div>
                <p className="mt-2 leading-relaxed text-[var(--h-ink)]">
                  “Nhóm chưa kịp phỏng vấn sinh viên hay BTC trước hạn nộp bài nên
                  các giả định mức phí tuyển dụng doanh nghiệp cần kiểm chứng thêm
                  ở giai đoạn sau.”
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 text-xs text-[var(--h-ink-muted)]">
                <span>0 điểm AI · BGK duyệt tay trước khi in A4</span>
                <Link
                  href="/judge"
                  className="inline-flex min-h-[32px] items-center gap-1 rounded-full px-2 font-semibold text-[var(--h-coral-text)] transition-opacity hover:underline"
                >
                  <span>Xem bản chạy thật</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Empirical Audit Strip */}
      <section
        aria-label="Số liệu khảo sát thực tế trên hustlyspace.com"
        className="mt-14 grid grid-cols-1 divide-y border-y md:mt-16 md:grid-cols-3 md:divide-x md:divide-y-0"
        style={{ borderColor: "var(--h-border)" }}
      >
        <div className="py-6 md:pr-8" style={{ borderColor: "var(--h-border)" }}>
          <div className="font-display font-num text-3xl font-extrabold text-[var(--h-ink)]">
            3,7%{" "}
            <span className="text-sm font-medium text-[var(--h-ink-muted)]">
              (1/27 BTC ngoài)
            </span>
          </div>
          <p className="mt-2 max-w-[38ch] text-xs leading-relaxed text-[var(--h-ink-2)]">
            Tỷ lệ cuộc thi đang hoạt động dùng{" "}
            <span className="h-code">hustly buddy</span> tích hợp sẵn — vì nền
            tảng mới dừng ở form đăng ký, bỏ trống khâu chấm thi và phản hồi.
          </p>
        </div>

        <div className="py-6 md:px-8" style={{ borderColor: "var(--h-border)" }}>
          <div className="font-display font-num text-3xl font-extrabold text-[var(--h-coral-text)]">
            0,02% – 0,07%
          </div>
          <p className="mt-2 max-w-[38ch] text-xs leading-relaxed text-[var(--h-ink-2)]">
            Chuyển đổi từ lượt xem vào Pool ở các cuộc thi link ngoài (4,6K views
            → 1 người) vì sinh viên bấm sang Google Form là rời nền tảng.
          </p>
        </div>

        <div className="py-6 md:pl-8" style={{ borderColor: "var(--h-border)" }}>
          <div className="font-display font-num text-3xl font-extrabold text-[var(--h-ink)]">
            12 giờ{" "}
            <span className="text-sm font-medium text-[var(--h-ink-muted)]">
              · 73 đội
            </span>
          </div>
          <p className="mt-2 max-w-[38ch] text-xs leading-relaxed text-[var(--h-ink-2)]">
            Áp lực chấm bài vòng loại và cam kết gửi{" "}
            <em className="text-[var(--h-ink)]">Judge Feedback</em> cho 100% thí
            sinh ngay trong chính cuộc thi HACK@HUSTLY.
          </p>
        </div>
      </section>

      {/* 3 Modules: Asymmetric 12-col layout */}
      <section className="mt-14">
        <div className="mb-6">
          <h2 className="font-display text-2xl font-bold text-[var(--h-ink)]">
            Một bộ Rubric, ba mô-đun khép kín
          </h2>
          <p className="mt-1 max-w-[60ch] text-sm text-[var(--h-ink-muted)]">
            Chọn mô-đun theo vai trò để kiểm thử trực tiếp trên trình duyệt.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <Link
            href="/judge"
            className="h-card h-card-interactive group flex flex-col justify-between p-6 sm:p-7 lg:col-span-6"
          >
            <div>
              <div className="flex items-center justify-between gap-3">
                <div
                  className="flex h-12 w-12 items-center justify-center rounded-2xl border"
                  style={{
                    backgroundColor: "var(--h-coral-soft)",
                    borderColor: "var(--h-coral-border)",
                    color: "var(--h-coral-text)",
                  }}
                >
                  <Scale className="h-5 w-5" aria-hidden="true" />
                </div>
                <span className="h-pill h-pill-coral">BTC &amp; BGK</span>
              </div>

              <h3 className="font-display mt-5 text-xl font-bold text-[var(--h-ink)]">
                1. Judge Workbench &amp; Decision Board
              </h3>
              <p className="mt-2 max-w-[58ch] text-sm leading-relaxed text-[var(--h-ink-2)]">
                Lọc hợp lệ ẩn danh, đối chiếu dẫn chứng nguyên văn tô sáng trực
                tiếp trên PDF và chấm điểm 1–5 ngay cạnh bằng chứng. Tổng hợp bảng
                xếp hạng Top-N, phát hiện bất đồng 2 BGK, xuất CSV và duyệt
                Feedback Card chuẩn A4.
              </p>

              <div className="mt-5 flex flex-wrap gap-2">
                <span className="h-tag">Tô sáng trực tiếp trên PDF</span>
                <span className="h-tag">Chấm điểm gắn dẫn chứng</span>
                <span className="h-tag">Biên bản ranh giới #N vs #N+1</span>
              </div>

              <ol
                className="mt-6 divide-y border-y text-xs text-[var(--h-ink-2)]"
                style={{ borderColor: "var(--h-border)" }}
              >
                <li
                  className="flex items-center justify-between gap-3 py-2.5"
                  style={{ borderColor: "var(--h-border-soft)" }}
                >
                  <span>
                    <span className="font-mono font-num mr-2 text-[var(--h-coral-text)]">
                      01
                    </span>
                    Lọc hợp lệ &amp; cảnh báo vượt trang, trang scan
                  </span>
                  <span className="text-xs text-[var(--h-ink-muted)]">
                    Tự động
                  </span>
                </li>
                <li
                  className="flex items-center justify-between gap-3 py-2.5"
                  style={{ borderColor: "var(--h-border-soft)" }}
                >
                  <span>
                    <span className="font-mono font-num mr-2 text-[var(--h-coral-text)]">
                      02
                    </span>
                    Xác nhận trích dẫn EXACT trực tiếp trên trang PDF
                  </span>
                  <span className="text-xs text-[var(--h-ink-muted)]">
                    0 điểm AI
                  </span>
                </li>
                <li className="flex items-center justify-between gap-3 py-2.5">
                  <span>
                    <span className="font-mono font-num mr-2 text-[var(--h-coral-text)]">
                      03
                    </span>
                    Chấm thang 1–5, chốt ranh giới &amp; duyệt Feedback Card
                  </span>
                  <span className="text-xs text-[var(--h-ink-muted)]">
                    BGK ký duyệt
                  </span>
                </li>
              </ol>
            </div>

            <div className="mt-7 inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--h-coral-text)]">
              <span>Mở bàn làm việc BGK</span>
              <ArrowRight
                className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1"
                aria-hidden="true"
              />
            </div>
          </Link>

          <div className="flex flex-col gap-4 lg:col-span-6">
            <Link
              href="/student"
              className="h-card h-card-interactive group flex flex-1 flex-col justify-between p-6"
            >
              <div>
                <div className="flex items-center justify-between gap-3">
                  <div
                    className="flex h-11 w-11 items-center justify-center rounded-2xl border"
                    style={{
                      backgroundColor: "var(--h-green-soft)",
                      borderColor: "var(--h-green-border)",
                      color: "var(--h-green-text)",
                    }}
                  >
                    <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <span className="h-pill h-pill-green">Nháp riêng tư</span>
                </div>

                <h3 className="font-display mt-4 text-lg font-bold text-[var(--h-ink)]">
                  2. Student Private Preflight
                </h3>
                <p className="mt-1.5 max-w-[58ch] text-xs leading-relaxed text-[var(--h-ink-2)]">
                  Dùng được ngay cho cả cuộc thi nộp link ngoài. Báo ngay lỗi số
                  trang, kiểm tra định dạng liên kết tại trình duyệt, chỉ ra khoảng
                  trống dẫn chứng và luyện 3 câu hỏi xoáy — tách biệt hoàn toàn
                  với luồng chấm thi.
                </p>
              </div>

              <div className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--h-ink)]">
                <span>Kiểm tra bản nháp</span>
                <ArrowRight
                  className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1"
                  aria-hidden="true"
                />
              </div>
            </Link>

            <Link
              href="/rubric"
              className="h-card h-card-interactive group flex flex-1 flex-col justify-between p-6"
            >
              <div>
                <div className="flex items-center justify-between gap-3">
                  <div
                    className="flex h-11 w-11 items-center justify-center rounded-2xl border"
                    style={{
                      backgroundColor: "var(--h-blue-soft)",
                      borderColor: "var(--h-blue-border)",
                      color: "var(--h-blue-text)",
                    }}
                  >
                    <SlidersHorizontal className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <span className="h-pill font-num">Tổng = 100%</span>
                </div>

                <h3 className="font-display mt-4 text-lg font-bold text-[var(--h-ink)]">
                  3. Rubric Editor &amp; Presets
                </h3>
                <p className="mt-1.5 max-w-[58ch] text-xs leading-relaxed text-[var(--h-ink-2)]">
                  Nạp sẵn bộ tiêu chí HACK@HUSTLY 2026 (25/20/20/15/10/10) và mẫu
                  Business Case, tùy chỉnh trọng số bằng 100%, nhập/xuất tệp JSON
                  để đồng bộ chung giữa sinh viên và hội đồng chấm.
                </p>
              </div>

              <div className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--h-ink)]">
                <span>Mở trình chỉnh sửa thang chấm</span>
                <ArrowRight
                  className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1"
                  aria-hidden="true"
                />
              </div>
            </Link>
          </div>
        </div>
      </section>

      {/* Honest Scope & Guardrails Footer Band */}
      <footer
        className="mt-14 border-t pt-7 text-xs text-[var(--h-ink-muted)]"
        style={{ borderColor: "var(--h-border)" }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-sm font-bold text-[var(--h-ink)]">
            Minh bạch phạm vi &amp; An toàn dữ liệu
          </h2>
          <span>HACK@HUSTLY 2026 · Hướng 01 ENHANCE · Bản thử nghiệm MVP</span>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex items-start gap-2.5 leading-relaxed">
            <CheckCircle2
              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--h-green-text)]"
              aria-hidden="true"
            />
            <span className="max-w-[60ch]">
              <strong className="text-[var(--h-ink)]">
                0% trích dẫn tự bịa:
              </strong>{" "}
              Mọi đoạn trích AI đều được đối chiếu nguyên văn với văn bản PDF;
              nếu thiếu dẫn chứng luôn ghi trung lập{" "}
              <em>
                “Chưa tìm thấy dẫn chứng trong tài liệu — BGK cần tự kiểm tra”
              </em>
              .
            </span>
          </div>
          <div className="flex items-start gap-2.5 leading-relaxed">
            <CheckCircle2
              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--h-green-text)]"
              aria-hidden="true"
            />
            <span className="max-w-[60ch]">
              <strong className="text-[var(--h-ink)]">
                Bảo vệ tệp gốc &amp; danh tính:
              </strong>{" "}
              File PDF nhị phân không rời khỏi máy; máy chủ không tự truy cập
              liên kết ngoài; bản thử nghiệm chỉ dùng 5 bài mẫu ẩn danh (hỗ trợ
              tối đa 8 PDF/lượt tải lên, có thể tải nhiều lượt) và chế độ Snapshot
              ngoại tuyến.
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}

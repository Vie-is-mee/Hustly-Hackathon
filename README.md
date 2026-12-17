# Hustly Rubric Loop (`01. ENHANCE` — HACK@HUSTLY 2026)

> **AI tìm dẫn chứng. BGK giữ quyền phán quyết. Sinh viên nhận phản hồi có căn cứ.**

Nâng cấp lõi hậu-đăng-ký cho **hustlyspace.com** bằng **1 AI Engine – 2 Giao diện tách biệt – 1 Rubric xuyên suốt**, hoạt động ngay trên cả các cuộc thi link ngoài mà không ép BTC bỏ Google Forms/Drive.

## Điểm nổi bật kỹ thuật
- **Zero AI Scoring / Zero Anchoring:** AI tuyệt đối không đề xuất điểm hay nhận xét tốt/xấu trước BGK; chỉ lập chỉ mục trích dẫn nguyên văn (`EXACT` / `AMBIGUOUS` / `UNVERIFIED`) kèm nút nhảy trực tiếp tới đúng trang PDF gốc (`jumpToPage`).
- **Tách bạch `verification` vs. `judgeConfirmedRelevant`:** Chỉ trích dẫn `EXACT` và được BGK tự đánh dấu xác nhận liên quan mới được phép đưa vào Feedback Card; Feedback Card chỉ mở nút In PDF (`@media print`) / Copy Markdown sau khi BGK bấm **Duyệt (Approve)**.
- **An toàn & Trung thực:** Zero server-side URL fetching (không có bề mặt tấn công SSRF); trang scan `< 50` ký tự gắn rõ `MANUAL_REVIEW_REQUIRED`; hạn mức gọi AI tập trung nguyên tử qua Redis Lua script (fail-closed); hỗ trợ chế độ **Demo Snapshot** độc lập cho bộ 5 đội mẫu ẩn danh HACK@HUSTLY.

## Chạy dự án cục bộ (Local)

Yêu cầu: **Node.js ≥ 20** (đã kiểm thử trên Node `v22.20.0`).

```bash
# 1. Cài dependencies
npm install

# 2. Cấu hình biến môi trường (tùy chọn — có thể thử ngay chế độ Demo Snapshot không cần key!)
# Mở file .env.local (đã gitignore) và điền GROQ_API_KEY (mặc định dùng qwen/qwen3.8-27b)
# hoặc GEMINI_API_KEY (fallback)

# 3. Chạy bộ kiểm thử tự động (Vitest)
npm test

# 4. Chạy dev server
npm run dev
# Mở http://localhost:3000
```

## Deploy lên Vercel (hoặc Render)
1. Kết nối repo lên **Vercel** (Next.js 15 nhận diện tự động).
2. Thêm biến môi trường (tự động **failover** từ chính sang phụ nếu gặp `429`/`503`/timeout):
   - **Chính (`auto`):** `GEMINI_API_KEY` + `GEMINI_MODEL=gemini-3.5-flash-lite` *(~500 RPD, ~250K TPM, ~1,4s; lưu ý `gemini-2.5-*` đã ngừng cấp cho user mới)*.
   - **Phụ (Failover):** `GROQ_API_KEY` + `GROQ_MODEL=qwen/qwen3.8-27b` *(100 RPD, 8K TPM, ~1,3s)*. *(Đổi `LLM_PROVIDER=groq` nếu muốn Groq làm chính, Gemini làm phụ.)*
   - **Khuyến nghị trên Vercel:** Thêm **Upstash Redis (Free)** trong tab *Storage* của Vercel (tự nạp `UPSTASH_REDIS_REST_URL` & `UPSTASH_REDIS_REST_TOKEN`) để khóa hạn mức nguyên tử dùng chung (`15 req/phút/IP`, `500 lượt/ngày`).
   - *(Nếu deploy trên 1 container Render duy nhất chưa dùng Redis, đặt `QUOTA_MODE=single_instance`.)*

## Tài liệu Kiến trúc & Lộ trình
- [01-PRODUCT-ARCHITECTURE-SPEC.md](docs/01-PRODUCT-ARCHITECTURE-SPEC.md)
- [02-TECHNICAL-SPEC-API-AI.md](docs/02-TECHNICAL-SPEC-API-AI.md)
- [03-EXECUTION-ROADMAP.md](docs/03-EXECUTION-ROADMAP.md)

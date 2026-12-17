# Hustly Rubric Loop

**HACK@HUSTLY 2026 · Hướng 01 (`ENHANCE`)**

> **AI tìm dẫn chứng. BGK giữ quyền phán quyết. Sinh viên nhận phản hồi có căn cứ.**

[![Live Demo](https://img.shields.io/badge/Live_Demo-hustly--rubric--loop.vercel.app-0B0C12?style=flat-square&logo=vercel)](https://hustly-rubric-loop.vercel.app)
![Next.js](https://img.shields.io/badge/Next.js-15.5-0B0C12?style=flat-square&logo=nextdotjs)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4.1-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Vitest](https://img.shields.io/badge/Vitest-31%2F31_passing-16A34A?style=flat-square&logo=vitest&logoColor=white)
![AI Failover](https://img.shields.io/badge/AI-Gemini_3.5_Flash_Lite_%E2%86%92_Groq_Qwen3.8-FF858F?style=flat-square)

**Live Demo (Vercel + Upstash Redis):** https://hustly-rubric-loop.vercel.app

**Hustly Rubric Loop** là bản nâng cấp lõi **hậu-đăng-ký (post-registration)** dành cho [hustlyspace.com](https://hustlyspace.com) theo kiến trúc **1 AI Engine – 2 Giao diện tách biệt – 1 Rubric xuyên suốt**, hoạt động được ngay trên cả các cuộc thi nộp qua link ngoài mà không ép BTC phải bỏ Google Forms hay Google Drive.

---

## 1. Bối cảnh & Vấn đề thực tế trên `hustlyspace.com`

Từ khảo sát trực tiếp cả vai sinh viên lẫn tài khoản BTC trên `hustlyspace.com` (212 cuộc thi):

| Chỉ số đo thực tế | Ý nghĩa sản phẩm |
|---|---|
| **3,7%** (`1/27` BTC ngoài đang mở) | Tỷ lệ cuộc thi đang hoạt động dùng `hustly buddy` native — vì nền tảng mới dừng ở form đăng ký, bỏ trống khâu chấm bài và trả phản hồi. |
| **0,02% – 0,07%** (`4,6K views → 1 người`) | Tỷ lệ chuyển đổi từ lượt xem vào Pool ở cuộc thi link ngoài vì sinh viên bấm sang Google Form là rời nền tảng hoàn toàn. |
| **12 giờ · 73 đội** | Cửa sổ chấm vòng loại (`19/12 23:59 → 20/12 12:00`) cùng lời hứa gửi *Judge Feedback* cho 100% thí sinh ngay trong HACK@HUSTLY. |

---

## 2. Giao diện thực tế (đồng bộ DNA `hustlyspace.com`, hỗ trợ Dark / Light)

### Trang tổng quan & Khung xem trước Hustly Pool
![Trang chủ Hustly Rubric Loop](docs/screenshots/home-dark.png)

### Bàn làm việc BGK — Evidence Map trung lập & Tô sáng trực tiếp trên trang PDF gốc
![Judge Workbench Evidence Map & PDF Highlight](docs/screenshots/judge-evidence.png)

### Bảng Quyết Định Vòng Loại (`#N vs #N+1` Cutoff Audit & Bất đồng 2 BGK)
![Round Decision Board](docs/screenshots/decision-board.png)

### Phiếu phản hồi chuẩn A4 (chỉ mở khóa In / Copy sau khi BGK bấm Approve)
![Feedback Card Modal](docs/screenshots/feedback-card.png)

---

## 3. Ba mô-đun cốt lõi

1. **Judge Workbench & Round Decision Board (`/judge`)**
   - **Triage Table:** Lọc tự động lỗi kỹ thuật (vượt giới hạn trang, trang scan `< 50` ký tự cần xem tay `MANUAL_REVIEW_REQUIRED`, cảnh báo tham khảo prompt injection).
   - **Neutral Evidence Map:** Trích dẫn nguyên văn theo từng tiêu chí Rubric kèm nhãn xác thực tất định (`EXACT` / `AMBIGUOUS` / `UNVERIFIED`), phân biệt trung lập `Dữ kiện / Hiện trạng` vs `Mục tiêu / Dự kiến`, cảnh báo câu lặp nhiều trang (`duplicatePages`), và nút **Định vị** nhảy tới đúng trang + tô sáng bounding-box trực tiếp trên canvas PDF.
   - **Human-in-the-Loop Scoring & Feedback Card:** BGK tự chấm thang `1–5`, xác nhận hoặc bác bỏ từng trích dẫn (`PENDING / CONFIRMED / REJECTED`), sinh nháp Feedback Card từ ghi chú BGK và **bắt buộc tích Approve** mới mở khóa nút Copy Markdown / In PDF A4 (`@media print`).
   - **Round Decision Board (`Top-N`):** 100% toán học tất định — xếp hạng, nhập điểm BGK #2 qua JSON để bắt tiêu chí lệch `≥ 2` điểm, tạo **Biên bản Bảo vệ Ranh giới (`#N vs #N+1`)**, và xuất CSV Shortlist (UTF-8 BOM).
   - **Vận hành thực chiến:** `Batch Run All` (concurrency = 2, có nút Hủy), tự lưu tạm `sessionStorage` chống mất khi F5, Export/Import phiên JSON chuẩn Zod.

2. **Student Private Preflight (`/student`)**
   - **Workflow Separation:** Chạy riêng tư trên trình duyệt, hoàn toàn tách biệt với luồng chấm của BGK — hoạt động ngay cả với 83% cuộc thi nộp link ngoài.
   - Bắt lỗi kỹ thuật tất định (giới hạn trang, dung lượng text), kiểm tra cú pháp URL Prototype / Google Drive phía client (**0 SSRF**), chỉ ra khoảng trống dẫn chứng theo Rubric và sinh **3 câu hỏi xoáy giả lập Q&A của BGK** (không chấm điểm dự đoán, không viết hộ bài).

3. **Rubric Editor & Presets (`/rubric`)**
   - Nạp sẵn bộ tiêu chí **HACK@HUSTLY 2026** (`25/20/20/15/10/10`) và mẫu **Business Case**, ràng buộc tổng trọng số `= 100%`, Export/Import JSON chuẩn Zod và tính mã băm **canonical SHA-256** để tự động cảnh báo khi Rubric thay đổi làm cũ Evidence Map.

---

## 4. Kiến trúc hệ thống & Các bất biến an toàn

```mermaid
flowchart LR
  PDF["PDF bài nộp (Browser)"] -->|"pdfjs-dist (cục bộ, 0 upload binary)"| Text["Pages JSON (≤ 250KB)"]
  Text --> API["Next.js App Router API (Stateless)"]
  API --> Quota["Quota Gate (Upstash Redis Lua / fail-closed)"]
  API --> Mode{"Chế độ AI"}
  Mode -->|"Live AI (auto)"| Primary["Gemini 3.5 Flash Lite (Primary · Free Tier)"]
  Primary -->|"429 / 503 / timeout > 18s"| Secondary["Groq Qwen 3.8 27B (Failover · Free Tier)"]
  Mode -->|"Demo Snapshot"| Snap["SHA-256 Pinned Preset Snapshot"]
  Primary & Secondary --> Verify["Deterministic Quote Verifier + Advisory Scanner"]
  Verify --> UI["Judge Workbench / Student Preflight"]
```

### 6 Bất biến kỹ thuật được kiểm thử tự động
1. **Zero AI Scoring / Zero Anchoring:** Evidence Map tuyệt đối không đề xuất điểm hay nhận định tốt/xấu trước BGK.
2. **0% trích dẫn bịa:** Mọi trích dẫn AI phải vượt qua bộ đối chiếu nguyên văn bảo toàn số học (`normalizePreservingNumbers`, từ chối `"1-3 tháng"` khớp `"13 tháng"`, yêu cầu `≥ 4` từ & `≥ 18` ký tự); thiếu dẫn chứng luôn ghi trung lập: *“Chưa tìm thấy dẫn chứng trong tài liệu — BGK cần tự kiểm tra”*.
3. **Human Approval Gate:** Chỉ trích dẫn `EXACT` + được BGK bấm `Xác nhận` (không `Bác bỏ`) mới được truyền vào Feedback Card; server khóa cứng `citationPage` theo `evidenceId`; nút In/Copy khóa cho đến khi `approvedByJudge === true`.
4. **Strict SHA-256 Snapshot Pinning:** Chế độ `Demo Snapshot` kiểm tra băm SHA-256 toàn phần nội dung văn bản của 5 bài mẫu ẩn danh (không cho giả mạo `submissionCode`).
5. **Zero SSRF & Zero Real User PII:** Không fetch URL tùy ý phía server; không lưu file PDF trên server; chỉ sử dụng 5 bài PDF giả lập ẩn danh (`TEAM-01` → `TEAM-05`).
6. **Stale Rubric & Race-Condition Guard:** Đổi Rubric làm đổi `versionHash` và gắn cờ cảnh báo; cơ chế `reqSeqRef` loại bỏ response đến trễ khi BGK đổi đội liên tiếp.

---

## 5. Kết quả thực nghiệm Live API (Đo ngày 17/12/2026)

Chi tiết đầy đủ xem tại [docs/04-LIVE-BENCHMARK-REPORT.md](docs/04-LIVE-BENCHMARK-REPORT.md).

| Model (Free Tier) | Vai trò | Quota thực tế | Latency TB (PDF VN) | Token TB / bài | Độ chính xác Quote (`EXACT`) |
|---|---|---|---:|---:|---:|
| **Gemini `gemini-3.5-flash-lite`** | **Primary (`auto`)** | ~500 RPD · ~15 RPM · ~250K TPM | `1.395 ms` | `1.228 tok` | **18 / 18 (100%)** · 0 bịa |
| **Groq `qwen/qwen3.8-27b`** | **Secondary Failover** | 100 RPD · ~10 RPM · 8.000 TPM | `1.273 ms` | `1.286 tok` | **24 / 24 (100%)** · 0 bịa |

- Cả 2 model đều thuộc **Free Tier**; chuyển mạch tự động trong cùng 1 request khi gặp `429`, `503` hoặc timeout `> 18s`.
- Chi phí đơn vị tham khảo khi mở rộng lên gói trả phí sản xuất: **~$0.025 / 100 bài nộp** (~630 VNĐ).

---

## 6. Cài đặt & Chạy cục bộ (Local Quickstart)

Yêu cầu: **Node.js ≥ 20** (đã kiểm thử trên Node `v22.20.0`).

```bash
# 1. Clone repo & cài dependencies
git clone https://github.com/Vie-is-mee/Hustly-Hackathon.git
cd Hustly-Hackathon
npm install

# 2. Tạo file biến môi trường (tùy chọn — không cần key vẫn chạy được chế độ Demo Snapshot!)
cp .env.example .env.local
# Mở .env.local và điền GEMINI_API_KEY (Free Tier) và/hoặc GROQ_API_KEY (Failover)

# 3. Chạy kiểm thử tự động & kiểm tra kiểu TypeScript
npm run typecheck
npm test

# 4. Chạy dev server
npm run dev
# Mở http://localhost:3000
```

> **Lưu ý khi chạy cục bộ:** Dùng `npm run dev` để thử `Live AI` mà không cần Redis. Lệnh `npm run start` chạy ở `NODE_ENV=production` nên sẽ kích hoạt cơ chế **fail-closed** (`503 QUOTA_STORE_UNCONFIGURED`) nếu chưa cấu hình Upstash Redis hoặc `QUOTA_MODE=single_instance`.

---

## 7. Deploy lên Vercel (hoặc Render)

1. Import repository này vào **Vercel** (Next.js 15 nhận diện tự động).
2. Cấu hình Environment Variables:
   - `GEMINI_API_KEY` + `GEMINI_MODEL=gemini-3.5-flash-lite` *(Primary)*
   - `GROQ_API_KEY` + `GROQ_MODEL=qwen/qwen3.8-27b` *(Automatic Failover)*
   - `LLM_PROVIDER=auto` *(đổi thành `groq` nếu muốn Groq làm chính)*
3. Thêm **Upstash for Redis (Free)** trong tab *Storage* / Marketplace của Vercel (`upstash/upstash-kv` tự nạp `KV_REST_API_URL` & `KV_REST_API_TOKEN`; ứng dụng hỗ trợ cả `UPSTASH_REDIS_REST_*` lẫn `KV_REST_API_*`) để khóa hạn mức tập trung nguyên tử (`15 req/phút/IP`, `500 lượt/ngày`).
4. Nếu deploy trên 1 container **Render** đơn lẻ chưa gắn Redis, thêm `QUOTA_MODE=single_instance`.

---

## 8. Bộ kiểm thử tự động & Cấu trúc mã nguồn

Toàn bộ **9 bộ test (31/31 test case)** chạy qua `npm test`:
- `tests/quote-verifier.test.ts` — xác thực trích dẫn nguyên văn, bảo toàn khoảng số (`1-3` vs `13`), phát hiện lặp trang & ngưỡng độ dài.
- `tests/provider-failover.test.ts` — kiểm thử failover `Gemini → Groq`, bóc thẻ `<think>` và ưu tiên provider.
- `tests/decision-board.test.ts` — tính điểm quy đổi, xếp hạng Top-N, phát hiện bất đồng `Δ ≥ 2` giữa 2 BGK, biên bản `#N vs #N+1` và xuất CSV.
- `tests/feedback-gate.test.ts` — khóa duyệt BGK và quy đổi tổng điểm trọng số.
- `tests/preflight-rules.test.ts` — kiểm tra giới hạn trang, trang scan và cú pháp URL phía client.
- `tests/advisory-scanner.test.ts` — phát hiện chuỗi nghi vấn prompt injection ở mức cảnh báo tham khảo.
- `tests/canonical-hash.test.ts` — tính mã băm SHA-256 chuẩn cho Rubric & Snapshot.
- `tests/quota-fail-closed.test.ts` — đảm bảo production fail-closed khi thiếu Redis.
- `tests/api-e2e.test.ts` — tích hợp end-to-end trên đủ 5 file PDF mẫu thật (`TEAM-01.pdf` → `TEAM-05.pdf`).

```text
├── docs/
│   ├── 01-PRODUCT-ARCHITECTURE-SPEC.md   # Kiến trúc sản phẩm & phân tách luồng
│   ├── 02-TECHNICAL-SPEC-API-AI.md       # Đặc tả API, Zod schema & 6 bất biến
│   ├── 03-EXECUTION-ROADMAP.md           # Lộ trình thi đấu & tích hợp 1–3 tháng
│   ├── 04-LIVE-BENCHMARK-REPORT.md       # Báo cáo thực đo Gemini vs Groq
│   └── screenshots/                      # Ảnh chụp giao diện kiểm định thực tế
├── public/
│   ├── pdf.worker.min.mjs                # Worker pdfjs-dist chạy cục bộ
│   └── samples/TEAM-01.pdf .. TEAM-05.pdf
├── src/
│   ├── app/
│   │   ├── page.tsx                      # Trang tổng quan
│   │   ├── judge/page.tsx                # Judge Workbench & Decision Board
│   │   ├── student/page.tsx              # Student Private Preflight
│   │   ├── rubric/page.tsx               # Rubric Editor & Presets
│   │   └── api/                          # Stateless routes: health, evidence-map, feedback, sparring
│   ├── components/                       # TopNav, WorkspaceProvider, Judge UI, PdfPageViewer
│   └── lib/                              # LLM failover, verifier, decision-board, quota, presets
└── tests/                                # 9 file Vitest (31 test case)
```

---

## 9. Minh bạch phạm vi MVP

- Phiên chấm hiện tại vận hành theo mô hình **single-device, single-session** (`sessionStorage` + Export/Import JSON); chưa có server-side database hay phân quyền RBAC đa tài khoản (được thiết kế sẵn điểm cắm vào `/create-competition`, `/c/<shortCode>` và `/pool?tab=rounds` của `hustlyspace.com` trong lộ trình Tháng 1–3 tại [docs/03-EXECUTION-ROADMAP.md](docs/03-EXECUTION-ROADMAP.md)).
- Kết quả benchmark hiện đo trên 3 file PDF mẫu tiếng Việt 1–2 trang và bộ 5 bài giả lập ẩn danh; không sử dụng dữ liệu cá nhân thật của người dùng `hustlyspace.com`.

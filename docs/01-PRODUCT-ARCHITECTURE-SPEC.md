# 01 — Đặc tả Sản phẩm & Kiến trúc Hệ thống: HUSTLY RUBRIC LOOP

> **Phiên bản:** v2.0 — **Final Consensus Blueprint** *(Đã kiểm định kỹ thuật & chốt đồng thuận giữa Antigravity & Codex `gpt-6.3-astra` light)*  
> **Hướng chọn:** `01. ENHANCE` — Nâng cấp lõi hậu-đăng-ký của `hustlyspace.com`  
> **Thông điệp trung tâm:** *"AI tìm dẫn chứng. BGK giữ quyền phán quyết. Sinh viên nhận phản hồi có căn cứ."*

---

## 1. Bối cảnh & Chẩn đoán Gốc rễ (Từ khảo sát live `hustlyspace.com` ngày 16/12/2026)

Khảo sát trực tiếp `hustlyspace.com` ở cả 2 vai (**Sinh viên** đang dự thi `HACK@HUSTLY` và **BTC** qua tài khoản demo `hustlytest8`/`hustlytest9`) phơi bày 3 điểm nghẽn cấu trúc:

1. **Nghẽn chuyển đổi BTC sang native (`3,7%` adoption):** Trong 30 cuộc thi đang hoạt động, `25/30` (`83,3%`) dẫn ra link ngoài; trừ 4 bài nội bộ/test của Hustly (`HACK@HUSTLY`, `HT Test 1`, `Just to test`, `Kick-off day`), chỉ `1/27` BTC ngoài dùng `hustly buddy` (`0/12` cuộc thi Open thật dùng native). Lý do: `/create-competition` mới dừng ở khâu đăng ký (đã có AI đọc booklet + 10 nền shader) — chưa giải quyết khâu tốn công nhất sau khi đóng đơn (**đối chiếu bài nộp với rubric, truy xuất dẫn chứng cho BGK, và trả feedback cho toàn bộ đội thi**).
2. **Nghẽn giữ chân sinh viên (`0,02%–0,07%` chuyển đổi Pool ở cuộc thi ngoài):** Ở các cuộc thi link ngoài (*MIT \$50K VN*: 4.6K views → 1 người vào Pool; *Diamond Challenge*: 2.7K views → 2 người), sinh viên bấm Register sang Google Form và biến mất. Ngay cả trên `HACK@HUSTLY` (159 thí sinh / 73 đội), tab `Discussion` có **0 bài từ sinh viên**, nút `View submission` bị chết, và BTC phải chấm 73 đội trong **12 giờ xuyên đêm** (`19/12 23:59` → `20/12 12:00`) trong khi vẫn cam kết gửi `Judge Feedback` cho 100% thí sinh.
3. **Bằng chứng thất bại của "mở rộng sớm":** Tab `/projects` (được ưu tiên đặt làm CTA trắng lớn nhất trên header) hiện có **0 dự án active** (5/6 dự án cũ do chính team Hustly tạo). Do đó, ưu tiên số 1 trong 1–3 tháng là **khép kín vòng lặp cốt lõi từ Rubric → Sinh viên tự kiểm tra → BGK truy xuất dẫn chứng → Duyệt Feedback**, thay vì mở mảng mới dính cold-start.

---

## 2. Nguyên tắc Thiết kế Bắt buộc (Đã tinh gọn & trung thực kỹ thuật)

**Hustly Rubric Loop** gồm **1 AI Engine – 2 Giao diện độc lập – 1 Rubric xuyên suốt**, vận hành ngay trên cả 83% cuộc thi link ngoài mà **không ép BTC bỏ Google Forms/Drive**.

### 5 Nguyên tắc Bất di bất dịch
1. **Zero Migration (Không ép đổi quy trình):** Sinh viên kiểm tra bản nháp ngay trên trang cuộc thi Open (kể cả cuộc thi link ngoài). BTC giữ nguyên Google Forms/Drive và chỉ cần tải các file PDF bài nộp đã ẩn danh (`TEAM-01.pdf`..`TEAM-05.pdf`) lên kiểm tra.
2. **Zero AI Scoring / Zero Anchoring (AI chỉ tìm dẫn chứng, BGK giữ quyền phán quyết):** AI tuyệt đối không sinh điểm số, không xếp hạng, không nhận xét tốt/xấu trước khi BGK tự chấm. AI chỉ lập chỉ mục trích dẫn nguyên văn và vị trí trang.
3. **Workflow Separation (Tách biệt luồng rõ ràng — trung thực phạm vi MVP):**
   - Trong MVP 73 giờ: công bố rõ đây là **single-device, single-session browser workspace** sử dụng bộ nhớ phiên (session memory) độc lập cho 2 tab `/student` và `/judge`, không gửi hay lưu bản nháp sinh viên vào luồng chấm thi, có hỗ trợ Xuất/Nhập JSON đã kiểm tra Zod để chia sẻ dữ liệu mẫu.
   - Trong bản Production (1–3 tháng): triển khai **phân quyền server-side RBAC, cách ly dữ liệu cấp sự kiện, hợp đồng Zero-Data-Retention với nhà cung cấp LLM và audit log**.
4. **Anti-False-Negative & Scanned-Page Honesty (Chống thiên lệch bỏ sót):**
   - Nếu AI không tìm thấy dẫn chứng trong trang có text → bắt buộc hiển thị nguyên văn: **`"Chưa tìm thấy dẫn chứng trong tài liệu — BGK cần tự kiểm tra"`** (tuyệt đối không ghi *"Không đáp ứng tiêu chí"*).
   - Nếu trang PDF là ảnh scan / mật độ chữ < 50 ký tự → bắt buộc gắn trạng thái **`MANUAL_REVIEW_REQUIRED`** (không bao giờ kết luận thiếu dẫn chứng).
   - Tách bạch rõ **`quoteVerification`** (trích dẫn có tồn tại nguyên văn trong PDF không) khỏi **`judgeConfirmedRelevant`** (BGK xác nhận đoạn trích có thực sự chứng minh tiêu chí không).
5. **Human-in-the-Loop Gate (Không xuất Feedback chưa duyệt):** `Feedback Card` chỉ được tạo sau khi BGK tự nhập đủ điểm và ghi chú ngắn, chỉ chèn các trích dẫn đã được xác minh (`EXACT`) và được BGK xác nhận liên quan, và **bắt buộc BGK bấm duyệt (`Approve`)** trước khi in PDF / sao chép gửi thí sinh.

---

## 3. Phạm vi Cắt gọn Chuẩn 73 Giờ (MVP vs. Production 1–3 Tháng)

> **Quyết định cắt gọn sau phản biện Codex (tiết kiệm 36–55 giờ rủi ro kỹ thuật):**  
> Loại bỏ toàn bộ các hạng mục dễ kẹt bug hoặc tạo lỗ hổng bảo mật trong 73 giờ: ❌ PDF text-layer character highlight (lệch DOM trên cột/bảng/Unicode tổ hợp), ❌ Multimodal OCR base64 fallback (vượt ngưỡng 4,5MB Vercel), ❌ Server-side URL fetcher (rủi ro SSRF/DNS rebinding), ❌ Giải nén ZIP hàng loạt ở browser, ❌ Dual IndexedDB phức tạp, ❌ Xuất ảnh PNG bằng canvas.

| Hạng mục | MVP Hackathon (73 giờ — chạy thật 100%, 0 rủi ro treo demo) | Production tích hợp `hustlyspace.com` (Tháng 1–3) |
|---|---|---|
| **Module C — Judge Workbench (ƯU TIÊN BUILD ĐẦU TIÊN!)** | • Nạp sẵn 1-click **bộ 5 bài nộp giả lập ẩn danh chuẩn HACK@HUSTLY** hoặc tải lên trực tiếp 1–5 file text-PDF.<br>• **Bảng lọc hợp lệ (`TriageTable`):** giới hạn số trang, phát hiện trang scan (`MANUAL_REVIEW_REQUIRED`), cờ tham khảo cảnh báo injection.<br>• **Split-Screen Evidence Map + PDF Viewer (`jumpToPage`):** bấm vào bất kỳ Evidence Card nào bên trái → PDF bên phải nhảy tức thì tới đúng số trang + hiển thị nguyên văn trích dẫn có nhãn `EXACT` / `AMBIGUOUS` (không highlight lệch dòng).<br>• **BGK xác nhận liên quan + Chấm điểm độc lập** (thang 1–5 theo trọng số tự tính `/100`) + gõ 2 gạch đầu dòng → AI soạn **Feedback Card** → **BGK duyệt (`Approve`)** → In PDF sạch bằng **CSS `@media print`** hoặc Copy Markdown. | Tích hợp BYO-Drive OAuth có kiểm soát quyền, xử lý hàng loạt trên worker nền, OCR chuẩn server-side cho PDF scan, phân công đa BGK, gửi Feedback Card tự động qua email/SSE notification. |
| **Module B — Student Private Preflight** | • Tải bản nháp text-PDF (≤ 20 trang, ≤ 60.000 ký tự) + nhập link Prototype/Repo (kiểm tra cú pháp URL tại client + nút mở tab tự kiểm tra quyền truy cập).<br>• ① Kiểm tra kỹ thuật tất định (số trang, mật độ chữ, mục bắt buộc) + ② Phản biện khoảng trống dẫn chứng theo từng tiêu chí rubric (chỉ dùng trích dẫn `EXACT`) + ③ 3 câu hỏi xoáy giả lập Q&A BGK. | Gắn thành nút `"Kiểm tra bản nháp theo Rubric"` ngay trong drawer/trang `/c/<shortCode>` của mọi cuộc thi Open (kể cả link ngoài). |
| **Module A — Rubric Editor (Tối giản)** | • Nạp sẵn **Preset HACK@HUSTLY 2026** (đúng 6 tiêu chí `25/20/20/15/10/10` & luật trang 5–9 booklet) + **1 Preset Business Case**, cho phép chỉnh sửa trực tiếp trọng số (ép tổng = 100%), tiêu chí, giới hạn trang và Export/Import JSON.<br>• *(Stretch goal chỉ bật nếu xong sớm 18/12: AI đọc text-PDF booklet điền sẵn vào form editor).* | Gắn trực tiếp vào bước 2 của `/create-competition` (mở rộng tính năng AI đọc booklet PDF sẵn có của Hustly). |

---

## 4. Kiến trúc Hệ thống (Stateless, Hardened, No-SSRF)

```mermaid
flowchart TB
    subgraph Client["Next.js 15 App Router (Single-Device, Single-Session Workspace)"]
        UI_C["Module C (Core): Judge Workbench<br/>/judge"]
        UI_B["Module B: Student Private Preflight<br/>/student"]
        UI_A["Module A: Rubric Editor & Presets<br/>/rubric"]
        PDF_Client["Client Text-PDF Extractor & Viewer<br/>(pdfjs-dist · jumpToPage · <=20p / 60k chars)"]
        Mem_State["In-Memory Session Store (Workflow Separation)<br/>+ Zod-Validated JSON Export/Import + Clear Session"]
        Client_URL["Client URL Syntax Check<br/>+ 1-Click Open External Link (Zero SSRF)"]
    end

    subgraph Server["Next.js Stateless API Routes (Vercel Serverless · maxDuration=60)"]
        Quota["Shared Rate-Limit & Daily Budget Gate<br/>(Upstash Redis / Vercel KV — Fail-Closed)"]
        API_J["POST /api/judge/evidence-map<br/>(Neutral Extraction — Zero Scoring)"]
        API_F["POST /api/judge/feedback<br/>(Requires Human Scores + Notes)"]
        API_S["POST /api/student/sparring<br/>(Isolated Private Draft Critique)"]
        Verify["Server-Side Verification Layer<br/>• Strict Zod Schema + criterionId/page bounds<br/>• Verbatim Matcher: EXACT / AMBIGUOUS / UNVERIFIED<br/>• Advisory Injection Heuristic Scanner"]
        LLM["LLM Adapter (Gemini 2.5 Flash — JSON Schema)<br/>+ Actual Token Usage Logger<br/>+ Preset-Only Demo Snapshot Fallback"]
    end

    UI_C --> PDF_Client
    UI_B --> PDF_Client
    UI_B --> Client_URL
    UI_A & UI_B & UI_C <--> Mem_State

    PDF_Client -->|"Validated JSON text (<= 250KB)"| Quota
    Quota --> API_J & API_S & API_F

    API_J --> LLM --> Verify
    API_S --> LLM --> Verify
    API_F --> LLM --> Verify
```

### Các quyết định Kiến trúc Cốt lõi (Đã qua Audit Codex)

| Thành phần | Lựa chọn chốt (v2.0) | Lý do & Rủi ro đã triệt tiêu |
|---|---|---|
| **Framework & Deploy** | **Next.js 15 (App Router) + TypeScript + Tailwind CSS v4 → Vercel** | Trùng 100% stack của `hustlyspace.com` (dễ tích hợp thực tế trong 1–3 tháng); 1 repo duy nhất, deploy sớm từ đêm 16/12. |
| **PDF Engine** | **`pdfjs-dist` (Client-side, Text-PDF only)** + **`jumpToPage` + Side-by-Side Evidence Card** | Loại bỏ 100% lỗi lệch character-highlight trên text-layer và lỗi vượt ngưỡng 4,5MB của base64 image. Trang scan báo rõ `MANUAL_REVIEW_REQUIRED`. |
| **API Surface (Chỉ đúng 3 API sống!)** | `POST /api/judge/evidence-map`, `POST /api/judge/feedback`, `POST /api/student/sparring` | **Xóa hoàn toàn `/api/preflight/url-check`** (triệt tiêu lỗ hổng CRITICAL SSRF/DNS rebinding) và bỏ phụ thuộc critical-path vào `/api/rubric/extract`. |
| **Bảo vệ Quota & API** | **Upstash Redis / Vercel KV** (per-IP rate limit + tổng hạn mức gọi AI/ngày toàn app, **fail-closed** khi kho quota lỗi) | Khắc phục hoàn toàn lỗi token-bucket in-memory mất trạng thái trên Vercel Serverless; **không đặt tường đăng nhập chặn BGK chấm bài**, nhưng khóa trần chi phí API tuyệt đối. |
| **Xuất Feedback Card** | **CSS `@media print` (In / Lưu PDF chuẩn A4) + Copy Markdown** | Đẹp sắc nét, không lỗi font tiếng Việt như canvas/html-to-image, tiết kiệm 3–5 giờ debug. |
| **Fallback Demo An toàn** | **Preset-Only Snapshot Fallback** | Chỉ kích hoạt cho đúng bộ 5 đội preset HACK@HUSTLY (khớp hash nội dung) khi API lỗi/chạm trần quota, hiển thị rõ badge `Demo Snapshot` (tuyệt đối không giả lập cho file upload tùy ý). |

---

## 5. Cấu trúc Thư mục Gọn nhẹ (`hustly-rubric-loop/`)

```text
hustly-rubric-loop/
├── src/
│   ├── app/
│   │   ├── layout.tsx                      # Header Hustly-aligned: Judge Workbench (default) | Student Preflight | Rubric Editor + Clear Session
│   │   ├── page.tsx                        # Overview ngắn + 1-click vào Judge Workbench (HACK@HUSTLY Preset) hoặc Student Preflight
│   │   ├── judge/page.tsx                  # Module C (Core): Triage + Split-Screen Evidence Map + PDF jumpToPage + Human Score + Feedback Approval
│   │   ├── student/page.tsx                # Module B: Private Draft Preflight + Sparring + 3 Q&A
│   │   ├── rubric/page.tsx                 # Module A: Editable Rubric Presets + JSON Export/Import
│   │   └── api/
│   │       ├── judge/evidence-map/route.ts # Neutral Evidence Extraction + Verifier (0 điểm AI)
│   │       ├── judge/feedback/route.ts     # Judge-Directed Feedback Synthesizer (yêu cầu điểm + ghi chú BGK)
│   │       └── student/sparring/route.ts   # Isolated Student Draft Sparring
│   ├── lib/
│   │   ├── schemas.ts                      # Zod schemas + TypeScript types chuẩn v2.0
│   │   ├── quota.ts                        # Upstash Redis / Vercel KV rate-limit & daily budget gate (fail-closed)
│   │   ├── llm/
│   │   │   ├── provider.ts                 # Gemini 2.5 Flash adapter + log actual usageMetadata tokens
│   │   │   └── prompts.ts                  # 3 Prompt contracts tách biệt, xử lý dữ liệu untrusted
│   │   ├── verification/
│   │   │   ├── quote-verifier.ts           # Trả EXACT / AMBIGUOUS / UNVERIFIED; chỉ sửa trang nếu khớp duy nhất 1 trang
│   │   │   ├── advisory-scanner.ts         # Cảnh báo tham khảo dấu hiệu prompt injection
│   │   │   └── preflight-rules.ts          # Kiểm tra tất định số trang, trang scan (MANUAL_REVIEW_REQUIRED), cú pháp URL client
│   │   ├── pdf/
│   │   │   └── client-extractor.ts         # pdfjs-dist trích text từng trang, chặn >20 trang / >60k ký tự / payload vượt ngưỡng
│   │   └── presets/
│   │       ├── hack-hustly-2026.ts         # Rubric thật HACK@HUSTLY + 5 bài nộp giả lập + Snapshot khớp hash
│   │       └── sample-pdfs/                # 5 file PDF text chuẩn (TEAM-01..TEAM-05) trong public/samples/ để viewer mở thật
│   └── components/
│       ├── pdf/PdfPageViewer.tsx           # PDF.js canvas viewer sắc nét hỗ trợ jumpToPage(pageNumber)
│       ├── judge/
│       │   ├── TriageTable.tsx             # Danh sách bài nộp + cờ kỹ thuật + cờ trang scan + cờ tham khảo
│       │   ├── EvidenceMapPane.tsx         # Evidence Cards + nút jumpToPage + checkbox "BGK xác nhận liên quan"
│       │   ├── JudgeScoringPad.tsx         # Bảng chấm độc lập 1–5 + tính điểm trọng số /100 + ghi chú ngắn
│       │   └── FeedbackPrintModal.tsx      # Xem trước, chỉnh sửa, nút BGK duyệt (Approve) + CSS @media print PDF
│       ├── student/PreflightPanel.tsx      # Báo cáo lỗi kỹ thuật + khoảng trống dẫn chứng + 3 câu Q&A
│       └── rubric/RubricEditor.tsx         # Chỉnh sửa tiêu chí, trọng số = 100%, Export/Import JSON
├── tests/
│   ├── quote-verifier.test.ts              # Test EXACT / AMBIGUOUS / UNVERIFIED & unique-page correction
│   ├── preflight-rules.test.ts             # Test page limit, MANUAL_REVIEW_REQUIRED, payload bounds, URL syntax
│   ├── advisory-scanner.test.ts            # Test cảnh báo tham khảo EN/VI & không chặn pipeline
│   └── feedback-gate.test.ts               # Test chặn xuất feedback chưa duyệt & chặn quote UNVERIFIED
└── docs/
    ├── 01-PRODUCT-ARCHITECTURE-SPEC.md
    ├── 02-TECHNICAL-SPEC-API-AI.md
    └── 03-EXECUTION-ROADMAP.md
```

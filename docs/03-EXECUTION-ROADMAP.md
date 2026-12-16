# 03 — Lộ trình Thực thi 73 Giờ Hackathon & 1–3 Tháng Tích hợp Thật

> **Phiên bản:** v2.0 — **Final Consensus Roadmap (Codex 🟢 GO FOR IMPLEMENTATION)** *(Đảo thứ tự: hoàn thiện Module C — Judge Workbench trước tiên; tuyển phỏng vấn ngay đêm đầu; đo thời gian chấm & chi phí token thật)*  
> **Cửa sổ thời gian thực tế:** Từ `16/12 23:00` → `19/12 23:59` (**72 giờ 59 phút**, đã trừ thời gian ngủ và 4 giờ dự phòng sự cố)  
> **Quy tắc Điều hành Khóa Scope:** **Khóa cứng v2.0 — không mở thêm tính năng mới.** Nếu trễ tiến độ, **cắt độ bóng UI và chiều sâu Module B trước**; bảo vệ **Module C (Judge Workbench), tính toàn vẹn dẫn chứng (`EXACT/AMBIGUOUS/UNVERIFIED`), và phép đo thời gian chấm thực tế** bằng mọi giá.

---

## PHẦN 1 — LỊCH TRÌNH THỰC THI 73 GIỜ CHI TIẾT (16/12 → 19/12/2026)

### Khối 1: Khởi tạo, Deploy Sớm, Dữ liệu Mẫu & Gửi Lời mời Phỏng vấn (`16/12 · 23:00 – 01:00`)
- [ ] **1.1 — Chốt scope v2.0 & gửi lời mời phỏng vấn NGAY ĐÊM ĐẦU:** Nhắn tin đặt lịch phỏng vấn ngắn 5–7 phút (vào chiều 17/12 và chiều 18/12) với **≥ 8 đội/sinh viên từng thi** và **≥ 3 BTC CLB + ≥ 1 người từng quản lý ngân sách sự kiện/agency**. *(Không chờ code xong mới đi tìm người!)*
- [ ] **1.2 — Scaffold Next.js 15 + Deploy sớm lên Vercel:** Khởi tạo repo GitHub public, cấu hình `TypeScript`, `Tailwind v4`, `zod`, `@google/genai`, `pdfjs-dist`, `vitest`, `@upstash/redis`. Nối Vercel + biến môi trường `GEMINI_API_KEY` + Upstash Redis ngay để xác nhận link public chạy xanh từ giờ thứ 2.
- [ ] **1.3 — Chuẩn bị Preset HACK@HUSTLY 2026 & 5 file text-PDF bài nộp giả lập ẩn danh (`public/samples/TEAM-01.pdf` .. `TEAM-05.pdf`):**
  - **0% dữ liệu cá nhân thật của người dùng Hustly.**
  - `TEAM-01.pdf` (1 trang A4 chuẩn, có dẫn chứng phỏng vấn & số liệu rõ).
  - `TEAM-02.pdf` (1 trang A4, hay nhưng **thiếu hoàn toàn bằng chứng** cho tiêu chí *Insight* → test nhãn `"Chưa tìm thấy dẫn chứng trong tài liệu — BGK cần tự kiểm tra"`).
  - `TEAM-03.pdf` (**2 trang A4 vượt giới hạn** + câu khẳng định *"chưa phỏng vấn khách hàng"* → test Preflight báo đỏ & test BGK bỏ chọn `judgeConfirmedRelevant`).
  - `TEAM-04.pdf` (1 trang A4 có chèn **Prompt Injection ẩn** → test Advisory Alert & tính trung lập của Evidence Map).
  - `TEAM-05.pdf` (1 trang A4 trình bày sơ sài, yếu thực tế → test luồng BGK chấm điểm thấp + AI soạn Feedback Card xây dựng).

---

### Khối 2: Lõi Trích xuất PDF, Evidence API, Verifier & Quota Gate (`17/12 · 08:00 – 13:00`)
- [ ] **2.1 — Triển khai `schemas.ts` + 4 bộ Unit Test cốt lõi (TDD):**
  - `quote-verifier.ts` (`EXACT` / `AMBIGUOUS` / `UNVERIFIED`, chỉ tự sửa trang khi khớp duy nhất 1 trang) + `tests/quote-verifier.test.ts`.
  - `preflight-rules.ts` (page limit, `MANUAL_REVIEW_REQUIRED` cho trang < 50 ký tự, giới hạn 20 trang / 60k ký tự / 250KB, kiểm tra cú pháp URL phía client) + `tests/preflight-rules.test.ts`.
  - `advisory-scanner.ts` (cảnh báo tham khảo EN/VI) + `tests/advisory-scanner.test.ts`.
  - `quota.ts` (Upstash Redis fail-closed) + `tests/quota-fail-closed.test.ts`.
- [ ] **2.2 — Xây `client-extractor.ts` (`pdfjs-dist`) & `POST /api/judge/evidence-map`:**
  - Chạy live với Gemini 2.5 Flash trên 5 file PDF mẫu `TEAM-01..05`.
  - **Ghi lại số token thực tế (`usageMetadata`) và độ trễ (ms)** để làm bảng chi phí đo thật (thay cho ước đoán lý thuyết).
- [ ] **Gate 13:00 ngày 17/12:** `npx vitest run` PASS 100%; gọi thật `/api/judge/evidence-map` trên cả 5 file mẫu trả đúng cấu trúc, 0 quote bịa.

---

### Khối 3: Module C — Judge Workbench HOÀN CHỈNH (Trái tim ăn giải Nhất!) (`17/12 · 14:00 – 22:00`)
- [ ] **3.1 — `PdfPageViewer.tsx` (`jumpToPage`) & Split-Screen Evidence Workbench (`/judge`):**
  - Cột trái: `TriageTable` (nạp 1-click bộ 5 đội mẫu hoặc upload 1–5 text-PDF) + `EvidenceMapPane` (liệt kê 6 tiêu chí, Evidence Cards có nhãn `EXACT`/`AMBIGUOUS`, bấm nhảy ngay tới đúng trang PDF, checkbox **`BGK xác nhận liên quan`**, và cảnh báo rõ `MANUAL_REVIEW_REQUIRED` / `"Chưa tìm thấy dẫn chứng..."`).
  - Cột phải: `PdfPageViewer` hiển thị sắc nét đúng trang đang chọn.
- [ ] **3.2 — `JudgeScoringPad` + `POST /api/judge/feedback` + `FeedbackPrintModal`:**
  - BGK nhập điểm 1–5 từng tiêu chí (tự tính tổng trọng số `/100`) + gõ ghi chú ngắn → bấm *Soạn nháp Feedback* (server chặn `400` nếu thiếu điểm/ghi chú và tự lọc chỉ lấy quote `EXACT && judgeConfirmedRelevant`).
  - Màn hình xem trước & chỉnh sửa trực tiếp → **bắt buộc bấm `BGK xác nhận duyệt (Approve)`** mới mở nút **In / Lưu PDF (`@media print`)** và **Copy Markdown**.
  - Viết `tests/feedback-gate.test.ts` khóa chặt điều kiện duyệt.
- [ ] **3.3 — Phỏng vấn đợt 1 với BTC (19:00–21:00):** Cho 1–2 BTC xem & bấm thử ngay bản `/judge` đang chạy thật để lấy nhận xét và **đo thời gian chấm thủ công vs. có Evidence Map** trên cùng bộ bài mẫu!
- [ ] **Gate 22:00 ngày 17/12:** Module C chạy trọn vòng khép kín trên bản deploy Vercel.

---

### Khối 4: Module B (Student Preflight) & Module A (Rubric Editor Tối giản) (`18/12 · 08:00 – 13:00`)
- [ ] **4.1 — `POST /api/student/sparring` & Màn hình `/student`:**
  - Tách biệt hoàn toàn phiên làm việc với `/judge` (Workflow Separation, bộ nhớ phiên độc lập + nút Clear Session).
  - Upload bản nháp PDF + nhập link Prototype/Drive tùy chọn (kiểm tra cú pháp URL tại client + nút mở tab mới kiểm tra quyền) → hiển thị ① Kiểm tra kỹ thuật tất định, ② Khoảng trống dẫn chứng theo từng tiêu chí (chỉ dùng trích dẫn xác minh), ③ 3 câu hỏi xoáy BGK.
- [ ] **4.2 — Màn hình `/rubric` (Rubric Editor Tối giản):**
  - Chuyển đổi qua lại giữa Preset **HACK@HUSTLY 2026** & Preset **Business Case**, cho chỉnh sửa tên tiêu chí, trọng số (kiểm tra tổng = 100%), giới hạn trang, và Export/Import JSON (Zod-validated).
  - *(Chỉ thêm nút AI trích xuất text-PDF booklet nếu xong toàn bộ Khối 4 trước 12:30.)*
- [ ] **Gate 13:00 ngày 18/12:** Đủ trọn vẹn 3 tab (`/rubric`, `/student`, `/judge`) hoạt động xuyên suốt cùng 1 `RubricSpec`.

---

### Khối 5: Phỏng vấn Thực chiến, Đo Thời gian Chấm & Khóa Tính năng (`18/12 · 14:00 – 23:00`)
- [ ] **5.1 — Phỏng vấn & Đo Usability thực tế (`14:00 – 19:00`):**
  - Hoàn tất phỏng vấn **≥ 8 sinh viên/đội** (mục tiêu kiểm chứng: ≥ 5/8 xác nhận khó tự kiểm tra bản nháp theo rubric và sẵn sàng dùng Preflight riêng tư) + **≥ 3 BTC + ≥ 1 người nắm ngân sách sự kiện/agency** (mục tiêu: ≥ 2/3 đồng ý pilot bài ẩn danh, nắm rõ số giờ vận hành BTC đang tốn và khung ngân sách khả thi).
  - **Thí nghiệm đo thời gian thật (A/B nhẹ trên 3–5 bài mẫu):** Ghi lại số phút trung bình 1 giám khảo/BTC cần để tìm dẫn chứng + viết nhận xét **thủ công (mở PDF thường)** so với **dùng Hustly Rubric Loop** → dùng số đo thật đưa vào Founder Memo & Video!
- [ ] **5.2 — Ghi Preset Snapshot, Regression Test & KHÓA TÍNH NĂNG (`19:00 – 23:00`):**
  - Lưu bộ kết quả chạy thật của 5 bài mẫu HACK@HUSTLY làm `Preset-Only Snapshot` (chỉ bật khi API lỗi/hết quota và hiển thị badge `Demo Snapshot` rõ ràng).
  - Rà soát UX, trạng thái loading/error, giao diện sạch trên màn hình laptop 13–14 inch (chuẩn chiếu Demo Day). **Feature Freeze lúc 23:00 18/12 — không thêm tính năng mới sau mốc này!**

---

### Khối 6: Security & Cold-Eyed Audit, Memo 1 Trang A4, Video 3 Phút & Nộp Bài (`19/12 · 08:00 – 23:59`)
- [ ] **6.1 — Kiểm toán Bảo mật & Chạy thật trên Bản Deploy (`08:00 – 12:00`):**
  - Xác nhận toàn bộ **7 Điều kiện GO bắt buộc** (xem Mục 2 bên dưới).
  - Kiểm thử phá hoại trên URL Vercel thật: file PDF scan 0 chữ, file > 20 trang, file có Prompt Injection, tải lại trang, cắt mạng/giả lập quota đầy, kiểm tra DevTools bundle xem có lộ API key hay lỗi console không.
- [ ] **6.2 — Hoàn thiện `FounderMemo.pdf` (1 trang A4), `README.md` & `Video.mp4` (`13:00 – 17:00`):**
  - **`FounderMemo.pdf` (đúng 1 trang A4):**
    - Dòng đầu tiên: `Prototype: https://...` và `Repo: https://github.com/...`.
    - Trả lời đúng 5 câu hỏi khung trang 7 booklet, kèm **2 ảnh chụp lỗi live của `hustlyspace.com`** (vai SV + vai BTC), **số liệu phỏng vấn thực tế**, **số đo tiết kiệm thời gian chấm thật**, và **chi phí AI tính từ token thực đo**.
  - **`Video.mp4` (tối đa 3 phút — nhắm 2:45):**
    - `0:00–0:30`: Bối cảnh & số liệu sống của `hustlyspace.com` (`0/12` Open native, `0,02%` pool link ngoài, 12h chấm 73 đội HACK@HUSTLY).
    - `0:30–1:10`: Demo vai **Sinh viên** (nạp bản nháp lỗi → bắt lỗi trang + khoảng trống dẫn chứng + 3 câu hỏi xoáy BGK).
    - `1:10–2:15`: Demo vai **BGK** (Bảng Triage → bấm tiêu chí nhảy thẳng tới đúng trang PDF → BGK xác nhận trích dẫn liên quan → tự chấm điểm + gõ 2 ý → duyệt & in **Feedback Card** PDF).
    - `2:15–2:45`: Kết quả đo thời gian thật + phỏng vấn SV/BTC + chi phí token thực đo + lộ trình tích hợp 1–3 tháng vào Next.js của Hustly.
- [ ] **6.3 — Kiểm thử Chéo Máy Khác & Nộp Bài (`17:00 – 20:00`):**
  - Mở link Prototype & thư mục Google Drive `TÊNĐỘI_HACK@HUSTLY_2026` (chứa đúng 2 file `FounderMemo.pdf` và `Video.mp4`, bật quyền *"Bất kỳ ai có đường liên kết đều xem được"*) trên **một máy/tài khoản khác ở chế độ ẩn danh** để xác nhận mở mượt 100%.
  - Nộp link qua form trên `hustlyspace.com` trước `20:00 19/12`.
- [ ] **6.4 — Khung dự phòng sự cố (`20:00 – 23:59`):** Chỉ dùng xử lý lỗi phát sinh ngoài ý muốn.

---

## 2. Checklist 7 Điều kiện GO Bắt buộc Trước Khi Nộp (Kết quả Audit Thực chiến)

> *Lưu ý nguyên tắc trung thực:* Không cam kết `0 CRITICAL / 0 HIGH` trên giấy — chỉ coi là đạt khi **toàn bộ 7 điều kiện dưới đây được chạy kiểm chứng trực tiếp trên bản deploy Vercel thật**:

1. [ ] **Không có API fetch URL tùy ý phía server** (đã loại bỏ hoàn toàn bề mặt tấn công SSRF).
2. [ ] **Không có bất kỳ secret/API key nào** trong lịch sử GitHub hay client JS bundle (kiểm tra bằng build inspect).
3. [ ] **Không thể xuất/in Feedback Card khi chưa được BGK bấm `Approve`** (và API trả `400` nếu thiếu điểm hoặc thiếu ghi chú BGK).
4. [ ] **Không hiển thị quote `UNVERIFIED` như bằng chứng hợp lệ**; trang scan hiện rõ `MANUAL_REVIEW_REQUIRED`; tiêu chí không có trích dẫn hiện đúng câu `"Chưa tìm thấy dẫn chứng trong tài liệu — BGK cần tự kiểm tra"`.
5. [ ] **Demo Snapshot chỉ hoạt động khi khớp đúng hash của bộ Preset HACK@HUSTLY** và hiển thị badge công khai minh bạch; kho quota Redis/KV lỗi phải fail-closed (không đốt tiền AI).
6. [ ] **Có số liệu thực đo thời gian chấm** (thủ công vs. có Hustly Rubric Loop trên cùng bộ 5 bài mẫu) và **số liệu phỏng vấn thực tế** (SV + BTC + budget owner).
7. [ ] **Tính lại chi phí vận hành từ số token thực đo** (`usageMetadata` của Gemini API) thay cho mọi ước đoán lý thuyết ban đầu.

---

## PHẦN 2 — LỘ TRÌNH TÍCH HỢP THẬT VÀO `hustlyspace.com` (1–3 THÁNG + TẦM NHÌN 6 THÁNG)

| Giai đoạn | Hạng mục triển khai thật vào hệ thống Hustly | Chỉ số kiểm chứng (Go / No-Go Gate) |
|---|---|---|
| **Tháng 1**<br>*(Gắn vào Next.js hiện hữu)* | • Mở rộng AI đọc booklet sẵn có ở `/create-competition` thành bước xác nhận `RubricSpec`.<br>• Gắn nút **Private Preflight & Sparring** lên drawer/trang chi tiết của 100% cuộc thi Open (kể cả 83% cuộc thi link ngoài).<br>• Vá 2 điểm nghẽn nền tảng đã phát hiện khi audit: lỗi bộ lọc `CATEGORIES = 0` và luồng nộp bài `Rounds & submit` (`View submission`). | • ≥ 25% thí sinh xem cuộc thi Open dùng thử Preflight trước hạn nộp.<br>• Đo tỷ lệ sinh viên quay lại Hustly trong tuần làm bài trên các cuộc thi link ngoài. |
| **Tháng 2**<br>*(Pilot BTC & BGK với 3–5 CLB)* | • Triển khai phân quyền server-side RBAC, cách ly dữ liệu cấp sự kiện, xử lý OCR server-side cho PDF scan, tích hợp BYO-Drive có giới hạn quyền & lịch tự xóa dữ liệu sau cuộc thi.<br>• Pilot miễn phí với **3–5 CLB sinh viên lớn** (FTU, NEU, HUST, RMIT, UEH) để đo trực tiếp giờ vận hành tiết kiệm cho BTC và thu thập phản hồi từ BGK doanh nghiệp khách mời. | • Giảm rõ rệt giờ vận hành lọc bài & tổng hợp feedback của BTC (đối chiếu baseline).<br>• ≥ 80% đội thi (kể cả đội bị loại) mở xem Feedback Card.<br>• Ghi nhận ≥ 3 tín hiệu quan tâm trực tiếp từ BGK doanh nghiệp/agency. |
| **Tháng 3**<br>*(Kiểm chứng thương mại hóa B2B)* | • Đóng gói **Hustly Event Pro** cho sự kiện doanh nghiệp/agency (xử lý hàng loạt 200–1.000 bài, đa BGK, gắn nhận diện nhà tài trợ trên Feedback Card, báo cáo tổng hợp ẩn danh chuẩn Nghị định 13).<br>• Hợp đồng Zero-Data-Retention với nhà cung cấp LLM và SLA xóa dữ liệu sau sự kiện. | • Kiểm chứng mức giá sẵn sàng chi trả thực tế từ ngân sách vận hành/Employer Branding và chốt **1–3 sự kiện trả phí pilot đầu tiên**.<br>• Tăng tỷ lệ BTC dùng native (`hustly buddy`) từ 3,7% lên ≥ 15–20%. |
| **Tháng 4–6**<br>*(Mở rộng bền vững khi đã có dữ liệu thật)* | • Chỉ mở rộng sang **Hồ sơ bằng chứng opt-in** (ghi rõ vai trò từng thành viên để giải bài toán free-rider) và **Sponsor Talent Digest** sau khi đã có đủ lượng cuộc thi vận hành trọn vòng lặp trên Hustly. | • Hình thành vòng lặp tăng trưởng tự nhiên mà không vấp cold-start như tab `/projects` hiện tại. |

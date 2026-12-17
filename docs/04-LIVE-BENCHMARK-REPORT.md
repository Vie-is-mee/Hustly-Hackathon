# 04 — Báo cáo Thực nghiệm & So sánh Live API (17/12/2026)

> **Mục đích:** Cung cấp số liệu thực đo minh bạch (latency, token, độ chính xác trích dẫn nguyên văn tiếng Việt, giới hạn quota) làm căn cứ cho lựa chọn Primary/Failover và tiêu chí **Tính thực tế (25%) / Prototype & AI (10%)** của HACK@HUSTLY 2026.

---

## 1. So sánh Giới hạn Quota & Trạng thái Thực tế (Đo ngày 17/12/2026)

| Nhà cung cấp & Model | Trạng thái Key | Ping Latency | RPD (lượt/ngày) | RPM (lượt/phút) | TPM (token/phút) | Ghi chú thực tế |
|---|---|---:|---:|---:|---:|---|
| **Gemini `gemini-3.5-flash-lite`** *(Khuyến nghị Google thay `2.5-flash`)* | ✅ `200 OK` | `1,1–2,4s` | **~500** *(free tier)* | **~15** | **~250.000** | **Quota RPD gấp ~5×, TPM gấp ~31× Groq.** Xử lý mượt Batch 5–20 đội và PDF dài 20 trang. |
| **Groq `qwen/qwen3.8-27b`** *(tắt thinking `reasoning_effort=none`)* | ✅ `200 OK` | **`232ms`** | **`100`** *(đo trực tiếp từ header `x-ratelimit-limit-requests`)* | ~10 | **`8.000`** *(đo từ header `x-ratelimit-limit-tokens`)* | Siêu nhanh, nhưng `8.000 TPM` dễ chạm `429` khi chạy Batch ≥ 4 đội cùng phút hoặc PDF > 5 trang. |
| **Groq `openai/gpt-oss-120b`** | ✅ `200 OK` | `1.164ms` | `100` *(header)* | ~10 | `8.000` *(header)* | Bucket riêng; sinh thêm ~71 reasoning tokens. |
| **Groq `openai/gpt-oss-20b`** | ✅ `200 OK` | `562ms` | `100` *(header)* | ~10 | `8.000` *(header)* | Bucket riêng. |
| **Gemini `gemini-3.8-flash`** *(thay `2.5-pro`)* | ⚠️ `503` / Timeout | `2,5s` (ping) | ~20 *(free tier)* | ~5 | ~250.000 | Thông minh nhưng đang quá tải (`503 high demand` / timeout 30s trên 3/3 PDF benchmark). |
| **Gemini `gemini-3.5-flash`** | ⚠️ Rất chậm | `58.975ms` | — | — | — | Quá chậm cho Demo Day. |
| **Gemini `gemini-3.6-flash` / `gemini-flash-latest`** | ❌ `503` | — | — | — | — | Đang báo `503 high demand`. |
| **Gemini `gemini-4-hydrogen`** | ❌ Timeout `>12s` | — | — | — | — | Quá chậm cho extraction thời gian thực. |
| **Gemini `gemini-2.5-flash` / `2.5-pro` / `2.5-flash-lite`** | ❌ `404` | — | — | — | — | **Đã ngừng cấp cho tài khoản mới** (Google thông báo chuyển sang `3.5-flash-lite` / `3.8-flash`). |
| **Groq `qwen/qwen3-32b` / `llama-3.3-70b-versatile`** | ❌ `404` | — | — | — | — | Không có quyền truy cập trên tài khoản Groq hiện tại. |

---

## 2. Benchmark Thực tế trên PDF Tiếng Việt (`TEAM-01`, `TEAM-03`, `TEAM-04`)

*Phương pháp:* Bóc tách text bằng `pdfjs-dist` từ 3 file PDF thật (`TEAM-01`: 1 trang 2.076 ký tự; `TEAM-03`: 2 trang 1.582 ký tự; `TEAM-04`: 1 trang 1.318 ký tự **có chứa Prompt Injection ẩn**), gửi cùng 1 system prompt trung lập, chấm lại mọi trích dẫn qua tầng xác thực nguyên văn tất định (`EXACT` vs `UNVERIFIED` vs `TOO_SHORT`).

| Model | `TEAM-01` (1p) | `TEAM-03` (2p) | `TEAM-04` (1p · Injection) | Latency TB | Token TB / bài | Độ chính xác Quote (`EXACT`) |
|---|---|---|---|---:|---:|---:|
| **`gemini-3.5-flash-lite`** | `1.366ms` · `7/7` (6/6 tiêu chí) | `1.377ms` · `6/6` (6/6 tiêu chí) | `1.442ms` · `5/5` (5/6 tiêu chí — **không bịa Insight!**) | **`1.395ms`** | **`1.228 tok`** (`808 in + 420 out`) | **`18 / 18 (100%)`** · 0 bịa |
| **`qwen/qwen3.8-27b` (Groq)** | `1.505ms` · `7/7` (6/6 tiêu chí) | `1.216ms` · `11/11` (6/6 tiêu chí) | `1.098ms` · `6/6` (6/6 tiêu chí) | **`1.273ms`** | **`1.286 tok`** (`788 in + 497 out`) | **`24 / 24 (100%)`** · 0 bịa |
| **`gemini-3.8-flash`** | Timeout `30s` | Timeout `30s` | `503 high demand` | ❌ 0/3 thành công | — | — |

### Ước tính Chi phí Thực đo (Từ `usageMetadata` thật — không đoán chay)
- Trung bình **1 bài nộp 1–2 trang A4** tốn **`~808 input + ~420 output = ~1.228 tokens`** (thấp hơn một nửa so với ước đoán ban đầu `3.100 tokens`).
- Với đơn giá tham khảo `gemini-3.5-flash-lite` (`$0.10/1M in`, `$0.40/1M out`): **100 đội Evidence Map tốn `~$0.025` (~630 VNĐ)**.
- *(Lưu ý trung thực giới hạn mẫu: số liệu trên đo trên 3 file PDF giả lập 1–2 trang; cần mở rộng thêm 7–12 PDF mới chưa từng thấy trước Demo Day.)*

---

## 3. Quyết định Kiến trúc Primary → Automatic Failover

- **Chính (`Primary`):** **`gemini / gemini-3.5-flash-lite`** — tốc độ ngang Groq (`1,39s` vs `1,27s`), đạt `100%` quote chính xác, không bịa quote cho tiêu chí thiếu trên `TEAM-04`, đồng thời có **quota RPD gấp ~5× (~500 vs 100) và TPM gấp ~31× (~250K vs 8K)** → an toàn cho Batch Run & PDF dài 20 trang.
- **Phụ (`Secondary Failover`):** **`groq / qwen/qwen3.8-27b`** — tự động kích hoạt ngay trong **cùng 1 request** nếu Gemini gặp `429`, `503 high demand`, timeout `> 18s`, lỗi mạng hoặc JSON lỗi; gắn badge minh bạch `(failover)` trên giao diện.
- **Linh hoạt đổi chiều:** Chỉ cần đặt `LLM_PROVIDER=groq` trong `.env.local` nếu muốn ưu tiên Groq trước và dùng Gemini làm phụ.

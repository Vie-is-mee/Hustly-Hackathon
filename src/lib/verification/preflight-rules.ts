import {
  MAX_CHARS_PER_PDF,
  MAX_PAGES_PER_PDF,
  MIN_CHARS_PER_TEXT_PAGE,
  type PageContent,
  type PreflightCheckItem,
  type SubmissionRuleSet,
} from "@/lib/schemas";
import { normalizeForMatch } from "@/lib/verification/quote-verifier";

export function classifyPageExtraction(
  pageNumber: number,
  rawText: string
): PageContent {
  const normalized = rawText
    .normalize("NFC")
    .replace(/\r\n?/g, "\n")
    .replace(/\u00a0/g, " ")
    .replace(/\u00ad/g, "-")
    .trim();
  const charCount = normalized.length;
  return {
    pageNumber,
    text: normalized,
    charCount,
    extractionStatus:
      charCount < MIN_CHARS_PER_TEXT_PAGE
        ? "MANUAL_REVIEW_REQUIRED"
        : "TEXT_OK",
  };
}

export function runDeterministicPreflight(
  rules: SubmissionRuleSet,
  pages: PageContent[]
): PreflightCheckItem[] {
  const checks: PreflightCheckItem[] = [];
  const totalPages = pages.length;
  const totalChars = pages.reduce((acc, p) => acc + p.charCount, 0);

  // 1. Page limits (hard system cap + competition rule)
  if (totalPages > MAX_PAGES_PER_PDF) {
    checks.push({
      code: "PAGE_LIMIT",
      status: "fail",
      message: `Tài liệu có ${totalPages} trang, vượt giới hạn xử lý tối đa ${MAX_PAGES_PER_PDF} trang của hệ thống.`,
    });
  } else if (rules.maxPages && totalPages > rules.maxPages) {
    checks.push({
      code: "PAGE_LIMIT",
      status: "fail",
      message: `Vượt giới hạn thể lệ: ${totalPages}/${rules.maxPages} trang cho phép.`,
      detail: `Booklet yêu cầu tối đa ${rules.maxPages} trang.`,
    });
  } else {
    checks.push({
      code: "PAGE_LIMIT",
      status: "pass",
      message: rules.maxPages
        ? `Đạt giới hạn số trang (${totalPages}/${rules.maxPages} trang).`
        : `Số trang hợp lệ (${totalPages} trang).`,
    });
  }

  // 2. Character / payload bounds
  if (totalChars > MAX_CHARS_PER_PDF) {
    checks.push({
      code: "PAYLOAD_BOUNDS",
      status: "fail",
      message: `Tổng dung lượng văn bản (${totalChars.toLocaleString("vi-VN")} ký tự) vượt giới hạn ${MAX_CHARS_PER_PDF.toLocaleString("vi-VN")} ký tự.`,
    });
  } else {
    checks.push({
      code: "PAYLOAD_BOUNDS",
      status: "pass",
      message: `Dung lượng văn bản hợp lệ (${totalChars.toLocaleString("vi-VN")} ký tự).`,
    });
  }

  // 3. Text extractability (Scanned / image-only PDF honesty)
  const scannedPages = pages
    .filter((p) => p.extractionStatus === "MANUAL_REVIEW_REQUIRED")
    .map((p) => p.pageNumber);

  if (scannedPages.length === totalPages) {
    checks.push({
      code: "TEXT_EXTRACTABILITY",
      status: "fail",
      message: `Toàn bộ ${totalPages} trang là ảnh scan / ít hơn ${MIN_CHARS_PER_TEXT_PAGE} ký tự (MANUAL_REVIEW_REQUIRED).`,
      detail: "MVP chỉ phân tích text-based PDF; BGK cần tự xem trực tiếp tài liệu gốc.",
    });
  } else if (scannedPages.length > 0) {
    checks.push({
      code: "TEXT_EXTRACTABILITY",
      status: "warn",
      message: `Trang ${scannedPages.join(", ")} có ít ký tự / nghi trang scan (MANUAL_REVIEW_REQUIRED).`,
      detail: "Hệ thống không kết luận thiếu dẫn chứng ở các trang này — BGK cần tự xem trang gốc.",
    });
  } else {
    checks.push({
      code: "TEXT_EXTRACTABILITY",
      status: "pass",
      message: "Tất cả trang đều có lớp văn bản rõ ràng (TEXT_OK).",
    });
  }

  // 4. Required sections / keywords heuristic
  if (rules.requiredKeywordsOrSections.length > 0) {
    const fullNorm = normalizeForMatch(pages.map((p) => p.text).join("\n"));
    const missing = rules.requiredKeywordsOrSections.filter(
      (kw) => !fullNorm.includes(normalizeForMatch(kw))
    );
    if (missing.length === 0) {
      checks.push({
        code: "REQUIRED_SECTIONS",
        status: "pass",
        message: `Đã tìm thấy đủ ${rules.requiredKeywordsOrSections.length}/${rules.requiredKeywordsOrSections.length} mục gợi ý bắt buộc.`,
      });
    } else {
      checks.push({
        code: "REQUIRED_SECTIONS",
        status: "warn",
        message: `Chưa thấy từ khóa của ${missing.length}/${rules.requiredKeywordsOrSections.length} mục bắt buộc.`,
        detail: `Cần rà soát: ${missing.join(" · ")}`,
      });
    }
  }

  return checks;
}

/**
 * Pure client-side URL syntax check (ZERO server-side fetch / ZERO SSRF).
 */
export function validateUrlSyntaxClient(rawUrl: string): PreflightCheckItem {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return {
      code: "URL_SYNTAX_CLIENT",
      status: "warn",
      message: "Chưa nhập link Prototype / Drive để kiểm tra định dạng.",
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      code: "URL_SYNTAX_CLIENT",
      status: "fail",
      message: "Định dạng URL không hợp lệ (thiếu https:// hoặc sai cú pháp).",
    };
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return {
      code: "URL_SYNTAX_CLIENT",
      status: "fail",
      message: `Giao thức "${parsed.protocol}" không được phép. Chỉ chấp nhận https://.`,
    };
  }

  const host = parsed.hostname.toLowerCase();
  if (
    host === "localhost" ||
    host.startsWith("127.") ||
    host.startsWith("192.168.") ||
    host.startsWith("10.") ||
    host === "0.0.0.0"
  ) {
    return {
      code: "URL_SYNTAX_CLIENT",
      status: "warn",
      message: `Liên kết trỏ về địa chỉ cục bộ (${host}) — BGK sẽ không mở được!`,
      detail: "Hãy deploy lên URL công khai (Vercel, Render, Figma...) trước khi nộp.",
    };
  }

  if (host.includes("drive.google.com") || host.includes("docs.google.com")) {
    return {
      code: "URL_SYNTAX_CLIENT",
      status: "warn",
      message: "Liên kết Google Drive/Docs hợp lệ về cú pháp — cần tự kiểm tra quyền chia sẻ.",
      detail:
        'Bấm "Mở ở tab ẩn danh" để chắc chắn đã bật "Bất kỳ ai có đường liên kết đều xem được".',
    };
  }

  if (parsed.protocol === "http:") {
    return {
      code: "URL_SYNTAX_CLIENT",
      status: "warn",
      message: "URL dùng http:// chưa mã hóa — nên chuyển sang https://.",
    };
  }

  return {
    code: "URL_SYNTAX_CLIENT",
    status: "pass",
    message: `Cú pháp URL công khai hợp lệ (${host}).`,
    detail: "Bấm mở tab mới để tự xác nhận trang hoạt động bình thường.",
  };
}

import { describe, it, expect } from "vitest";
import {
  runDeterministicPreflight,
  validateUrlSyntaxClient,
  classifyPageExtraction,
} from "@/lib/verification/preflight-rules";
import { MAX_PAGES_PER_PDF, MAX_CHARS_PER_PDF, type SubmissionRuleSet } from "@/lib/schemas";

const rules: SubmissionRuleSet = {
  maxPages: 1,
  requiredKeywordsOrSections: ["Bạn thấy gì", "Ai đang gặp vấn đề", "Bạn đề xuất gì"],
  requirePrototypeUrl: true,
};

describe("preflight-rules", () => {
  it("flags pages with < 50 chars as MANUAL_REVIEW_REQUIRED", () => {
    const page = classifyPageExtraction(1, "  Scan only  ");
    expect(page.extractionStatus).toBe("MANUAL_REVIEW_REQUIRED");
  });

  it("fails PAGE_LIMIT when exceeding competition maxPages or hard MAX_PAGES_PER_PDF", () => {
    const p1 = classifyPageExtraction(1, "Bạn thấy gì? Ai đang gặp vấn đề? Bạn đề xuất gì? ".repeat(4));
    const p2 = classifyPageExtraction(2, "Nội dung trang thứ hai vượt quá giới hạn 1 trang A4 của cuộc thi này.");
    const checks = runDeterministicPreflight(rules, [p1, p2]);
    const pageCheck = checks.find((c) => c.code === "PAGE_LIMIT");
    expect(pageCheck?.status).toBe("fail");

    const tooManyPages = Array.from({ length: MAX_PAGES_PER_PDF + 1 }, (_, i) =>
      classifyPageExtraction(i + 1, "Nội dung hợp lệ đủ 60 ký tự cho trang mẫu số " + (i + 1) + " trong bài kiểm thử.")
    );
    const hardChecks = runDeterministicPreflight({ ...rules, maxPages: undefined }, tooManyPages);
    expect(hardChecks.find((c) => c.code === "PAGE_LIMIT")?.status).toBe("fail");
  });

  it("fails PAYLOAD_BOUNDS when total chars exceed MAX_CHARS_PER_PDF", () => {
    const giant = classifyPageExtraction(1, "a".repeat(MAX_CHARS_PER_PDF + 10));
    const checks = runDeterministicPreflight(rules, [giant]);
    expect(checks.find((c) => c.code === "PAYLOAD_BOUNDS")?.status).toBe("fail");
  });

  it("validates URL syntax purely on client (zero SSRF) and warns on localhost/Drive", () => {
    expect(validateUrlSyntaxClient("https://hustly-demo.vercel.app").status).toBe("pass");
    expect(validateUrlSyntaxClient("javascript:alert(1)").status).toBe("fail");
    expect(validateUrlSyntaxClient("http://127.0.0.1:3000").status).toBe("warn");
    const drive = validateUrlSyntaxClient("https://drive.google.com/drive/folders/12345");
    expect(drive.status).toBe("warn");
    expect(drive.detail).toContain("ẩn danh");
  });
});

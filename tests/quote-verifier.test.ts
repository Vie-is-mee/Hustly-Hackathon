import { describe, it, expect } from "vitest";
import { verifyQuoteInPages, normalizeForMatch } from "@/lib/verification/quote-verifier";
import type { PageContent } from "@/lib/schemas";

const mockPages: PageContent[] = [
  {
    pageNumber: 1,
    text: "FOUNDER\u00a0MEMO — TEAM\u00ad01\nKhảo sát nhanh 10 sinh viên cho thấy 7/10 bạn từng bỏ nộp bài vòng 1.\nKết nối sinh viên với cơ hội thực chiến là tương lai của hustlyspace.",
    charCount: 165,
    extractionStatus: "TEXT_OK",
  },
  {
    pageNumber: 2,
    text: "Kết nối sinh viên với cơ hội thực chiến là tương lai của hustlyspace.\nChi phí AI đo thực tế từ usageMetadata đạt mức rất thấp.",
    charCount: 128,
    extractionStatus: "TEXT_OK",
  },
  {
    pageNumber: 3,
    text: "Ảnh scan",
    charCount: 8,
    extractionStatus: "MANUAL_REVIEW_REQUIRED",
  },
];

describe("quote-verifier (Invariant #4)", () => {
  it("normalizes Vietnamese NFC/NFD, NBSP, soft hyphen and quotes cleanly", () => {
    const nfd = "Khảo sát".normalize("NFD");
    const nfc = "Khảo\u00a0sát".normalize("NFC");
    expect(normalizeForMatch(nfd)).toBe(normalizeForMatch(nfc));
    expect(normalizeForMatch("TEAM\u00ad01")).toBe("team-01");
  });

  it("returns EXACT when quote exists on claimed page (even with NFD/whitespace diff)", () => {
    const res = verifyQuoteInPages(
      "Khảo sát nhanh 10 sinh viên cho thấy 7/10 bạn từng bỏ nộp bài vòng 1.".normalize("NFD"),
      1,
      mockPages
    );
    expect(res.verification).toBe("EXACT");
    expect(res.pageNumber).toBe(1);
    expect(res.pageCorrected).toBe(false);
  });

  it("auto-corrects pageNumber ONLY when quote appears uniquely on another page", () => {
    const res = verifyQuoteInPages(
      "Chi phí AI đo thực tế từ usageMetadata đạt mức rất thấp.",
      1, // LLM claimed wrong page 1, actual unique page is 2
      mockPages
    );
    expect(res.verification).toBe("EXACT");
    expect(res.pageNumber).toBe(2);
    expect(res.pageCorrected).toBe(true);
  });

  it("returns AMBIGUOUS and does NOT silently guess page when quote appears on >= 2 pages", () => {
    const res = verifyQuoteInPages(
      "Kết nối sinh viên với cơ hội thực chiến là tương lai của hustlyspace.",
      99, // invalid claimed page + quote appears on both page 1 and page 2
      mockPages
    );
    expect(res.verification).toBe("AMBIGUOUS");
    expect(res.matchedPages).toEqual([1, 2]);
    expect(res.pageCorrected).toBe(false);
  });

  it("returns UNVERIFIED for hallucinated quotes and rejects empty/whitespace quotes", () => {
    const fake = verifyQuoteInPages("Chúng tôi đã đạt 50.000 người dùng trả phí.", 1, mockPages);
    expect(fake.verification).toBe("UNVERIFIED");

    const empty = verifyQuoteInPages("    \n\t  ", 1, mockPages);
    expect(empty.verification).toBe("UNVERIFIED");
  });
});

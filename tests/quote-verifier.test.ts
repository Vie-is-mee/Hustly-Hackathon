import { describe, it, expect } from "vitest";
import {
  verifyQuoteInPages,
  normalizeForMatch,
  classifyClaimType,
} from "@/lib/verification/quote-verifier";
import type { PageContent } from "@/lib/schemas";

const mockPages: PageContent[] = [
  {
    pageNumber: 1,
    text: "FOUNDER\u00a0MEMO — TEAM\u00ad01\nHệ thống gắn vào hustlyspace và ship được trong 1–3 tháng với chi phí thấp.\nKhảo sát nhanh 10 sinh viên cho thấy 7/10 bạn từng bỏ nộp bài vòng 1.\nKết nối sinh viên với cơ hội thực chiến là tương lai của hustlyspace.",
    charCount: 245,
    extractionStatus: "TEXT_OK",
  },
  {
    pageNumber: 2,
    text: "Kết nối sinh viên với cơ hội thực chiến là tương lai của hustlyspace.\nChi phí AI đo thực tế từ usageMetadata đạt mức rất thấp cho mỗi đội.",
    charCount: 140,
    extractionStatus: "TEXT_OK",
  },
  {
    pageNumber: 3,
    text: "Ảnh scan",
    charCount: 8,
    extractionStatus: "MANUAL_REVIEW_REQUIRED",
  },
];

describe("quote-verifier v2.1 (P0 Evidence Integrity)", () => {
  it("normalizes Vietnamese NFC/NFD, NBSP, soft hyphen and quotes cleanly", () => {
    const nfd = "Khảo sát".normalize("NFD");
    const nfc = "Khảo\u00a0sát".normalize("NFC");
    expect(normalizeForMatch(nfd)).toBe(normalizeForMatch(nfc));
    expect(normalizeForMatch("TEAM\u00ad01")).toBe("team-01");
  });

  it("STRICTLY REJECTS numeric mutation ('1-3 tháng' vs '13 tháng') while allowing en-dash/hyphen equivalence", () => {
    const valid = verifyQuoteInPages(
      "Hệ thống gắn vào hustlyspace và ship được trong 1-3 tháng với chi phí thấp.",
      1,
      mockPages
    );
    expect(valid.verification).toBe("EXACT");

    const mutated = verifyQuoteInPages(
      "Hệ thống gắn vào hustlyspace và ship được trong 13 tháng với chi phí thấp.",
      1,
      mockPages
    );
    expect(mutated.verification).toBe("UNVERIFIED");
  });

  it("rejects empty, whitespace, or trivially short quotes (<4 words or <18 chars)", () => {
    expect(verifyQuoteInPages("    \n\t  ", 1, mockPages).verification).toBe("UNVERIFIED");
    expect(verifyQuoteInPages("hustlyspace", 1, mockPages).verification).toBe("UNVERIFIED");
    expect(verifyQuoteInPages("Khảo sát nhanh", 1, mockPages).verification).toBe("UNVERIFIED");
  });

  it("auto-corrects pageNumber ONLY when quote appears uniquely on another page", () => {
    const res = verifyQuoteInPages(
      "Chi phí AI đo thực tế từ usageMetadata đạt mức rất thấp cho mỗi đội.",
      1,
      mockPages
    );
    expect(res.verification).toBe("EXACT");
    expect(res.pageNumber).toBe(2);
    expect(res.pageCorrected).toBe(true);
    expect(res.duplicatePages).toBe(false);
  });

  it("flags duplicatePages=true even when claimed page matched, and AMBIGUOUS when claimed page missed", () => {
    const hit = verifyQuoteInPages(
      "Kết nối sinh viên với cơ hội thực chiến là tương lai của hustlyspace.",
      1,
      mockPages
    );
    expect(hit.verification).toBe("EXACT");
    expect(hit.duplicatePages).toBe(true);
    expect(hit.matchedPages).toEqual([1, 2]);

    const miss = verifyQuoteInPages(
      "Kết nối sinh viên với cơ hội thực chiến là tương lai của hustlyspace.",
      99,
      mockPages
    );
    expect(miss.verification).toBe("AMBIGUOUS");
    expect(miss.duplicatePages).toBe(true);
    expect(miss.matchedPages).toEqual([1, 2]);
    expect(miss.pageCorrected).toBe(false);
  });

  it("distinguishes GOAL_OR_PLAN from FACTUAL_CLAIM neutrally", () => {
    expect(
      classifyClaimType("Mục tiêu đạt 1.000 người dùng hoạt động sau 6 tháng ra mắt.")
    ).toBe("GOAL_OR_PLAN");
    expect(
      classifyClaimType("Dự kiến cần 4-6 tháng để xây dựng kho bài tập.")
    ).toBe("GOAL_OR_PLAN");
    expect(
      classifyClaimType("Khảo sát nhanh 10 sinh viên cho thấy 7/10 bạn từng bỏ nộp bài.")
    ).toBe("FACTUAL_CLAIM");
  });
});

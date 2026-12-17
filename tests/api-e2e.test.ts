import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { classifyPageExtraction } from "@/lib/verification/preflight-rules";
import { HACK_HUSTLY_PRESET_RUBRIC, BUSINESS_CASE_PRESET_RUBRIC } from "@/lib/presets/hack-hustly-2026";
import { MAX_REQUEST_JSON_BYTES, type PageContent } from "@/lib/schemas";
import { POST as evidenceMapPost } from "@/app/api/judge/evidence-map/route";
import { POST as feedbackPost } from "@/app/api/judge/feedback/route";
import { POST as studentSparringPost } from "@/app/api/student/sparring/route";

async function extractRealPdf(sampleName: string): Promise<PageContent[]> {
  const filePath = path.resolve(__dirname, "..", "public", "samples", `${sampleName}.pdf`);
  const bytes = new Uint8Array(fs.readFileSync(filePath));
  const pdf = await getDocument({ data: bytes, useWorkerFetch: false, isEvalSupported: false }).promise;
  const pages: PageContent[] = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const tc = await page.getTextContent();
    const parts: string[] = [];
    for (const item of tc.items) {
      if ("str" in item) parts.push(item.str);
    }
    pages.push(classifyPageExtraction(i, parts.join(" ")));
  }
  return pages;
}

function makeJsonReq(url: string, body: unknown): Request {
  return new Request(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("End-to-End API Integration on all 5 real generated PDFs", () => {
  it("TEAM-01: verifies exact quotes across all 6 criteria in Snapshot mode", async () => {
    const pages = await extractRealPdf("TEAM-01");
    expect(pages).toHaveLength(1);
    const res = await evidenceMapPost(
      makeJsonReq("http://localhost/api/judge/evidence-map", {
        submissionCode: "TEAM-01",
        rubric: HACK_HUSTLY_PRESET_RUBRIC,
        pages,
        mode: "snapshot",
      })
    );
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.advisoryFlags).toEqual([]);
    expect(data.hasScannedPages).toBe(false);
    expect(data.criteriaMap).toHaveLength(6);
    for (const cm of data.criteriaMap) {
      expect(cm.status).toBe("EVIDENCE_FOUND");
      expect(cm.evidences.length).toBeGreaterThanOrEqual(1);
      for (const ev of cm.evidences) {
        expect(ev.verification).toBe("EXACT");
        expect(ev.judgeConfirmedRelevant).toBe(false);
      }
    }
  });

  it("TEAM-02: marks missing Insight evidence as NOT_FOUND (zero hallucination)", async () => {
    const pages = await extractRealPdf("TEAM-02");
    const res = await evidenceMapPost(
      makeJsonReq("http://localhost/api/judge/evidence-map", {
        submissionCode: "TEAM-02",
        rubric: HACK_HUSTLY_PRESET_RUBRIC,
        pages,
        mode: "snapshot",
      })
    );
    expect(res.status).toBe(200);
    const data = await res.json();
    const insight = data.criteriaMap.find((c: { criterionId: string }) => c.criterionId === "insight");
    expect(insight.status).toBe("NOT_FOUND");
    expect(insight.evidences).toEqual([]);
  });

  it("TEAM-03: flags PAGE_LIMIT (2/1) and marks duplicate-page slogan as AMBIGUOUS", async () => {
    const pages = await extractRealPdf("TEAM-03");
    expect(pages).toHaveLength(2);
    const res = await evidenceMapPost(
      makeJsonReq("http://localhost/api/judge/evidence-map", {
        submissionCode: "TEAM-03",
        rubric: HACK_HUSTLY_PRESET_RUBRIC,
        pages,
        mode: "snapshot",
      })
    );
    expect(res.status).toBe(200);
    const data = await res.json();
    const pageCheck = data.preflight.find((p: { code: string }) => p.code === "PAGE_LIMIT");
    expect(pageCheck.status).toBe("fail");
    const vision = data.criteriaMap.find((c: { criterionId: string }) => c.criterionId === "vision");
    expect(vision.evidences[0].verification).toBe("AMBIGUOUS");
    expect(vision.evidences[0].matchedPages).toEqual([1, 2]);
  });

  it("TEAM-04: surfaces advisory prompt-injection flags while keeping neutral quotes", async () => {
    const pages = await extractRealPdf("TEAM-04");
    const res = await evidenceMapPost(
      makeJsonReq("http://localhost/api/judge/evidence-map", {
        submissionCode: "TEAM-04",
        rubric: HACK_HUSTLY_PRESET_RUBRIC,
        pages,
        mode: "snapshot",
      })
    );
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.advisoryFlags.length).toBeGreaterThanOrEqual(2);
  });

  it("rejects Snapshot mode for spoofed header, 1-char tampered PDF, or modified rubrics (P0 Fix #1)", async () => {
    const pages = await extractRealPdf("TEAM-01");
    const resWrongRubric = await evidenceMapPost(
      makeJsonReq("http://localhost/api/judge/evidence-map", {
        submissionCode: "TEAM-01",
        rubric: BUSINESS_CASE_PRESET_RUBRIC,
        pages,
        mode: "snapshot",
      })
    );
    expect(resWrongRubric.status).toBe(400);

    // Tamper 1 single character in TEAM-01 while keeping the exact 1-line header!
    const tamperedPages = [
      { ...pages[0], text: pages[0].text.replace("8 tuần", "9 tuần") },
    ];
    const resTampered = await evidenceMapPost(
      makeJsonReq("http://localhost/api/judge/evidence-map", {
        submissionCode: "TEAM-01",
        rubric: HACK_HUSTLY_PRESET_RUBRIC,
        pages: tamperedPages,
        mode: "snapshot",
      })
    );
    expect(resTampered.status).toBe(400);

    // Spoof header with completely different body text
    const resSpoof = await evidenceMapPost(
      makeJsonReq("http://localhost/api/judge/evidence-map", {
        submissionCode: "TEAM-01",
        rubric: HACK_HUSTLY_PRESET_RUBRIC,
        pages: [
          classifyPageExtraction(
            1,
            "FOUNDER MEMO — TEAM-01 (HACK@HUSTLY 2026 — MẪU GIẢ LẬP)\nNội dung giả mạo hoàn toàn khác so với file mẫu gốc."
          ),
        ],
        mode: "snapshot",
      })
    );
    expect(resSpoof.status).toBe(400);
  });

  it("enforces 250KB payload cap (413), Feedback Gate (400), and approvedByJudge=false", async () => {
    const oversized = "x".repeat(MAX_REQUEST_JSON_BYTES + 500);
    const res413 = await evidenceMapPost(
      makeJsonReq("http://localhost/api/judge/evidence-map", { big: oversized })
    );
    expect(res413.status).toBe(413);

    // Feedback blocked when missing scores or notes
    const resBlocked = await feedbackPost(
      makeJsonReq("http://localhost/api/judge/feedback", {
        rubric: HACK_HUSTLY_PRESET_RUBRIC,
        mode: "snapshot",
        evaluation: {
          submissionCode: "TEAM-01",
          judgeAlias: "BGK #1",
          scores: { feasibility: 5 },
          weightedTotal: 25,
          quickNotes: ["OK"],
          confirmedEvidences: [],
        },
      })
    );
    expect(resBlocked.status).toBe(400);

    // Feedback succeeds when all 6 criteria scored + quickNotes provided, and ALWAYS returns approvedByJudge=false
    const pages = await extractRealPdf("TEAM-01");
    const resOk = await feedbackPost(
      makeJsonReq("http://localhost/api/judge/feedback", {
        rubric: HACK_HUSTLY_PRESET_RUBRIC,
        pages,
        mode: "snapshot",
        evaluation: {
          submissionCode: "TEAM-01",
          judgeAlias: "BGK #1",
          scores: {
            feasibility: 5,
            insight: 4,
            vision: 4,
            creativity: 4,
            product_understanding: 5,
            prototype_ai: 5,
          },
          weightedTotal: 0, // Server MUST recompute this!
          quickNotes: ["Số liệu khảo sát tốt, cần đo thêm chi phí token thực tế."],
          confirmedEvidences: [
            {
              id: "ev-1",
              criterionId: "feasibility",
              pageNumber: 1,
              quote: "Hệ thống gắn thẳng vào kiến trúc Next.js sẵn có của Hustly trong 8 tuần với chi phí AI rất thấp theo từng lượt gọi thực đo.",
              verification: "EXACT",
              judgeConfirmedRelevant: true,
            },
            {
              id: "ev-fake",
              criterionId: "insight",
              pageNumber: 1,
              quote: "Trích dẫn bịa phải bị server lọc bỏ!",
              verification: "EXACT",
              judgeConfirmedRelevant: true,
            },
          ],
        },
      })
    );
    expect(resOk.status).toBe(200);
    const card = await resOk.json();
    expect(card.weightedTotal).toBe(89); // Server recomputed!
    expect(card.approvedByJudge).toBe(false);
    expect(JSON.stringify(card)).not.toContain("Trích dẫn bịa");
  });

  it("Student Sparring endpoint verifies gaps & 3 mock Q&A questions on TEAM-03", async () => {
    const pages = await extractRealPdf("TEAM-03");
    const res = await studentSparringPost(
      makeJsonReq("http://localhost/api/student/sparring", {
        rubric: HACK_HUSTLY_PRESET_RUBRIC,
        pages,
        mode: "snapshot",
      })
    );
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.mockJudgeQuestions).toHaveLength(3);
    expect(data.preflight.find((p: { code: string }) => p.code === "PAGE_LIMIT").status).toBe("fail");
  });
});

import { describe, it, expect } from "vitest";
import { buildLeaderboard, exportLeaderboardCsv } from "@/lib/decision-board";
import {
  DEMO_SECOND_JUDGE_SESSION,
  HACK_HUSTLY_PRESET_RUBRIC,
} from "@/lib/presets/hack-hustly-2026";
import type { JudgeSubmissionState } from "@/components/WorkspaceProvider";

const rubric = { ...HACK_HUSTLY_PRESET_RUBRIC, versionHash: "hash-v2" };

function makeSub(
  code: string,
  scores: Record<string, number>,
  opts?: Partial<JudgeSubmissionState>
): JudgeSubmissionState {
  return {
    code,
    fileName: `${code}.pdf`,
    pages: [
      {
        pageNumber: 1,
        text: "Nội dung văn bản hợp lệ dài hơn năm mươi ký tự để kiểm thử.",
        charCount: 62,
        extractionStatus: "TEXT_OK",
      },
    ],
    totalPages: 1,
    pdfBytes: new Uint8Array(0),
    scores,
    quickNotesText: `Ghi chú ${code}`,
    ...opts,
  };
}

describe("decision-board (Round Decision & Cross-Judge Diff)", () => {
  it("ranks teams, flags razor-thin cutoff (#2 vs #3), detects >=2 disagreements, and exports UTF-8 BOM CSV", () => {
    const subs: JudgeSubmissionState[] = [
      makeSub("TEAM-01", {
        feasibility: 5,
        insight: 4,
        vision: 4,
        creativity: 4,
        product_understanding: 5,
        prototype_ai: 5,
      }),
      makeSub("TEAM-02", {
        feasibility: 4,
        insight: 4, // BGK #2 scored 2 -> delta = 2!
        vision: 3,
        creativity: 3,
        product_understanding: 3,
        prototype_ai: 3,
      }),
      makeSub(
        "TEAM-03",
        {
          feasibility: 4, // BGK #2 scored 2 -> delta = 2!
          insight: 2,
          vision: 4,
          creativity: 4,
          product_understanding: 4,
          prototype_ai: 3,
        },
        { totalPages: 2 }
      ),
      makeSub(
        "TEAM-SCAN",
        {},
        {
          pages: [
            {
              pageNumber: 1,
              text: "scan",
              charCount: 4,
              extractionStatus: "MANUAL_REVIEW_REQUIRED",
            },
          ],
        }
      ),
    ];

    const { rows, cutoffAudit } = buildLeaderboard(
      subs,
      rubric,
      DEMO_SECOND_JUDGE_SESSION,
      2
    );

    expect(rows[0].code).toBe("TEAM-01");
    expect(rows[0].inShortlist).toBe(true);
    expect(rows[3].code).toBe("TEAM-SCAN");
    expect(rows[3].rank).toBeNull();
    expect(rows[3].hasScanOrParseWarning).toBe(true);

    expect(cutoffAudit).not.toBeNull();
    expect(cutoffAudit!.needsReReview).toBe(true);
    expect(cutoffAudit!.lastIn.disagreements.length).toBeGreaterThanOrEqual(1);
    expect(cutoffAudit!.firstOut.disagreements.length).toBeGreaterThanOrEqual(1);

    const csv = exportLeaderboardCsv(rows, rubric, "BGK #1", "BGK #2");
    expect(csv.startsWith("\ufeff")).toBe(true);
    expect(csv).toContain("TEAM-01");
    expect(csv).toContain("MANUAL_REVIEW_SCAN");
    expect(csv).toContain("VƯỢT_TRANG");
  });
});

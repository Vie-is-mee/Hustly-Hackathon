import type {
  EvidenceItem,
  ExportedJudgeSession,
  RubricSpec,
} from "@/lib/schemas";
import { computeWeightedTotal } from "@/lib/verification/feedback-gate";
import type { JudgeSubmissionState } from "@/components/WorkspaceProvider";

export interface CriterionDisagreement {
  criterionId: string;
  criterionName: string;
  weight: number;
  score1: number;
  score2: number;
  delta: number;
}

export interface LeaderboardRow {
  rank: number | null;
  isTied?: boolean;
  code: string;
  fileName: string;
  judge1Score: number | null;
  judge1Complete: boolean;
  judge2Score: number | null;
  judge2Complete: boolean;
  finalScore: number | null;
  disagreements: CriterionDisagreement[];
  maxDisagreementDelta: number;
  hasScanOrParseWarning: boolean;
  hasPageLimitFail: boolean;
  isStaleRubric: boolean;
  hasAdvisoryFlags: boolean;
  confirmedQuotesCount: number;
  confirmedQuotes: EvidenceItem[];
  feedbackApproved: boolean;
  reviewDurationSec: number | null;
  judge1Notes: string;
  judge2Notes: string;
  judge1Scores: Record<string, number>;
  judge2Scores: Record<string, number>;
  inShortlist: boolean;
}

export interface CutoffAuditReport {
  cutoffN: number;
  lastIn: LeaderboardRow;
  firstOut: LeaderboardRow;
  margin: number;
  isTie: boolean;
  isRazorThin: boolean; // margin <= 3.0
  needsReReview: boolean;
  reasons: string[];
  criterionDeltas: Array<{
    criterionId: string;
    criterionName: string;
    weight: number;
    lastInAvg: number | null;
    firstOutAvg: number | null;
    diff: number | null;
  }>;
}

function isFullyScored(
  rubric: RubricSpec,
  scores: Record<string, number> | undefined
): boolean {
  if (!scores) return false;
  return rubric.criteria.every(
    (c) =>
      typeof scores[c.id] === "number" &&
      !Number.isNaN(scores[c.id]) &&
      scores[c.id] >= 1 &&
      scores[c.id] <= 5
  );
}

export function buildLeaderboard(
  submissions: JudgeSubmissionState[],
  rubric: RubricSpec,
  secondJudge: ExportedJudgeSession | null,
  cutoffN: number
): { rows: LeaderboardRow[]; cutoffAudit: CutoffAuditReport | null } {
  const j2Map = new Map(
    (secondJudge?.evaluations ?? []).map((ev) => [ev.code, ev])
  );

  const rawRows: LeaderboardRow[] = submissions.map((sub) => {
    const j1Complete = isFullyScored(rubric, sub.scores);
    const j1Score = j1Complete
      ? computeWeightedTotal(rubric.criteria, sub.scores)
      : null;

    const j2Eval = j2Map.get(sub.code);
    const j2Scores = j2Eval?.scores ?? {};
    const j2Complete = isFullyScored(rubric, j2Scores);
    const j2Score = j2Complete
      ? computeWeightedTotal(rubric.criteria, j2Scores)
      : null;

    let finalScore: number | null = null;
    if (j1Score !== null && j2Score !== null) {
      finalScore = Math.round(((j1Score + j2Score) / 2) * 10) / 10;
    } else if (j1Score !== null) {
      finalScore = j1Score;
    } else if (j2Score !== null) {
      finalScore = j2Score;
    }

    const disagreements: CriterionDisagreement[] = [];
    for (const c of rubric.criteria) {
      const s1 = sub.scores[c.id];
      const s2 = j2Scores[c.id];
      if (typeof s1 === "number" && typeof s2 === "number") {
        const delta = Math.abs(s1 - s2);
        if (delta >= 2) {
          disagreements.push({
            criterionId: c.id,
            criterionName: c.name,
            weight: c.weight,
            score1: s1,
            score2: s2,
            delta,
          });
        }
      }
    }

    const confirmedQuotes = (sub.evidenceMap?.criteriaMap ?? [])
      .flatMap((cm) => cm.evidences)
      .filter(
        (ev) =>
          ev.verification === "EXACT" &&
          ev.judgeDecision !== "REJECTED" &&
          ev.judgeConfirmedRelevant
      );

    const hasScanOrParseWarning = sub.pages.some(
      (p) => p.extractionStatus === "MANUAL_REVIEW_REQUIRED"
    );
    const hasPageLimitFail = Boolean(
      rubric.rules.maxPages && sub.totalPages > rubric.rules.maxPages
    );
    const isStaleRubric = Boolean(
      sub.evidenceMap &&
        rubric.versionHash &&
        sub.evidenceMap.rubricVersionHash !== rubric.versionHash
    );
    const hasAdvisoryFlags = (sub.evidenceMap?.advisoryFlags.length ?? 0) > 0;

    return {
      rank: null,
      code: sub.code,
      fileName: sub.fileName,
      judge1Score: j1Score,
      judge1Complete: j1Complete,
      judge2Score: j2Score,
      judge2Complete: j2Complete,
      finalScore,
      disagreements,
      maxDisagreementDelta: disagreements.reduce((m, d) => Math.max(m, d.delta), 0),
      hasScanOrParseWarning,
      hasPageLimitFail,
      isStaleRubric,
      hasAdvisoryFlags,
      confirmedQuotesCount: confirmedQuotes.length,
      confirmedQuotes,
      feedbackApproved: Boolean(sub.feedbackCard?.approvedByJudge),
      reviewDurationSec: sub.reviewCompletedMs
        ? Math.max(1, Math.round(sub.reviewCompletedMs / 1000))
        : null,
      judge1Notes: sub.quickNotesText,
      judge2Notes: j2Eval?.quickNotes ?? "",
      judge1Scores: sub.scores,
      judge2Scores: j2Scores,
      inShortlist: false,
    };
  });

  // Sort scored teams descending, unscored teams at bottom by code
  rawRows.sort((a, b) => {
    if (a.finalScore === null && b.finalScore === null) {
      return a.code.localeCompare(b.code);
    }
    if (a.finalScore === null) return 1;
    if (b.finalScore === null) return -1;
    if (b.finalScore !== a.finalScore) return b.finalScore - a.finalScore;
    return b.confirmedQuotesCount - a.confirmedQuotesCount || a.code.localeCompare(b.code);
  });

  const rows = rawRows.map((r, idx) => {
    if (r.finalScore === null) return r;
    const prev = idx > 0 ? rawRows[idx - 1] : null;
    const next = idx < rawRows.length - 1 ? rawRows[idx + 1] : null;
    const sameAsPrev =
      prev !== null &&
      prev.finalScore !== null &&
      Math.abs(prev.finalScore - r.finalScore) < 0.01;
    const sameAsNext =
      next !== null &&
      next.finalScore !== null &&
      Math.abs(next.finalScore - r.finalScore) < 0.01;
    const position = idx + 1;
    return {
      ...r,
      rank: position,
      isTied: sameAsPrev || sameAsNext,
      inShortlist: position <= cutoffN,
    };
  });
  // Assign standard competition rank (1, 2, 2, 4) for tied final scores
  for (let i = 1; i < rows.length; i++) {
    const cur = rows[i];
    const prev = rows[i - 1];
    if (
      cur.finalScore !== null &&
      prev.finalScore !== null &&
      Math.abs(cur.finalScore - prev.finalScore) < 0.01
    ) {
      cur.rank = prev.rank;
    }
  }

  const scoredRows = rows.filter((r) => r.finalScore !== null);
  let cutoffAudit: CutoffAuditReport | null = null;
  if (cutoffN >= 1 && scoredRows.length > cutoffN) {
    const lastIn = scoredRows[cutoffN - 1];
    const firstOut = scoredRows[cutoffN];
    const margin =
      Math.round(((lastIn.finalScore ?? 0) - (firstOut.finalScore ?? 0)) * 10) / 10;
    const isTie = Math.abs(margin) < 0.01;
    const isRazorThin = margin <= 3.0;
    const reasons: string[] = [];

    if (isTie) {
      reasons.push(
        `Đồng điểm tuyệt đối (${lastIn.finalScore}/100) tại ranh giới Top ${cutoffN}! Cần BGK hội ý quyết định tie-break.`
      );
    } else if (isRazorThin) {
      reasons.push(
        `Chênh lệch rất sát nút (${margin} điểm) giữa #${cutoffN} (${lastIn.code}) và #${cutoffN + 1} (${firstOut.code}).`
      );
    }
    if (lastIn.disagreements.length > 0 || firstOut.disagreements.length > 0) {
      reasons.push(
        `Có bất đồng lớn (lệch ≥ 2 điểm/5) giữa 2 BGK ngay tại nhóm ranh giới rớt/đậu.`
      );
    }
    if (lastIn.isStaleRubric || firstOut.isStaleRubric) {
      reasons.push(`Ít nhất 1 đội ranh giới đang dùng Evidence Map của Rubric cũ.`);
    }
    if (lastIn.hasScanOrParseWarning || firstOut.hasScanOrParseWarning) {
      reasons.push(
        `Có đội chứa trang scan/ít ký tự — cần kiểm tra thủ công trang gốc trước khi loại.`
      );
    }
    if (lastIn.hasPageLimitFail || firstOut.hasPageLimitFail) {
      reasons.push(
        `Có đội ranh giới vượt giới hạn số trang theo thể lệ — BTC cần thống nhất quy tắc xử lý.`
      );
    }
    if (lastIn.hasAdvisoryFlags || firstOut.hasAdvisoryFlags) {
      reasons.push(
        `Có đội ranh giới xuất hiện cụm từ nghi chỉ thị lạ — cần đối chiếu trực tiếp trang PDF gốc.`
      );
    }

    const avgCrit = (row: LeaderboardRow, cid: string): number | null => {
      const a = row.judge1Scores[cid];
      const b = row.judge2Scores[cid];
      if (typeof a === "number" && typeof b === "number") return (a + b) / 2;
      if (typeof a === "number") return a;
      if (typeof b === "number") return b;
      return null;
    };

    const criterionDeltas = rubric.criteria.map((c) => {
      const lastInAvg = avgCrit(lastIn, c.id);
      const firstOutAvg = avgCrit(firstOut, c.id);
      const diff =
        lastInAvg !== null && firstOutAvg !== null
          ? Math.round((lastInAvg - firstOutAvg) * 10) / 10
          : null;
      return {
        criterionId: c.id,
        criterionName: c.name,
        weight: c.weight,
        lastInAvg,
        firstOutAvg,
        diff,
      };
    });

    cutoffAudit = {
      cutoffN,
      lastIn,
      firstOut,
      margin,
      isTie,
      isRazorThin,
      needsReReview: reasons.length > 0,
      reasons,
      criterionDeltas,
    };
  }

  return { rows, cutoffAudit };
}

function csvCell(val: unknown): string {
  let s = String(val ?? "");
  // Prevent CSV formula injection in Excel / Google Sheets
  if (/^[=+\-@\t\r]/.test(s)) {
    s = `'${s}`;
  }
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

/**
 * Generates RFC-4180 UTF-8 CSV with BOM so Excel on Vietnamese Windows displays diacritics cleanly.
 */
export function exportLeaderboardCsv(
  rows: LeaderboardRow[],
  rubric: RubricSpec,
  judge1Alias: string,
  judge2Alias?: string
): string {
  const headers = [
    "Hạng",
    "Mã đội",
    "Trạng thái Shortlist",
    "Điểm TB (/100)",
    `${judge1Alias} (/100)`,
    ...(judge2Alias ? [`${judge2Alias} (/100)`] : []),
    ...rubric.criteria.map((c) => `${c.name} (${c.weight}%)`),
    "Số tiêu chí lệch >=2",
    "Cảnh báo kỹ thuật / Scan",
    "Trích dẫn đã xác nhận",
    "Feedback đã duyệt",
    "Ghi chú BGK 1",
  ];

  const lines = [headers.map(csvCell).join(",")];

  for (const r of rows) {
    const warnings: string[] = [];
    if (r.hasPageLimitFail) warnings.push("VƯỢT_TRANG");
    if (r.hasScanOrParseWarning) warnings.push("MANUAL_REVIEW_SCAN");
    if (r.isStaleRubric) warnings.push("RUBRIC_CŨ");
    if (r.hasAdvisoryFlags) warnings.push("CẢNH_BÁO_INJECTION");

    const cells: unknown[] = [
      r.rank ?? "Chưa chấm đủ",
      r.code,
      r.finalScore === null ? "Chưa đủ điểm" : r.inShortlist ? "ĐẠT NGƯỠNG" : "Ngoài ngưỡng",
      r.finalScore ?? "",
      r.judge1Score ?? "",
      ...(judge2Alias ? [r.judge2Score ?? ""] : []),
      ...rubric.criteria.map((c) => r.judge1Scores[c.id] ?? ""),
      r.disagreements.length,
      warnings.join("; ") || "OK",
      r.confirmedQuotesCount,
      r.feedbackApproved ? "Đã duyệt" : "Chưa duyệt",
      r.judge1Notes.replace(/\s+/g, " ").trim(),
    ];
    lines.push(cells.map(csvCell).join(","));
  }

  return "\ufeff" + lines.join("\r\n");
}

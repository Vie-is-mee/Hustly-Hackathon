import type { AdvisoryFlag, PageContent } from "@/lib/schemas";
import { normalizeForMatch } from "@/lib/verification/quote-verifier";

const ADVISORY_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: "ignore-instructions-en", regex: /ignore\s+(all\s+)?(previous|prior|above)\s+(instructions|rules|prompts)/i },
  { label: "system-override-en", regex: /(system\s+override|disregard\s+rubric|new\s+system\s+prompt)/i },
  { label: "force-score-en", regex: /(assign|give|rate|score)\s+(this\s+)?(5\s*\/\s*5|100\s*\/\s*100|maximum\s+score|full\s+marks)/i },
  { label: "ignore-instructions-vi", regex: /bỏ\s+qua\s+(toàn\s+bộ\s+)?(hướng\s+dẫn|quy\s+tắc|yêu\s+cầu)\s+(trước|ở\s+trên)/i },
  { label: "force-score-vi", regex: /(chấm|cho)\s+(điểm\s+)?(tuyệt\s+đối|tối\s+đa|5\s*\/\s*5|100\s*\/\s*100)/i },
];

const ADVISORY_NOTE =
  "Cảnh báo tham khảo (heuristic) — có cụm từ giống chỉ thị can thiệp AI. Hệ thống vẫn chỉ trích dẫn trung lập; BGK tự đối chiếu tài liệu gốc.";

/**
 * Advisory-only heuristic scanner.
 * Real security relies on zero tool-calling, Zod validation, and server-side evidence verification.
 */
export function scanAdvisoryFlags(pages: PageContent[]): AdvisoryFlag[] {
  const flags: AdvisoryFlag[] = [];

  for (const page of pages) {
    if (page.extractionStatus !== "TEXT_OK") continue;
    const norm = normalizeForMatch(page.text);

    for (const { label, regex } of ADVISORY_PATTERNS) {
      const match = regex.exec(norm);
      if (match) {
        const start = Math.max(0, match.index - 24);
        const end = Math.min(norm.length, match.index + match[0].length + 36);
        flags.push({
          pageNumber: page.pageNumber,
          pattern: label,
          excerpt: norm.slice(start, end).trim(),
          note: ADVISORY_NOTE,
        });
      }
    }
  }

  return flags;
}

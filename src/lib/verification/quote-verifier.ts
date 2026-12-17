import {
  MIN_QUOTE_CHARS,
  MIN_QUOTE_WORDS,
  type ClaimType,
  type PageContent,
  type QuoteVerificationStatus,
} from "@/lib/schemas";

/**
 * Shared normalization helper for quote verification (Invariant #4).
 * Neutralizes PDF quirks: Unicode NFD/NFC, NBSP, ZWSP, soft hyphens (U+00AD),
 * curly quotes, em/en dashes, and whitespace — while PRESERVING hyphens and digits!
 */
export function normalizeForMatch(raw: string): string {
  return raw
    .normalize("NFC")
    .replace(/[\u200b-\u200d\ufeff]/g, "")
    .replace(/\u00a0/g, " ")
    .replace(/\u00ad/g, "-")
    .replace(/[“”„‟]/g, '"')
    .replace(/[‘’‚‛]/g, "'")
    .replace(/[–—−‐‑]/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

/**
 * Safe relaxed variant that handles PDF.js stripping soft-hyphens inside NON-NUMERIC
 * words (e.g. "TEAM-01" -> "TEAM01", "re-index" -> "reindex") while
 * STRICTLY PRESERVING hyphens between digits (so "1-3 tháng" NEVER matches "13 tháng"!).
 */
export function normalizePreservingNumbers(raw: string): string {
  return normalizeForMatch(raw)
    // First remove spaces immediately around numeric range hyphens ("1 - 3" -> "1-3")
    .replace(/(\d)\s*-\s*(\d)/g, "$1-$2")
    // Only strip hyphens when NOT flanked by digits on both sides (letter-hyphen-anything or anything-hyphen-letter)
    .replace(/(?<![0-9])-(?=[a-z0-9\p{L}])|(?<=[a-z\p{L}])-(?![a-z0-9\p{L}])/gu, "")
    .replace(/(?<=[a-z\p{L}])-(?=[a-z0-9\p{L}])/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function cleanDisplayQuote(raw: string): string {
  return raw
    .normalize("NFC")
    .replace(/[\u200b-\u200d\ufeff]/g, "")
    .replace(/\u00a0/g, " ")
    .replace(/\u00ad/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

export function countWords(text: string): number {
  const cleaned = cleanDisplayQuote(text);
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

/**
 * Extracts all numeric tokens (including hyphenated ranges like "1-3", decimals "77,8",
 * ratios "7/10", "4.600") so we can guarantee no numeric mutation (e.g. "1-3" vs "13")
 * can ever silently pass relaxed verification!
 */
function extractNumericTokens(text: string): string[] {
  const norm = normalizeForMatch(text).replace(/(\d)\s*-\s*(\d)/g, "$1-$2");
  return norm.match(/\d+(?:[.,/:-]\d+)*/g) ?? [];
}

/**
 * Neutral deterministic classifier: distinguishes forward-looking goals/plans
 * from stated facts/results (addresses Codex blind spot: "mục tiêu 1.000 user" ≠ "đã có 1.000 user").
 */
const GOAL_OR_PLAN_PATTERNS: RegExp[] = [
  /\b(mục\s+tiêu|dự\s+kiến|kỳ\s+vọng|kế\s+hoạch|sẽ\s+|có\s+thể\s+|hướng\s+tới|đặt\s+mục\s+tiêu|ước\s+tính|giả\s+định|dự\s+phóng|tương\s+lai|cần\s+kiểm\s+chứng|chưa\s+kịp|chưa\s+có)\b/i,
  /\b(target|goal|plan\s+to|will\s+|expected\s+to|projected|aim\s+to|potential|future|roadmap|estimate)\b/i,
];

export function classifyClaimType(quote: string): ClaimType {
  const norm = normalizeForMatch(quote);
  for (const re of GOAL_OR_PLAN_PATTERNS) {
    if (re.test(norm)) return "GOAL_OR_PLAN";
  }
  return "FACTUAL_CLAIM";
}

export interface QuoteVerificationOutcome {
  verification: QuoteVerificationStatus;
  pageNumber: number;
  pageCorrected: boolean;
  duplicatePages: boolean;
  matchedPages: number[];
  claimType: ClaimType;
  quote: string;
}

function pageContainsQuote(pageText: string, quote: string): boolean {
  const normPage = normalizeForMatch(pageText);
  const normQuote = normalizeForMatch(quote);
  if (!normQuote) return false;
  if (normPage.includes(normQuote)) return true;

  // Fallback relaxed match (handles PDF.js dropping soft-hyphens in words like TEAM-01)
  const relPage = normalizePreservingNumbers(pageText);
  const relQuote = normalizePreservingNumbers(quote);
  if (!relPage.includes(relQuote)) return false;

  // Hard numeric guard: EVERY numeric token in the quote (e.g. "1-3", "7/10", "4.600")
  // must literally exist in the raw normalized page (blocks "1-3 tháng" matching "13 tháng"!).
  const quoteNums = extractNumericTokens(quote);
  if (quoteNums.length > 0) {
    const pageNumSet = new Set(extractNumericTokens(pageText));
    for (const num of quoteNums) {
      if (!pageNumSet.has(num)) return false;
    }
  }
  return true;
}

/**
 * Hardened deterministic quote verifier (v2.1):
 * - Rejects empty, whitespace-only, or trivially short quotes (<18 chars or <4 words).
 * - Preserves numeric ranges strictly ("1-3 tháng" NEVER matches "13 tháng").
 * - Checks claimed page first (only TEXT_OK pages).
 * - Always reports duplicatePages=true when a quote appears on >=2 pages (even if claimed page matched!).
 * - Auto-corrects pageNumber ONLY when quote appears uniquely on 1 different page.
 * - Marks AMBIGUOUS when claimed page didn't match and quote appears on >=2 pages.
 */
export function verifyQuoteInPages(
  rawQuote: string,
  claimedPage: number,
  pages: PageContent[]
): QuoteVerificationOutcome {
  const displayQuote = cleanDisplayQuote(rawQuote);
  const normQuote = normalizeForMatch(rawQuote);
  const claimType = classifyClaimType(displayQuote);
  const safeFallbackPage = Math.max(
    1,
    Math.min(claimedPage || 1, Math.max(1, pages.length))
  );

  if (
    !normQuote ||
    normQuote.length < MIN_QUOTE_CHARS ||
    countWords(displayQuote) < MIN_QUOTE_WORDS
  ) {
    return {
      verification: "UNVERIFIED",
      pageNumber: safeFallbackPage,
      pageCorrected: false,
      duplicatePages: false,
      matchedPages: [],
      claimType,
      quote: "",
    };
  }

  const textPages = pages.filter((p) => p.extractionStatus === "TEXT_OK");
  const matchedPages = textPages
    .filter((p) => pageContainsQuote(p.text, rawQuote))
    .map((p) => p.pageNumber);

  const duplicatePages = matchedPages.length >= 2;

  if (matchedPages.includes(claimedPage)) {
    return {
      verification: "EXACT",
      pageNumber: claimedPage,
      pageCorrected: false,
      duplicatePages,
      matchedPages,
      claimType,
      quote: displayQuote,
    };
  }

  if (matchedPages.length === 1) {
    return {
      verification: "EXACT",
      pageNumber: matchedPages[0],
      pageCorrected: true,
      duplicatePages: false,
      matchedPages,
      claimType,
      quote: displayQuote,
    };
  }

  if (matchedPages.length >= 2) {
    return {
      verification: "AMBIGUOUS",
      pageNumber: matchedPages[0],
      pageCorrected: false,
      duplicatePages: true,
      matchedPages,
      claimType,
      quote: displayQuote,
    };
  }

  return {
    verification: "UNVERIFIED",
    pageNumber: safeFallbackPage,
    pageCorrected: false,
    duplicatePages: false,
    matchedPages: [],
    claimType,
    quote: displayQuote,
  };
}

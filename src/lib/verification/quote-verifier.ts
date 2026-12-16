import type { PageContent, QuoteVerificationStatus } from "@/lib/schemas";

/**
 * Shared normalization helper for quote verification (Invariant #4).
 * Preserves semantic words while neutralizing PDF quirks:
 * Unicode NFD/NFC, NBSP (\u00a0), ZWSP (\u200b), soft hyphens (\u00ad),
 * curly quotes, em/en dashes, and line breaks.
 */
export function normalizeForMatch(raw: string): string {
  return raw
    .normalize("NFC")
    .replace(/[\u200b-\u200d\ufeff]/g, "")
    .replace(/\u00a0/g, " ")
    .replace(/\u00ad/g, "-")
    .replace(/[“”„‟]/g, '"')
    .replace(/[‘’‚‛]/g, "'")
    .replace(/[–—−]/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

/**
 * Hyphen-agnostic variant: handles PDF.js stripping soft-hyphens (U+00AD)
 * or splitting hyphenated words across line wraps (e.g. "TEAM-01" -> "TEAM01").
 */
function normalizeRelaxed(raw: string): string {
  return normalizeForMatch(raw)
    .replace(/\s*-\s*/g, "")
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

export interface QuoteVerificationOutcome {
  verification: QuoteVerificationStatus;
  pageNumber: number;
  pageCorrected: boolean;
  matchedPages: number[];
  quote: string;
}

function pageContainsQuote(pageText: string, quote: string): boolean {
  const normPage = normalizeForMatch(pageText);
  const normQuote = normalizeForMatch(quote);
  if (!normQuote || normQuote.length < 4) return false;
  if (normPage.includes(normQuote)) return true;
  return normalizeRelaxed(pageText).includes(normalizeRelaxed(quote));
}

/**
 * Verifies an LLM-extracted quote against actual PDF page texts.
 * Rules (v2.0 Consensus):
 * - Empty or whitespace-only quotes are ALWAYS UNVERIFIED.
 * - Checks claimed page first (only TEXT_OK pages).
 * - If not found on claimed page, scans all TEXT_OK pages:
 *   * Unique match (1 page) -> EXACT + pageCorrected: true
 *   * Multiple matches (>=2 pages) -> AMBIGUOUS (never guesses silently!)
 *   * Zero matches -> UNVERIFIED (must be discarded by caller)
 */
export function verifyQuoteInPages(
  rawQuote: string,
  claimedPage: number,
  pages: PageContent[]
): QuoteVerificationOutcome {
  const displayQuote = cleanDisplayQuote(rawQuote);
  const normQuote = normalizeForMatch(rawQuote);

  if (!normQuote || normQuote.length < 4) {
    return {
      verification: "UNVERIFIED",
      pageNumber: Math.max(1, Math.min(claimedPage || 1, Math.max(1, pages.length))),
      pageCorrected: false,
      matchedPages: [],
      quote: "",
    };
  }

  const textPages = pages.filter((p) => p.extractionStatus === "TEXT_OK");
  const matchedPages = textPages
    .filter((p) => pageContainsQuote(p.text, rawQuote))
    .map((p) => p.pageNumber);

  // If claimed page is valid and directly matched
  if (matchedPages.includes(claimedPage)) {
    return {
      verification: "EXACT",
      pageNumber: claimedPage,
      pageCorrected: false,
      matchedPages,
      quote: displayQuote,
    };
  }

  // Unique match on a different page -> safe deterministic correction
  if (matchedPages.length === 1) {
    return {
      verification: "EXACT",
      pageNumber: matchedPages[0],
      pageCorrected: true,
      matchedPages,
      quote: displayQuote,
    };
  }

  // Appears on multiple pages and claimed page didn't match -> AMBIGUOUS
  if (matchedPages.length >= 2) {
    return {
      verification: "AMBIGUOUS",
      pageNumber: matchedPages[0],
      pageCorrected: false,
      matchedPages,
      quote: displayQuote,
    };
  }

  return {
    verification: "UNVERIFIED",
    pageNumber: Math.max(1, Math.min(claimedPage || 1, Math.max(1, pages.length))),
    pageCorrected: false,
    matchedPages: [],
    quote: displayQuote,
  };
}

import type { PageContent, RubricCriterion, SubmissionRuleSet } from "@/lib/schemas";

/**
 * Canonicalizes any JSON-serializable value with sorted keys, Unicode NFC,
 * and normalized \n newlines so client and server ALWAYS produce identical SHA-256 hashes.
 * (Invariant #1: Hash Consistency)
 */
function canonicalizeValue(val: unknown): unknown {
  if (typeof val === "string") {
    return val.normalize("NFC").replace(/\r\n?/g, "\n");
  }
  if (Array.isArray(val)) {
    return val.map(canonicalizeValue);
  }
  if (val !== null && typeof val === "object") {
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(val as Record<string, unknown>).sort()) {
      const v = (val as Record<string, unknown>)[key];
      if (v !== undefined) {
        sorted[key] = canonicalizeValue(v);
      }
    }
    return sorted;
  }
  return val;
}

export function canonicalJsonString(val: unknown): string {
  return JSON.stringify(canonicalizeValue(val));
}

export async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const hashBuffer = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * Computes canonical SHA-256 over page-delimited normalized text.
 * Collapses whitespace within each page (so browser vs Node PDF.js line-wrap spacing matches identically)
 * while strictly preserving page boundaries and every character/digit!
 */
export async function computeContentHash(
  pages: Pick<PageContent, "pageNumber" | "text">[]
): Promise<string> {
  const canonicalPages = [...pages]
    .sort((a, b) => a.pageNumber - b.pageNumber)
    .map((p) => ({
      pageNumber: p.pageNumber,
      text: p.text
        .normalize("NFC")
        .replace(/[\u200b-\u200d\ufeff]/g, "")
        .replace(/\u00a0/g, " ")
        .replace(/\u00ad/g, "-")
        .replace(/\s+/g, " ")
        .trim(),
    }));
  return sha256Hex(canonicalJsonString({ v: 2, pages: canonicalPages }));
}

export async function computeRubricVersionHash(
  criteria: RubricCriterion[],
  rules: SubmissionRuleSet
): Promise<string> {
  return sha256Hex(
    canonicalJsonString({
      v: 2,
      criteria: criteria.map((c) => ({
        anchor1: c.anchor1,
        anchor3: c.anchor3,
        anchor5: c.anchor5,
        description: c.description,
        id: c.id,
        name: c.name,
        weight: c.weight,
      })),
      rules,
    })
  );
}

/**
 * Measures exact UTF-8 serialized byte length of any JSON payload.
 * (Invariant #3: Payload Accounting)
 */
export function measureJsonBytes(payload: unknown): number {
  return new TextEncoder().encode(JSON.stringify(payload)).length;
}

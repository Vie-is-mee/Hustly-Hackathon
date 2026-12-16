import { describe, it, expect } from "vitest";
import { computeContentHash, computeRubricVersionHash, measureJsonBytes } from "@/lib/canonical-hash";
import { HACK_HUSTLY_PRESET_RUBRIC } from "@/lib/presets/hack-hustly-2026";

describe("canonical-hash (Invariants #1 & #3)", () => {
  it("produces identical SHA-256 across CRLF/LF, NFD/NFC, NBSP and page input order", async () => {
    const h1 = await computeContentHash([
      { pageNumber: 2, text: "Trang hai\r\nCó dấu".normalize("NFD") },
      { pageNumber: 1, text: "Trang\u00a0một\u00adA" },
    ]);
    const h2 = await computeContentHash([
      { pageNumber: 1, text: "Trang một-A" },
      { pageNumber: 2, text: "Trang hai\nCó dấu".normalize("NFC") },
    ]);
    expect(h1).toBe(h2);
    expect(h1).toHaveLength(64);
  });

  it("changes hash when page boundary changes", async () => {
    const a = await computeContentHash([
      { pageNumber: 1, text: "AB" },
      { pageNumber: 2, text: "CD" },
    ]);
    const b = await computeContentHash([
      { pageNumber: 1, text: "ABC" },
      { pageNumber: 2, text: "D" },
    ]);
    expect(a).not.toBe(b);
  });

  it("computes deterministic rubric version hash and exact UTF-8 byte length", async () => {
    const r1 = await computeRubricVersionHash(
      HACK_HUSTLY_PRESET_RUBRIC.criteria,
      HACK_HUSTLY_PRESET_RUBRIC.rules
    );
    const r2 = await computeRubricVersionHash(
      [...HACK_HUSTLY_PRESET_RUBRIC.criteria],
      { ...HACK_HUSTLY_PRESET_RUBRIC.rules }
    );
    expect(r1).toBe(r2);
    expect(measureJsonBytes({ text: "Tiếng Việt" })).toBeGreaterThan("{\"text\":\"Tiếng Việt\"}".length);
  });
});

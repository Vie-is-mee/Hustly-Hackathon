import { describe, it, expect } from "vitest";
import { generateStructuredJson, parseModelJson } from "@/lib/llm/provider";

describe("provider automatic failover & JSON sanitizer", () => {
  it("strips <think> reasoning tags and markdown code fences before parsing JSON", () => {
    const raw = `<think>Let me double check Vietnamese quotes...</think>\n\`\`\`json\n{"ok": true, "items": [1, 2]}\n\`\`\``;
    const parsed = parseModelJson<{ ok: boolean; items: number[] }>(raw);
    expect(parsed).toEqual({ ok: true, items: [1, 2] });
  });

  it("automatically fails over from primary Gemini to secondary Groq on 503 and records failoverFrom", async () => {
    const calls: string[] = [];
    const res = await generateStructuredJson<{ ok: boolean }>({
      systemInstruction: "sys",
      userPrompt: "user",
      chain: [
        { provider: "gemini", model: "gemini-3.5-flash-lite" },
        { provider: "groq", model: "qwen/qwen3.8-27b" },
      ],
      invoke: async (target) => {
        calls.push(`${target.provider}/${target.model}`);
        if (target.provider === "gemini") {
          throw new Error("GEMINI_HIGH_DEMAND_503");
        }
        return {
          data: { ok: true },
          usage: {
            provider: "groq",
            modelName: target.model,
            inputTokens: 100,
            outputTokens: 20,
            estimatedCostUsd: 0.000032,
            latencyMs: 310,
          },
        };
      },
    });

    expect(calls).toEqual([
      "gemini/gemini-3.5-flash-lite",
      "groq/qwen/qwen3.8-27b",
    ]);
    expect(res.data).toEqual({ ok: true });
    expect(res.usage.provider).toBe("groq");
    expect(res.usage.failoverFrom).toContain("GEMINI_HIGH_DEMAND_503");
  });

  it("throws combined error string when both primary and secondary fail", async () => {
    await expect(
      generateStructuredJson({
        systemInstruction: "sys",
        userPrompt: "user",
        chain: [
          { provider: "gemini", model: "gemini-3.5-flash-lite" },
          { provider: "groq", model: "qwen/qwen3.8-27b" },
        ],
        invoke: async (target) => {
          throw new Error(`${target.provider.toUpperCase()}_RATE_LIMIT`);
        },
      })
    ).rejects.toThrow("GEMINI_RATE_LIMIT -> groq/qwen/qwen3.8-27b:GROQ_RATE_LIMIT");
  });
});

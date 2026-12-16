import { GoogleGenAI } from "@google/genai";
import type { TokenUsageMetrics } from "@/lib/schemas";

// Reference pricing for Gemini 2.5 Flash (USD per 1M tokens) used to convert measured usageMetadata into transparent cost display.
const GEMINI_FLASH_INPUT_USD_PER_1M = 0.15;
const GEMINI_FLASH_OUTPUT_USD_PER_1M = 0.6;

export function estimateGeminiCostUsd(
  inputTokens: number,
  outputTokens: number
): number {
  const cost =
    (inputTokens / 1_000_000) * GEMINI_FLASH_INPUT_USD_PER_1M +
    (outputTokens / 1_000_000) * GEMINI_FLASH_OUTPUT_USD_PER_1M;
  return Number(cost.toFixed(6));
}

export function isGeminiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key !== "your_gemini_api_key_here");
}

export interface LlmJsonResponse<T> {
  data: T;
  usage: TokenUsageMetrics;
}

/**
 * Calls Gemini 2.5 Flash in strict JSON mode (no tool calling, temperature 0.1)
 * and returns parsed JSON + actual measured usageMetadata tokens.
 */
export async function generateStructuredJson<T>(params: {
  systemInstruction: string;
  userPrompt: string;
  temperature?: number;
}): Promise<LlmJsonResponse<T>> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === "your_gemini_api_key_here") {
    throw new Error("GEMINI_API_KEY_NOT_CONFIGURED");
  }

  const modelName = process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";
  const ai = new GoogleGenAI({ apiKey });
  const t0 = Date.now();

  const response = await ai.models.generateContent({
    model: modelName,
    contents: params.userPrompt,
    config: {
      systemInstruction: params.systemInstruction,
      responseMimeType: "application/json",
      temperature: params.temperature ?? 0.1,
    },
  });

  const latencyMs = Date.now() - t0;
  const rawText = response.text ?? "";
  if (!rawText.trim()) {
    throw new Error("GEMINI_EMPTY_RESPONSE");
  }

  // Strip accidental markdown fences if any model returns them
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "");

  let parsed: T;
  try {
    parsed = JSON.parse(cleaned) as T;
  } catch {
    throw new Error("GEMINI_INVALID_JSON");
  }

  const inputTokens = response.usageMetadata?.promptTokenCount ?? 0;
  const outputTokens = response.usageMetadata?.candidatesTokenCount ?? 0;

  return {
    data: parsed,
    usage: {
      provider: "gemini-2.5-flash",
      modelName,
      inputTokens,
      outputTokens,
      estimatedCostUsd: estimateGeminiCostUsd(inputTokens, outputTokens),
      latencyMs,
    },
  };
}

import { GoogleGenAI } from "@google/genai";
import type { TokenUsageMetrics } from "@/lib/schemas";

export type ActiveLlmProvider = "groq" | "gemini";

function cleanEnv(val?: string): string {
  const t = (val ?? "").trim();
  if (!t || t.startsWith("your_")) return "";
  return t;
}

export function isGroqConfigured(): boolean {
  return Boolean(cleanEnv(process.env.GROQ_API_KEY));
}

export function isGeminiConfigured(): boolean {
  return Boolean(cleanEnv(process.env.GEMINI_API_KEY));
}

export function resolveActiveProvider(): {
  provider: ActiveLlmProvider;
  model: string;
} | null {
  const pref = (process.env.LLM_PROVIDER ?? "auto").trim().toLowerCase();
  const groqOk = isGroqConfigured();
  const geminiOk = isGeminiConfigured();

  const groqModel = cleanEnv(process.env.GROQ_MODEL) || "qwen/qwen3.8-27b";
  const geminiModel = cleanEnv(process.env.GEMINI_MODEL) || "gemini-2.5-flash";

  if (pref === "groq") {
    return groqOk ? { provider: "groq", model: groqModel } : null;
  }
  if (pref === "gemini") {
    return geminiOk ? { provider: "gemini", model: geminiModel } : null;
  }

  // auto: prefer Groq first (fast inference + high rate limit), then Gemini
  if (groqOk) return { provider: "groq", model: groqModel };
  if (geminiOk) return { provider: "gemini", model: geminiModel };
  return null;
}

export function estimateCostUsd(
  provider: ActiveLlmProvider,
  inputTokens: number,
  outputTokens: number
): number {
  const inRate =
    provider === "groq"
      ? Number(process.env.GROQ_INPUT_USD_PER_1M ?? 0.2)
      : 0.15;
  const outRate =
    provider === "groq"
      ? Number(process.env.GROQ_OUTPUT_USD_PER_1M ?? 0.6)
      : 0.6;
  const cost =
    (inputTokens / 1_000_000) * inRate + (outputTokens / 1_000_000) * outRate;
  return Number(cost.toFixed(6));
}

/**
 * Extracts clean JSON object even if a reasoning model (e.g., Qwen 3.x) wraps output in <think>...</think>
 * or markdown ```json fences.
 */
function parseModelJson<T>(rawText: string): T {
  let cleaned = rawText
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  // If stray preamble remains around a JSON object, isolate outermost {...}
  if (!cleaned.startsWith("{") && !cleaned.startsWith("[")) {
    const firstBrace = cleaned.indexOf("{");
    const lastBrace = cleaned.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      cleaned = cleaned.slice(firstBrace, lastBrace + 1);
    }
  }

  return JSON.parse(cleaned) as T;
}

export interface LlmJsonResponse<T> {
  data: T;
  usage: TokenUsageMetrics;
}

async function callGroqJson<T>(params: {
  model: string;
  systemInstruction: string;
  userPrompt: string;
  temperature: number;
}): Promise<LlmJsonResponse<T>> {
  const apiKey = cleanEnv(process.env.GROQ_API_KEY);
  const t0 = Date.now();
  const reasoningEffort = cleanEnv(process.env.GROQ_REASONING_EFFORT) || "none";

  const body: Record<string, unknown> = {
    model: params.model,
    temperature: params.temperature,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: params.systemInstruction },
      { role: "user", content: params.userPrompt },
    ],
  };

  // Qwen3 / Qwen3.8 on Groq support reasoning_effort ("none" for crisp low-latency JSON extraction)
  if (
    params.model.toLowerCase().includes("qwen3") &&
    (reasoningEffort === "none" || reasoningEffort === "default")
  ) {
    body.reasoning_effort = reasoningEffort;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 45_000);

  let res: Response;
  try {
    res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (err) {
    clearTimeout(timer);
    if (err instanceof Error && err.name === "AbortError") {
      throw new Error("GROQ_TIMEOUT");
    }
    throw new Error("GROQ_NETWORK_ERROR");
  }
  clearTimeout(timer);

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    // If reasoning_effort parameter is rejected by a specific model version, retry without it once
    if (
      res.status === 400 &&
      "reasoning_effort" in body &&
      errText.toLowerCase().includes("reasoning_effort")
    ) {
      delete body.reasoning_effort;
      const retryRes = await fetch(
        "https://api.groq.com/openai/v1/chat/completions",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(body),
        }
      );
      if (!retryRes.ok) {
        const retryErr = await retryRes.text().catch(() => "");
        throw new Error(`GROQ_HTTP_${retryRes.status}: ${retryErr.slice(0, 180)}`);
      }
      res = retryRes;
    } else if (res.status === 401) {
      throw new Error("GROQ_INVALID_API_KEY");
    } else if (res.status === 429) {
      throw new Error("GROQ_RATE_LIMIT");
    } else {
      throw new Error(`GROQ_HTTP_${res.status}: ${errText.slice(0, 180)}`);
    }
  }

  const payload = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
    usage?: { prompt_tokens?: number; completion_tokens?: number };
    model?: string;
  };

  const latencyMs = Date.now() - t0;
  const rawText = payload.choices?.[0]?.message?.content ?? "";
  if (!rawText.trim()) throw new Error("GROQ_EMPTY_RESPONSE");

  let parsed: T;
  try {
    parsed = parseModelJson<T>(rawText);
  } catch {
    throw new Error("GROQ_INVALID_JSON");
  }

  const inputTokens = payload.usage?.prompt_tokens ?? 0;
  const outputTokens = payload.usage?.completion_tokens ?? 0;

  return {
    data: parsed,
    usage: {
      provider: "groq",
      modelName: payload.model || params.model,
      inputTokens,
      outputTokens,
      estimatedCostUsd: estimateCostUsd("groq", inputTokens, outputTokens),
      latencyMs,
    },
  };
}

async function callGeminiJson<T>(params: {
  model: string;
  systemInstruction: string;
  userPrompt: string;
  temperature: number;
}): Promise<LlmJsonResponse<T>> {
  const apiKey = cleanEnv(process.env.GEMINI_API_KEY);
  const ai = new GoogleGenAI({ apiKey });
  const t0 = Date.now();

  const response = await ai.models.generateContent({
    model: params.model,
    contents: params.userPrompt,
    config: {
      systemInstruction: params.systemInstruction,
      responseMimeType: "application/json",
      temperature: params.temperature,
    },
  });

  const latencyMs = Date.now() - t0;
  const rawText = response.text ?? "";
  if (!rawText.trim()) throw new Error("GEMINI_EMPTY_RESPONSE");

  let parsed: T;
  try {
    parsed = parseModelJson<T>(rawText);
  } catch {
    throw new Error("GEMINI_INVALID_JSON");
  }

  const inputTokens = response.usageMetadata?.promptTokenCount ?? 0;
  const outputTokens = response.usageMetadata?.candidatesTokenCount ?? 0;

  return {
    data: parsed,
    usage: {
      provider: "gemini",
      modelName: params.model,
      inputTokens,
      outputTokens,
      estimatedCostUsd: estimateCostUsd("gemini", inputTokens, outputTokens),
      latencyMs,
    },
  };
}

export async function generateStructuredJson<T>(params: {
  systemInstruction: string;
  userPrompt: string;
  temperature?: number;
}): Promise<LlmJsonResponse<T>> {
  const active = resolveActiveProvider();
  if (!active) {
    throw new Error("LLM_API_KEY_NOT_CONFIGURED");
  }
  const temperature = params.temperature ?? 0.1;

  if (active.provider === "groq") {
    return callGroqJson<T>({
      model: active.model,
      systemInstruction: params.systemInstruction,
      userPrompt: params.userPrompt,
      temperature,
    });
  }

  return callGeminiJson<T>({
    model: active.model,
    systemInstruction: params.systemInstruction,
    userPrompt: params.userPrompt,
    temperature,
  });
}

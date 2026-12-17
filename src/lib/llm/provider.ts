import type { TokenUsageMetrics } from "@/lib/schemas";

export type ActiveLlmProvider = "groq" | "gemini";

export interface ProviderTarget {
  provider: ActiveLlmProvider;
  model: string;
}

const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";
const DEFAULT_GROQ_MODEL = "qwen/qwen3.8-27b";
const ATTEMPT_TIMEOUT_MS = 18_000;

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

/**
 * Returns ordered failover chain [primary, secondary?, ...].
 * Default ("auto"): Gemini 3.5 Flash-Lite PRIMARY (~500 RPD, ~250K TPM, ~1.4s, 100% verbatim)
 *                   -> Groq qwen/qwen3.8-27B SECONDARY (~100 RPD, ~8K TPM, ~1.3s, 100% verbatim).
 * Set LLM_PROVIDER=groq to put Groq first with Gemini as automatic failover.
 * Set LLM_PROVIDER=gemini to put Gemini first with Groq as automatic failover.
 */
export function resolveProviderChain(): ProviderTarget[] {
  const pref = (process.env.LLM_PROVIDER ?? "auto").trim().toLowerCase();
  const groqOk = isGroqConfigured();
  const geminiOk = isGeminiConfigured();

  const geminiTarget: ProviderTarget = {
    provider: "gemini",
    model: cleanEnv(process.env.GEMINI_MODEL) || DEFAULT_GEMINI_MODEL,
  };
  const groqTarget: ProviderTarget = {
    provider: "groq",
    model: cleanEnv(process.env.GROQ_MODEL) || DEFAULT_GROQ_MODEL,
  };

  if (pref === "groq") {
    return [...(groqOk ? [groqTarget] : []), ...(geminiOk ? [geminiTarget] : [])];
  }
  if (pref === "groq_only") {
    return groqOk ? [groqTarget] : [];
  }
  if (pref === "gemini_only") {
    return geminiOk ? [geminiTarget] : [];
  }

  // "auto" or "gemini": Gemini primary (31x higher TPM & 5x higher RPD), Groq secondary failover
  return [...(geminiOk ? [geminiTarget] : []), ...(groqOk ? [groqTarget] : [])];
}

export function resolveActiveProvider(): ProviderTarget | null {
  return resolveProviderChain()[0] ?? null;
}

export function estimateCostUsd(
  provider: ActiveLlmProvider,
  inputTokens: number,
  outputTokens: number
): number {
  const inRate =
    provider === "groq"
      ? Number(process.env.GROQ_INPUT_USD_PER_1M ?? 0.2)
      : Number(process.env.GEMINI_INPUT_USD_PER_1M ?? 0.1);
  const outRate =
    provider === "groq"
      ? Number(process.env.GROQ_OUTPUT_USD_PER_1M ?? 0.6)
      : Number(process.env.GEMINI_OUTPUT_USD_PER_1M ?? 0.4);
  const cost =
    (inputTokens / 1_000_000) * inRate + (outputTokens / 1_000_000) * outRate;
  return Number(cost.toFixed(6));
}

/**
 * Extracts clean JSON even if a reasoning model wraps output in <think>...</think>
 * or markdown ```json fences.
 */
export function parseModelJson<T>(rawText: string): T {
  let cleaned = rawText
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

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

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = ATTEMPT_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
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

  if (
    params.model.toLowerCase().includes("qwen3") &&
    (reasoningEffort === "none" || reasoningEffort === "default")
  ) {
    body.reasoning_effort = reasoningEffort;
  }

  let res: Response;
  try {
    res = await fetchWithTimeout(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          // Required so Cloudflare never blocks default runtime user-agents (error 1010)
          "User-Agent": "hustly-rubric-loop/2.1",
        },
        body: JSON.stringify(body),
      }
    );
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      throw new Error("GROQ_TIMEOUT");
    }
    throw new Error("GROQ_NETWORK_ERROR");
  }

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    if (res.status === 401) throw new Error("GROQ_INVALID_API_KEY");
    if (res.status === 429) throw new Error("GROQ_RATE_LIMIT");
    if (res.status === 413) throw new Error("GROQ_PAYLOAD_TOO_LARGE");
    throw new Error(`GROQ_HTTP_${res.status}:${errText.slice(0, 120)}`);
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
  const t0 = Date.now();

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    params.model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  let res: Response;
  try {
    res = await fetchWithTimeout(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: params.systemInstruction }] },
        contents: [{ parts: [{ text: params.userPrompt }] }],
        generationConfig: {
          responseMimeType: "application/json",
          temperature: params.temperature,
        },
      }),
    });
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      throw new Error("GEMINI_TIMEOUT");
    }
    throw new Error("GEMINI_NETWORK_ERROR");
  }

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    if (res.status === 401 || res.status === 403) throw new Error("GEMINI_INVALID_API_KEY");
    if (res.status === 429) throw new Error("GEMINI_RATE_LIMIT");
    if (res.status === 503) throw new Error("GEMINI_HIGH_DEMAND_503");
    if (res.status === 404) throw new Error(`GEMINI_MODEL_NOT_FOUND:${params.model}`);
    throw new Error(`GEMINI_HTTP_${res.status}:${errText.slice(0, 120)}`);
  }

  const payload = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
  };

  const latencyMs = Date.now() - t0;
  const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
  if (!rawText.trim()) throw new Error("GEMINI_EMPTY_RESPONSE");

  let parsed: T;
  try {
    parsed = parseModelJson<T>(rawText);
  } catch {
    throw new Error("GEMINI_INVALID_JSON");
  }

  const inputTokens = payload.usageMetadata?.promptTokenCount ?? 0;
  const outputTokens = payload.usageMetadata?.candidatesTokenCount ?? 0;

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

/**
 * Executes structured JSON generation with automatic primary -> secondary failover.
 * - Tight 18s timeout per attempt so 2 attempts still finish well inside Vercel's 60s cap.
 * - Optional custom invoker for unit testing failover determinism.
 */
export async function generateStructuredJson<T>(params: {
  systemInstruction: string;
  userPrompt: string;
  temperature?: number;
  chain?: ProviderTarget[];
  invoke?: (target: ProviderTarget) => Promise<LlmJsonResponse<T>>;
}): Promise<LlmJsonResponse<T>> {
  const chain = params.chain ?? resolveProviderChain();
  if (chain.length === 0) {
    throw new Error("LLM_API_KEY_NOT_CONFIGURED");
  }

  const temperature = params.temperature ?? 0.1;
  const errors: string[] = [];

  for (let i = 0; i < chain.length; i++) {
    const target = chain[i];
    try {
      const result = params.invoke
        ? await params.invoke(target)
        : target.provider === "groq"
          ? await callGroqJson<T>({
              model: target.model,
              systemInstruction: params.systemInstruction,
              userPrompt: params.userPrompt,
              temperature,
            })
          : await callGeminiJson<T>({
              model: target.model,
              systemInstruction: params.systemInstruction,
              userPrompt: params.userPrompt,
              temperature,
            });

      if (i > 0) {
        return {
          ...result,
          usage: {
            ...result.usage,
            failoverFrom: errors.join(" | "),
          },
        };
      }
      return result;
    } catch (err) {
      const code = err instanceof Error ? err.message.split(":")[0] : "LLM_ERROR";
      errors.push(`${target.provider}/${target.model}:${code}`);
    }
  }

  throw new Error(errors.join(" -> "));
}

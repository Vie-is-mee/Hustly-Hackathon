import { NextResponse } from "next/server";
import {
  isGeminiConfigured,
  isGroqConfigured,
  resolveProviderChain,
} from "@/lib/llm/provider";
import { resolveRedisRestConfig } from "@/lib/quota";

export async function GET() {
  const chain = resolveProviderChain();
  const primary = chain[0] ?? null;
  const fallback = chain[1] ?? null;
  const groqConfigured = isGroqConfigured();
  const geminiConfigured = isGeminiConfigured();
  const redisConfigured = Boolean(resolveRedisRestConfig());
  const quotaReady =
    redisConfigured ||
    process.env.NODE_ENV !== "production" ||
    process.env.QUOTA_MODE === "single_instance";

  return NextResponse.json({
    ok: true,
    provider: primary?.provider ?? null,
    model: primary?.model ?? "gemini-3.5-flash-lite",
    fallbackProvider: fallback?.provider ?? null,
    fallbackModel: fallback?.model ?? null,
    groqConfigured,
    geminiConfigured,
    redisConfigured,
    quotaReady,
    liveReady: Boolean(primary) && quotaReady,
  });
}

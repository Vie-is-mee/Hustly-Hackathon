import { NextResponse } from "next/server";
import {
  isGeminiConfigured,
  isGroqConfigured,
  resolveActiveProvider,
} from "@/lib/llm/provider";

export async function GET() {
  const active = resolveActiveProvider();
  const groqConfigured = isGroqConfigured();
  const geminiConfigured = isGeminiConfigured();
  const redisConfigured = Boolean(
    process.env.UPSTASH_REDIS_REST_URL?.trim() &&
      process.env.UPSTASH_REDIS_REST_TOKEN?.trim()
  );
  const quotaReady =
    redisConfigured ||
    process.env.NODE_ENV !== "production" ||
    process.env.QUOTA_MODE === "single_instance";

  return NextResponse.json({
    ok: true,
    provider: active?.provider ?? null,
    model: active?.model ?? "qwen/qwen3.8-27b",
    groqConfigured,
    geminiConfigured,
    redisConfigured,
    quotaReady,
    liveReady: Boolean(active) && quotaReady,
  });
}

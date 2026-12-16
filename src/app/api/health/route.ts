import { NextResponse } from "next/server";
import { isGeminiConfigured } from "@/lib/llm/provider";

export async function GET() {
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
    geminiConfigured,
    redisConfigured,
    quotaReady,
    liveReady: geminiConfigured && quotaReady,
    model: process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash",
  });
}

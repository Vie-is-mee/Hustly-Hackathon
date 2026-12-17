import { describe, it, expect } from "vitest";
import {
  checkAtomicQuota,
  createMemoryQuotaBackend,
  resolveRedisRestConfig,
  type QuotaBackend,
} from "@/lib/quota";

describe("quota fail-closed & atomic counting (Invariant #2)", () => {
  it("fails closed (503) when Redis backend throws an error", async () => {
    const brokenRedis: QuotaBackend = {
      evalAtomic: async () => {
        throw new Error("ECONNREFUSED Redis down");
      },
    };
    const res = await checkAtomicQuota("1.2.3.4", {
      backend: brokenRedis,
      perIpPerMinute: 10,
      globalDailyLimit: 250,
    });
    expect(res.allowed).toBe(false);
    expect(res.status).toBe(503);
    expect(res.reason).toBe("QUOTA_STORE_UNAVAILABLE");
  });

  it("enforces per-IP limit and global daily limit atomically", async () => {
    const mem = createMemoryQuotaBackend();
    const r1 = await checkAtomicQuota("10.0.0.1", { backend: mem, perIpPerMinute: 2, globalDailyLimit: 3 });
    const r2 = await checkAtomicQuota("10.0.0.1", { backend: mem, perIpPerMinute: 2, globalDailyLimit: 3 });
    const r3 = await checkAtomicQuota("10.0.0.1", { backend: mem, perIpPerMinute: 2, globalDailyLimit: 3 });
    expect(r1.allowed).toBe(true);
    expect(r2.allowed).toBe(true);
    expect(r3.allowed).toBe(false);
    expect(r3.status).toBe(429);
    expect(r3.reason).toBe("IP_RATE_LIMIT");

    const r4 = await checkAtomicQuota("10.0.0.2", { backend: mem, perIpPerMinute: 2, globalDailyLimit: 3 });
    const r5 = await checkAtomicQuota("10.0.0.2", { backend: mem, perIpPerMinute: 2, globalDailyLimit: 3 });
    expect(r4.allowed).toBe(true);
    expect(r5.allowed).toBe(false);
    expect(r5.status).toBe(429);
    expect(r5.reason).toBe("DAILY_BUDGET_EXCEEDED");
  });

  it("resolves UPSTASH_REDIS_REST_* first, then Vercel KV_REST_API_*, without mixing pairs", () => {
    expect(
      resolveRedisRestConfig({
        UPSTASH_REDIS_REST_URL: "https://direct.upstash.io",
        UPSTASH_REDIS_REST_TOKEN: "tok-direct",
        KV_REST_API_URL: "https://kv.upstash.io",
        KV_REST_API_TOKEN: "tok-kv",
      })
    ).toEqual({ url: "https://direct.upstash.io", token: "tok-direct" });

    expect(
      resolveRedisRestConfig({
        UPSTASH_REDIS_REST_URL: "",
        UPSTASH_REDIS_REST_TOKEN: "",
        KV_REST_API_URL: " https://kv.upstash.io ",
        KV_REST_API_TOKEN: " tok-kv ",
      })
    ).toEqual({ url: "https://kv.upstash.io", token: "tok-kv" });

    expect(
      resolveRedisRestConfig({
        UPSTASH_REDIS_REST_URL: "https://direct.upstash.io",
        KV_REST_API_TOKEN: "tok-kv",
      })
    ).toBeNull();
  });
});

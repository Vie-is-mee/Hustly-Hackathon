import { Redis } from "@upstash/redis";

export interface QuotaBackend {
  /**
   * Atomically checks and increments per-IP minute bucket AND global daily bucket.
   * Returns:
   *  [1, ipCount, dayCount] -> allowed
   *  [0, ipCount, dayCount] -> per-IP rate limit exceeded
   *  [-1, ipCount, dayCount] -> global daily budget exceeded
   */
  evalAtomic(
    ipKey: string,
    dayKey: string,
    ipLimit: number,
    dayLimit: number,
    ipTtlSec: number,
    dayTtlSec: number
  ): Promise<[number, number, number]>;
}

export interface QuotaCheckResult {
  allowed: boolean;
  status: 200 | 429 | 503;
  reason?:
    | "IP_RATE_LIMIT"
    | "DAILY_BUDGET_EXCEEDED"
    | "QUOTA_STORE_UNAVAILABLE"
    | "QUOTA_STORE_UNCONFIGURED";
  remainingDaily?: number;
  message?: string;
}

// Invariant #2: Single atomic Redis Lua script for check + increment + TTL
const ATOMIC_QUOTA_LUA = `
local ipKey = KEYS[1]
local dayKey = KEYS[2]
local ipLimit = tonumber(ARGV[1])
local dayLimit = tonumber(ARGV[2])
local ipTtl = tonumber(ARGV[3])
local dayTtl = tonumber(ARGV[4])

local ipCur = tonumber(redis.call("GET", ipKey) or "0")
local dayCur = tonumber(redis.call("GET", dayKey) or "0")

if dayCur >= dayLimit then
  return {-1, ipCur, dayCur}
end
if ipCur >= ipLimit then
  return {0, ipCur, dayCur}
end

local newIp = redis.call("INCR", ipKey)
if newIp == 1 then
  redis.call("EXPIRE", ipKey, ipTtl)
end

local newDay = redis.call("INCR", dayKey)
if newDay == 1 then
  redis.call("EXPIRE", dayKey, dayTtl)
end

return {1, newIp, newDay}
`;

export function createUpstashQuotaBackend(url: string, token: string): QuotaBackend {
  const redis = new Redis({ url, token });
  return {
    async evalAtomic(ipKey, dayKey, ipLimit, dayLimit, ipTtlSec, dayTtlSec) {
      const res = (await redis.eval(
        ATOMIC_QUOTA_LUA,
        [ipKey, dayKey],
        [ipLimit, dayLimit, ipTtlSec, dayTtlSec]
      )) as [number | string, number | string, number | string];
      return [Number(res[0]), Number(res[1]), Number(res[2])];
    },
  };
}

export function createMemoryQuotaBackend(): QuotaBackend {
  const store = new Map<string, { count: number; expiresAt: number }>();

  const getCount = (key: string, now: number): number => {
    const entry = store.get(key);
    if (!entry || entry.expiresAt <= now) {
      store.delete(key);
      return 0;
    }
    return entry.count;
  };

  return {
    async evalAtomic(ipKey, dayKey, ipLimit, dayLimit, ipTtlSec, dayTtlSec) {
      const now = Date.now();
      const ipCur = getCount(ipKey, now);
      const dayCur = getCount(dayKey, now);

      if (dayCur >= dayLimit) return [-1, ipCur, dayCur];
      if (ipCur >= ipLimit) return [0, ipCur, dayCur];

      const newIp = ipCur + 1;
      store.set(ipKey, {
        count: newIp,
        expiresAt:
          ipCur === 0 ? now + ipTtlSec * 1000 : store.get(ipKey)!.expiresAt,
      });

      const newDay = dayCur + 1;
      store.set(dayKey, {
        count: newDay,
        expiresAt:
          dayCur === 0 ? now + dayTtlSec * 1000 : store.get(dayKey)!.expiresAt,
      });

      return [1, newIp, newDay];
    },
  };
}

/**
 * Resolves Upstash Redis REST credentials from a consistent pair of env vars.
 * Prefers UPSTASH_REDIS_REST_* and falls back to KV_REST_API_* injected by
 * Vercel Marketplace's `upstash/upstash-kv` ("Upstash for Redis") integration.
 */
export function resolveRedisRestConfig(
  env: Record<string, string | undefined> = process.env
): { url: string; token: string } | null {
  const upstashUrl = env.UPSTASH_REDIS_REST_URL?.trim();
  const upstashToken = env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (upstashUrl && upstashToken) {
    return { url: upstashUrl, token: upstashToken };
  }

  const kvUrl = env.KV_REST_API_URL?.trim();
  const kvToken = env.KV_REST_API_TOKEN?.trim();
  if (kvUrl && kvToken) {
    return { url: kvUrl, token: kvToken };
  }

  return null;
}

let cachedDefaultBackend: QuotaBackend | null | undefined;

function getDefaultBackend(): QuotaBackend | null {
  if (cachedDefaultBackend !== undefined) return cachedDefaultBackend;

  const redisConfig = resolveRedisRestConfig();

  if (redisConfig) {
    cachedDefaultBackend = createUpstashQuotaBackend(
      redisConfig.url,
      redisConfig.token
    );
    return cachedDefaultBackend;
  }

  // Only allow single-instance memory backend in local dev/test or explicit Render single-instance mode.
  // On Vercel Production without Redis, fail closed cleanly (return null).
  const isLocalDev = process.env.NODE_ENV !== "production";
  const isSingleInstance = process.env.QUOTA_MODE === "single_instance";

  if (isLocalDev || isSingleInstance) {
    cachedDefaultBackend = createMemoryQuotaBackend();
    return cachedDefaultBackend;
  }

  cachedDefaultBackend = null;
  return null;
}

export interface QuotaOptions {
  backend?: QuotaBackend | null;
  perIpPerMinute?: number;
  globalDailyLimit?: number;
}

/**
 * Checks & consumes 1 AI call slot atomically (Invariant #2).
 * Must be invoked per actual LLM call (including retries).
 * Fails closed (503) if quota store is unavailable or unconfigured in multi-instance production.
 */
export async function checkAtomicQuota(
  clientIp: string,
  options?: QuotaOptions
): Promise<QuotaCheckResult> {
  const backend =
    options && "backend" in options ? options.backend : getDefaultBackend();

  const perIpPerMinute =
    options?.perIpPerMinute ??
    Number(process.env.QUOTA_PER_IP_PER_MINUTE || 10);
  const globalDailyLimit =
    options?.globalDailyLimit ??
    Number(process.env.QUOTA_GLOBAL_DAILY_AI_CALLS || 250);

  if (!backend) {
    return {
      allowed: false,
      status: 503,
      reason: "QUOTA_STORE_UNCONFIGURED",
      message:
        "Chưa cấu hình kho quota Redis dùng chung (fail-closed để bảo vệ hạn mức API). Bạn vẫn có thể thử đầy đủ bộ Preset HACK@HUSTLY ở chế độ Demo Snapshot.",
    };
  }

  const today = new Date().toISOString().slice(0, 10);
  const safeIp = (clientIp || "unknown").replace(/[^a-zA-Z0-9.:_-]/g, "_").slice(0, 64);
  const ipKey = `hrl:ip:${safeIp}`;
  const dayKey = `hrl:day:${today}`;

  try {
    const [code, , dayCount] = await backend.evalAtomic(
      ipKey,
      dayKey,
      perIpPerMinute,
      globalDailyLimit,
      60,
      86_400
    );

    if (code === 1) {
      return {
        allowed: true,
        status: 200,
        remainingDaily: Math.max(0, globalDailyLimit - dayCount),
      };
    }

    if (code === -1) {
      return {
        allowed: false,
        status: 429,
        reason: "DAILY_BUDGET_EXCEEDED",
        remainingDaily: 0,
        message:
          "Hệ thống đã chạm hạn mức gọi AI trong ngày. Bạn vẫn có thể mở chế độ Demo Snapshot cho bộ 5 đội mẫu HACK@HUSTLY.",
      };
    }

    return {
      allowed: false,
      status: 429,
      reason: "IP_RATE_LIMIT",
      remainingDaily: Math.max(0, globalDailyLimit - dayCount),
      message: `Bạn đang thao tác hơi nhanh (tối đa ${perIpPerMinute} lượt AI/phút). Vui lòng đợi vài giây rồi thử lại.`,
    };
  } catch {
    return {
      allowed: false,
      status: 503,
      reason: "QUOTA_STORE_UNAVAILABLE",
      message:
        "Kho kiểm soát quota tạm gián đoạn — hệ thống chủ động ngừng gọi AI (fail-closed). Chế độ Demo Snapshot cho bộ Preset vẫn hoạt động độc lập.",
    };
  }
}

export function extractClientIp(headers: Headers): string {
  const fwd = headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return headers.get("x-real-ip")?.trim() || "127.0.0.1";
}

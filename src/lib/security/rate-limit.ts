export type RateLimitMode = "upstash-redis" | "memory-fallback";

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSec: number;
  mode: RateLimitMode;
}

interface Bucket {
  count: number;
  resetAt: number;
}

/**
 * In-memory fallback map. Best-effort per serverless instance only.
 * Configure UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN for true
 * globally distributed rate limiting across Vercel/serverless instances.
 */
const buckets = new Map<string, Bucket>();
let dailyCounter: { date: string; count: number } = {
  date: new Date().toISOString().slice(0, 10),
  count: 0,
};

const DEFAULT_MAX = 30;
const DEFAULT_WINDOW_MS = 60_000;

export function getRateLimitMode(): RateLimitMode {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  return url && token ? "upstash-redis" : "memory-fallback";
}

function checkMemoryRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): RateLimitResult {
  const now = Date.now();
  if (buckets.size > 2_000) {
    for (const [k, v] of buckets.entries()) {
      if (v.resetAt <= now) buckets.delete(k);
    }
  }

  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return {
      allowed: true,
      remaining: Math.max(0, maxRequests - 1),
      retryAfterSec: 0,
      mode: "memory-fallback",
    };
  }

  if (existing.count >= maxRequests) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
      mode: "memory-fallback",
    };
  }

  existing.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - existing.count),
    retryAfterSec: 0,
    mode: "memory-fallback",
  };
}

/**
 * Synchronous per-instance rate check (preserved for backward compatibility).
 */
export function checkRateLimit(
  key: string,
  maxRequests = Number(process.env.RATE_LIMIT_MAX_REQUESTS) || DEFAULT_MAX,
  windowMs = Number(process.env.RATE_LIMIT_WINDOW_MS) || DEFAULT_WINDOW_MS
): RateLimitResult {
  return checkMemoryRateLimit(key, maxRequests, windowMs);
}

/**
 * Distributed rate limiter using Upstash Redis REST pipeline when configured,
 * falling back cleanly to in-memory limiting when unconfigured or unreachable.
 */
export async function checkDistributedRateLimit(
  key: string,
  maxRequests = Number(process.env.RATE_LIMIT_MAX_REQUESTS) || DEFAULT_MAX,
  windowMs = Number(process.env.RATE_LIMIT_WINDOW_MS) || DEFAULT_WINDOW_MS
): Promise<RateLimitResult> {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();

  if (!url || !token) {
    return checkMemoryRateLimit(key, maxRequests, windowMs);
  }

  const windowSec = Math.max(1, Math.ceil(windowMs / 1000));
  const redisKey = `ara:rl:${key}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3_000);

  try {
    const res = await fetch(`${url.replace(/\/$/, "")}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([
        ["INCR", redisKey],
        ["EXPIRE", redisKey, windowSec, "NX"],
        ["TTL", redisKey],
      ]),
      signal: controller.signal,
      cache: "no-store",
    });

    if (!res.ok) {
      return checkMemoryRateLimit(key, maxRequests, windowMs);
    }

    const json = (await res.json()) as Array<{ result?: number }>;
    const count = Number(json[0]?.result ?? 1);
    const ttl = Math.max(1, Number(json[2]?.result ?? windowSec));

    if (count > maxRequests) {
      return {
        allowed: false,
        remaining: 0,
        retryAfterSec: ttl,
        mode: "upstash-redis",
      };
    }

    return {
      allowed: true,
      remaining: Math.max(0, maxRequests - count),
      retryAfterSec: 0,
      mode: "upstash-redis",
    };
  } catch {
    return checkMemoryRateLimit(key, maxRequests, windowMs);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Best-effort daily request budget guard to prevent runaway AI spend.
 */
export function checkDailyRequestBudget(
  maxDaily = Number(process.env.AI_DAILY_REQUEST_CAP) || 200
): { allowed: boolean; used: number; limit: number } {
  const today = new Date().toISOString().slice(0, 10);
  if (dailyCounter.date !== today) {
    dailyCounter = { date: today, count: 0 };
  }
  if (dailyCounter.count >= maxDaily) {
    return { allowed: false, used: dailyCounter.count, limit: maxDaily };
  }
  dailyCounter.count += 1;
  return { allowed: true, used: dailyCounter.count, limit: maxDaily };
}

export function __resetRateLimitForTests(): void {
  buckets.clear();
  dailyCounter = { date: new Date().toISOString().slice(0, 10), count: 0 };
}

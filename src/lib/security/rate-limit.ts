interface Bucket {
  count: number;
  resetAt: number;
}

/**
 * Best-effort in-memory per-IP rate limiter.
 * On serverless hosts (Vercel/Netlify), instances do not share memory;
 * always pair this with provider-side spending caps.
 */
const buckets = new Map<string, Bucket>();

const DEFAULT_MAX = 30;
const DEFAULT_WINDOW_MS = 60_000;

export function checkRateLimit(
  key: string,
  maxRequests = Number(process.env.RATE_LIMIT_MAX_REQUESTS) || DEFAULT_MAX,
  windowMs = Number(process.env.RATE_LIMIT_WINDOW_MS) || DEFAULT_WINDOW_MS
): { allowed: boolean; remaining: number; retryAfterSec: number } {
  const now = Date.now();

  // Opportunistic cleanup to prevent unbounded memory growth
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
    };
  }

  if (existing.count >= maxRequests) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  existing.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - existing.count),
    retryAfterSec: 0,
  };
}

export function __resetRateLimitForTests(): void {
  buckets.clear();
}

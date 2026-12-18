/**
 * Bounded in-memory fixed-window rate limiter for single-instance Render MVP.
 * Limitations: resets on process restart and does not coordinate across multiple
 * horizontal instances (scalable public deployments require Redis or an API gateway).
 */

interface RateLimitBucket {
  count: number;
  resetAtMs: number;
}

const MAX_TRACKED_KEYS = 1000;
const buckets = new Map<string, RateLimitBucket>();

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

function pruneExpired(nowMs: number): void {
  for (const [key, bucket] of buckets.entries()) {
    if (nowMs >= bucket.resetAtMs) {
      buckets.delete(key);
    }
  }
  // Evict oldest keys if still above bound
  if (buckets.size >= MAX_TRACKED_KEYS) {
    const excess = buckets.size - MAX_TRACKED_KEYS + 1;
    let removed = 0;
    for (const key of buckets.keys()) {
      buckets.delete(key);
      removed += 1;
      if (removed >= excess) break;
    }
  }
}

export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number,
  nowMs = Date.now()
): RateLimitResult {
  pruneExpired(nowMs);

  const existing = buckets.get(key);
  if (!existing || nowMs >= existing.resetAtMs) {
    buckets.set(key, {
      count: 1,
      resetAtMs: nowMs + windowMs,
    });
    return {
      allowed: true,
      remaining: Math.max(0, maxRequests - 1),
      retryAfterSeconds: 0,
    };
  }

  if (existing.count >= maxRequests) {
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((existing.resetAtMs - nowMs) / 1000)
    );
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
    };
  }

  existing.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - existing.count),
    retryAfterSeconds: 0,
  };
}

export function resetRateLimiterForTesting(): void {
  buckets.clear();
}

/**
 * Extracts a client identifier from trusted Render/reverse-proxy headers.
 * Uses the rightmost non-empty hop in x-forwarded-for (appended by the trusted
 * edge proxy) rather than blindly trusting a client-spoofed leftmost header.
 */
export function getClientIdentity(headers: Headers): string {
  const xff = headers.get("x-forwarded-for");
  if (xff) {
    const parts = xff
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length > 0) {
      return parts[parts.length - 1];
    }
  }
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) {
    return realIp;
  }
  return "anonymous-client";
}

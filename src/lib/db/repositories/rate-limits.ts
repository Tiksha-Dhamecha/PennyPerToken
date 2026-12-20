import { dbQuery } from "../client";

export interface PersistentRateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

/**
 * Atomically increments a fixed-window rate-limit counter in PostgreSQL and
 * performs bounded cleanup of expired rows.
 */
export async function checkPersistentRateLimit(params: {
  bucketKey: string;
  endpoint: string;
  maxRequests: number;
  windowMs: number;
  nowMs?: number;
}): Promise<PersistentRateLimitResult> {
  const nowMs = params.nowMs ?? Date.now();
  const windowStartMs = Math.floor(nowMs / params.windowMs) * params.windowMs;
  const resetAtMs = windowStartMs + params.windowMs;
  const expiresAtIso = new Date(resetAtMs).toISOString();

  // Opportunistic bounded cleanup of expired buckets (~5% of requests)
  // to avoid an extra full cross-region DB round trip on every API call.
  if (Math.random() < 0.05) {
    void dbQuery(
      `DELETE FROM public.rate_limits
       WHERE (bucket_key, endpoint, window_start_ms) IN (
         SELECT bucket_key, endpoint, window_start_ms
         FROM public.rate_limits
         WHERE expires_at < NOW()
         LIMIT 50
       )`
    ).catch(() => {
      // Non-critical housekeeping
    });
  }

  const result = await dbQuery<{ request_count: number }>(
    `INSERT INTO public.rate_limits (
      bucket_key, endpoint, window_start_ms, request_count, expires_at
    ) VALUES ($1, $2, $3, 1, $4)
    ON CONFLICT (bucket_key, endpoint, window_start_ms)
    DO UPDATE SET request_count = public.rate_limits.request_count + 1
    RETURNING request_count`,
    [params.bucketKey, params.endpoint, windowStartMs, expiresAtIso]
  );

  const count = result.rows[0]?.request_count ?? 1;
  if (count > params.maxRequests) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((resetAtMs - nowMs) / 1000)),
    };
  }

  return {
    allowed: true,
    remaining: Math.max(0, params.maxRequests - count),
    retryAfterSeconds: 0,
  };
}

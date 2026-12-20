import { createHmac } from "node:crypto";
import { checkPersistentRateLimit, isDatabaseConfigured } from "@/lib/db";
import { checkRateLimit, getClientIdentity, type RateLimitResult } from "./rate-limit";

const DEV_EPHEMERAL_SECRET = "pennypertoken-dev-only-rate-limit-key";

function getRateLimitSecret(): string {
  return (
    process.env.RATE_LIMIT_SECRET?.trim() ||
    (process.env.NODE_ENV === "production" ? "unconfigured-rate-limit-secret" : DEV_EPHEMERAL_SECRET)
  );
}

/**
 * Computes a privacy-preserving HMAC-SHA256 digest of the client IP using a
 * server-side secret so raw IP addresses are never stored in PostgreSQL.
 */
export function hashClientIdentity(headers: Headers): string {
  const rawIp = getClientIdentity(headers);
  const secret = getRateLimitSecret();
  return createHmac("sha256", secret).update(rawIp).digest("hex");
}

/**
 * Uses persistent PostgreSQL rate limiting when DATABASE_URL is configured;
 * falls back to bounded in-memory rate limiting only if DB is not configured
 * or when failClosed is false and DB is temporarily unreachable.
 */
export async function enforceRateLimit(params: {
  headers: Headers;
  endpoint: string;
  maxRequests: number;
  windowMs: number;
  failClosedOnDbError?: boolean;
}): Promise<RateLimitResult & { persistent: boolean }> {
  const bucketKey = hashClientIdentity(params.headers);

  if (isDatabaseConfigured()) {
    try {
      const result = await checkPersistentRateLimit({
        bucketKey,
        endpoint: params.endpoint,
        maxRequests: params.maxRequests,
        windowMs: params.windowMs,
      });
      return { ...result, persistent: true };
    } catch (error) {
      if (params.failClosedOnDbError) {
        throw error;
      }
      // Degrade gracefully to bounded in-memory limiter for non-AI routes
      const fallback = checkRateLimit(
        `${params.endpoint}:${bucketKey}`,
        params.maxRequests,
        params.windowMs
      );
      return { ...fallback, persistent: false };
    }
  }

  const memResult = checkRateLimit(
    `${params.endpoint}:${bucketKey}`,
    params.maxRequests,
    params.windowMs
  );
  return { ...memResult, persistent: false };
}

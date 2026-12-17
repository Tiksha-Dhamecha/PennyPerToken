import type { CachePricing, CostEngineWorkloadInput } from "@/types";
import { percentToFraction } from "./arithmetic";

export interface ResolvedCacheAssumptions {
  ok: true;
  prefixTokensPerRequest: number;
  cacheHitFraction: number;
  cacheWriteFraction: number;
  assumptions: string[];
}

export interface UnresolvedCacheAssumptions {
  ok: false;
  status: "conditional" | "ineligible" | "unavailable";
  reason: string;
}

export type CacheAssumptionResolution =
  | ResolvedCacheAssumptions
  | UnresolvedCacheAssumptions;

/**
 * Resolves per-request cached prefix tokens from explicit cachedPrefixTokens
 * or repeatedInputPrefixPercent (0..100 of avgInputTokens).
 */
export function resolveCachedPrefixTokens(
  input: CostEngineWorkloadInput
): number {
  if (input.cachedPrefixTokens !== undefined) {
    return input.cachedPrefixTokens;
  }
  const repeatedFraction = percentToFraction(
    input.repeatedInputPrefixPercent ?? 0
  );
  return input.avgInputTokens * repeatedFraction;
}

/**
 * Unified cache-assumption resolver shared across baseline, caching, batch,
 * off-peak, model-switch, routing, and combined optimization services.
 *
 * Denominator conventions:
 * - `repeatedInputPrefixPercent` (0..100): percentage of `avgInputTokens`.
 * - `existingCacheUsagePercent` (0..100): percentage of `monthlyRequests`.
 * - `cacheHitRatePercent` (0..100): percentage of reusable prefix tokens in cached requests.
 * - `cacheWriteRatePercent` (0..100): percentage of reusable prefix tokens in cached requests.
 * - `cacheRefreshesPerMonth`: refresh events per month, normalized by `monthlyRequests * cacheUsageFraction`.
 */
export function resolveCacheAssumptions(params: {
  input: CostEngineWorkloadInput;
  cachePricing: CachePricing;
  cacheUsageFraction: number;
}): CacheAssumptionResolution {
  const { input, cachePricing, cacheUsageFraction } = params;
  const prefixTokensPerRequest = resolveCachedPrefixTokens(input);

  if (cacheUsageFraction <= 0 || prefixTokensPerRequest <= 0) {
    return {
      ok: true,
      prefixTokensPerRequest: 0,
      cacheHitFraction: 0,
      cacheWriteFraction: 0,
      assumptions: [],
    };
  }

  if (input.cacheHitRatePercent === undefined) {
    return {
      ok: false,
      status: "conditional",
      reason:
        "cacheHitRatePercent is required when prompt caching is active (do not silently assume 100% cache hits).",
    };
  }

  const cacheHitFraction = percentToFraction(input.cacheHitRatePercent);

  let derivedWriteFraction: number | null = null;
  if (input.cacheRefreshesPerMonth !== undefined) {
    const cachedRequests = input.monthlyRequests * cacheUsageFraction;
    if (cachedRequests > 0) {
      derivedWriteFraction = input.cacheRefreshesPerMonth / cachedRequests;
    } else {
      derivedWriteFraction = 0;
    }
  }

  const explicitWriteFraction =
    input.cacheWriteRatePercent !== undefined
      ? percentToFraction(input.cacheWriteRatePercent)
      : null;

  if (
    explicitWriteFraction !== null &&
    derivedWriteFraction !== null &&
    Math.abs(explicitWriteFraction - derivedWriteFraction) > 1e-6
  ) {
    return {
      ok: false,
      status: "ineligible",
      reason: `Conflicting cache write assumptions: explicit cacheWriteRatePercent (${input.cacheWriteRatePercent}%) differs from cacheRefreshesPerMonth-derived rate (${(derivedWriteFraction * 100).toFixed(2)}%).`,
    };
  }

  let cacheWriteFraction: number;
  if (explicitWriteFraction !== null) {
    cacheWriteFraction = explicitWriteFraction;
  } else if (derivedWriteFraction !== null) {
    cacheWriteFraction = derivedWriteFraction;
  } else if (
    cachePricing.writePricingMode === "replacement_rate" ||
    cachePricing.writePricingMode === "multiplier_of_input"
  ) {
    return {
      ok: false,
      status: "conditional",
      reason:
        "cacheWriteRatePercent or cacheRefreshesPerMonth is required when provider cache-write pricing applies (do not silently assume zero cache writes).",
    };
  } else {
    cacheWriteFraction = 0;
  }

  if (cacheHitFraction + cacheWriteFraction > 1 + 1e-9) {
    return {
      ok: false,
      status: "ineligible",
      reason: `Inconsistent cache token partition: cache hit rate (${(cacheHitFraction * 100).toFixed(2)}%) + cache write rate (${(cacheWriteFraction * 100).toFixed(2)}%) exceeds 100% of reusable prefix tokens.`,
    };
  }

  const assumptions: string[] = [
    `Cache partition on ${prefixTokensPerRequest} prefix tokens: ${(cacheHitFraction * 100).toFixed(1)}% hit, ${(cacheWriteFraction * 100).toFixed(1)}% write.`,
  ];

  return {
    ok: true,
    prefixTokensPerRequest,
    cacheHitFraction,
    cacheWriteFraction,
    assumptions,
  };
}

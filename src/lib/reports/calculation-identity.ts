import type { CostEngineWorkloadInput } from "@/types";

/**
 * Pure, browser-safe canonical calculation identity derived from every
 * financially relevant normalized workload input and the pricing snapshot date.
 *
 * Guarantees:
 * - Identical inputs + pricing date => identical identity (safe idempotency for retries/refreshes).
 * - Any change to requests, tokens, model, task, quality, caching, batch, routing,
 *   off-peak, capabilities, allowedProviders, or reportPricingDate => distinct identity.
 * - Independent of the engine's static default reportId ("report-deterministic").
 */
export function computeCalculationIdentity(
  workloads: readonly CostEngineWorkloadInput[],
  reportPricingDate: string
): string {
  const normalized = workloads.map((w) => ({
    taskType: w.taskType,
    currentModelId: w.currentModelId,
    monthlyRequests: w.monthlyRequests,
    avgInputTokens: w.avgInputTokens,
    avgOutputTokens: w.avgOutputTokens,
    qualityRequirement: w.qualityRequirement,
    reportPricingDate: w.reportPricingDate,
    batchEligibleRequestPercent: w.batchEligibleRequestPercent ?? null,
    repeatedInputPrefixPercent: w.repeatedInputPrefixPercent ?? null,
    existingCacheUsagePercent: w.existingCacheUsagePercent ?? null,
    existingBatchUsagePercent: w.existingBatchUsagePercent ?? null,
    existingOffPeakUsagePercent: w.existingOffPeakUsagePercent ?? null,
    offPeakEligibleRequestPercent: w.offPeakEligibleRequestPercent ?? null,
    cacheHitRatePercent: w.cacheHitRatePercent ?? null,
    cacheWriteRatePercent: w.cacheWriteRatePercent ?? null,
    cacheRefreshesPerMonth: w.cacheRefreshesPerMonth ?? null,
    cacheTtl: w.cacheTtl ?? null,
    cacheStorageHoursPerMonth: w.cacheStorageHoursPerMonth ?? null,
    cachedPrefixTokens: w.cachedPrefixTokens ?? null,
    cacheInstanceMode: w.cacheInstanceMode ?? null,
    easyRequestPercent: w.easyRequestPercent ?? null,
    easyRequestQualityRequirement: w.easyRequestQualityRequirement ?? null,
    easyRequestRequireToolCalling: w.easyRequestRequireToolCalling ?? null,
    easyRequestRequireStructuredOutputs:
      w.easyRequestRequireStructuredOutputs ?? null,
    requireToolCalling: w.requireToolCalling ?? null,
    requireStructuredOutputs: w.requireStructuredOutputs ?? null,
    latencySensitive: w.latencySensitive ?? null,
    allowBatchDespiteLatency: w.allowBatchDespiteLatency ?? null,
    allowedProviders: w.allowedProviders
      ? [...w.allowedProviders].sort()
      : null,
    assumeConstantTokensAcrossModels:
      w.assumeConstantTokensAcrossModels ?? null,
    acknowledgeConstantTokens: w.acknowledgeConstantTokens ?? null,
  }));

  const canonical = JSON.stringify({
    pricingDate: reportPricingDate,
    workloads: normalized,
  });

  // Two independent 32-bit FNV-1a passes + length for a compact, collision-resistant key
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < canonical.length; i += 1) {
    const code = canonical.charCodeAt(i);
    h1 ^= code;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= code ^ (i & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const part1 = (h1 >>> 0).toString(16).padStart(8, "0");
  const part2 = (h2 >>> 0).toString(16).padStart(8, "0");
  return `calc-${part1}${part2}-${canonical.length}`;
}

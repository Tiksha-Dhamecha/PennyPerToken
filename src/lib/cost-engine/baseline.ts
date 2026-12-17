import { getApplicablePricing, type ApplicablePricing } from "@/lib/models";
import type {
  CalculationTrace,
  CostEngineWorkloadInput,
  ModelRecord,
  ServiceTier,
  WorkloadBaselineResult,
} from "@/types";
import {
  calculateStorageCostUsd,
  calculateTokenCostUsd,
  percentToFraction,
  sumNumbers,
} from "./arithmetic";
import type { ValidatedWorkload } from "./validation";

export interface SegmentComputeResult {
  ok: true;
  trace: CalculationTrace;
  warnings: string[];
}

export interface SegmentComputeIncomplete {
  ok: false;
  missingRequirements: string[];
}

export type SegmentResult = SegmentComputeResult | SegmentComputeIncomplete;

/**
 * Resolves the effective cache-write rate (replacement or surcharge) for a
 * given ApplicablePricing record and optional TTL.
 */
export function resolveCacheWriteRate(
  pricing: ApplicablePricing,
  serviceTier: ServiceTier,
  cacheTtl?: string
): {
  ok: boolean;
  isReplacement: boolean;
  ratePerMillion: number | null;
  ttlUsed: string | null;
  reason?: string;
} {
  const mode = pricing.cachePricing.writePricingMode;
  if (mode === "no_extra_write_fee") {
    return {
      ok: true,
      isReplacement: false,
      ratePerMillion: 0,
      ttlUsed: null,
    };
  }

  if (mode === "unverified" || mode === "not_applicable") {
    return {
      ok: false,
      isReplacement: false,
      ratePerMillion: null,
      ttlUsed: null,
      reason: `Cache-write pricing mode is "${mode}" for "${pricing.modelId}".`,
    };
  }

  const writeMap = pricing.effectiveCacheWritePerMillionByTtl;
  const availableTtls = Object.keys(writeMap);

  // If Gemini 4 batch is exempt from write fee, writeMap is empty
  if (
    serviceTier === "batch" &&
    pricing.cachePricing.batchCompatibility === "exempt_from_write_fee"
  ) {
    return {
      ok: true,
      isReplacement: false,
      ratePerMillion: 0,
      ttlUsed: null,
    };
  }

  if (availableTtls.length === 0) {
    return {
      ok: false,
      isReplacement: mode === "replacement_rate" || mode === "multiplier_of_input",
      ratePerMillion: null,
      ttlUsed: null,
      reason: `No cache-write TTL rates are available for "${pricing.modelId}" on tier "${serviceTier}".`,
    };
  }

  const selectedTtl = cacheTtl ?? availableTtls[0];
  const rate = writeMap[selectedTtl];

  if (rate === null || rate === undefined) {
    return {
      ok: false,
      isReplacement: mode === "replacement_rate" || mode === "multiplier_of_input",
      ratePerMillion: null,
      ttlUsed: selectedTtl,
      reason: `Cache-write rate for TTL "${selectedTtl}" is unverified (null) on "${pricing.modelId}" (${serviceTier}).`,
    };
  }

  return {
    ok: true,
    isReplacement: mode === "replacement_rate" || mode === "multiplier_of_input",
    ratePerMillion: rate,
    ttlUsed: selectedTtl,
  };
}

/**
 * Computes a single mutually-exclusive traffic segment (standard, batch, or off_peak)
 * with optional caching token partitioning.
 */
export function computeTrafficSegment(params: {
  segmentLabel: string;
  model: ModelRecord;
  reportDate: string;
  serviceTier: ServiceTier;
  requests: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  perRequestContextTokens: number;
  cacheUsageFraction: number;
  cachedPrefixTokensPerRequest: number;
  cacheHitRateFraction: number;
  cacheWriteRateFraction: number;
  cacheTtl?: string;
  cacheStorageHoursPerMonth?: number;
  extraAssumptions?: string[];
}): SegmentResult {
  const pricingRes = getApplicablePricing(
    params.model.id,
    params.reportDate,
    params.perRequestContextTokens,
    params.serviceTier,
    [params.model]
  );

  if (!pricingRes.ok) {
    return {
      ok: false,
      missingRequirements: [pricingRes.error.message],
    };
  }

  const pricing = pricingRes.value;
  const totalInputTokens = params.requests * params.avgInputTokens;
  const outputTokens = params.requests * params.avgOutputTokens;

  let cacheReadTokens = 0;
  let cacheWriteTokens = 0;
  let ordinaryInputTokens = totalInputTokens;
  let cacheReadCostUsd = 0;
  let cacheWriteCostUsd = 0;
  let cacheStorageCostUsd = 0;
  let cachedStorageTokenHours = 0;
  let effectiveWriteRate: number | null = null;

  const assumptions = [...(params.extraAssumptions ?? []), ...pricing.assumptions];
  const warnings: string[] = [];

  if (
    params.cacheUsageFraction > 0 &&
    params.cachedPrefixTokensPerRequest > 0 &&
    params.requests > 0
  ) {
    if (pricing.cachePricing.supportStatus !== "supported") {
      return {
        ok: false,
        missingRequirements: [
          `Prompt caching is ${pricing.cachePricing.supportStatus} for "${params.model.id}".`,
        ],
      };
    }

    if (pricing.effectiveCacheReadPerMillion === null) {
      return {
        ok: false,
        missingRequirements: [
          `Cache-read rate is unverified (null) for "${params.model.id}" on tier "${params.serviceTier}".`,
        ],
      };
    }

    const minTokens = pricing.cachePricing.minimumCacheableTokens ?? 0;
    if (params.cachedPrefixTokensPerRequest < minTokens) {
      warnings.push(
        `Prefix (${params.cachedPrefixTokensPerRequest} tokens) is below minimum cacheable threshold (${minTokens} tokens) for "${params.model.id}"; billed at ordinary input rate.`
      );
    } else {
      const eligiblePrefixPool =
        params.requests *
        params.cacheUsageFraction *
        params.cachedPrefixTokensPerRequest;

      cacheReadTokens = eligiblePrefixPool * params.cacheHitRateFraction;
      cacheWriteTokens = eligiblePrefixPool * params.cacheWriteRateFraction;
      ordinaryInputTokens = Math.max(
        0,
        totalInputTokens - cacheReadTokens - cacheWriteTokens
      );

      cacheReadCostUsd = calculateTokenCostUsd(
        cacheReadTokens,
        pricing.effectiveCacheReadPerMillion
      );

      if (cacheWriteTokens > 0) {
        const writeInfo = resolveCacheWriteRate(
          pricing,
          params.serviceTier,
          params.cacheTtl
        );
        if (!writeInfo.ok || writeInfo.ratePerMillion === null) {
          return {
            ok: false,
            missingRequirements: [
              writeInfo.reason ??
                `Missing cache-write rate for "${params.model.id}".`,
            ],
          };
        }
        effectiveWriteRate = writeInfo.ratePerMillion;
        if (writeInfo.isReplacement) {
          // Replacement pricing: charge write rate once, NOT ordinary input + write rate
          cacheWriteCostUsd = calculateTokenCostUsd(
            cacheWriteTokens,
            writeInfo.ratePerMillion
          );
        } else {
          // Surcharge-based or zero-extra-write-fee: standard input + surcharge
          cacheWriteCostUsd = calculateTokenCostUsd(
            cacheWriteTokens,
            pricing.effectivePricing.inputPerMillion + writeInfo.ratePerMillion
          );
        }
      }

      // Explicit storage cost if applicable
      const storageRate = pricing.cachePricing.storagePerMillionTokensPerHour;
      if (storageRate === null && params.cacheStorageHoursPerMonth) {
        return {
          ok: false,
          missingRequirements: [
            `Cache storage rate is unverified (null) for "${params.model.id}".`,
          ],
        };
      }
      if (storageRate !== null && storageRate > 0) {
        if (params.cacheStorageHoursPerMonth === undefined) {
          return {
            ok: false,
            missingRequirements: [
              `Model "${params.model.id}" charges $${storageRate}/1M cached tokens/hour; cacheStorageHoursPerMonth is required.`,
            ],
          };
        }
        cachedStorageTokenHours =
          params.cachedPrefixTokensPerRequest * params.cacheStorageHoursPerMonth;
        cacheStorageCostUsd = calculateStorageCostUsd(
          cachedStorageTokenHours,
          storageRate
        );
      }
    }
  }

  const ordinaryInputCostUsd = calculateTokenCostUsd(
    ordinaryInputTokens,
    pricing.effectivePricing.inputPerMillion
  );
  const outputCostUsd = calculateTokenCostUsd(
    outputTokens,
    pricing.effectivePricing.outputPerMillion
  );
  const totalMonthlyCostUsd = sumNumbers([
    ordinaryInputCostUsd,
    cacheReadCostUsd,
    cacheWriteCostUsd,
    cacheStorageCostUsd,
    outputCostUsd,
  ]);

  return {
    ok: true,
    warnings,
    trace: {
      segmentLabel: params.segmentLabel,
      modelId: params.model.id,
      apiModelId: params.model.apiModelId,
      provider: params.model.provider,
      reportDate: params.reportDate,
      pricingVersionId: pricing.pricingVersionId,
      contextTierId: pricing.contextTierId,
      serviceTier: params.serviceTier,
      tokens: {
        monthlyRequests: params.requests,
        perRequestContextTokens: params.perRequestContextTokens,
        totalInputTokens,
        ordinaryInputTokens,
        cacheReadTokens,
        cacheWriteTokens,
        outputTokens,
        cachedStorageTokenHours,
      },
      rates: {
        inputRatePerMillion: pricing.effectivePricing.inputPerMillion,
        outputRatePerMillion: pricing.effectivePricing.outputPerMillion,
        cacheReadRatePerMillion: pricing.effectiveCacheReadPerMillion,
        cacheWriteRatePerMillion: effectiveWriteRate,
        storageRatePerMillionPerHour:
          pricing.cachePricing.storagePerMillionTokensPerHour,
      },
      costs: {
        ordinaryInputCostUsd,
        cacheReadCostUsd,
        cacheWriteCostUsd,
        cacheStorageCostUsd,
        outputCostUsd,
        totalMonthlyCostUsd,
      },
      assumptions,
      warnings,
      sourceUrls: pricing.sourceUrls,
    },
  };
}

/**
 * Resolves per-request cached prefix tokens from explicit cachedPrefixTokens
 * or repeatedInputPrefixPercent.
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
 * Calculates both the current actual monthly baseline (respecting existing
 * caching, batch, and off-peak usage) and the hypothetical unoptimized standard baseline.
 */
export function calculateWorkloadBaseline(
  validated: ValidatedWorkload
): WorkloadBaselineResult {
  const { input, model, perRequestInputTokensForTier, fractionalTokenAssumptions } =
    validated;

  // 1. Hypothetical completely unoptimized standard-rate baseline
  const unoptimizedRes = computeTrafficSegment({
    segmentLabel: "Unoptimized Standard Baseline",
    model,
    reportDate: input.reportPricingDate,
    serviceTier: "standard",
    requests: input.monthlyRequests,
    avgInputTokens: input.avgInputTokens,
    avgOutputTokens: input.avgOutputTokens,
    perRequestContextTokens: perRequestInputTokensForTier,
    cacheUsageFraction: 0,
    cachedPrefixTokensPerRequest: 0,
    cacheHitRateFraction: 0,
    cacheWriteRateFraction: 0,
    extraAssumptions: fractionalTokenAssumptions,
  });

  if (!unoptimizedRes.ok) {
    return {
      workloadId: input.id,
      status: "unavailable",
      currentMonthlyCostUsd: null,
      unoptimizedStandardMonthlyCostUsd: null,
      traces: [],
      unoptimizedTrace: null,
      missingRequirements: unoptimizedRes.missingRequirements,
      assumptions: [...fractionalTokenAssumptions],
      warnings: [],
    };
  }

  // 2. Current actual baseline (partitioned into existing batch, off-peak, standard)
  const existingBatchFrac = percentToFraction(
    input.existingBatchUsagePercent ?? 0
  );
  const existingOffPeakFrac = percentToFraction(
    input.existingOffPeakUsagePercent ?? 0
  );
  const existingStandardFrac = Math.max(
    0,
    1 - existingBatchFrac - existingOffPeakFrac
  );

  const existingCacheFrac = percentToFraction(
    input.existingCacheUsagePercent ?? 0
  );
  const cachedPrefixTokensPerRequest = resolveCachedPrefixTokens(input);
  const hitFrac =
    existingCacheFrac > 0
      ? percentToFraction(input.cacheHitRatePercent ?? 100)
      : 0;
  const writeFrac =
    existingCacheFrac > 0
      ? percentToFraction(input.cacheWriteRatePercent ?? 0)
      : 0;

  const segments: { label: string; tier: ServiceTier; fraction: number }[] = [];
  if (existingBatchFrac > 0) {
    segments.push({
      label: "Existing Batch Traffic",
      tier: "batch",
      fraction: existingBatchFrac,
    });
  }
  if (existingOffPeakFrac > 0) {
    segments.push({
      label: "Existing Off-Peak Traffic",
      tier: "off_peak",
      fraction: existingOffPeakFrac,
    });
  }
  if (existingStandardFrac > 0 || segments.length === 0) {
    segments.push({
      label: "Existing Standard Traffic",
      tier: "standard",
      fraction: existingStandardFrac,
    });
  }

  const traces: CalculationTrace[] = [];
  const missingRequirements: string[] = [];
  const warnings: string[] = [];
  const assumptions: string[] = [...fractionalTokenAssumptions];

  if (existingCacheFrac > 0 && input.cacheHitRatePercent === undefined) {
    assumptions.push(
      "Existing cache usage assumed 100% cache-hit rate on cached prefix because cacheHitRatePercent was not specified."
    );
  }

  for (const seg of segments) {
    const segRes = computeTrafficSegment({
      segmentLabel: seg.label,
      model,
      reportDate: input.reportPricingDate,
      serviceTier: seg.tier,
      requests: input.monthlyRequests * seg.fraction,
      avgInputTokens: input.avgInputTokens,
      avgOutputTokens: input.avgOutputTokens,
      perRequestContextTokens: perRequestInputTokensForTier,
      cacheUsageFraction: existingCacheFrac,
      cachedPrefixTokensPerRequest,
      cacheHitRateFraction: hitFrac,
      cacheWriteRateFraction: writeFrac,
      cacheTtl: input.cacheTtl,
      cacheStorageHoursPerMonth: input.cacheStorageHoursPerMonth,
      extraAssumptions: assumptions,
    });

    if (!segRes.ok) {
      missingRequirements.push(...segRes.missingRequirements);
    } else {
      traces.push(segRes.trace);
      warnings.push(...segRes.warnings);
    }
  }

  if (missingRequirements.length > 0) {
    return {
      workloadId: input.id,
      status: "incomplete",
      currentMonthlyCostUsd: null,
      unoptimizedStandardMonthlyCostUsd:
        unoptimizedRes.trace.costs.totalMonthlyCostUsd,
      traces,
      unoptimizedTrace: unoptimizedRes.trace,
      missingRequirements,
      assumptions,
      warnings,
    };
  }

  const currentMonthlyCostUsd = sumNumbers(
    traces.map((t) => t.costs.totalMonthlyCostUsd)
  );

  return {
    workloadId: input.id,
    status: "complete",
    currentMonthlyCostUsd,
    unoptimizedStandardMonthlyCostUsd:
      unoptimizedRes.trace.costs.totalMonthlyCostUsd,
    traces,
    unoptimizedTrace: unoptimizedRes.trace,
    missingRequirements: [],
    assumptions,
    warnings,
  };
}

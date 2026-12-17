import { getApplicablePricing, supportsOffPeakPricing } from "@/lib/models";
import type {
  CalculationTrace,
  ModelRecord,
  OptimizationScenarioResult,
} from "@/types";
import {
  annualizeMonthlyUsd,
  calculateSavingsPercent,
  percentToFraction,
  sumNumbers,
} from "./arithmetic";
import { computeTrafficSegment } from "./baseline";
import { resolveCacheAssumptions } from "./cache-assumptions";
import {
  buildSingleStepContribution,
  buildUnavailableScenario,
} from "./caching";
import type { ValidatedWorkload } from "./validation";

/**
 * Evaluates provider-defined off-peak scheduling optimization (e.g., DeepSeek UTC windows).
 * Distinct from batch processing.
 */
export function evaluateOffPeakScenario(params: {
  validated: ValidatedWorkload;
  targetModel: ModelRecord;
  originalMonthlyCostUsd: number;
}): OptimizationScenarioResult {
  const { validated, targetModel, originalMonthlyCostUsd } = params;
  const { input, perRequestInputTokensForTier } = validated;
  const strategyType = "off_peak" as const;
  const strategiesUsed = ["Off-Peak Scheduling"];
  const scenarioId = `off-peak-${targetModel.id}`;

  const offPeakEligiblePct = input.offPeakEligibleRequestPercent ?? 0;
  if (offPeakEligiblePct <= 0) {
    return buildUnavailableScenario({
      scenarioId,
      strategyType,
      strategiesUsed,
      targetModel,
      originalMonthlyCostUsd,
      status: "ineligible",
      reason: "offPeakEligibleRequestPercent is 0%.",
    });
  }

  if (!supportsOffPeakPricing(targetModel.id, input.reportPricingDate)) {
    return buildUnavailableScenario({
      scenarioId,
      strategyType,
      strategiesUsed,
      targetModel,
      originalMonthlyCostUsd,
      status: "ineligible",
      reason: `Off-peak pricing is not supported for "${targetModel.id}".`,
    });
  }

  const offPeakPricingRes = getApplicablePricing(
    targetModel.id,
    input.reportPricingDate,
    perRequestInputTokensForTier,
    "off_peak",
    [targetModel]
  );
  if (!offPeakPricingRes.ok) {
    return buildUnavailableScenario({
      scenarioId,
      strategyType,
      strategiesUsed,
      targetModel,
      originalMonthlyCostUsd,
      status: "unavailable",
      reason: offPeakPricingRes.error.message,
    });
  }

  const existingOffPeakPct = input.existingOffPeakUsagePercent ?? 0;
  const existingBatchPct = input.existingBatchUsagePercent ?? 0;
  const targetOffPeakPct = Math.min(
    100 - existingBatchPct,
    Math.max(existingOffPeakPct, offPeakEligiblePct)
  );
  const offPeakFrac = percentToFraction(targetOffPeakPct);
  const batchFrac = percentToFraction(existingBatchPct);
  const standardFrac = Math.max(0, 1 - offPeakFrac - batchFrac);

  const existingCacheFrac = percentToFraction(
    input.existingCacheUsagePercent ?? 0
  );
  const cacheResolved = resolveCacheAssumptions({
    input,
    cachePricing: offPeakPricingRes.value.cachePricing,
    cacheUsageFraction: existingCacheFrac,
  });

  if (!cacheResolved.ok) {
    return buildUnavailableScenario({
      scenarioId,
      strategyType,
      strategiesUsed,
      targetModel,
      originalMonthlyCostUsd,
      status: cacheResolved.status,
      reason: cacheResolved.reason,
    });
  }

  const offPeakMeta = offPeakPricingRes.value.offPeakPricing;
  const assumptions = [
    `Assumes ${targetOffPeakPct}% of requests can be scheduled within provider off-peak windows (${offPeakMeta.timezone ?? "UTC"}): ${offPeakMeta.eligibleSchedule ?? "verified off-peak schedule"}.`,
  ];
  if (offPeakMeta.holidayRules) {
    assumptions.push(offPeakMeta.holidayRules);
  }

  const cacheInstanceMode = input.cacheInstanceMode ?? "shared";
  const traces: CalculationTrace[] = [];
  const segments = [
    {
      label: "Off-Peak Scheduled Segment",
      tier: "off_peak" as const,
      requests: input.monthlyRequests * offPeakFrac,
    },
    ...(batchFrac > 0
      ? [
          {
            label: "Existing Batch Segment",
            tier: "batch" as const,
            requests: input.monthlyRequests * batchFrac,
          },
        ]
      : []),
    ...(standardFrac > 0
      ? [
          {
            label: "Peak Standard Segment",
            tier: "standard" as const,
            requests: input.monthlyRequests * standardFrac,
          },
        ]
      : []),
  ];

  let storageBilled = false;
  for (const seg of segments) {
    if (seg.requests <= 0) {
      continue;
    }
    const billStorageHere =
      cacheInstanceMode === "separate" ? true : !storageBilled;

    const segRes = computeTrafficSegment({
      segmentLabel: seg.label,
      model: targetModel,
      reportDate: input.reportPricingDate,
      serviceTier: seg.tier,
      requests: seg.requests,
      avgInputTokens: input.avgInputTokens,
      avgOutputTokens: input.avgOutputTokens,
      perRequestContextTokens: perRequestInputTokensForTier,
      cacheUsageFraction: existingCacheFrac,
      cachedPrefixTokensPerRequest: cacheResolved.prefixTokensPerRequest,
      cacheHitRateFraction: cacheResolved.cacheHitFraction,
      cacheWriteRateFraction: cacheResolved.cacheWriteFraction,
      cacheTtl: input.cacheTtl,
      cacheStorageHoursPerMonth: input.cacheStorageHoursPerMonth,
      billCacheStorage: billStorageHere,
      extraAssumptions: assumptions,
    });
    if (!segRes.ok) {
      return buildUnavailableScenario({
        scenarioId,
        strategyType,
        strategiesUsed,
        targetModel,
        originalMonthlyCostUsd,
        status: "unavailable",
        reason: segRes.missingRequirements.join("; "),
      });
    }
    if (existingCacheFrac > 0 && cacheResolved.prefixTokensPerRequest > 0) {
      storageBilled = true;
    }
    traces.push(segRes.trace);
  }

  const optimizedMonthlyCostUsd = sumNumbers(
    traces.map((t) => t.costs.totalMonthlyCostUsd)
  );
  const monthlySavingsUsd = originalMonthlyCostUsd - optimizedMonthlyCostUsd;

  if (monthlySavingsUsd <= 0) {
    return buildUnavailableScenario({
      scenarioId,
      strategyType,
      strategiesUsed,
      targetModel,
      originalMonthlyCostUsd,
      status: "ineligible",
      reason: "Off-peak scheduling produces zero or negative net monthly savings.",
    });
  }

  return {
    scenarioId,
    strategyType,
    strategiesUsed,
    targetModelId: targetModel.id,
    targetDisplayName: targetModel.displayName,
    targetProvider: targetModel.provider,
    eligibilityStatus: "eligible",
    originalMonthlyCostUsd,
    optimizedMonthlyCostUsd,
    monthlySavingsUsd,
    annualizedSavingsUsd: annualizeMonthlyUsd(monthlySavingsUsd),
    savingsPercent: calculateSavingsPercent(
      originalMonthlyCostUsd,
      monthlySavingsUsd
    ),
    contributionBreakdown: buildSingleStepContribution(
      "Off-Peak Scheduling",
      originalMonthlyCostUsd,
      optimizedMonthlyCostUsd
    ),
    evidenceStatus: targetModel.taskQualityProfiles[input.taskType].evidenceStatus,
    assessmentConfidence:
      targetModel.taskQualityProfiles[input.taskType].assessmentConfidence,
    assumptions,
    risksAndTradeOffs: [
      "Savings depend on traffic actually executing during provider-defined off-peak UTC windows.",
    ],
    exclusionReasons: [],
    sourceUrls: [...targetModel.pricingSourceUrls],
    traces,
  };
}

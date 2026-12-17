import {
  getApplicablePricing,
  supportsBatchDiscount,
  supportsBatchProcessing,
} from "@/lib/models";
import type {
  CalculationTrace,
  ModelRecord,
  OptimizationContributionStep,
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
import { buildUnavailableScenario } from "./caching";
import type { ValidatedWorkload } from "./validation";

/**
 * Evaluates asynchronous batch processing optimization for a target model.
 */
export function evaluateBatchScenario(params: {
  validated: ValidatedWorkload;
  targetModel: ModelRecord;
  originalMonthlyCostUsd: number;
  strategyType?: OptimizationScenarioResult["strategyType"];
  strategiesUsed?: string[];
  scenarioIdPrefix?: string;
  stepBeforeCostUsd?: number;
  priorSteps?: OptimizationContributionStep[];
}): OptimizationScenarioResult {
  const { validated, targetModel, originalMonthlyCostUsd } = params;
  const { input, perRequestInputTokensForTier } = validated;
  const strategyType = params.strategyType ?? "batch";
  const strategiesUsed = params.strategiesUsed ?? ["Batch Processing"];
  const scenarioId = `${params.scenarioIdPrefix ?? "batch"}-${targetModel.id}`;

  if (input.latencySensitive && !input.allowBatchDespiteLatency) {
    return buildUnavailableScenario({
      scenarioId,
      strategyType,
      strategiesUsed,
      targetModel,
      originalMonthlyCostUsd,
      status: "ineligible",
      reason:
        "Workload is marked latencySensitive; batch processing is excluded unless allowBatchDespiteLatency is true.",
    });
  }

  const batchEligiblePct = input.batchEligibleRequestPercent ?? 0;
  if (batchEligiblePct <= 0) {
    return buildUnavailableScenario({
      scenarioId,
      strategyType,
      strategiesUsed,
      targetModel,
      originalMonthlyCostUsd,
      status: "ineligible",
      reason: "batchEligibleRequestPercent is 0%.",
    });
  }

  if (!supportsBatchProcessing(targetModel.id, input.reportPricingDate)) {
    return buildUnavailableScenario({
      scenarioId,
      strategyType,
      strategiesUsed,
      targetModel,
      originalMonthlyCostUsd,
      status: "ineligible",
      reason: `Batch processing is not supported for "${targetModel.id}".`,
    });
  }

  if (!supportsBatchDiscount(targetModel.id, input.reportPricingDate)) {
    return buildUnavailableScenario({
      scenarioId,
      strategyType,
      strategiesUsed,
      targetModel,
      originalMonthlyCostUsd,
      status: "ineligible",
      reason: `Batch API is available for "${targetModel.id}", but no batch price discount applies (executes at standard rates).`,
    });
  }

  const pricingRes = getApplicablePricing(
    targetModel.id,
    input.reportPricingDate,
    perRequestInputTokensForTier,
    "batch",
    [targetModel]
  );
  if (!pricingRes.ok) {
    return buildUnavailableScenario({
      scenarioId,
      strategyType,
      strategiesUsed,
      targetModel,
      originalMonthlyCostUsd,
      status: "unavailable",
      reason: pricingRes.error.message,
    });
  }

  const existingBatchPct = input.existingBatchUsagePercent ?? 0;
  const existingOffPeakPct = input.existingOffPeakUsagePercent ?? 0;
  const targetBatchPct = Math.min(
    100 - existingOffPeakPct,
    Math.max(existingBatchPct, batchEligiblePct)
  );
  const batchFrac = percentToFraction(targetBatchPct);
  const offPeakFrac = percentToFraction(existingOffPeakPct);
  const standardFrac = Math.max(0, 1 - batchFrac - offPeakFrac);

  const existingCacheFrac = percentToFraction(
    input.existingCacheUsagePercent ?? 0
  );
  const cacheResolved = resolveCacheAssumptions({
    input,
    cachePricing: pricingRes.value.cachePricing,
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

  const batchCompatibleWithCache =
    pricingRes.value.cachePricing.batchCompatibility ===
      "combinable_documented" ||
    pricingRes.value.cachePricing.batchCompatibility === "exempt_from_write_fee";

  const assumptions: string[] = [
    `Routes ${targetBatchPct}% of requests to Batch API (${pricingRes.value.batchPricing.completionWindow ?? "24h"} completion window) and ${100 - targetBatchPct - existingOffPeakPct}% to standard synchronous tier.`,
  ];

  if (existingCacheFrac > 0 && !batchCompatibleWithCache) {
    assumptions.push(
      `Existing caching is not combined with batch pricing for "${targetModel.id}" because batch+cache compatibility is "${pricingRes.value.cachePricing.batchCompatibility}".`
    );
  }

  const segments = [
    {
      label: "Batch Eligible Segment",
      tier: "batch" as const,
      requests: input.monthlyRequests * batchFrac,
      cacheFrac: batchCompatibleWithCache ? existingCacheFrac : 0,
    },
    ...(offPeakFrac > 0
      ? [
          {
            label: "Existing Off-Peak Segment",
            tier: "off_peak" as const,
            requests: input.monthlyRequests * offPeakFrac,
            cacheFrac: existingCacheFrac,
          },
        ]
      : []),
    ...(standardFrac > 0
      ? [
          {
            label: "Remaining Standard Segment",
            tier: "standard" as const,
            requests: input.monthlyRequests * standardFrac,
            cacheFrac: existingCacheFrac,
          },
        ]
      : []),
  ];

  const cacheInstanceMode = input.cacheInstanceMode ?? "shared";
  const traces: CalculationTrace[] = [];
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
      cacheUsageFraction: seg.cacheFrac,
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
    if (seg.cacheFrac > 0 && cacheResolved.prefixTokensPerRequest > 0) {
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
      reason:
        "Batch processing produces zero or negative net monthly savings relative to current baseline.",
    });
  }

  const priorSteps = params.priorSteps ?? [];
  const beforeCost = params.stepBeforeCostUsd ?? originalMonthlyCostUsd;
  const incremental = beforeCost - optimizedMonthlyCostUsd;
  const contributionBreakdown: OptimizationContributionStep[] = [
    ...priorSteps,
    {
      stepOrder: priorSteps.length + 1,
      strategyName: "Batch Processing",
      costBeforeUsd: beforeCost,
      costAfterUsd: optimizedMonthlyCostUsd,
      incrementalSavingsUsd: incremental,
      incrementalSavingsPercent: calculateSavingsPercent(
        originalMonthlyCostUsd,
        incremental
      ),
    },
  ];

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
    contributionBreakdown,
    evidenceStatus: targetModel.taskQualityProfiles[input.taskType].evidenceStatus,
    assessmentConfidence:
      targetModel.taskQualityProfiles[input.taskType].assessmentConfidence,
    assumptions,
    risksAndTradeOffs: [
      `Asynchronous execution introduces up to ${pricingRes.value.batchPricing.completionWindow ?? "24h"} completion latency.`,
    ],
    exclusionReasons: [],
    sourceUrls: [...targetModel.pricingSourceUrls],
    traces,
  };
}

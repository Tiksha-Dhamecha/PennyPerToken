import { getApplicablePricing, isReliableForCacheSavings } from "@/lib/models";
import type {
  CalculationTrace,
  ModelRecord,
  OptimizationContributionStep,
  OptimizationScenarioResult,
  ServiceTier,
} from "@/types";
import {
  annualizeMonthlyUsd,
  calculateSavingsPercent,
  percentToFraction,
  sumNumbers,
} from "./arithmetic";
import { computeTrafficSegment } from "./baseline";
import { resolveCacheAssumptions } from "./cache-assumptions";
import type { ValidatedWorkload } from "./validation";

export function buildSingleStepContribution(
  strategyName: string,
  originalMonthlyCostUsd: number,
  optimizedMonthlyCostUsd: number
): OptimizationContributionStep[] {
  const savings = originalMonthlyCostUsd - optimizedMonthlyCostUsd;
  return [
    {
      stepOrder: 1,
      strategyName,
      costBeforeUsd: originalMonthlyCostUsd,
      costAfterUsd: optimizedMonthlyCostUsd,
      incrementalSavingsUsd: savings,
      incrementalSavingsPercent: calculateSavingsPercent(
        originalMonthlyCostUsd,
        savings
      ),
    },
  ];
}

export function buildUnavailableScenario(params: {
  scenarioId: string;
  strategyType: OptimizationScenarioResult["strategyType"];
  strategiesUsed: string[];
  targetModel: ModelRecord;
  routedEasyModelId?: string;
  originalMonthlyCostUsd: number;
  reason: string;
  status?: OptimizationScenarioResult["eligibilityStatus"];
  assumptions?: string[];
}): OptimizationScenarioResult {
  return {
    scenarioId: params.scenarioId,
    strategyType: params.strategyType,
    strategiesUsed: params.strategiesUsed,
    targetModelId: params.targetModel.id,
    targetDisplayName: params.targetModel.displayName,
    targetProvider: params.targetModel.provider,
    routedEasyModelId: params.routedEasyModelId,
    eligibilityStatus: params.status ?? "unavailable",
    originalMonthlyCostUsd: params.originalMonthlyCostUsd,
    optimizedMonthlyCostUsd: params.originalMonthlyCostUsd,
    monthlySavingsUsd: 0,
    annualizedSavingsUsd: 0,
    savingsPercent: 0,
    contributionBreakdown: [],
    evidenceStatus: "conservative_judgment",
    assessmentConfidence: "low",
    assumptions: params.assumptions ?? [],
    risksAndTradeOffs: [],
    exclusionReasons: [params.reason],
    sourceUrls: [...params.targetModel.pricingSourceUrls],
    traces: [],
  };
}

/**
 * Evaluates prompt caching optimization for a target model and workload.
 */
export function evaluateCachingScenario(params: {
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
  const strategyType = params.strategyType ?? "caching";
  const strategiesUsed = params.strategiesUsed ?? ["Prompt Caching"];
  const scenarioId = `${params.scenarioIdPrefix ?? "caching"}-${targetModel.id}`;

  const pricingRes = getApplicablePricing(
    targetModel.id,
    input.reportPricingDate,
    perRequestInputTokensForTier,
    "standard",
    [targetModel]
  );
  if (!pricingRes.ok) {
    return buildUnavailableScenario({
      scenarioId,
      strategyType,
      strategiesUsed,
      targetModel,
      originalMonthlyCostUsd,
      reason: pricingRes.error.message,
    });
  }

  const cachePricing = pricingRes.value.cachePricing;
  const rawPrefixTokens =
    input.cachedPrefixTokens ??
    input.avgInputTokens * percentToFraction(input.repeatedInputPrefixPercent ?? 0);

  if (rawPrefixTokens <= 0) {
    return buildUnavailableScenario({
      scenarioId,
      strategyType,
      strategiesUsed,
      targetModel,
      originalMonthlyCostUsd,
      status: "ineligible",
      reason:
        "Workload has no repeated input prefix (repeatedInputPrefixPercent and cachedPrefixTokens are 0).",
    });
  }

  if (cachePricing.supportStatus !== "supported") {
    return buildUnavailableScenario({
      scenarioId,
      strategyType,
      strategiesUsed,
      targetModel,
      originalMonthlyCostUsd,
      status:
        cachePricing.supportStatus === "unverified"
          ? "unavailable"
          : "ineligible",
      reason: `Prompt caching is ${cachePricing.supportStatus} for "${targetModel.id}".`,
    });
  }

  if (!isReliableForCacheSavings(cachePricing)) {
    return buildUnavailableScenario({
      scenarioId,
      strategyType,
      strategiesUsed,
      targetModel,
      originalMonthlyCostUsd,
      status: "unavailable",
      reason: `Cache-write mode or mechanism is unverified for "${targetModel.id}"; reliable cache-savings cannot be calculated.`,
    });
  }

  const minTokens = cachePricing.minimumCacheableTokens ?? 0;
  if (rawPrefixTokens < minTokens) {
    return buildUnavailableScenario({
      scenarioId,
      strategyType,
      strategiesUsed,
      targetModel,
      originalMonthlyCostUsd,
      status: "ineligible",
      reason: `Repeated prefix (${rawPrefixTokens} tokens) is below minimum cacheable threshold (${minTokens} tokens) for "${targetModel.id}".`,
    });
  }

  const cacheResolved = resolveCacheAssumptions({
    input,
    cachePricing,
    cacheUsageFraction: 1,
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

  const existingBatchFrac = percentToFraction(
    input.existingBatchUsagePercent ?? 0
  );
  const existingOffPeakFrac = percentToFraction(
    input.existingOffPeakUsagePercent ?? 0
  );
  const standardFrac = Math.max(0, 1 - existingBatchFrac - existingOffPeakFrac);

  const batchCompatible =
    cachePricing.batchCompatibility === "combinable_documented" ||
    cachePricing.batchCompatibility === "exempt_from_write_fee";

  const segments: {
    label: string;
    tier: ServiceTier;
    requests: number;
    cacheFrac: number;
  }[] = [];

  if (existingBatchFrac > 0) {
    segments.push({
      label: batchCompatible
        ? "Batch + Prompt Caching"
        : "Batch (Caching Incompatible)",
      tier: "batch",
      requests: input.monthlyRequests * existingBatchFrac,
      cacheFrac: batchCompatible
        ? 1
        : percentToFraction(input.existingCacheUsagePercent ?? 0),
    });
  }
  if (existingOffPeakFrac > 0) {
    segments.push({
      label: "Off-Peak + Prompt Caching",
      tier: "off_peak",
      requests: input.monthlyRequests * existingOffPeakFrac,
      cacheFrac: 1,
    });
  }
  if (standardFrac > 0 || segments.length === 0) {
    segments.push({
      label: "Standard + Prompt Caching",
      tier: "standard",
      requests: input.monthlyRequests * standardFrac,
      cacheFrac: 1,
    });
  }

  const cacheInstanceMode = input.cacheInstanceMode ?? "shared";
  const traces: CalculationTrace[] = [];
  const assumptions: string[] = [...cacheResolved.assumptions];
  if (cachePricing.mechanism === "shared_prefix_key") {
    assumptions.push(
      "Mistral shared-prefix cache hits via prompt_cache_key are best-effort and not guaranteed."
    );
  }
  if (cachePricing.blockSizeTokens) {
    assumptions.push(
      `Provider aligns cached prefixes in ${cachePricing.blockSizeTokens}-token blocks.`
    );
  }

  let storageBilled = false;
  for (const seg of segments) {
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
    if (seg.cacheFrac > 0) {
      storageBilled = true;
    }
    traces.push(segRes.trace);
  }

  const optimizedMonthlyCostUsd = sumNumbers(
    traces.map((t) => t.costs.totalMonthlyCostUsd)
  );
  const monthlySavingsUsd = originalMonthlyCostUsd - optimizedMonthlyCostUsd;

  if (monthlySavingsUsd <= 0) {
    return {
      scenarioId,
      strategyType,
      strategiesUsed,
      targetModelId: targetModel.id,
      targetDisplayName: targetModel.displayName,
      targetProvider: targetModel.provider,
      eligibilityStatus: "ineligible",
      originalMonthlyCostUsd,
      optimizedMonthlyCostUsd,
      monthlySavingsUsd,
      annualizedSavingsUsd: annualizeMonthlyUsd(monthlySavingsUsd),
      savingsPercent: calculateSavingsPercent(
        originalMonthlyCostUsd,
        monthlySavingsUsd
      ),
      contributionBreakdown: [],
      evidenceStatus: targetModel.taskQualityProfiles[input.taskType].evidenceStatus,
      assessmentConfidence:
        targetModel.taskQualityProfiles[input.taskType].assessmentConfidence,
      assumptions,
      risksAndTradeOffs: [],
      exclusionReasons: [
        "Prompt caching produces zero or negative net monthly savings after accounting for cache-write and storage costs.",
      ],
      sourceUrls: [...targetModel.pricingSourceUrls],
      traces,
    };
  }

  const priorSteps = params.priorSteps ?? [];
  const beforeCost = params.stepBeforeCostUsd ?? originalMonthlyCostUsd;
  const incremental = beforeCost - optimizedMonthlyCostUsd;
  const contributionBreakdown: OptimizationContributionStep[] = [
    ...priorSteps,
    {
      stepOrder: priorSteps.length + 1,
      strategyName: "Prompt Caching",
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
      "Cache hit rate depends on request ordering and prefix stability.",
    ],
    exclusionReasons: [],
    sourceUrls: [...targetModel.pricingSourceUrls],
    traces,
  };
}

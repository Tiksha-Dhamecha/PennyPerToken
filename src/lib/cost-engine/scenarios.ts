import {
  getApplicablePricing,
  isReliableForCacheSavings,
  supportsBatchDiscount,
  supportsBatchProcessing,
} from "@/lib/models";
import type {
  CalculationTrace,
  ModelRecord,
  OptimizationScenarioResult,
  OptimizationStrategyType,
} from "@/types";
import {
  annualizeMonthlyUsd,
  calculateSavingsPercent,
  percentToFraction,
  sumNumbers,
} from "./arithmetic";
import { computeTrafficSegment, resolveCachedPrefixTokens } from "./baseline";
import { evaluateBatchScenario } from "./batch";
import { buildUnavailableScenario, evaluateCachingScenario } from "./caching";
import {
  evaluateModelSwitchScenario,
  filterCandidateModels,
} from "./model-switch";
import { evaluateOffPeakScenario } from "./off-peak";
import type { ValidatedWorkload } from "./validation";

/**
 * Independently evaluates a combined Caching + Batch scenario (optionally with
 * model substitution) by partitioning requests and token categories cleanly.
 */
export function evaluateCombinedCachingAndBatch(params: {
  validated: ValidatedWorkload;
  targetModel: ModelRecord;
  originalMonthlyCostUsd: number;
  strategyType: OptimizationStrategyType;
  strategiesUsed: string[];
  scenarioId: string;
}): OptimizationScenarioResult {
  const {
    validated,
    targetModel,
    originalMonthlyCostUsd,
    strategyType,
    strategiesUsed,
    scenarioId,
  } = params;
  const { input, perRequestInputTokensForTier } = validated;

  if (input.latencySensitive && !input.allowBatchDespiteLatency) {
    return buildUnavailableScenario({
      scenarioId,
      strategyType,
      strategiesUsed,
      targetModel,
      originalMonthlyCostUsd,
      status: "ineligible",
      reason: "Workload is latencySensitive; combined batching is excluded.",
    });
  }

  const batchEligiblePct = input.batchEligibleRequestPercent ?? 0;
  const prefixTokens = resolveCachedPrefixTokens(input);

  if (batchEligiblePct <= 0 || prefixTokens <= 0) {
    return buildUnavailableScenario({
      scenarioId,
      strategyType,
      strategiesUsed,
      targetModel,
      originalMonthlyCostUsd,
      status: "ineligible",
      reason:
        "Combined caching + batch requires both batchEligibleRequestPercent > 0 and repeated prefix tokens > 0.",
    });
  }

  if (input.cacheHitRatePercent === undefined) {
    return buildUnavailableScenario({
      scenarioId,
      strategyType,
      strategiesUsed,
      targetModel,
      originalMonthlyCostUsd,
      status: "conditional",
      reason:
        "cacheHitRatePercent is required to evaluate combined caching + batch savings.",
    });
  }

  if (
    !supportsBatchProcessing(targetModel.id, input.reportPricingDate) ||
    !supportsBatchDiscount(targetModel.id, input.reportPricingDate)
  ) {
    return buildUnavailableScenario({
      scenarioId,
      strategyType,
      strategiesUsed,
      targetModel,
      originalMonthlyCostUsd,
      status: "ineligible",
      reason: `Batch discount is not supported for "${targetModel.id}".`,
    });
  }

  const stdPricingRes = getApplicablePricing(
    targetModel.id,
    input.reportPricingDate,
    perRequestInputTokensForTier,
    "standard"
  );
  if (!stdPricingRes.ok) {
    return buildUnavailableScenario({
      scenarioId,
      strategyType,
      strategiesUsed,
      targetModel,
      originalMonthlyCostUsd,
      status: "unavailable",
      reason: stdPricingRes.error.message,
    });
  }

  const cachePricing = stdPricingRes.value.cachePricing;
  if (!isReliableForCacheSavings(cachePricing)) {
    return buildUnavailableScenario({
      scenarioId,
      strategyType,
      strategiesUsed,
      targetModel,
      originalMonthlyCostUsd,
      status: "unavailable",
      reason: `Cache-write mode or mechanism is unverified for "${targetModel.id}".`,
    });
  }

  const minTokens = cachePricing.minimumCacheableTokens ?? 0;
  if (prefixTokens < minTokens) {
    return buildUnavailableScenario({
      scenarioId,
      strategyType,
      strategiesUsed,
      targetModel,
      originalMonthlyCostUsd,
      status: "ineligible",
      reason: `Prefix (${prefixTokens} tokens) is below minimum cacheable threshold (${minTokens} tokens).`,
    });
  }

  const compat = cachePricing.batchCompatibility;
  if (compat !== "combinable_documented" && compat !== "exempt_from_write_fee") {
    return buildUnavailableScenario({
      scenarioId,
      strategyType,
      strategiesUsed,
      targetModel,
      originalMonthlyCostUsd,
      status: "ineligible",
      reason: `Provider does not document combined batch + prompt caching for "${targetModel.id}" (compatibility: "${compat}").`,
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

  const hitFrac = percentToFraction(input.cacheHitRatePercent);
  const writeFrac =
    input.cacheWriteRatePercent !== undefined
      ? percentToFraction(input.cacheWriteRatePercent)
      : input.cacheRefreshesPerMonth !== undefined && input.monthlyRequests > 0
        ? Math.min(1, input.cacheRefreshesPerMonth / input.monthlyRequests)
        : 0;

  const assumptions = [
    `Independently combines ${targetBatchPct}% Batch API routing with ${input.cacheHitRatePercent}% cache-hit rate on ${prefixTokens} prefix tokens.`,
  ];

  const traces: CalculationTrace[] = [];
  const segments = [
    {
      label: "Combined Batch + Caching Segment",
      tier: "batch" as const,
      requests: input.monthlyRequests * batchFrac,
    },
    ...(offPeakFrac > 0
      ? [
          {
            label: "Off-Peak + Caching Segment",
            tier: "off_peak" as const,
            requests: input.monthlyRequests * offPeakFrac,
          },
        ]
      : []),
    ...(standardFrac > 0
      ? [
          {
            label: "Standard + Caching Segment",
            tier: "standard" as const,
            requests: input.monthlyRequests * standardFrac,
          },
        ]
      : []),
  ];

  for (const seg of segments) {
    if (seg.requests <= 0) {
      continue;
    }
    const segRes = computeTrafficSegment({
      segmentLabel: seg.label,
      model: targetModel,
      reportDate: input.reportPricingDate,
      serviceTier: seg.tier,
      requests: seg.requests,
      avgInputTokens: input.avgInputTokens,
      avgOutputTokens: input.avgOutputTokens,
      perRequestContextTokens: perRequestInputTokensForTier,
      cacheUsageFraction: 1,
      cachedPrefixTokensPerRequest: prefixTokens,
      cacheHitRateFraction: hitFrac,
      cacheWriteRateFraction: writeFrac,
      cacheTtl: input.cacheTtl,
      cacheStorageHoursPerMonth: input.cacheStorageHoursPerMonth,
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
      reason: "Combined caching + batch yields zero or negative net savings.",
    });
  }

  const profile = targetModel.taskQualityProfiles[input.taskType];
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
    evidenceStatus: profile.evidenceStatus,
    assessmentConfidence: profile.assessmentConfidence,
    assumptions,
    risksAndTradeOffs: [
      ...profile.tradeOffs,
      "Combines asynchronous batch latency with cache prefix stability requirements.",
    ],
    exclusionReasons: [],
    sourceUrls: [...targetModel.pricingSourceUrls],
    traces,
  };
}

/**
 * Generates all valid single and combined optimization scenarios for a workload.
 */
export function generateWorkloadScenarios(
  validated: ValidatedWorkload,
  originalMonthlyCostUsd: number
) {
  const { model } = validated;
  const scenarios: OptimizationScenarioResult[] = [];

  // 1. Current-model optimizations
  scenarios.push(
    evaluateCachingScenario({
      validated,
      targetModel: model,
      originalMonthlyCostUsd,
    })
  );
  scenarios.push(
    evaluateBatchScenario({
      validated,
      targetModel: model,
      originalMonthlyCostUsd,
    })
  );
  scenarios.push(
    evaluateOffPeakScenario({
      validated,
      targetModel: model,
      originalMonthlyCostUsd,
    })
  );
  scenarios.push(
    evaluateCombinedCachingAndBatch({
      validated,
      targetModel: model,
      originalMonthlyCostUsd,
      strategyType: "caching_plus_batch",
      strategiesUsed: ["Prompt Caching", "Batch Processing"],
      scenarioId: `caching-batch-${model.id}`,
    })
  );

  // 2. Candidate model substitutions + combinations
  const { eligible, excluded } = filterCandidateModels(validated);

  for (const candidate of eligible) {
    scenarios.push(
      evaluateModelSwitchScenario({
        validated,
        targetModel: candidate,
        originalMonthlyCostUsd,
      })
    );

    if (resolveCachedPrefixTokens(validated.input) > 0) {
      scenarios.push(
        evaluateCachingScenario({
          validated,
          targetModel: candidate,
          originalMonthlyCostUsd,
          strategyType: "model_switch_plus_caching",
          strategiesUsed: ["Model Substitution", "Prompt Caching"],
          scenarioIdPrefix: "switch-caching",
        })
      );
    }

    if ((validated.input.batchEligibleRequestPercent ?? 0) > 0) {
      scenarios.push(
        evaluateBatchScenario({
          validated,
          targetModel: candidate,
          originalMonthlyCostUsd,
          strategyType: "model_switch_plus_batch",
          strategiesUsed: ["Model Substitution", "Batch Processing"],
          scenarioIdPrefix: "switch-batch",
        })
      );
    }

    if (
      resolveCachedPrefixTokens(validated.input) > 0 &&
      (validated.input.batchEligibleRequestPercent ?? 0) > 0
    ) {
      scenarios.push(
        evaluateCombinedCachingAndBatch({
          validated,
          targetModel: candidate,
          originalMonthlyCostUsd,
          strategyType: "model_switch_plus_caching_plus_batch",
          strategiesUsed: [
            "Model Substitution",
            "Prompt Caching",
            "Batch Processing",
          ],
          scenarioId: `switch-caching-batch-${candidate.id}`,
        })
      );
    }
  }

  return { scenarios, excludedCandidates: excluded };
}

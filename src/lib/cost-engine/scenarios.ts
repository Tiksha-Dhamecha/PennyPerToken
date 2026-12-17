import {
  getApplicablePricing,
  isReliableForCacheSavings,
  supportsBatchDiscount,
  supportsBatchProcessing,
} from "@/lib/models";
import type {
  CalculationTrace,
  ModelRecord,
  OptimizationContributionStep,
  OptimizationScenarioResult,
  OptimizationStrategyType,
} from "@/types";
import {
  annualizeMonthlyUsd,
  calculateSavingsPercent,
  percentToFraction,
  sumNumbers,
} from "./arithmetic";
import { computeTrafficSegment } from "./baseline";
import { resolveCacheAssumptions } from "./cache-assumptions";
import { evaluateBatchScenario } from "./batch";
import { buildUnavailableScenario, evaluateCachingScenario } from "./caching";
import {
  evaluateModelSwitchScenario,
  filterCandidateModels,
} from "./model-switch";
import { evaluateOffPeakScenario } from "./off-peak";
import {
  evaluateRoutingScenario,
  findEligibleEasyRoutingModels,
} from "./routing";
import type { ValidatedWorkload } from "./validation";

function buildContributionSteps(
  originalMonthlyCostUsd: number,
  intermediateStages: { name: string; costAfterUsd: number }[]
): OptimizationContributionStep[] {
  const steps: OptimizationContributionStep[] = [];
  let prevCost = originalMonthlyCostUsd;
  for (let i = 0; i < intermediateStages.length; i++) {
    const stage = intermediateStages[i];
    const incremental = prevCost - stage.costAfterUsd;
    steps.push({
      stepOrder: i + 1,
      strategyName: stage.name,
      costBeforeUsd: prevCost,
      costAfterUsd: stage.costAfterUsd,
      incrementalSavingsUsd: incremental,
      incrementalSavingsPercent: calculateSavingsPercent(
        originalMonthlyCostUsd,
        incremental
      ),
    });
    prevCost = stage.costAfterUsd;
  }
  return steps;
}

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
  intermediateStagesBeforeBatch?: { name: string; costAfterUsd: number }[];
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
  if (batchEligiblePct <= 0) {
    return buildUnavailableScenario({
      scenarioId,
      strategyType,
      strategiesUsed,
      targetModel,
      originalMonthlyCostUsd,
      status: "ineligible",
      reason: "Combined caching + batch requires batchEligibleRequestPercent > 0.",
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
    "standard",
    [targetModel]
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

  if (cacheResolved.prefixTokensPerRequest <= 0) {
    return buildUnavailableScenario({
      scenarioId,
      strategyType,
      strategiesUsed,
      targetModel,
      originalMonthlyCostUsd,
      status: "ineligible",
      reason: "Combined caching + batch requires repeated prefix tokens > 0.",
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
      reason: `Cache-write mode or mechanism is unverified for "${targetModel.id}".`,
    });
  }

  const minTokens = cachePricing.minimumCacheableTokens ?? 0;
  if (cacheResolved.prefixTokensPerRequest < minTokens) {
    return buildUnavailableScenario({
      scenarioId,
      strategyType,
      strategiesUsed,
      targetModel,
      originalMonthlyCostUsd,
      status: "ineligible",
      reason: `Prefix (${cacheResolved.prefixTokensPerRequest} tokens) is below minimum cacheable threshold (${minTokens} tokens).`,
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

  const assumptions = [
    `Independently combines ${targetBatchPct}% Batch API routing with ${input.cacheHitRatePercent}% cache-hit rate on ${cacheResolved.prefixTokensPerRequest} prefix tokens.`,
  ];

  const cacheInstanceMode = input.cacheInstanceMode ?? "shared";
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
      cacheUsageFraction: 1,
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
    storageBilled = true;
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

  const priorStages = params.intermediateStagesBeforeBatch ?? [
    {
      name: "Prompt Caching",
      costAfterUsd: evaluateCachingScenario({
        validated,
        targetModel,
        originalMonthlyCostUsd,
      }).optimizedMonthlyCostUsd,
    },
  ];

  const contributionBreakdown = buildContributionSteps(originalMonthlyCostUsd, [
    ...priorStages,
    { name: "Batch Processing", costAfterUsd: optimizedMonthlyCostUsd },
  ]);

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
    contributionBreakdown,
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
 * Generates all valid single and combined optimization scenarios for a workload,
 * including request-level routing.
 */
export function generateWorkloadScenarios(
  validated: ValidatedWorkload,
  originalMonthlyCostUsd: number
) {
  const { model, input } = validated;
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

  // 2. Request-level routing (easy requests -> smaller model; complex -> current model)
  if ((input.easyRequestPercent ?? 0) > 0 && input.acknowledgeConstantTokens !== false) {
    const easyModels = findEligibleEasyRoutingModels(validated);
    for (const easyModel of easyModels) {
      scenarios.push(
        evaluateRoutingScenario({
          validated,
          easyModel,
          originalMonthlyCostUsd,
        })
      );
    }
  }

  // 3. Candidate model substitutions + combinations
  const { eligible, excluded } = filterCandidateModels(validated);

  if (input.acknowledgeConstantTokens !== false) {
    for (const candidate of eligible) {
      const switchRes = evaluateModelSwitchScenario({
        validated,
        targetModel: candidate,
        originalMonthlyCostUsd,
      });
      scenarios.push(switchRes);

      const switchCost =
        switchRes.eligibilityStatus === "eligible"
          ? switchRes.optimizedMonthlyCostUsd
          : originalMonthlyCostUsd;
      const switchSteps =
        switchRes.eligibilityStatus === "eligible"
          ? switchRes.contributionBreakdown
          : [];

      const hasPrefix =
        (input.repeatedInputPrefixPercent ?? 0) > 0 ||
        (input.cachedPrefixTokens ?? 0) > 0;

      if (hasPrefix) {
        scenarios.push(
          evaluateCachingScenario({
            validated,
            targetModel: candidate,
            originalMonthlyCostUsd,
            strategyType: "model_switch_plus_caching",
            strategiesUsed: ["Model Substitution", "Prompt Caching"],
            scenarioIdPrefix: "switch-caching",
            stepBeforeCostUsd: switchCost,
            priorSteps: switchSteps,
          })
        );
      }

      if ((input.batchEligibleRequestPercent ?? 0) > 0) {
        scenarios.push(
          evaluateBatchScenario({
            validated,
            targetModel: candidate,
            originalMonthlyCostUsd,
            strategyType: "model_switch_plus_batch",
            strategiesUsed: ["Model Substitution", "Batch Processing"],
            scenarioIdPrefix: "switch-batch",
            stepBeforeCostUsd: switchCost,
            priorSteps: switchSteps,
          })
        );
      }

      if (hasPrefix && (input.batchEligibleRequestPercent ?? 0) > 0) {
        const cachingAfterSwitch = evaluateCachingScenario({
          validated,
          targetModel: candidate,
          originalMonthlyCostUsd,
          strategyType: "model_switch_plus_caching",
          strategiesUsed: ["Model Substitution", "Prompt Caching"],
          scenarioIdPrefix: "switch-caching-stage",
          stepBeforeCostUsd: switchCost,
          priorSteps: switchSteps,
        });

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
            intermediateStagesBeforeBatch: [
              ...(switchRes.eligibilityStatus === "eligible"
                ? [{ name: "Model Substitution", costAfterUsd: switchCost }]
                : []),
              ...(cachingAfterSwitch.eligibilityStatus === "eligible"
                ? [
                    {
                      name: "Prompt Caching",
                      costAfterUsd: cachingAfterSwitch.optimizedMonthlyCostUsd,
                    },
                  ]
                : []),
            ],
          })
        );
      }
    }
  }

  return { scenarios, excludedCandidates: excluded };
}

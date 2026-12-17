import {
  evaluateModelEligibility,
  getAllModels,
  getApplicablePricing,
} from "@/lib/models";
import type {
  CalculationTrace,
  CandidateExclusion,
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
 * Finds all eligible alternative models for a workload and returns explicit
 * exclusion reasons for every ineligible candidate.
 */
export function filterCandidateModels(validated: ValidatedWorkload): {
  eligible: ModelRecord[];
  excluded: CandidateExclusion[];
} {
  const { input, model, perRequestInputTokensForTier, perRequestOutputTokensForCap } =
    validated;
  const allModels = getAllModels();
  const eligible: ModelRecord[] = [];
  const excluded: CandidateExclusion[] = [];

  for (const candidate of allModels) {
    if (candidate.id === model.id) {
      continue;
    }

    if (
      input.allowedProviders &&
      input.allowedProviders.length > 0 &&
      !input.allowedProviders.includes(candidate.provider)
    ) {
      excluded.push({
        modelId: candidate.id,
        provider: candidate.provider,
        reasons: [
          `Provider "${candidate.provider}" is not in allowedProviders.`,
        ],
      });
      continue;
    }

    const check = evaluateModelEligibility(candidate, {
      taskType: input.taskType,
      qualityRequirement: input.qualityRequirement,
      reportDate: input.reportPricingDate,
      requiredInputTokens: perRequestInputTokensForTier,
      requiredOutputTokens:
        perRequestOutputTokensForCap > 0
          ? perRequestOutputTokensForCap
          : undefined,
      requireToolCalling: input.requireToolCalling,
      requireStructuredOutputs: input.requireStructuredOutputs,
      serviceTier: "standard",
    });

    if (!check.eligible) {
      excluded.push({
        modelId: candidate.id,
        provider: candidate.provider,
        reasons: check.reasons,
      });
      continue;
    }

    eligible.push(candidate);
  }

  return { eligible, excluded };
}

/**
 * Evaluates switching from the current model to a candidate model while
 * preserving existing caching/batch/off-peak traffic proportions where supported.
 */
export function evaluateModelSwitchScenario(params: {
  validated: ValidatedWorkload;
  targetModel: ModelRecord;
  originalMonthlyCostUsd: number;
}): OptimizationScenarioResult {
  const { validated, targetModel, originalMonthlyCostUsd } = params;
  const { input, perRequestInputTokensForTier } = validated;
  const strategyType = "model_switch" as const;
  const strategiesUsed = ["Model Substitution"];
  const scenarioId = `model-switch-${targetModel.id}`;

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

  const existingBatchFrac = percentToFraction(
    input.existingBatchUsagePercent ?? 0
  );
  const existingOffPeakFrac = percentToFraction(
    input.existingOffPeakUsagePercent ?? 0
  );
  const standardFrac = Math.max(0, 1 - existingBatchFrac - existingOffPeakFrac);

  const existingCacheFrac = percentToFraction(
    input.existingCacheUsagePercent ?? 0
  );
  const cacheResolved = resolveCacheAssumptions({
    input,
    cachePricing: stdPricingRes.value.cachePricing,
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

  const assumptions: string[] = [
    "Assumes average input and output token counts remain constant after model substitution.",
  ];

  const cacheInstanceMode = input.cacheInstanceMode ?? "shared";
  const traces: CalculationTrace[] = [];
  const segments = [
    ...(existingBatchFrac > 0
      ? [
          {
            label: "Substituted Model (Batch Tier)",
            tier: "batch" as const,
            requests: input.monthlyRequests * existingBatchFrac,
          },
        ]
      : []),
    ...(existingOffPeakFrac > 0
      ? [
          {
            label: "Substituted Model (Off-Peak Tier)",
            tier: "off_peak" as const,
            requests: input.monthlyRequests * existingOffPeakFrac,
          },
        ]
      : []),
    ...(standardFrac > 0 || (existingBatchFrac === 0 && existingOffPeakFrac === 0)
      ? [
          {
            label: "Substituted Model (Standard Tier)",
            tier: "standard" as const,
            requests: input.monthlyRequests * standardFrac,
          },
        ]
      : []),
  ];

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
      if (seg.tier !== "standard") {
        const fallbackRes = computeTrafficSegment({
          segmentLabel: `${seg.label} (Standard Fallback)`,
          model: targetModel,
          reportDate: input.reportPricingDate,
          serviceTier: "standard",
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
          extraAssumptions: [
            ...assumptions,
            `Target model "${targetModel.id}" does not support "${seg.tier}" tier; evaluated at standard tier.`,
          ],
        });
        if (!fallbackRes.ok) {
          return buildUnavailableScenario({
            scenarioId,
            strategyType,
            strategiesUsed,
            targetModel,
            originalMonthlyCostUsd,
            status: "unavailable",
            reason: fallbackRes.missingRequirements.join("; "),
          });
        }
        if (existingCacheFrac > 0 && cacheResolved.prefixTokensPerRequest > 0) {
          storageBilled = true;
        }
        traces.push(fallbackRes.trace);
        continue;
      }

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
      reason: `Switching to "${targetModel.id}" does not reduce monthly spend.`,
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
    contributionBreakdown: buildSingleStepContribution(
      "Model Substitution",
      originalMonthlyCostUsd,
      optimizedMonthlyCostUsd
    ),
    evidenceStatus: profile.evidenceStatus,
    assessmentConfidence: profile.assessmentConfidence,
    assumptions,
    risksAndTradeOffs: [
      ...profile.tradeOffs,
      "Same quality tier does not guarantee identical output quality; validate on a representative evaluation set before migration.",
    ],
    exclusionReasons: [],
    sourceUrls: [...targetModel.pricingSourceUrls],
    traces,
  };
}

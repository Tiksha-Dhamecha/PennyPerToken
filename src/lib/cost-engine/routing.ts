import {
  evaluateModelEligibility,
  getAllModels,
  getApplicablePricing,
} from "@/lib/models";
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
 * Finds eligible smaller/cheaper models for the easy-request routing segment.
 */
export function findEligibleEasyRoutingModels(
  validated: ValidatedWorkload
): ModelRecord[] {
  const { input, model, perRequestInputTokensForTier, perRequestOutputTokensForCap } =
    validated;

  const easyRequirement =
    input.easyRequestQualityRequirement ?? "cheapest_that_works";
  const requireToolCalling =
    input.easyRequestRequireToolCalling ?? input.requireToolCalling;
  const requireStructuredOutputs =
    input.easyRequestRequireStructuredOutputs ?? input.requireStructuredOutputs;

  return getAllModels().filter((candidate) => {
    if (candidate.id === model.id) {
      return false;
    }

    if (
      input.allowedProviders &&
      input.allowedProviders.length > 0 &&
      !input.allowedProviders.includes(candidate.provider)
    ) {
      return false;
    }

    return evaluateModelEligibility(candidate, {
      taskType: input.taskType,
      qualityRequirement: easyRequirement,
      reportDate: input.reportPricingDate,
      requiredInputTokens: perRequestInputTokensForTier,
      requiredOutputTokens:
        perRequestOutputTokensForCap > 0
          ? perRequestOutputTokensForCap
          : undefined,
      requireToolCalling,
      requireStructuredOutputs,
      serviceTier: "standard",
    }).eligible;
  });
}

/**
 * Evaluates request-level model routing:
 * - `easyRequestPercent` of requests route to a smaller/cheaper model (`easyModel`).
 * - Remaining `100 - easyRequestPercent` of complex requests stay on `validated.model`.
 */
export function evaluateRoutingScenario(params: {
  validated: ValidatedWorkload;
  easyModel: ModelRecord;
  originalMonthlyCostUsd: number;
}): OptimizationScenarioResult {
  const { validated, easyModel, originalMonthlyCostUsd } = params;
  const { input, model, perRequestInputTokensForTier } = validated;
  const strategyType = "routing" as const;
  const strategiesUsed = ["Request Routing"];
  const scenarioId = `routing-${model.id}-to-${easyModel.id}`;

  const easyPct = input.easyRequestPercent ?? 0;
  if (easyPct <= 0) {
    return buildUnavailableScenario({
      scenarioId,
      strategyType,
      strategiesUsed,
      targetModel: model,
      routedEasyModelId: easyModel.id,
      originalMonthlyCostUsd,
      status: "ineligible",
      reason: "easyRequestPercent is 0%.",
    });
  }

  const easyFrac = percentToFraction(easyPct);
  const complexFrac = 1 - easyFrac;

  const currentPricingRes = getApplicablePricing(
    model.id,
    input.reportPricingDate,
    perRequestInputTokensForTier,
    "standard",
    [model]
  );
  const easyPricingRes = getApplicablePricing(
    easyModel.id,
    input.reportPricingDate,
    perRequestInputTokensForTier,
    "standard",
    [easyModel]
  );

  if (!currentPricingRes.ok || !easyPricingRes.ok) {
    return buildUnavailableScenario({
      scenarioId,
      strategyType,
      strategiesUsed,
      targetModel: model,
      routedEasyModelId: easyModel.id,
      originalMonthlyCostUsd,
      status: "unavailable",
      reason: "Pricing unavailable for routing models.",
    });
  }

  const existingCacheFrac = percentToFraction(
    input.existingCacheUsagePercent ?? 0
  );
  const cacheResolved = resolveCacheAssumptions({
    input,
    cachePricing: currentPricingRes.value.cachePricing,
    cacheUsageFraction: existingCacheFrac,
  });

  if (!cacheResolved.ok) {
    return buildUnavailableScenario({
      scenarioId,
      strategyType,
      strategiesUsed,
      targetModel: model,
      routedEasyModelId: easyModel.id,
      originalMonthlyCostUsd,
      status: cacheResolved.status,
      reason: cacheResolved.reason,
    });
  }

  const assumptions = [
    `Routes ${easyPct}% easy requests (${(input.monthlyRequests * easyFrac).toLocaleString("en-US")} reqs) to "${easyModel.id}" while keeping ${100 - easyPct}% complex requests (${(input.monthlyRequests * complexFrac).toLocaleString("en-US")} reqs) on "${model.id}".`,
    "Assumes average input and output token counts remain constant across routed segments.",
  ];

  const traces: CalculationTrace[] = [];

  if (complexFrac > 0) {
    const complexRes = computeTrafficSegment({
      segmentLabel: `Complex Requests (${model.id})`,
      model,
      reportDate: input.reportPricingDate,
      serviceTier: "standard",
      requests: input.monthlyRequests * complexFrac,
      avgInputTokens: input.avgInputTokens,
      avgOutputTokens: input.avgOutputTokens,
      perRequestContextTokens: perRequestInputTokensForTier,
      cacheUsageFraction: existingCacheFrac,
      cachedPrefixTokensPerRequest: cacheResolved.prefixTokensPerRequest,
      cacheHitRateFraction: cacheResolved.cacheHitFraction,
      cacheWriteRateFraction: cacheResolved.cacheWriteFraction,
      cacheTtl: input.cacheTtl,
      cacheStorageHoursPerMonth: input.cacheStorageHoursPerMonth,
      billCacheStorage: true,
      extraAssumptions: assumptions,
    });
    if (!complexRes.ok) {
      return buildUnavailableScenario({
        scenarioId,
        strategyType,
        strategiesUsed,
        targetModel: model,
        routedEasyModelId: easyModel.id,
        originalMonthlyCostUsd,
        status: "unavailable",
        reason: complexRes.missingRequirements.join("; "),
      });
    }
    traces.push(complexRes.trace);
  }

  if (easyFrac > 0) {
    const easyRes = computeTrafficSegment({
      segmentLabel: `Easy Requests (${easyModel.id})`,
      model: easyModel,
      reportDate: input.reportPricingDate,
      serviceTier: "standard",
      requests: input.monthlyRequests * easyFrac,
      avgInputTokens: input.avgInputTokens,
      avgOutputTokens: input.avgOutputTokens,
      perRequestContextTokens: perRequestInputTokensForTier,
      cacheUsageFraction: existingCacheFrac,
      cachedPrefixTokensPerRequest: cacheResolved.prefixTokensPerRequest,
      cacheHitRateFraction: cacheResolved.cacheHitFraction,
      cacheWriteRateFraction: cacheResolved.cacheWriteFraction,
      cacheTtl: input.cacheTtl,
      cacheStorageHoursPerMonth: input.cacheStorageHoursPerMonth,
      billCacheStorage: complexFrac === 0,
      extraAssumptions: assumptions,
    });
    if (!easyRes.ok) {
      return buildUnavailableScenario({
        scenarioId,
        strategyType,
        strategiesUsed,
        targetModel: model,
        routedEasyModelId: easyModel.id,
        originalMonthlyCostUsd,
        status: "unavailable",
        reason: easyRes.missingRequirements.join("; "),
      });
    }
    traces.push(easyRes.trace);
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
      targetModel: model,
      routedEasyModelId: easyModel.id,
      originalMonthlyCostUsd,
      status: "ineligible",
      reason: `Routing easy requests to "${easyModel.id}" does not reduce monthly spend.`,
    });
  }

  const easyProfile = easyModel.taskQualityProfiles[input.taskType];
  return {
    scenarioId,
    strategyType,
    strategiesUsed,
    targetModelId: model.id,
    targetDisplayName: `${model.displayName} + ${easyModel.displayName}`,
    targetProvider: model.provider,
    routedEasyModelId: easyModel.id,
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
      `Request Routing (${easyPct}% -> ${easyModel.id})`,
      originalMonthlyCostUsd,
      optimizedMonthlyCostUsd
    ),
    evidenceStatus: easyProfile.evidenceStatus,
    assessmentConfidence: easyProfile.assessmentConfidence,
    assumptions,
    risksAndTradeOffs: [
      ...easyProfile.tradeOffs,
      "Requires a lightweight classifier or heuristic router to separate easy requests from complex requests.",
    ],
    exclusionReasons: [],
    sourceUrls: Array.from(
      new Set([...model.pricingSourceUrls, ...easyModel.pricingSourceUrls])
    ),
    traces,
  };
}

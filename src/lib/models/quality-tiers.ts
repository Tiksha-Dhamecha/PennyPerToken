import type {
  AssessmentConfidence,
  CachePricing,
  EvidenceStatus,
  ModelRecord,
  QualityTier,
  ServiceTier,
  TaskQualityProfile,
  TaskType,
  UserQualityRequirement,
} from "@/types";
import { resolveApplicablePricing } from "./pricing";

export const ALL_TASK_TYPES: readonly TaskType[] = [
  "chat",
  "classification_extraction",
  "summarization",
  "code_generation",
  "rag_qa",
  "agentic_multi_step",
] as const;

export const QUALITY_TIER_LABELS: Record<QualityTier, string> = {
  3: "Tier 3: Frontier",
  2: "Tier 2: Balanced",
  1: "Tier 1: Economy",
};

/**
 * Maps a user's quality requirement to the minimum internal QualityTier
 * required for automatic recommendations.
 */
export function getMinimumTierForRequirement(
  requirement: UserQualityRequirement
): QualityTier {
  switch (requirement) {
    case "must_stay_frontier":
      return 3;
    case "good_enough":
      return 2;
    case "cheapest_that_works":
      return 1;
  }
}

export interface TaskProfileInput {
  qualityTier: QualityTier;
  suitable: boolean;
  evidenceStatus: EvidenceStatus;
  evidenceUrls: string[];
  benchmarkName?: string | null;
  benchmarkScore?: string | null;
  rationale: string;
  tradeOffs?: string[];
  assessmentConfidence?: AssessmentConfidence;
}

/**
 * Helper to construct a complete Record<TaskType, TaskQualityProfile>
 * without duplicating taskType keys.
 */
export function buildTaskQualityProfiles(
  profiles: Record<TaskType, TaskProfileInput>
): Record<TaskType, TaskQualityProfile> {
  const result = {} as Record<TaskType, TaskQualityProfile>;
  for (const taskType of ALL_TASK_TYPES) {
    const input = profiles[taskType];
    result[taskType] = {
      taskType,
      qualityTier: input.qualityTier,
      suitable: input.suitable,
      evidenceStatus: input.evidenceStatus,
      evidenceUrls: [...input.evidenceUrls],
      benchmarkName: input.benchmarkName ?? null,
      benchmarkScore: input.benchmarkScore ?? null,
      rationale: input.rationale,
      tradeOffs: input.tradeOffs ? [...input.tradeOffs] : [],
      assessmentConfidence:
        input.assessmentConfidence ??
        (input.evidenceStatus === "unverified" ? "low" : "medium"),
    };
  }
  return result;
}

/**
 * Distinguishes basic caching support from eligibility for reliable
 * cache-savings calculations (requires verified read rate, known write mode,
 * and known mechanism).
 */
export function isReliableForCacheSavings(cachePricing: CachePricing): boolean {
  return (
    cachePricing.supportStatus === "supported" &&
    cachePricing.cacheReadPerMillion !== null &&
    cachePricing.writePricingMode !== "unverified" &&
    cachePricing.mechanism !== "unknown"
  );
}

/**
 * Determines whether a model is eligible for automatic recommendation on a task
 * under a given user quality requirement.
 * Unverified or unsuitable models are strictly excluded.
 */
export function isModelEligibleForTask(
  model: ModelRecord,
  taskType: TaskType,
  requirement: UserQualityRequirement
): boolean {
  if (model.availabilityStatus === "deprecated") {
    return false;
  }

  const profile = model.taskQualityProfiles[taskType];
  if (!profile || !profile.suitable) {
    return false;
  }

  if (profile.evidenceStatus === "unverified") {
    return false;
  }

  const minTier = getMinimumTierForRequirement(requirement);
  return profile.qualityTier >= minTier;
}

export interface EligibilityCriteria {
  taskType: TaskType;
  qualityRequirement: UserQualityRequirement;
  reportDate: string;
  requiredInputTokens?: number;
  requiredOutputTokens?: number;
  requireToolCalling?: boolean;
  requireStructuredOutputs?: boolean;
  requireReliableCacheSavings?: boolean;
  serviceTier?: ServiceTier;
}

export interface EligibilityCheckResult {
  eligible: boolean;
  reasons: string[];
}

/**
 * Evaluates full model eligibility across quality, capacity, capabilities,
 * availability, verified pricing at reportDate, and cache-savings reliability.
 */
export function evaluateModelEligibility(
  model: ModelRecord,
  criteria: EligibilityCriteria
): EligibilityCheckResult {
  const reasons: string[] = [];

  if (model.availabilityStatus === "deprecated") {
    reasons.push(`Model "${model.id}" is deprecated.`);
  }

  const profile = model.taskQualityProfiles[criteria.taskType];
  if (!profile || !profile.suitable) {
    reasons.push(
      `Model "${model.id}" is marked unsuitable for task "${criteria.taskType}".`
    );
  } else if (profile.evidenceStatus === "unverified") {
    reasons.push(
      `Model "${model.id}" has unverified quality evidence for task "${criteria.taskType}".`
    );
  } else {
    const minTier = getMinimumTierForRequirement(criteria.qualityRequirement);
    if (profile.qualityTier < minTier) {
      reasons.push(
        `Model "${model.id}" quality tier (${profile.qualityTier}) is below required tier (${minTier}).`
      );
    }
  }

  if (
    criteria.requiredInputTokens !== undefined &&
    criteria.requiredInputTokens > model.contextWindow
  ) {
    reasons.push(
      `Required input tokens (${criteria.requiredInputTokens}) exceed context window (${model.contextWindow}).`
    );
  }

  if (
    criteria.requiredInputTokens !== undefined &&
    model.maxInputTokens !== undefined &&
    model.maxInputTokens !== null &&
    criteria.requiredInputTokens > model.maxInputTokens
  ) {
    reasons.push(
      `Required input tokens (${criteria.requiredInputTokens}) exceed maxInputTokens (${model.maxInputTokens}).`
    );
  }

  if (criteria.requiredOutputTokens !== undefined) {
    if (model.maxOutputTokens === null) {
      reasons.push(
        `Model "${model.id}" has unverified maxOutputTokens for requested output (${criteria.requiredOutputTokens}).`
      );
    } else if (criteria.requiredOutputTokens > model.maxOutputTokens) {
      reasons.push(
        `Required output tokens (${criteria.requiredOutputTokens}) exceed maxOutputTokens (${model.maxOutputTokens}).`
      );
    }
  }

  if (
    criteria.requiredInputTokens !== undefined &&
    criteria.requiredOutputTokens !== undefined &&
    model.sharedContextWindow !== false &&
    criteria.requiredInputTokens + criteria.requiredOutputTokens >
      model.contextWindow
  ) {
    reasons.push(
      `Combined input (${criteria.requiredInputTokens}) + output (${criteria.requiredOutputTokens}) tokens exceed shared contextWindow (${model.contextWindow}).`
    );
  }

  if (
    criteria.requireToolCalling &&
    model.capabilities.toolCalling !== "supported"
  ) {
    reasons.push(`Model "${model.id}" does not support tool calling.`);
  }

  if (
    criteria.requireStructuredOutputs &&
    model.capabilities.structuredOutputs !== "supported"
  ) {
    reasons.push(`Model "${model.id}" does not support structured outputs.`);
  }

  const pricingRes = resolveApplicablePricing(
    model,
    model.id,
    criteria.reportDate,
    criteria.requiredInputTokens ?? 0,
    criteria.serviceTier ?? "standard"
  );

  if (!pricingRes.ok) {
    reasons.push(pricingRes.error.message);
  } else if (
    criteria.requireReliableCacheSavings &&
    !isReliableForCacheSavings(pricingRes.value.cachePricing)
  ) {
    reasons.push(
      `Model "${model.id}" lacks verified cache-write/mechanism data for reliable cache-savings calculation.`
    );
  }

  return {
    eligible: reasons.length === 0,
    reasons,
  };
}

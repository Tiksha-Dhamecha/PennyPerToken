import type {
  AssessmentConfidence,
  EvidenceStatus,
  ModelRecord,
  QualityTier,
  TaskQualityProfile,
  TaskType,
  UserQualityRequirement,
} from "@/types";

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

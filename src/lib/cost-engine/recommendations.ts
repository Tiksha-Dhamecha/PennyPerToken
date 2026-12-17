import { getModelById } from "@/lib/models";
import type {
  OptimizationScenarioResult,
  TaskType,
  WorkloadBaselineResult,
  WorkloadOptimizationReport,
} from "@/types";
import { calculateWorkloadBaseline } from "./baseline";
import { generateWorkloadScenarios } from "./scenarios";
import type { ValidatedWorkload } from "./validation";

function getQualityTierForScenario(
  scenario: OptimizationScenarioResult,
  taskType: TaskType
): number {
  const model = getModelById(scenario.targetModelId);
  return model?.taskQualityProfiles[taskType]?.qualityTier ?? 0;
}

/**
 * Deterministically ranks eligible optimization scenarios by verified
 * monthly savings (descending), then task quality tier (descending), then ID.
 */
export function rankOptimizationScenarios(
  scenarios: readonly OptimizationScenarioResult[],
  taskType: TaskType
): {
  ranked: OptimizationScenarioResult[];
  conditionalOrUnavailable: OptimizationScenarioResult[];
} {
  const eligible = scenarios.filter(
    (s) => s.eligibilityStatus === "eligible" && s.monthlySavingsUsd > 0
  );
  const conditionalOrUnavailable = scenarios.filter(
    (s) =>
      s.eligibilityStatus === "conditional" ||
      s.eligibilityStatus === "unavailable"
  );

  const ranked = [...eligible].sort((a, b) => {
    const savingsDiff = b.monthlySavingsUsd - a.monthlySavingsUsd;
    if (Math.abs(savingsDiff) > 1e-9) {
      return savingsDiff;
    }

    const tierA = getQualityTierForScenario(a, taskType);
    const tierB = getQualityTierForScenario(b, taskType);
    if (tierB !== tierA) {
      return tierB - tierA;
    }

    return a.scenarioId.localeCompare(b.scenarioId);
  });

  return { ranked, conditionalOrUnavailable };
}

/**
 * Evaluates baseline cost and ranked optimization recommendations for one workload.
 */
export function evaluateWorkloadOptimization(
  validated: ValidatedWorkload
): WorkloadOptimizationReport {
  const baseline: WorkloadBaselineResult = calculateWorkloadBaseline(validated);

  if (baseline.status !== "complete" || baseline.currentMonthlyCostUsd === null) {
    return {
      workloadId: validated.input.id,
      workloadName: validated.input.name,
      status: baseline.status,
      baseline,
      primaryRecommendation: null,
      rankedScenarios: [],
      conditionalOrUnavailableScenarios: [],
      excludedCandidates: [],
      noQualifyingSavingsReason:
        baseline.missingRequirements.join("; ") ||
        "Baseline cost could not be completely calculated.",
    };
  }

  const { scenarios, excludedCandidates } = generateWorkloadScenarios(
    validated,
    baseline.currentMonthlyCostUsd
  );

  const { ranked, conditionalOrUnavailable } = rankOptimizationScenarios(
    scenarios,
    validated.input.taskType
  );

  const primaryRecommendation = ranked.length > 0 ? ranked[0] : null;
  const noQualifyingSavingsReason =
    primaryRecommendation === null
      ? "No qualifying optimization scenario achieved verified positive savings under the specified quality and capability constraints."
      : null;

  return {
    workloadId: validated.input.id,
    workloadName: validated.input.name,
    status: "complete",
    baseline,
    primaryRecommendation,
    rankedScenarios: ranked,
    conditionalOrUnavailableScenarios: conditionalOrUnavailable,
    excludedCandidates,
    noQualifyingSavingsReason,
  };
}

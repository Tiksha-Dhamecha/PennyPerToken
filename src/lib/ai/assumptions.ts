import { DEFAULT_REPORT_PRICING_DATE } from "@/lib/calculator/presets";
import type {
  CostEngineWorkloadInput,
  ExtractedWorkloadDraft,
} from "@/types";

export interface DraftReadinessResult {
  ready: boolean;
  missingRequiredFields: string[];
  unconfirmedAssumptions: string[];
}

/**
 * Checks whether an ExtractedWorkloadDraft has all required financial inputs
 * and all inferred/suggested assumptions explicitly confirmed by the user.
 */
export function checkDraftReadiness(
  draft: ExtractedWorkloadDraft
): DraftReadinessResult {
  const missingRequiredFields: string[] = [];

  if (!draft.name.trim()) missingRequiredFields.push("name");
  if (!draft.taskType) missingRequiredFields.push("taskType");
  if (
    draft.modelResolution.resolutionStatus !== "resolved" ||
    !draft.modelResolution.resolvedModelId
  ) {
    missingRequiredFields.push("currentModelId");
  }
  if (draft.monthlyRequests === null) {
    missingRequiredFields.push("monthlyRequests");
  }
  if (draft.avgInputTokens === null) {
    missingRequiredFields.push("avgInputTokens");
  }
  if (draft.avgOutputTokens === null) {
    missingRequiredFields.push("avgOutputTokens");
  }
  if (!draft.qualityRequirement) {
    missingRequiredFields.push("qualityRequirement");
  }

  const unconfirmedAssumptions: string[] = [];
  for (const [field, entry] of Object.entries(draft.provenance)) {
    if (
      (entry.status === "inferred" || entry.status === "suggested") &&
      !entry.confirmed
    ) {
      unconfirmedAssumptions.push(field);
    }
  }

  return {
    ready:
      missingRequiredFields.length === 0 && unconfirmedAssumptions.length === 0,
    missingRequiredFields,
    unconfirmedAssumptions,
  };
}

/**
 * Converts a confirmed, complete ExtractedWorkloadDraft into a validated
 * CostEngineWorkloadInput for the deterministic Phase 3.1 engine.
 */
export function draftToCostEngineWorkload(
  draft: ExtractedWorkloadDraft,
  idOverride?: string
): CostEngineWorkloadInput | null {
  const readiness = checkDraftReadiness(draft);
  if (!readiness.ready) {
    return null;
  }

  return {
    id: idOverride ?? draft.draftId,
    name: draft.name,
    taskType: draft.taskType!,
    currentModelId: draft.modelResolution.resolvedModelId!,
    monthlyRequests: draft.monthlyRequests!,
    avgInputTokens: draft.avgInputTokens!,
    avgOutputTokens: draft.avgOutputTokens!,
    qualityRequirement: draft.qualityRequirement!,
    reportPricingDate: DEFAULT_REPORT_PRICING_DATE,
    repeatedInputPrefixPercent: draft.repeatedInputPrefixPercent ?? 0,
    batchEligibleRequestPercent: draft.batchEligibleRequestPercent ?? 0,
    easyRequestPercent: draft.easyRequestPercent ?? 0,
    existingCacheUsagePercent: draft.existingCacheUsagePercent ?? 0,
    existingBatchUsagePercent: draft.existingBatchUsagePercent ?? 0,
    existingOffPeakUsagePercent: draft.existingOffPeakUsagePercent ?? 0,
    cacheHitRatePercent: draft.cacheHitRatePercent ?? undefined,
    cacheWriteRatePercent: draft.cacheWriteRatePercent ?? undefined,
    cacheRefreshesPerMonth: draft.cacheRefreshesPerMonth ?? undefined,
    cacheTtl: draft.cacheTtl ?? undefined,
    cacheStorageHoursPerMonth: draft.cacheStorageHoursPerMonth ?? undefined,
    requireToolCalling: draft.requireToolCalling ?? undefined,
    requireStructuredOutputs: draft.requireStructuredOutputs ?? undefined,
    latencySensitive: draft.latencySensitive ?? undefined,
    allowedProviders: draft.allowedProviders ?? undefined,
    acknowledgeConstantTokens: true,
  };
}

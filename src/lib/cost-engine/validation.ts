import {
  getApplicablePricing,
  parseIsoTimestampMs,
  resolveModelAlias,
} from "@/lib/models";
import type {
  CostEngineError,
  CostEngineResult,
  CostEngineWorkloadInput,
  ModelRecord,
} from "@/types";
import {
  VALID_QUALITY_REQUIREMENTS,
  VALID_TASK_TYPES,
} from "./constants";

export interface ValidatedWorkload {
  input: CostEngineWorkloadInput;
  model: ModelRecord;
  perRequestInputTokensForTier: number;
  perRequestOutputTokensForCap: number;
  fractionalTokenAssumptions: string[];
}

function isValidPercent(value: number | undefined): boolean {
  if (value === undefined) {
    return true;
  }
  return Number.isFinite(value) && value >= 0 && value <= 100;
}

function isValidNonNegativeFinite(value: number | undefined): boolean {
  if (value === undefined) {
    return true;
  }
  return Number.isFinite(value) && value >= 0;
}

function validationError(
  message: string,
  workloadId?: string,
  details?: string[]
): CostEngineResult<never> {
  const error: CostEngineError = {
    code: "VALIDATION_ERROR",
    message,
    workloadId,
    details,
  };
  return { ok: false, error };
}

/**
 * Validates a single CostEngineWorkloadInput at runtime and resolves its model.
 */
export function validateWorkloadInput(
  workload: CostEngineWorkloadInput
): CostEngineResult<ValidatedWorkload> {
  const errors: string[] = [];

  if (!workload || typeof workload !== "object") {
    return validationError("Workload input must be a non-null object.");
  }

  if (!workload.id || typeof workload.id !== "string" || !workload.id.trim()) {
    errors.push("Workload id must be a non-empty string.");
  }

  if (
    !workload.name ||
    typeof workload.name !== "string" ||
    !workload.name.trim()
  ) {
    errors.push("Workload name must be a non-empty string.");
  }

  if (!VALID_TASK_TYPES.has(workload.taskType)) {
    errors.push(`Invalid taskType "${String(workload.taskType)}".`);
  }

  if (!VALID_QUALITY_REQUIREMENTS.has(workload.qualityRequirement)) {
    errors.push(
      `Invalid qualityRequirement "${String(workload.qualityRequirement)}".`
    );
  }

  if (
    !Number.isFinite(workload.monthlyRequests) ||
    workload.monthlyRequests < 0
  ) {
    errors.push("monthlyRequests must be a finite non-negative number.");
  }

  if (
    !Number.isFinite(workload.avgInputTokens) ||
    workload.avgInputTokens < 0
  ) {
    errors.push("avgInputTokens must be a finite non-negative number.");
  }

  if (
    !Number.isFinite(workload.avgOutputTokens) ||
    workload.avgOutputTokens < 0
  ) {
    errors.push("avgOutputTokens must be a finite non-negative number.");
  }

  if (
    typeof workload.reportPricingDate !== "string" ||
    parseIsoTimestampMs(workload.reportPricingDate) === null
  ) {
    errors.push(
      `Invalid reportPricingDate "${String(workload.reportPricingDate)}". Expected valid ISO YYYY-MM-DD.`
    );
  }

  const percentFields: [string, number | undefined][] = [
    ["batchEligibleRequestPercent", workload.batchEligibleRequestPercent],
    ["repeatedInputPrefixPercent", workload.repeatedInputPrefixPercent],
    ["existingCacheUsagePercent", workload.existingCacheUsagePercent],
    ["existingBatchUsagePercent", workload.existingBatchUsagePercent],
    ["existingOffPeakUsagePercent", workload.existingOffPeakUsagePercent],
    ["offPeakEligibleRequestPercent", workload.offPeakEligibleRequestPercent],
    ["cacheHitRatePercent", workload.cacheHitRatePercent],
    ["cacheWriteRatePercent", workload.cacheWriteRatePercent],
  ];

  for (const [field, value] of percentFields) {
    if (!isValidPercent(value)) {
      errors.push(`${field} must be a finite percentage between 0 and 100.`);
    }
  }

  if (!isValidNonNegativeFinite(workload.cacheRefreshesPerMonth)) {
    errors.push("cacheRefreshesPerMonth must be finite and non-negative.");
  }
  if (!isValidNonNegativeFinite(workload.cacheStorageHoursPerMonth)) {
    errors.push("cacheStorageHoursPerMonth must be finite and non-negative.");
  }
  if (!isValidNonNegativeFinite(workload.cachedPrefixTokens)) {
    errors.push("cachedPrefixTokens must be finite and non-negative.");
  }

  if (
    workload.cachedPrefixTokens !== undefined &&
    Number.isFinite(workload.avgInputTokens) &&
    workload.cachedPrefixTokens > workload.avgInputTokens
  ) {
    errors.push("cachedPrefixTokens cannot exceed avgInputTokens.");
  }

  if (
    (workload.existingBatchUsagePercent ?? 0) +
      (workload.existingOffPeakUsagePercent ?? 0) >
    100
  ) {
    errors.push(
      "existingBatchUsagePercent + existingOffPeakUsagePercent cannot exceed 100%."
    );
  }

  if (
    workload.cacheHitRatePercent !== undefined &&
    workload.cacheWriteRatePercent !== undefined &&
    workload.cacheHitRatePercent + workload.cacheWriteRatePercent > 100
  ) {
    errors.push(
      "cacheHitRatePercent + cacheWriteRatePercent cannot exceed 100%."
    );
  }

  if (
    (workload.existingCacheUsagePercent ?? 0) > 0 &&
    (workload.repeatedInputPrefixPercent ?? 0) === 0 &&
    (workload.cachedPrefixTokens ?? 0) === 0
  ) {
    errors.push(
      "existingCacheUsagePercent > 0 requires repeatedInputPrefixPercent > 0 or cachedPrefixTokens > 0."
    );
  }

  const model =
    typeof workload.currentModelId === "string"
      ? resolveModelAlias(workload.currentModelId)
      : null;

  if (!model) {
    if (errors.length === 0) {
      return {
        ok: false,
        error: {
          code: "UNKNOWN_MODEL",
          message: `Unknown model "${String(workload.currentModelId)}".`,
          workloadId: workload.id,
        },
      };
    }
    errors.push(`Unknown model "${String(workload.currentModelId)}".`);
  }

  if (errors.length > 0 || !model) {
    return validationError(
      `Validation failed for workload "${workload?.id ?? "unknown"}".`,
      workload?.id,
      errors
    );
  }

  // Conservative integer ceiling for fractional per-request token counts
  const perRequestInputTokensForTier = Math.ceil(workload.avgInputTokens);
  const perRequestOutputTokensForCap = Math.ceil(workload.avgOutputTokens);
  const fractionalTokenAssumptions: string[] = [];

  if (!Number.isInteger(workload.avgInputTokens)) {
    fractionalTokenAssumptions.push(
      `Fractional avgInputTokens (${workload.avgInputTokens}) rounded up to ${perRequestInputTokensForTier} for per-request context-tier and capacity checks.`
    );
  }
  if (!Number.isInteger(workload.avgOutputTokens)) {
    fractionalTokenAssumptions.push(
      `Fractional avgOutputTokens (${workload.avgOutputTokens}) rounded up to ${perRequestOutputTokensForCap} for output capacity checks.`
    );
  }

  if (perRequestInputTokensForTier > model.contextWindow) {
    return validationError(
      `avgInputTokens (${perRequestInputTokensForTier}) exceeds "${model.id}" contextWindow (${model.contextWindow}).`,
      workload.id,
      [
        `Input tokens (${perRequestInputTokensForTier}) exceed model context window (${model.contextWindow}).`,
      ]
    );
  }

  if (
    model.maxOutputTokens !== null &&
    perRequestOutputTokensForCap > model.maxOutputTokens
  ) {
    return validationError(
      `avgOutputTokens (${perRequestOutputTokensForCap}) exceeds "${model.id}" maxOutputTokens (${model.maxOutputTokens}).`,
      workload.id,
      [
        `Output tokens (${perRequestOutputTokensForCap}) exceed model maxOutputTokens (${model.maxOutputTokens}).`,
      ]
    );
  }

  // Validate cacheTTL if provided
  if (workload.cacheTtl !== undefined) {
    const pricingCheck = getApplicablePricing(
      model.id,
      workload.reportPricingDate,
      perRequestInputTokensForTier,
      "standard"
    );
    if (pricingCheck.ok) {
      const supportedTtls = pricingCheck.value.cachePricing.supportedTtlValues;
      if (
        supportedTtls.length > 0 &&
        !supportedTtls.includes(workload.cacheTtl)
      ) {
        return validationError(
          `Invalid cacheTtl "${workload.cacheTtl}" for "${model.id}". Supported TTLs: ${supportedTtls.join(", ")}.`,
          workload.id
        );
      }
    }
  }

  return {
    ok: true,
    value: {
      input: workload,
      model,
      perRequestInputTokensForTier,
      perRequestOutputTokensForCap,
      fractionalTokenAssumptions,
    },
  };
}

/**
 * Validates a list of workloads and rejects duplicate workload IDs.
 */
export function validateWorkloadList(
  workloads: readonly CostEngineWorkloadInput[]
): CostEngineResult<ValidatedWorkload[]> {
  if (!Array.isArray(workloads) || workloads.length === 0) {
    return validationError("At least one workload is required.");
  }

  const seenIds = new Set<string>();
  const validated: ValidatedWorkload[] = [];

  for (const w of workloads) {
    const res = validateWorkloadInput(w);
    if (!res.ok) {
      return res;
    }
    const idKey = res.value.input.id.trim().toLowerCase();
    if (seenIds.has(idKey)) {
      return {
        ok: false,
        error: {
          code: "DUPLICATE_WORKLOAD_ID",
          message: `Duplicate workload identifier "${res.value.input.id}".`,
          workloadId: res.value.input.id,
        },
      };
    }
    seenIds.add(idKey);
    validated.push(res.value);
  }

  return { ok: true, value: validated };
}

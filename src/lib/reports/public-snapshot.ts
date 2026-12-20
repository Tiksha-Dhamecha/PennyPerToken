import { createHash } from "node:crypto";
import type { CostEngineWorkloadInput, MultiWorkloadCostReport } from "@/types";

const UUID_V4_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidUuid(value: string): boolean {
  return UUID_V4_REGEX.test(value.trim());
}

/**
 * Explicitly allowlists non-sensitive workload fields and replaces user-entered
 * workload names with neutral labels ("Workload 1", "Workload 2", ...) so no
 * identifying company names, emails, or prompt text leak into public reports.
 */
export function sanitizeWorkloadsForPublic(
  workloads: readonly CostEngineWorkloadInput[]
): CostEngineWorkloadInput[] {
  return workloads.map((w, idx) => ({
    id: `workload-${idx + 1}`,
    name: `Workload ${idx + 1}`,
    taskType: w.taskType,
    currentModelId: w.currentModelId,
    monthlyRequests: w.monthlyRequests,
    avgInputTokens: w.avgInputTokens,
    avgOutputTokens: w.avgOutputTokens,
    qualityRequirement: w.qualityRequirement,
    reportPricingDate: w.reportPricingDate,
    ...(w.batchEligibleRequestPercent !== undefined
      ? { batchEligibleRequestPercent: w.batchEligibleRequestPercent }
      : {}),
    ...(w.repeatedInputPrefixPercent !== undefined
      ? { repeatedInputPrefixPercent: w.repeatedInputPrefixPercent }
      : {}),
    ...(w.existingCacheUsagePercent !== undefined
      ? { existingCacheUsagePercent: w.existingCacheUsagePercent }
      : {}),
    ...(w.existingBatchUsagePercent !== undefined
      ? { existingBatchUsagePercent: w.existingBatchUsagePercent }
      : {}),
    ...(w.existingOffPeakUsagePercent !== undefined
      ? { existingOffPeakUsagePercent: w.existingOffPeakUsagePercent }
      : {}),
    ...(w.offPeakEligibleRequestPercent !== undefined
      ? { offPeakEligibleRequestPercent: w.offPeakEligibleRequestPercent }
      : {}),
    ...(w.cacheHitRatePercent !== undefined
      ? { cacheHitRatePercent: w.cacheHitRatePercent }
      : {}),
    ...(w.cacheWriteRatePercent !== undefined
      ? { cacheWriteRatePercent: w.cacheWriteRatePercent }
      : {}),
    ...(w.cacheRefreshesPerMonth !== undefined
      ? { cacheRefreshesPerMonth: w.cacheRefreshesPerMonth }
      : {}),
    ...(w.cacheTtl !== undefined ? { cacheTtl: w.cacheTtl } : {}),
    ...(w.cacheStorageHoursPerMonth !== undefined
      ? { cacheStorageHoursPerMonth: w.cacheStorageHoursPerMonth }
      : {}),
    ...(w.cachedPrefixTokens !== undefined
      ? { cachedPrefixTokens: w.cachedPrefixTokens }
      : {}),
    ...(w.cacheInstanceMode !== undefined
      ? { cacheInstanceMode: w.cacheInstanceMode }
      : {}),
    ...(w.easyRequestPercent !== undefined
      ? { easyRequestPercent: w.easyRequestPercent }
      : {}),
    ...(w.easyRequestQualityRequirement !== undefined
      ? { easyRequestQualityRequirement: w.easyRequestQualityRequirement }
      : {}),
    ...(w.easyRequestRequireToolCalling !== undefined
      ? { easyRequestRequireToolCalling: w.easyRequestRequireToolCalling }
      : {}),
    ...(w.easyRequestRequireStructuredOutputs !== undefined
      ? {
          easyRequestRequireStructuredOutputs:
            w.easyRequestRequireStructuredOutputs,
        }
      : {}),
    ...(w.requireToolCalling !== undefined
      ? { requireToolCalling: w.requireToolCalling }
      : {}),
    ...(w.requireStructuredOutputs !== undefined
      ? { requireStructuredOutputs: w.requireStructuredOutputs }
      : {}),
    ...(w.latencySensitive !== undefined
      ? { latencySensitive: w.latencySensitive }
      : {}),
    ...(w.allowBatchDespiteLatency !== undefined
      ? { allowBatchDespiteLatency: w.allowBatchDespiteLatency }
      : {}),
    ...(w.allowedProviders !== undefined
      ? { allowedProviders: [...w.allowedProviders] }
      : {}),
    ...(w.assumeConstantTokensAcrossModels !== undefined
      ? { assumeConstantTokensAcrossModels: w.assumeConstantTokensAcrossModels }
      : {}),
    ...(w.acknowledgeConstantTokens !== undefined
      ? { acknowledgeConstantTokens: w.acknowledgeConstantTokens }
      : {}),
  }));
}

/**
 * Ensures the persisted and publicly returned report snapshot carries neutral
 * workload labels and never leaks raw prompts, contact details, or identifiers.
 */
export function sanitizeReportForPublic(
  report: MultiWorkloadCostReport,
  publicId: string
): MultiWorkloadCostReport {
  return {
    reportId: publicId,
    generatedAt: report.generatedAt,
    reportPricingDate: report.reportPricingDate,
    completenessStatus: report.completenessStatus,
    totals: { ...report.totals },
    hypotheticalCommitmentSimulation: report.hypotheticalCommitmentSimulation
      ? { ...report.hypotheticalCommitmentSimulation }
      : null,
    incompleteOrUnavailableWorkloads: report.incompleteOrUnavailableWorkloads.map(
      (item, idx) => ({
        workloadId: `workload-${idx + 1}`,
        reasons: [...item.reasons],
      })
    ),
    workloadReports: report.workloadReports.map((w, idx) => ({
      ...w,
      workloadId: `workload-${idx + 1}`,
      workloadName: `Workload ${idx + 1}`,
      baseline: {
        ...w.baseline,
        workloadId: `workload-${idx + 1}`,
      },
    })),
  };
}

/**
 * Builds a deterministic SHA-256 idempotency key from normalized workloads
 * and optional client-supplied idempotency token.
 */
export function computeReportIdempotencyKey(
  sanitizedWorkloads: readonly CostEngineWorkloadInput[],
  clientToken?: string | null
): string {
  const hash = createHash("sha256");
  if (clientToken && clientToken.trim().length > 0) {
    hash.update(`token:${clientToken.trim().slice(0, 128)}`);
    hash.update("|");
  }
  hash.update(JSON.stringify(sanitizedWorkloads));
  return hash.digest("hex");
}

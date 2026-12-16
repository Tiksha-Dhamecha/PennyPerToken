import type { TaskType, UserQualityRequirement } from "./models";

/**
 * Extended workload contracts prepared for the Phase 3 cost optimization engine.
 * Advanced optimization parameters remain optional so the standard form stays simple.
 */
export interface ExtendedWorkloadInput {
  id?: string;
  name?: string;
  currentModelId: string;
  taskType: TaskType;
  qualityRequirement: UserQualityRequirement;
  monthlyRequests: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  /** ISO date (YYYY-MM-DD) used for deterministic pricing version resolution. */
  reportPricingDate: string;

  // Optional prompt caching parameters
  repeatedInputPrefixPercent?: number;
  existingCacheUsagePercent?: number;
  estimatedCacheHitRatePercent?: number;
  estimatedCacheWriteRatePercent?: number;
  cacheTtl?: string;
  cacheStorageDurationHours?: number;
  cachedPrefixTokens?: number;

  // Optional batch and off-peak parameters
  batchEligibleRequestPercent?: number;
  existingBatchUsagePercent?: number;
  offPeakEligibleRequestPercent?: number;

  // Optional commercial discount modeling (e.g. Meterline 20% committed-use discount)
  committedUseDiscountPercent?: number;
}

import type { TaskType, UserQualityRequirement } from "./models";

/**
 * Extended workload contracts prepared for the Phase 3 cost optimization engine.
 * Advanced optimization parameters remain optional so the standard form stays simple.
 *
 * Percentage & Denominator Conventions:
 * - All `*Percent` fields are expressed on a 0..100 scale (e.g. 25 = 25%).
 * - `repeatedInputPrefixPercent`: percentage (0..100) of `avgInputTokens` that is a repeated static prefix.
 * - `existingCacheUsagePercent`: percentage (0..100) of `monthlyRequests` already utilizing prompt caching.
 * - `estimatedCacheHitRatePercent`: percentage (0..100) of repeated-prefix tokens expected to hit cache.
 * - `estimatedCacheWriteRatePercent`: percentage (0..100) of repeated-prefix tokens written to cache.
 * - `batchEligibleRequestPercent`: percentage (0..100) of `monthlyRequests` eligible for asynchronous batching.
 * - `existingBatchUsagePercent`: percentage (0..100) of `monthlyRequests` already running via batch APIs.
 * - `offPeakEligibleRequestPercent`: percentage (0..100) of `monthlyRequests` shiftable to off-peak windows.
 * - `committedUseDiscountPercent`: percentage (0..100) committed-use discount (e.g. Meterline 20%).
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
  /** Average cache retention/storage duration in hours (used for explicit storage billing). */
  cacheStorageDurationHours?: number;
  /** Explicit cached prefix token volume per request (overrides repeatedInputPrefixPercent when provided). */
  cachedPrefixTokens?: number;

  // Optional batch and off-peak parameters
  batchEligibleRequestPercent?: number;
  existingBatchUsagePercent?: number;
  offPeakEligibleRequestPercent?: number;

  // Optional commercial discount modeling (e.g. Meterline 20% committed-use discount)
  committedUseDiscountPercent?: number;

  // Optional capability constraints for eligibility filtering
  requireToolCalling?: boolean;
  requireStructuredOutputs?: boolean;
}

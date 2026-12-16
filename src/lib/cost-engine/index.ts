import type { CostBreakdown, OptimizationRecommendation, WorkloadProfile } from "@/types";

/**
 * Contract for the PennyPerToken cost calculation engine (Phase 3 implementation).
 *
 * Mandatory Accounting Rules (Phase 2 specification):
 * 1. Input tokens must be partitioned into mutually exclusive ordinary input,
 *    cache-written input, and cache-read input categories.
 * 2. Cache-written tokens must not also be charged at the ordinary input rate
 *    when the cache-write price is a replacement rate.
 * 3. Cache storage charges are separate where applicable.
 * 4. Repeated-prefix percentage is not equivalent to cache-hit rate.
 * 5. Existing caching benefits must not be counted as new optimization savings.
 * 6. Existing batch processing benefits must not be counted again.
 * 7. Model switching must occur before evaluating the selected model's pricing levers.
 * 8. Caching and batch pricing may be combined only when supported by verified provider rules.
 * 9. Do not apply caching savings to a model that has already been replaced.
 * 10. Routing and a full model downgrade must not both claim savings on the same requests.
 * 11. Off-peak processing is not batch processing.
 * 12. Meterline's fictional 20% committed-use discount must be represented separately
 *     from provider pricing.
 * 13. Savings must never exceed the original baseline expenditure.
 * 14. An optimization that increases costs should not be recommended by default.
 * 15. Unknown costs must not silently become zero.
 */
export interface CostEngine {
  calculateBaseline(workload: WorkloadProfile): CostBreakdown;
  recommendAlternatives(workload: WorkloadProfile): OptimizationRecommendation[];
}

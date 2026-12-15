import type { CostBreakdown, OptimizationRecommendation, WorkloadProfile } from "@/types";

/**
 * Contract for the PennyPerToken cost calculation engine (Phase 2).
 */
export interface CostEngine {
  calculateBaseline(workload: WorkloadProfile): CostBreakdown;
  recommendAlternatives(workload: WorkloadProfile): OptimizationRecommendation[];
}

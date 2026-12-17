import type {
  CostBreakdown,
  OptimizationRecommendation,
  WorkloadProfile,
} from "@/types";

export * from "./aggregation";
export * from "./arithmetic";
export * from "./baseline";
export * from "./batch";
export * from "./cache-assumptions";
export * from "./caching";
export * from "./constants";
export * from "./model-switch";
export * from "./off-peak";
export * from "./recommendations";
export * from "./routing";
export * from "./scenarios";
export * from "./validation";

/**
 * Contract for the PennyPerToken cost calculation engine (Phase 1 compatibility).
 */
export interface CostEngine {
  calculateBaseline(workload: WorkloadProfile): CostBreakdown;
  recommendAlternatives(workload: WorkloadProfile): OptimizationRecommendation[];
}

/**
 * Shared domain types for PennyPerToken.
 * Phase 1 contracts are preserved alongside Phase 2 strongly typed catalogue,
 * pricing intelligence, and workload extensions.
 */

export * from "./ai-intake";
export * from "./cost-engine";
export * from "./models";
export * from "./pricing";
export * from "./workload";

export type WorkloadTaskType =
  | "chat"
  | "summarization"
  | "extraction"
  | "code-generation"
  | "classification"
  | "rag-qa"
  | "reasoning";

export interface WorkloadProfile {
  id: string;
  name: string;
  taskType: WorkloadTaskType;
  monthlyRequests: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  currentModelId: string;
}

export interface ModelPricing {
  inputPerMillionUsd: number;
  outputPerMillionUsd: number;
  cachedInputPerMillionUsd?: number;
}

export interface ModelSpecification {
  id: string;
  provider: string;
  displayName: string;
  contextWindow: number;
  pricing: ModelPricing;
  supportedTasks: WorkloadTaskType[];
}

export interface CostBreakdown {
  modelId: string;
  monthlyInputCostUsd: number;
  monthlyOutputCostUsd: number;
  totalMonthlyCostUsd: number;
}

export interface OptimizationRecommendation {
  recommendedModelId: string;
  projectedMonthlyCostUsd: number;
  estimatedMonthlySavingsUsd: number;
  estimatedSavingsPercent: number;
  rationale: string;
}

export interface CostReport {
  id: string;
  createdAt: string;
  workload: WorkloadProfile;
  baseline: CostBreakdown;
  recommendations: OptimizationRecommendation[];
}

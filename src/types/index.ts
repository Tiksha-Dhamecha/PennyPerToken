/**
 * Shared domain types for PennyPerToken.
 * Business logic and data providers in later phases implement these contracts.
 */

export type WorkloadTaskType =
  | "chat"
  | "summarization"
  | "extraction"
  | "code-generation"
  | "classification"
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

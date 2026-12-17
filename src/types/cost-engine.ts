import type {
  AssessmentConfidence,
  EvidenceStatus,
  ProviderId,
  TaskType,
  UserQualityRequirement,
} from "./models";
import type { ServiceTier } from "./pricing";

export type OptimizationStrategyType =
  | "existing_setup"
  | "model_switch"
  | "caching"
  | "batch"
  | "off_peak"
  | "model_switch_plus_caching"
  | "model_switch_plus_batch"
  | "caching_plus_batch"
  | "model_switch_plus_caching_plus_batch";

export interface CostEngineWorkloadInput {
  id: string;
  name: string;
  taskType: TaskType;
  currentModelId: string;
  monthlyRequests: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  qualityRequirement: UserQualityRequirement;
  /** ISO date (YYYY-MM-DD) for deterministic pricing version resolution. */
  reportPricingDate: string;

  // Percentages in range 0..100
  batchEligibleRequestPercent?: number;
  repeatedInputPrefixPercent?: number;
  existingCacheUsagePercent?: number;
  existingBatchUsagePercent?: number;
  existingOffPeakUsagePercent?: number;
  offPeakEligibleRequestPercent?: number;

  // Optional cache-specific assumptions
  cacheHitRatePercent?: number;
  cacheWriteRatePercent?: number;
  cacheRefreshesPerMonth?: number;
  cacheTtl?: string;
  cacheStorageHoursPerMonth?: number;
  cachedPrefixTokens?: number;

  // Capability & operational constraints
  requireToolCalling?: boolean;
  requireStructuredOutputs?: boolean;
  latencySensitive?: boolean;
  allowBatchDespiteLatency?: boolean;
  allowedProviders?: ProviderId[];
  assumeConstantTokensAcrossModels?: boolean;
}

export interface TokenQuantitiesTrace {
  monthlyRequests: number;
  perRequestContextTokens: number;
  totalInputTokens: number;
  ordinaryInputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  outputTokens: number;
  cachedStorageTokenHours: number;
}

export interface ApplicableRatesTrace {
  inputRatePerMillion: number;
  outputRatePerMillion: number;
  cacheReadRatePerMillion: number | null;
  cacheWriteRatePerMillion: number | null;
  storageRatePerMillionPerHour: number | null;
}

export interface CostComponentsTrace {
  ordinaryInputCostUsd: number;
  cacheReadCostUsd: number;
  cacheWriteCostUsd: number;
  cacheStorageCostUsd: number;
  outputCostUsd: number;
  totalMonthlyCostUsd: number;
}

export interface CalculationTrace {
  segmentLabel: string;
  modelId: string;
  apiModelId: string;
  provider: ProviderId;
  reportDate: string;
  pricingVersionId: string;
  contextTierId: string | null;
  serviceTier: ServiceTier;
  tokens: TokenQuantitiesTrace;
  rates: ApplicableRatesTrace;
  costs: CostComponentsTrace;
  assumptions: string[];
  warnings: string[];
  sourceUrls: string[];
}

export type CalculationCompletenessStatus =
  | "complete"
  | "incomplete"
  | "unavailable";

export interface WorkloadBaselineResult {
  workloadId: string;
  status: CalculationCompletenessStatus;
  currentMonthlyCostUsd: number | null;
  unoptimizedStandardMonthlyCostUsd: number | null;
  traces: CalculationTrace[];
  unoptimizedTrace: CalculationTrace | null;
  missingRequirements: string[];
  assumptions: string[];
  warnings: string[];
}

export type ScenarioEligibilityStatus =
  | "eligible"
  | "conditional"
  | "ineligible"
  | "unavailable";

export interface OptimizationScenarioResult {
  scenarioId: string;
  strategyType: OptimizationStrategyType;
  strategiesUsed: string[];
  targetModelId: string;
  targetDisplayName: string;
  targetProvider: ProviderId;
  eligibilityStatus: ScenarioEligibilityStatus;
  originalMonthlyCostUsd: number;
  optimizedMonthlyCostUsd: number;
  monthlySavingsUsd: number;
  annualizedSavingsUsd: number;
  savingsPercent: number;
  evidenceStatus: EvidenceStatus;
  assessmentConfidence: AssessmentConfidence;
  assumptions: string[];
  risksAndTradeOffs: string[];
  exclusionReasons: string[];
  sourceUrls: string[];
  traces: CalculationTrace[];
}

export interface CandidateExclusion {
  modelId: string;
  provider: ProviderId;
  reasons: string[];
}

export interface WorkloadOptimizationReport {
  workloadId: string;
  workloadName: string;
  status: CalculationCompletenessStatus;
  baseline: WorkloadBaselineResult;
  primaryRecommendation: OptimizationScenarioResult | null;
  rankedScenarios: OptimizationScenarioResult[];
  conditionalOrUnavailableScenarios: OptimizationScenarioResult[];
  excludedCandidates: CandidateExclusion[];
  noQualifyingSavingsReason: string | null;
}

export interface CommitmentDiscountSimulation {
  label: string;
  isHypothetical: true;
  discountPercent: number;
  baseMonthlyCostUsd: number;
  discountedMonthlyCostUsd: number;
  hypotheticalMonthlySavingsUsd: number;
  hypotheticalAnnualizedSavingsUsd: number;
  disclaimer: string;
}

export interface MultiWorkloadTotals {
  totalMonthlyRequests: number;
  totalMonthlyInputTokens: number;
  totalMonthlyOutputTokens: number;
  existingTotalMonthlyCostUsd: number | null;
  recommendedTotalMonthlyCostUsd: number | null;
  totalMonthlySavingsUsd: number | null;
  totalAnnualizedSavingsUsd: number | null;
  overallSavingsPercent: number | null;
}

export interface MultiWorkloadCostReport {
  reportId: string;
  generatedAt: string;
  reportPricingDate: string;
  completenessStatus: "complete" | "partial" | "unavailable";
  workloadReports: WorkloadOptimizationReport[];
  incompleteOrUnavailableWorkloads: {
    workloadId: string;
    reasons: string[];
  }[];
  totals: MultiWorkloadTotals;
  hypotheticalCommitmentSimulation: CommitmentDiscountSimulation | null;
}

export type CostEngineErrorCode =
  | "VALIDATION_ERROR"
  | "DUPLICATE_WORKLOAD_ID"
  | "UNKNOWN_MODEL"
  | "PRICING_UNAVAILABLE"
  | "INCOMPATIBLE_OPTIMIZATION";

export interface CostEngineError {
  code: CostEngineErrorCode;
  message: string;
  workloadId?: string;
  details?: string[];
}

export type CostEngineResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: CostEngineError };

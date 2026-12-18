import type { ProviderId, TaskType, UserQualityRequirement } from "./models";

export type FieldProvenanceStatus =
  | "explicit"
  | "derived"
  | "inferred"
  | "suggested"
  | "missing";

export interface FieldProvenanceEntry {
  status: FieldProvenanceStatus;
  explanation: string | null;
  /** True for explicit/derived; false for inferred/suggested until user confirms. */
  confirmed: boolean;
}

export type ModelResolutionStatus =
  | "resolved"
  | "unknown_model"
  | "provider_mismatch"
  | "ambiguous"
  | "missing";

export interface ExtractedModelResolution {
  rawProviderName: string | null;
  rawModelName: string | null;
  resolvedModelId: string | null;
  resolvedProvider: ProviderId | null;
  resolutionStatus: ModelResolutionStatus;
  warning: string | null;
}

export type RequestCadence = "monthly" | "daily" | "weekly" | "unknown";

export interface ExtractedWorkloadDraft {
  draftId: string;
  name: string;
  description: string;
  modelResolution: ExtractedModelResolution;
  taskType: TaskType | null;
  monthlyRequests: number | null;
  requestCadence: RequestCadence;
  rawRequestCount: number | null;
  avgInputTokens: number | null;
  avgOutputTokens: number | null;
  qualityRequirement: UserQualityRequirement | null;
  repeatedInputPrefixPercent: number | null;
  batchEligibleRequestPercent: number | null;
  easyRequestPercent: number | null;
  existingCacheUsagePercent: number | null;
  existingBatchUsagePercent: number | null;
  existingOffPeakUsagePercent: number | null;
  cacheHitRatePercent: number | null;
  cacheWriteRatePercent: number | null;
  cacheRefreshesPerMonth: number | null;
  cacheTtl: string | null;
  cacheStorageHoursPerMonth: number | null;
  requireToolCalling: boolean | null;
  requireStructuredOutputs: boolean | null;
  latencySensitive: boolean | null;
  allowedProviders: ProviderId[] | null;
  provenance: Record<string, FieldProvenanceEntry>;
  missingFields: string[];
  clarificationQuestions: string[];
  assumptions: string[];
  warnings: string[];
}

export type IntakeExtractionOutcome =
  | "extracted"
  | "insufficient_or_irrelevant";

export interface IntakeExtractionResponse {
  outcome: IntakeExtractionOutcome;
  provider: string;
  model: string;
  workloads: ExtractedWorkloadDraft[];
  warnings: string[];
  clarificationQuestions: string[];
  insufficientReason: string | null;
}

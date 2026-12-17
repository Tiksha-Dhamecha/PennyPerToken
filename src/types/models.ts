import type { PricingVersion } from "./pricing";

/**
 * Strongly typed model catalogue and task-specific quality classification contracts.
 */

export type ProviderId =
  | "openai"
  | "anthropic"
  | "google"
  | "mistral"
  | "deepseek"
  | "together";

export interface ProviderMetadata {
  id: ProviderId;
  displayName: string;
  officialUrl: string;
  pricingUrl: string;
  documentationUrl: string;
  notes: string;
}

export type CommercialTier =
  | "flagship"
  | "advanced"
  | "balanced"
  | "efficient"
  | "economy";

export type AvailabilityStatus =
  | "generally_available"
  | "preview"
  | "limited"
  | "deprecated";

export type CapabilitySupport = "supported" | "unsupported" | "unverified";

export interface ModelCapabilities {
  inputModalities: ("text" | "image" | "audio" | "video" | "pdf")[];
  outputModalities: ("text" | "image" | "audio")[];
  toolCalling: CapabilitySupport;
  structuredOutputs: CapabilitySupport;
  reasoningEffortControl: CapabilitySupport;
  vision: CapabilitySupport;
  openWeights: boolean;
  notes: string | null;
}

export type TaskType =
  | "chat"
  | "classification_extraction"
  | "summarization"
  | "code_generation"
  | "rag_qa"
  | "agentic_multi_step";

export type UserQualityRequirement =
  | "must_stay_frontier"
  | "good_enough"
  | "cheapest_that_works";

/**
 * Internal task-specific quality tier:
 * 3 = Frontier, 2 = Balanced, 1 = Economy.
 */
export type QualityTier = 1 | 2 | 3;

export type EvidenceStatus =
  | "verified_benchmark"
  | "provider_stated"
  | "conservative_judgment"
  | "unverified";

export type AssessmentConfidence = "high" | "medium" | "low";

export interface TaskQualityProfile {
  taskType: TaskType;
  qualityTier: QualityTier;
  suitable: boolean;
  evidenceStatus: EvidenceStatus;
  evidenceUrls: string[];
  benchmarkName: string | null;
  benchmarkScore: string | null;
  rationale: string;
  tradeOffs: string[];
  assessmentConfidence: AssessmentConfidence;
}

export interface ModelRecord {
  id: string;
  displayName: string;
  apiModelId: string;
  aliases: string[];
  provider: ProviderId;
  modelDeveloper: string;
  hostingProvider: string;
  modelFamily: string;
  commercialTier: CommercialTier;
  availabilityStatus: AvailabilityStatus;
  contextWindow: number;
  /** Independent maximum input token limit when published separately from contextWindow. */
  maxInputTokens?: number | null;
  maxOutputTokens: number | null;
  /** Whether input + output tokens share the same contextWindow budget (default true). */
  sharedContextWindow?: boolean;
  capabilities: ModelCapabilities;
  taskQualityProfiles: Record<TaskType, TaskQualityProfile>;
  pricingVersions: PricingVersion[];
  officialModelUrl: string;
  pricingSourceUrls: string[];
  capabilitySourceUrls: string[];
  notes: string[];
}

import type {
  CommercialTier,
  EvidenceStatus,
  OptimizationStrategyType,
  ProviderId,
  QualityTier,
  ScenarioEligibilityStatus,
  ServiceTier,
  TaskType,
  UserQualityRequirement,
} from "@/types";

export const PROVIDER_LABELS: Record<ProviderId, string> = {
  openai: "OpenAI",
  anthropic: "Anthropic",
  google: "Google Gemini",
  mistral: "Mistral AI",
  deepseek: "DeepSeek",
  together: "Together AI",
};

export const TASK_TYPE_LABELS: Record<TaskType, string> = {
  chat: "Conversational AI",
  classification_extraction: "Classification & Extraction",
  summarization: "Summarization",
  code_generation: "Code Generation",
  rag_qa: "RAG & Question Answering",
  agentic_multi_step: "Agentic & Multi-Step",
};

export const QUALITY_REQ_LABELS: Record<UserQualityRequirement, string> = {
  must_stay_frontier: "Must stay frontier (Tier 3)",
  good_enough: "Good enough (Tier 2+)",
  cheapest_that_works: "Cheapest that works (Tier 1+)",
};

export const QUALITY_TIER_SHORT_LABELS: Record<QualityTier, string> = {
  3: "Tier 3 — Frontier",
  2: "Tier 2 — Balanced",
  1: "Tier 1 — Economy",
};

export const COMMERCIAL_TIER_LABELS: Record<CommercialTier, string> = {
  flagship: "Flagship",
  advanced: "Advanced",
  balanced: "Balanced",
  efficient: "Efficient",
  economy: "Economy",
};

export const EVIDENCE_STATUS_LABELS: Record<EvidenceStatus, string> = {
  verified_benchmark: "Verified benchmark",
  provider_stated: "Provider-stated capability",
  conservative_judgment: "Analytical judgment",
  unverified: "Unverified",
};

export const STRATEGY_LABELS: Record<OptimizationStrategyType, string> = {
  existing_setup: "Existing setup",
  model_switch: "Model substitution",
  caching: "Prompt caching",
  batch: "Batch processing",
  off_peak: "Off-peak scheduling",
  routing: "Request routing",
  model_switch_plus_caching: "Model substitution + Caching",
  model_switch_plus_batch: "Model substitution + Batch",
  caching_plus_batch: "Caching + Batch",
  model_switch_plus_caching_plus_batch: "Model substitution + Caching + Batch",
  routing_plus_caching: "Request routing + Caching",
  routing_plus_batch: "Request routing + Batch",
};

export const SCENARIO_STATUS_LABELS: Record<ScenarioEligibilityStatus, string> = {
  eligible: "Eligible",
  conditional: "Conditional",
  ineligible: "Ineligible",
  unavailable: "Unavailable",
};

export const SERVICE_TIER_LABELS: Record<ServiceTier, string> = {
  standard: "Standard",
  batch: "Batch API",
  off_peak: "Off-peak",
  flex: "Flex",
  fast: "Fast",
  promotional: "Promotional",
};

export function formatPercent(value: number | null, decimals = 1): string {
  if (value === null || !Number.isFinite(value)) return "N/A";
  return `${value.toFixed(decimals)}%`;
}

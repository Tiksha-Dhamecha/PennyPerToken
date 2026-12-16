import type {
  ModelCapabilities,
  ModelRecord,
  ModelSpecification,
  PricingResolutionResult,
  PricingVersion,
  ProviderId,
  ProviderMetadata,
  ServiceTier,
  TaskQualityProfile,
  TaskType,
  UserQualityRequirement,
  WorkloadTaskType,
} from "@/types";
import {
  resolveModelAliasFromList,
  validateCatalogueIntegrity,
} from "./aliases";
import {
  resolveActivePricingVersion,
  resolveApplicablePricing,
  type ApplicablePricing,
} from "./pricing";
import { ANTHROPIC_MODELS } from "./providers/anthropic";
import { DEEPSEEK_MODELS } from "./providers/deepseek";
import { GOOGLE_MODELS } from "./providers/google";
import { MISTRAL_MODELS } from "./providers/mistral";
import { OPENAI_MODELS } from "./providers/openai";
import { TOGETHER_MODELS } from "./providers/together";
import {
  evaluateModelEligibility,
  isModelEligibleForTask,
  type EligibilityCheckResult,
  type EligibilityCriteria,
} from "./quality-tiers";

function deepFreeze<T>(value: T): T {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const prop of Object.values(value as Record<string, unknown>)) {
      deepFreeze(prop);
    }
  }
  return value;
}

export const PROVIDERS: readonly ProviderMetadata[] = deepFreeze([
  {
    id: "openai",
    displayName: "OpenAI",
    officialUrl: "https://developers.openai.com",
    pricingUrl: "https://developers.openai.com/api/docs/pricing",
    documentationUrl: "https://developers.openai.com/api/docs/models",
    notes:
      "GPT-6 family (Astra, Sol, Terra, Luna) with automatic prefix caching, 272k Astra long-context tier, and 50% batch discount.",
  },
  {
    id: "anthropic",
    displayName: "Anthropic",
    officialUrl: "https://platform.claude.com",
    pricingUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
    documentationUrl:
      "https://platform.claude.com/docs/en/build-with-claude/prompt-caching",
    notes:
      "Claude 5.2/5.5 lineup with explicit ephemeral caching (512-token minimum, 5m/1h TTL) combinable with Message Batches.",
  },
  {
    id: "google",
    displayName: "Google Gemini",
    officialUrl: "https://ai.google.dev",
    pricingUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    documentationUrl: "https://aistudio.google.com/docs/caching",
    notes:
      "Gemini Developer API pricing (excludes Vertex AI). Includes Jan 12, 2027 Gemini 4 cache-write version transition and 4,096-token cache minimum.",
  },
  {
    id: "mistral",
    displayName: "Mistral AI",
    officialUrl: "https://docs.mistral.ai",
    pricingUrl: "https://docs.mistral.ai/inference/pricing",
    documentationUrl:
      "https://docs.mistral.ai/inference/conversations/advanced/prompt-caching",
    notes:
      "Mistral Large 4, Small 4, and Ministral 3 (3B) with 50% batch discount and 64-token cache blocks.",
  },
  {
    id: "deepseek",
    displayName: "DeepSeek",
    officialUrl: "https://api-docs.deepseek.com",
    pricingUrl: "https://api-docs.deepseek.com/quick_start/pricing/",
    documentationUrl: "https://api-docs.deepseek.com/guides/kv_cache/",
    notes:
      "Direct API lists two distinct models (V4 Pro, V4.1 Flash) with peak/off-peak UTC windows and disk KV cache.",
  },
  {
    id: "together",
    displayName: "Together AI",
    officialUrl: "https://docs.together.ai",
    pricingUrl: "https://www.together.ai/pricing",
    documentationUrl: "https://docs.together.ai/docs/serverless/models",
    notes:
      "Serverless open-weights hosting (GLM-5.3, Muse Glimmer 30B, Qwen3.5 9B). Batch API executes at standard rates without discount on these models.",
  },
]);

export const MODEL_CATALOGUE: readonly ModelRecord[] = deepFreeze([
  ...OPENAI_MODELS,
  ...ANTHROPIC_MODELS,
  ...GOOGLE_MODELS,
  ...MISTRAL_MODELS,
  ...DEEPSEEK_MODELS,
  ...TOGETHER_MODELS,
]);

export function getAllProviders(): ProviderMetadata[] {
  return structuredClone([...PROVIDERS]);
}

export function getAllModels(): ModelRecord[] {
  return structuredClone([...MODEL_CATALOGUE]);
}

export function getModelsByProvider(provider: ProviderId): ModelRecord[] {
  return structuredClone(
    MODEL_CATALOGUE.filter((model) => model.provider === provider)
  );
}

export function getModelById(id: string): ModelRecord | null {
  const normalized = id.trim().toLowerCase();
  if (!normalized) {
    return null;
  }
  const found = MODEL_CATALOGUE.find(
    (model) => model.id.toLowerCase() === normalized
  );
  return found ? structuredClone(found) : null;
}

export function resolveModelAlias(aliasOrId: string): ModelRecord | null {
  const found = resolveModelAliasFromList(aliasOrId, MODEL_CATALOGUE);
  return found ? structuredClone(found) : null;
}

export function checkCatalogueIntegrity() {
  return validateCatalogueIntegrity(MODEL_CATALOGUE);
}

export function getActivePricingVersion(
  modelId: string,
  reportDate: string,
  serviceTier: ServiceTier = "standard",
  models: readonly ModelRecord[] = MODEL_CATALOGUE
): PricingResolutionResult<PricingVersion> {
  const model = resolveModelAliasFromList(modelId, models);
  return resolveActivePricingVersion(model, modelId, reportDate, serviceTier);
}

export function getApplicablePricing(
  modelId: string,
  reportDate: string,
  totalInputTokens = 0,
  serviceTier: ServiceTier = "standard",
  models: readonly ModelRecord[] = MODEL_CATALOGUE
): PricingResolutionResult<ApplicablePricing> {
  const model = resolveModelAliasFromList(modelId, models);
  return resolveApplicablePricing(
    model,
    modelId,
    reportDate,
    totalInputTokens,
    serviceTier
  );
}

export function getModelsByTask(taskType: TaskType): ModelRecord[] {
  return structuredClone(
    MODEL_CATALOGUE.filter((model) => {
      const profile = model.taskQualityProfiles[taskType];
      return profile.suitable && profile.evidenceStatus !== "unverified";
    })
  );
}

export function getEligibleModels(
  taskType: TaskType,
  requirement: UserQualityRequirement
): ModelRecord[] {
  return structuredClone(
    MODEL_CATALOGUE.filter((model) =>
      isModelEligibleForTask(model, taskType, requirement)
    )
  );
}

export function evaluateEligibility(
  modelId: string,
  criteria: EligibilityCriteria
): EligibilityCheckResult {
  const model = resolveModelAliasFromList(modelId, MODEL_CATALOGUE);
  if (!model) {
    return {
      eligible: false,
      reasons: [`Unknown model "${modelId}".`],
    };
  }
  return evaluateModelEligibility(model, criteria);
}

export function getEligibleModelsForCriteria(
  criteria: EligibilityCriteria
): ModelRecord[] {
  return structuredClone(
    MODEL_CATALOGUE.filter(
      (model) => evaluateModelEligibility(model, criteria).eligible
    )
  );
}

export function getModelCapabilities(
  modelId: string
): ModelCapabilities | null {
  const model = resolveModelAliasFromList(modelId, MODEL_CATALOGUE);
  return model ? structuredClone(model.capabilities) : null;
}

export function supportsCaching(
  modelId: string,
  reportDate = "2026-12-15"
): boolean {
  const pricing = getActivePricingVersion(modelId, reportDate);
  if (!pricing.ok) {
    return false;
  }
  return pricing.value.cachePricing.supportStatus === "supported";
}

export function supportsBatchProcessing(
  modelId: string,
  reportDate = "2026-12-15"
): boolean {
  const pricing = getActivePricingVersion(modelId, reportDate);
  if (!pricing.ok) {
    return false;
  }
  return pricing.value.batchPricing.supportStatus === "supported";
}

export function supportsBatchDiscount(
  modelId: string,
  reportDate = "2026-12-15"
): boolean {
  const pricing = getActivePricingVersion(modelId, reportDate);
  if (!pricing.ok) {
    return false;
  }
  return (
    pricing.value.batchPricing.supportStatus === "supported" &&
    pricing.value.batchPricing.discountAvailable
  );
}

export function supportsOffPeakPricing(
  modelId: string,
  reportDate = "2026-12-15"
): boolean {
  const pricing = getActivePricingVersion(modelId, reportDate);
  if (!pricing.ok) {
    return false;
  }
  return pricing.value.offPeakPricing.supportStatus === "supported";
}

export function getPricingSources(modelId: string): string[] {
  const model = resolveModelAliasFromList(modelId, MODEL_CATALOGUE);
  return model ? [...model.pricingSourceUrls] : [];
}

export function getQualityEvidence(
  modelId: string,
  taskType: TaskType
): TaskQualityProfile | null {
  const model = resolveModelAliasFromList(modelId, MODEL_CATALOGUE);
  return model ? structuredClone(model.taskQualityProfiles[taskType]) : null;
}

function mapTaskToLegacyTask(task: TaskType): WorkloadTaskType {
  switch (task) {
    case "chat":
      return "chat";
    case "summarization":
      return "summarization";
    case "classification_extraction":
      return "extraction";
    case "code_generation":
      return "code-generation";
    case "rag_qa":
      return "rag-qa";
    case "agentic_multi_step":
      return "reasoning";
  }
}

/**
 * Converts a rich Phase 2 ModelRecord to the Phase 1 ModelSpecification shape
 * for backward compatibility with Phase 1 consumers.
 */
export function toLegacyModelSpecification(
  model: ModelRecord,
  reportDate = "2026-12-15"
): ModelSpecification | null {
  const pricing = resolveActivePricingVersion(model, model.id, reportDate);
  if (!pricing.ok) {
    return null;
  }

  const supportedTasks = (
    Object.values(model.taskQualityProfiles) as TaskQualityProfile[]
  )
    .filter((p) => p.suitable && p.evidenceStatus !== "unverified")
    .map((p) => mapTaskToLegacyTask(p.taskType));

  return {
    id: model.id,
    provider: model.provider,
    displayName: model.displayName,
    contextWindow: model.contextWindow,
    pricing: {
      inputPerMillionUsd: pricing.value.standardPricing.inputPerMillion,
      outputPerMillionUsd: pricing.value.standardPricing.outputPerMillion,
      cachedInputPerMillionUsd:
        pricing.value.cachePricing.cacheReadPerMillion ?? undefined,
    },
    supportedTasks,
  };
}

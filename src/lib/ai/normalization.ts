import { getAllModels, resolveModelAlias } from "@/lib/models";
import type {
  ExtractedModelResolution,
  ExtractedWorkloadDraft,
  FieldProvenanceEntry,
  ModelRecord,
  ProviderId,
} from "@/types";
import type { RawExtractedWorkload } from "./schema";

const PROVIDER_NAME_ALIASES: Record<string, ProviderId> = {
  openai: "openai",
  anthropic: "anthropic",
  claude: "anthropic",
  google: "google",
  gemini: "google",
  "google gemini": "google",
  mistral: "mistral",
  "mistral ai": "mistral",
  deepseek: "deepseek",
  together: "together",
  "together ai": "together",
};

export function normalizeProviderName(
  rawProvider: string | null
): ProviderId | null {
  if (!rawProvider) return null;
  const key = rawProvider.trim().toLowerCase();
  return PROVIDER_NAME_ALIASES[key] ?? null;
}

/**
 * Resolves AI-extracted provider and model names strictly through the verified
 * Phase 2.1 catalogue. Never fabricates pricing or silently substitutes unknown models.
 */
export function resolveExtractedModel(
  rawProviderName: string | null,
  rawModelName: string | null
): ExtractedModelResolution {
  if (!rawModelName) {
    return {
      rawProviderName,
      rawModelName: null,
      resolvedModelId: null,
      resolvedProvider: normalizeProviderName(rawProviderName),
      resolutionStatus: "missing",
      warning: "No model was specified; please select a model manually.",
    };
  }

  const normalizedQuery = rawModelName.trim().toLowerCase();
  const allModels = getAllModels();

  // 1. Exact ID, API ID, or alias match
  let matched: ModelRecord | null = resolveModelAlias(rawModelName);

  // 2. Exact displayName match
  if (!matched) {
    matched =
      allModels.find((m) => m.displayName.toLowerCase() === normalizedQuery) ??
      null;
  }

  // 3. Check for ambiguous partial match if no exact match
  if (!matched) {
    const partialMatches = allModels.filter(
      (m) =>
        m.displayName.toLowerCase().includes(normalizedQuery) ||
        m.id.toLowerCase().includes(normalizedQuery)
    );
    if (partialMatches.length > 1) {
      return {
        rawProviderName,
        rawModelName,
        resolvedModelId: null,
        resolvedProvider: normalizeProviderName(rawProviderName),
        resolutionStatus: "ambiguous",
        warning: `Model name "${rawModelName}" matches multiple models (${partialMatches
          .map((m) => m.displayName)
          .join(", ")}). Please select the exact model.`,
      };
    }

    return {
      rawProviderName,
      rawModelName,
      resolvedModelId: null,
      resolvedProvider: normalizeProviderName(rawProviderName),
      resolutionStatus: "unknown_model",
      warning: `Model "${rawModelName}" is not supported in PennyPerToken's verified catalogue. Please choose a supported model manually.`,
    };
  }

  // 4. Detect provider/model mismatch
  const statedProvider = normalizeProviderName(rawProviderName);
  if (statedProvider && statedProvider !== matched.provider) {
    return {
      rawProviderName,
      rawModelName,
      resolvedModelId: null,
      resolvedProvider: matched.provider,
      resolutionStatus: "provider_mismatch",
      warning: `Provider mismatch: "${rawProviderName}" does not match "${matched.displayName}" (${matched.provider}). Please confirm the intended model.`,
    };
  }

  return {
    rawProviderName,
    rawModelName,
    resolvedModelId: matched.id,
    resolvedProvider: matched.provider,
    resolutionStatus: "resolved",
    warning: null,
  };
}

/**
 * Normalizes a single raw AI workload into a deterministic ExtractedWorkloadDraft
 * with cadence conversions, provenance tracking, and missing-field detection.
 */
export function normalizeExtractedWorkload(
  raw: RawExtractedWorkload,
  index: number
): ExtractedWorkloadDraft {
  const modelResolution = resolveExtractedModel(
    raw.rawProviderName,
    raw.rawModelName
  );

  const provenance: Record<string, FieldProvenanceEntry> = {};
  for (const item of raw.provenance) {
    provenance[item.field] = {
      status: item.status,
      explanation: item.explanation,
      confirmed: item.status === "explicit" || item.status === "derived",
    };
  }

  // Deterministic cadence conversion for request counts
  let monthlyRequests: number | null = null;
  const assumptions = [...raw.assumptions];
  const warnings: string[] = [];
  const clarificationQuestions = [...raw.clarificationQuestions];

  if (modelResolution.warning) {
    warnings.push(modelResolution.warning);
  }

  if (raw.requestCount !== null) {
    if (raw.requestCadence === "monthly") {
      monthlyRequests = Math.round(raw.requestCount);
      provenance.monthlyRequests = provenance.monthlyRequests ?? {
        status: "explicit",
        explanation: `${monthlyRequests.toLocaleString("en-US")} monthly requests stated directly.`,
        confirmed: true,
      };
    } else if (raw.requestCadence === "daily") {
      monthlyRequests = Math.round(raw.requestCount * 30);
      const explanation = `Derived from ${raw.requestCount.toLocaleString("en-US")} daily requests using a 30-day month assumption.`;
      provenance.monthlyRequests = {
        status: "derived",
        explanation,
        confirmed: true,
      };
      assumptions.push(explanation);
    } else if (raw.requestCadence === "weekly") {
      monthlyRequests = Math.round(raw.requestCount * 4.33);
      const explanation = `Derived from ${raw.requestCount.toLocaleString("en-US")} weekly requests using a 4.33-week month assumption.`;
      provenance.monthlyRequests = {
        status: "derived",
        explanation,
        confirmed: true,
      };
      assumptions.push(explanation);
    } else {
      monthlyRequests = null;
      provenance.monthlyRequests = {
        status: "missing",
        explanation: `Request count (${raw.requestCount}) cadence (daily/weekly/monthly) was not specified.`,
        confirmed: false,
      };
      clarificationQuestions.push(
        `Is ${raw.requestCount.toLocaleString("en-US")} requests per day, per week, or per month?`
      );
    }
  } else {
    provenance.monthlyRequests = {
      status: "missing",
      explanation: "Monthly request count was not provided.",
      confirmed: false,
    };
  }

  // Ensure key fields have explicit missing provenance when null
  const missingFields: string[] = [];
  if (modelResolution.resolutionStatus !== "resolved") {
    missingFields.push("currentModelId");
    provenance.model = {
      status: "missing",
      explanation:
        modelResolution.warning ?? "Model identifier requires selection.",
      confirmed: false,
    };
  } else {
    provenance.model = provenance.model ?? {
      status: "explicit",
      explanation: `Resolved to ${modelResolution.resolvedModelId}.`,
      confirmed: true,
    };
  }

  if (raw.taskType === null) {
    missingFields.push("taskType");
    provenance.taskType = {
      status: "missing",
      explanation: "Task type could not be determined.",
      confirmed: false,
    };
  }

  if (monthlyRequests === null) {
    missingFields.push("monthlyRequests");
  }

  if (raw.avgInputTokens === null) {
    missingFields.push("avgInputTokens");
    provenance.avgInputTokens = {
      status: "missing",
      explanation: "Average input tokens per request not specified.",
      confirmed: false,
    };
  }

  if (raw.avgOutputTokens === null) {
    missingFields.push("avgOutputTokens");
    provenance.avgOutputTokens = {
      status: "missing",
      explanation: "Average output tokens per request not specified.",
      confirmed: false,
    };
  }

  if (raw.qualityRequirement === null) {
    provenance.qualityRequirement = provenance.qualityRequirement ?? {
      status: "missing",
      explanation: "Minimum quality requirement not specified.",
      confirmed: false,
    };
  }

  return {
    draftId: `ai-draft-${index + 1}`,
    name: raw.name,
    description: raw.description,
    modelResolution,
    taskType: raw.taskType,
    monthlyRequests,
    requestCadence: raw.requestCadence,
    rawRequestCount: raw.requestCount,
    avgInputTokens: raw.avgInputTokens,
    avgOutputTokens: raw.avgOutputTokens,
    qualityRequirement: raw.qualityRequirement,
    repeatedInputPrefixPercent: raw.repeatedInputPrefixPercent,
    batchEligibleRequestPercent: raw.batchEligibleRequestPercent,
    easyRequestPercent: raw.easyRequestPercent,
    existingCacheUsagePercent: raw.existingCacheUsagePercent,
    existingBatchUsagePercent: raw.existingBatchUsagePercent,
    existingOffPeakUsagePercent: raw.existingOffPeakUsagePercent,
    cacheHitRatePercent: raw.cacheHitRatePercent,
    cacheWriteRatePercent: raw.cacheWriteRatePercent,
    cacheRefreshesPerMonth: raw.cacheRefreshesPerMonth,
    cacheTtl: raw.cacheTtl,
    cacheStorageHoursPerMonth: raw.cacheStorageHoursPerMonth,
    requireToolCalling: raw.requireToolCalling,
    requireStructuredOutputs: raw.requireStructuredOutputs,
    latencySensitive: raw.latencySensitive,
    allowedProviders:
      raw.allowedProviders && raw.allowedProviders.length > 0
        ? Array.from(new Set(raw.allowedProviders))
        : null,
    provenance,
    missingFields,
    clarificationQuestions: Array.from(new Set(clarificationQuestions)),
    assumptions: Array.from(new Set(assumptions)),
    warnings: Array.from(new Set(warnings)),
  };
}

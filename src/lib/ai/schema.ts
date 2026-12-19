import type {
  ProviderId,
  RequestCadence,
  TaskType,
  UserQualityRequirement,
} from "@/types";
import { AiIntakeError } from "./errors";

export interface RawProvenanceItem {
  field: string;
  status: "explicit" | "derived" | "inferred" | "suggested" | "missing";
  explanation: string | null;
}

export interface RawExtractedWorkload {
  name: string;
  description: string;
  rawProviderName: string | null;
  rawModelName: string | null;
  taskType: TaskType | null;
  requestCount: number | null;
  requestCadence: RequestCadence;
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
  provenance: RawProvenanceItem[];
  clarificationQuestions: string[];
  assumptions: string[];
}

export interface RawAiExtractionPayload {
  outcome: "extracted" | "insufficient_or_irrelevant";
  insufficientReason: string | null;
  workloads: RawExtractedWorkload[];
  warnings: string[];
  clarificationQuestions: string[];
}

const VALID_TASK_TYPES = new Set<string>([
  "chat",
  "classification_extraction",
  "summarization",
  "code_generation",
  "rag_qa",
  "agentic_multi_step",
]);

const VALID_QUALITY = new Set<string>([
  "must_stay_frontier",
  "good_enough",
  "cheapest_that_works",
]);

const VALID_CADENCE = new Set<string>(["monthly", "daily", "weekly", "unknown"]);

const VALID_PROVIDER_IDS = new Set<string>([
  "openai",
  "anthropic",
  "google",
  "mistral",
  "deepseek",
  "together",
]);

const VALID_PROVENANCE = new Set<string>([
  "explicit",
  "derived",
  "inferred",
  "suggested",
  "missing",
]);

/**
 * Groq strict JSON Schema (`strict: true`). Every property is required and
 * `additionalProperties: false` is set on every object.
 */
export const GROQ_EXTRACTION_JSON_SCHEMA = {
  name: "pennypertoken_workload_extraction",
  strict: true,
  schema: {
    type: "object",
    additionalProperties: false,
    required: [
      "outcome",
      "insufficientReason",
      "workloads",
      "warnings",
      "clarificationQuestions",
    ],
    properties: {
      outcome: {
        type: "string",
        enum: ["extracted", "insufficient_or_irrelevant"],
      },
      insufficientReason: {
        type: ["string", "null"],
      },
      warnings: {
        type: "array",
        items: { type: "string" },
      },
      clarificationQuestions: {
        type: "array",
        items: { type: "string" },
      },
      workloads: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: [
            "name",
            "description",
            "rawProviderName",
            "rawModelName",
            "taskType",
            "requestCount",
            "requestCadence",
            "avgInputTokens",
            "avgOutputTokens",
            "qualityRequirement",
            "repeatedInputPrefixPercent",
            "batchEligibleRequestPercent",
            "easyRequestPercent",
            "existingCacheUsagePercent",
            "existingBatchUsagePercent",
            "existingOffPeakUsagePercent",
            "cacheHitRatePercent",
            "cacheWriteRatePercent",
            "cacheRefreshesPerMonth",
            "cacheTtl",
            "cacheStorageHoursPerMonth",
            "requireToolCalling",
            "requireStructuredOutputs",
            "latencySensitive",
            "allowedProviders",
            "provenance",
            "clarificationQuestions",
            "assumptions",
          ],
          properties: {
            name: { type: "string" },
            description: { type: "string" },
            rawProviderName: { type: ["string", "null"] },
            rawModelName: { type: ["string", "null"] },
            taskType: {
              type: ["string", "null"],
              enum: [
                "chat",
                "classification_extraction",
                "summarization",
                "code_generation",
                "rag_qa",
                "agentic_multi_step",
                null,
              ],
            },
            requestCount: { type: ["number", "null"] },
            requestCadence: {
              type: "string",
              enum: ["monthly", "daily", "weekly", "unknown"],
            },
            avgInputTokens: { type: ["number", "null"] },
            avgOutputTokens: { type: ["number", "null"] },
            qualityRequirement: {
              type: ["string", "null"],
              enum: [
                "must_stay_frontier",
                "good_enough",
                "cheapest_that_works",
                null,
              ],
            },
            repeatedInputPrefixPercent: { type: ["number", "null"] },
            batchEligibleRequestPercent: { type: ["number", "null"] },
            easyRequestPercent: { type: ["number", "null"] },
            existingCacheUsagePercent: { type: ["number", "null"] },
            existingBatchUsagePercent: { type: ["number", "null"] },
            existingOffPeakUsagePercent: { type: ["number", "null"] },
            cacheHitRatePercent: { type: ["number", "null"] },
            cacheWriteRatePercent: { type: ["number", "null"] },
            cacheRefreshesPerMonth: { type: ["number", "null"] },
            cacheTtl: { type: ["string", "null"] },
            cacheStorageHoursPerMonth: { type: ["number", "null"] },
            requireToolCalling: { type: ["boolean", "null"] },
            requireStructuredOutputs: { type: ["boolean", "null"] },
            latencySensitive: { type: ["boolean", "null"] },
            allowedProviders: {
              type: ["array", "null"],
              items: {
                type: "string",
                enum: [
                  "openai",
                  "anthropic",
                  "google",
                  "mistral",
                  "deepseek",
                  "together",
                ],
              },
            },
            provenance: {
              type: "array",
              items: {
                type: "object",
                additionalProperties: false,
                required: ["field", "status", "explanation"],
                properties: {
                  field: { type: "string" },
                  status: {
                    type: "string",
                    enum: [
                      "explicit",
                      "derived",
                      "inferred",
                      "suggested",
                      "missing",
                    ],
                  },
                  explanation: { type: ["string", "null"] },
                },
              },
            },
            clarificationQuestions: {
              type: "array",
              items: { type: "string" },
            },
            assumptions: {
              type: "array",
              items: { type: "string" },
            },
          },
        },
      },
    },
  },
} as const;

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function assertNullableFiniteNonNegative(
  val: unknown,
  field: string,
  max?: number
): number | null {
  if (val === null) return null;
  if (typeof val !== "number" || !Number.isFinite(val) || val < 0) {
    throw new AiIntakeError(
      "INVALID_STRUCTURED_RESPONSE",
      `AI returned an invalid non-negative number for "${field}".`
    );
  }
  if (max !== undefined && val > max) {
    throw new AiIntakeError(
      "INVALID_STRUCTURED_RESPONSE",
      `AI returned an out-of-range value for "${field}".`
    );
  }
  return val;
}

function assertNullableString(val: unknown, field: string): string | null {
  if (val === null) return null;
  if (typeof val !== "string") {
    throw new AiIntakeError(
      "INVALID_STRUCTURED_RESPONSE",
      `AI returned a non-string value for "${field}".`
    );
  }
  return val.trim() || null;
}

function assertNullableBoolean(val: unknown, field: string): boolean | null {
  if (val === null) return null;
  if (typeof val !== "boolean") {
    throw new AiIntakeError(
      "INVALID_STRUCTURED_RESPONSE",
      `AI returned a non-boolean value for "${field}".`
    );
  }
  return val;
}

function assertStringArray(val: unknown, field: string): string[] {
  if (!Array.isArray(val) || !val.every((x) => typeof x === "string")) {
    throw new AiIntakeError(
      "INVALID_STRUCTURED_RESPONSE",
      `AI returned an invalid string array for "${field}".`
    );
  }
  return val.map((s) => s.trim()).filter(Boolean);
}

const ALLOWED_WORKLOAD_KEYS = new Set([
  "name",
  "description",
  "rawProviderName",
  "rawModelName",
  "taskType",
  "requestCount",
  "requestCadence",
  "avgInputTokens",
  "avgOutputTokens",
  "qualityRequirement",
  "repeatedInputPrefixPercent",
  "batchEligibleRequestPercent",
  "easyRequestPercent",
  "existingCacheUsagePercent",
  "existingBatchUsagePercent",
  "existingOffPeakUsagePercent",
  "cacheHitRatePercent",
  "cacheWriteRatePercent",
  "cacheRefreshesPerMonth",
  "cacheTtl",
  "cacheStorageHoursPerMonth",
  "requireToolCalling",
  "requireStructuredOutputs",
  "latencySensitive",
  "allowedProviders",
  "provenance",
  "clarificationQuestions",
  "assumptions",
]);

/**
 * Strictly validates raw parsed AI JSON at runtime before any normalization.
 */
export function validateRawAiExtractionPayload(
  raw: unknown,
  maxWorkloads: number
): RawAiExtractionPayload {
  if (!isRecord(raw)) {
    throw new AiIntakeError(
      "INVALID_STRUCTURED_RESPONSE",
      "AI response was not a valid JSON object."
    );
  }

  if (
    raw.outcome !== "extracted" &&
    raw.outcome !== "insufficient_or_irrelevant"
  ) {
    throw new AiIntakeError(
      "INVALID_STRUCTURED_RESPONSE",
      "AI response contained an invalid outcome."
    );
  }

  if (!Array.isArray(raw.workloads)) {
    throw new AiIntakeError(
      "INVALID_STRUCTURED_RESPONSE",
      "AI response workloads field must be an array."
    );
  }

  if (raw.workloads.length > maxWorkloads) {
    throw new AiIntakeError(
      "INVALID_STRUCTURED_RESPONSE",
      `AI extracted ${raw.workloads.length} workloads, exceeding the maximum limit of ${maxWorkloads}.`
    );
  }

  const workloads: RawExtractedWorkload[] = raw.workloads.map((item, idx) => {
    if (!isRecord(item)) {
      throw new AiIntakeError(
        "INVALID_STRUCTURED_RESPONSE",
        `Extracted workload #${idx + 1} is not an object.`
      );
    }

    for (const key of Object.keys(item)) {
      if (!ALLOWED_WORKLOAD_KEYS.has(key)) {
        throw new AiIntakeError(
          "INVALID_STRUCTURED_RESPONSE",
          `Unexpected property "${key}" in extracted workload.`
        );
      }
    }

    if (typeof item.name !== "string" || !item.name.trim()) {
      throw new AiIntakeError(
        "INVALID_STRUCTURED_RESPONSE",
        `Extracted workload #${idx + 1} is missing a valid name.`
      );
    }

    if (typeof item.description !== "string") {
      throw new AiIntakeError(
        "INVALID_STRUCTURED_RESPONSE",
        `Extracted workload #${idx + 1} is missing description.`
      );
    }

    if (
      item.taskType !== null &&
      (typeof item.taskType !== "string" || !VALID_TASK_TYPES.has(item.taskType))
    ) {
      throw new AiIntakeError(
        "INVALID_STRUCTURED_RESPONSE",
        `Invalid taskType "${String(item.taskType)}" in extracted workload.`
      );
    }

    if (
      typeof item.requestCadence !== "string" ||
      !VALID_CADENCE.has(item.requestCadence)
    ) {
      throw new AiIntakeError(
        "INVALID_STRUCTURED_RESPONSE",
        `Invalid requestCadence "${String(item.requestCadence)}".`
      );
    }

    if (
      item.qualityRequirement !== null &&
      (typeof item.qualityRequirement !== "string" ||
        !VALID_QUALITY.has(item.qualityRequirement))
    ) {
      throw new AiIntakeError(
        "INVALID_STRUCTURED_RESPONSE",
        `Invalid qualityRequirement "${String(item.qualityRequirement)}".`
      );
    }

    if (!Array.isArray(item.provenance)) {
      throw new AiIntakeError(
        "INVALID_STRUCTURED_RESPONSE",
        "Extracted workload provenance must be an array."
      );
    }

    const provenance: RawProvenanceItem[] = item.provenance.map((p) => {
      if (
        !isRecord(p) ||
        typeof p.field !== "string" ||
        typeof p.status !== "string" ||
        !VALID_PROVENANCE.has(p.status)
      ) {
        throw new AiIntakeError(
          "INVALID_STRUCTURED_RESPONSE",
          "Invalid provenance item in extracted workload."
        );
      }
      return {
        field: p.field,
        status: p.status as RawProvenanceItem["status"],
        explanation: assertNullableString(p.explanation, "provenance.explanation"),
      };
    });

    return {
      name: item.name.trim(),
      description: item.description.trim(),
      rawProviderName: assertNullableString(
        item.rawProviderName,
        "rawProviderName"
      ),
      rawModelName: assertNullableString(item.rawModelName, "rawModelName"),
      taskType: (item.taskType as TaskType | null) ?? null,
      requestCount: assertNullableFiniteNonNegative(
        item.requestCount,
        "requestCount"
      ),
      requestCadence: item.requestCadence as RequestCadence,
      avgInputTokens: assertNullableFiniteNonNegative(
        item.avgInputTokens,
        "avgInputTokens"
      ),
      avgOutputTokens: assertNullableFiniteNonNegative(
        item.avgOutputTokens,
        "avgOutputTokens"
      ),
      qualityRequirement:
        (item.qualityRequirement as UserQualityRequirement | null) ?? null,
      repeatedInputPrefixPercent: assertNullableFiniteNonNegative(
        item.repeatedInputPrefixPercent,
        "repeatedInputPrefixPercent",
        100
      ),
      batchEligibleRequestPercent: assertNullableFiniteNonNegative(
        item.batchEligibleRequestPercent,
        "batchEligibleRequestPercent",
        100
      ),
      easyRequestPercent: assertNullableFiniteNonNegative(
        item.easyRequestPercent,
        "easyRequestPercent",
        100
      ),
      existingCacheUsagePercent: assertNullableFiniteNonNegative(
        item.existingCacheUsagePercent,
        "existingCacheUsagePercent",
        100
      ),
      existingBatchUsagePercent: assertNullableFiniteNonNegative(
        item.existingBatchUsagePercent,
        "existingBatchUsagePercent",
        100
      ),
      existingOffPeakUsagePercent: assertNullableFiniteNonNegative(
        item.existingOffPeakUsagePercent,
        "existingOffPeakUsagePercent",
        100
      ),
      cacheHitRatePercent: assertNullableFiniteNonNegative(
        item.cacheHitRatePercent,
        "cacheHitRatePercent",
        100
      ),
      cacheWriteRatePercent: assertNullableFiniteNonNegative(
        item.cacheWriteRatePercent,
        "cacheWriteRatePercent",
        100
      ),
      cacheRefreshesPerMonth: assertNullableFiniteNonNegative(
        item.cacheRefreshesPerMonth,
        "cacheRefreshesPerMonth"
      ),
      cacheTtl: assertNullableString(item.cacheTtl, "cacheTtl"),
      cacheStorageHoursPerMonth: assertNullableFiniteNonNegative(
        item.cacheStorageHoursPerMonth,
        "cacheStorageHoursPerMonth"
      ),
      requireToolCalling: assertNullableBoolean(
        item.requireToolCalling,
        "requireToolCalling"
      ),
      requireStructuredOutputs: assertNullableBoolean(
        item.requireStructuredOutputs,
        "requireStructuredOutputs"
      ),
      latencySensitive: assertNullableBoolean(
        item.latencySensitive,
        "latencySensitive"
      ),
      allowedProviders: (() => {
        if (item.allowedProviders === null || item.allowedProviders === undefined) {
          return null;
        }
        if (!Array.isArray(item.allowedProviders)) {
          throw new AiIntakeError(
            "INVALID_STRUCTURED_RESPONSE",
            'AI returned an invalid "allowedProviders" list.',
            502
          );
        }
        const valid: ProviderId[] = [];
        for (const p of item.allowedProviders) {
          if (typeof p !== "string" || !VALID_PROVIDER_IDS.has(p)) {
            throw new AiIntakeError(
              "INVALID_STRUCTURED_RESPONSE",
              `AI returned an unsupported provider "${String(p)}" in "allowedProviders".`,
              502
            );
          }
          if (!valid.includes(p as ProviderId)) {
            valid.push(p as ProviderId);
          }
        }
        return valid.length > 0 ? valid : null;
      })(),
      provenance,
      clarificationQuestions: assertStringArray(
        item.clarificationQuestions,
        "clarificationQuestions"
      ),
      assumptions: assertStringArray(item.assumptions, "assumptions"),
    };
  });

  return {
    outcome: raw.outcome,
    insufficientReason: assertNullableString(
      raw.insufficientReason,
      "insufficientReason"
    ),
    workloads,
    warnings: assertStringArray(raw.warnings, "warnings"),
    clarificationQuestions: assertStringArray(
      raw.clarificationQuestions,
      "clarificationQuestions"
    ),
  };
}

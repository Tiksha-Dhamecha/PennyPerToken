import type { IntakeExtractionResponse } from "@/types";
import { getAiIntakeConfig, type AiIntakeConfig } from "./config";
import { AiIntakeError } from "./errors";
import { GroqExtractionProvider } from "./groq-provider";
import { normalizeExtractedWorkload } from "./normalization";
import {
  buildExtractionSystemPrompt,
  buildExtractionUserPrompt,
} from "./prompts";
import type { AiExtractionProvider } from "./provider";

/**
 * Orchestrates server-side workload extraction: validates configuration and
 * input size, calls the configured AI provider, and normalizes output through
 * the verified PennyPerToken catalogue.
 */
export async function extractWorkloadsFromDescription(
  description: string,
  options?: {
    config?: AiIntakeConfig;
    provider?: AiExtractionProvider;
  }
): Promise<IntakeExtractionResponse> {
  const config = options?.config ?? getAiIntakeConfig();

  if (!config.enabled) {
    throw new AiIntakeError(
      "AI_DISABLED",
      "AI workload extraction is currently disabled. Please configure workloads manually."
    );
  }

  const trimmed = description.trim();
  if (!trimmed) {
    throw new AiIntakeError(
      "EMPTY_DESCRIPTION",
      "Please enter a description of your LLM workloads before extracting."
    );
  }

  if (trimmed.length > config.maxInputChars) {
    throw new AiIntakeError(
      "INPUT_TOO_LONG",
      `Workload description exceeds the ${config.maxInputChars.toLocaleString("en-US")}-character limit.`
    );
  }

  const provider = options?.provider ?? new GroqExtractionProvider(config);
  const systemPrompt = buildExtractionSystemPrompt(config.maxWorkloads);
  const userPrompt = buildExtractionUserPrompt(trimmed);

  const rawPayload = await provider.extractWorkloads({
    systemPrompt,
    userPrompt,
    timeoutMs: config.timeoutMs,
  });

  if (rawPayload.outcome === "insufficient_or_irrelevant") {
    return {
      outcome: "insufficient_or_irrelevant",
      provider: provider.providerName,
      model: provider.modelName,
      workloads: [],
      warnings: rawPayload.warnings,
      clarificationQuestions: rawPayload.clarificationQuestions,
      insufficientReason:
        rawPayload.insufficientReason ??
        "The description did not contain enough LLM workload information to extract.",
    };
  }

  const normalizedWorkloads = rawPayload.workloads.map((w, idx) =>
    normalizeExtractedWorkload(w, idx)
  );

  return {
    outcome: "extracted",
    provider: provider.providerName,
    model: provider.modelName,
    workloads: normalizedWorkloads,
    warnings: rawPayload.warnings,
    clarificationQuestions: rawPayload.clarificationQuestions,
    insufficientReason: null,
  };
}

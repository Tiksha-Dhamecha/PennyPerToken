import type { AiIntakeConfig } from "./config";
import { AiIntakeError } from "./errors";
import type { AiExtractionProvider } from "./provider";
import {
  GROQ_EXTRACTION_JSON_SCHEMA,
  type RawAiExtractionPayload,
  validateRawAiExtractionPayload,
} from "./schema";

interface GroqChatCompletionResponse {
  choices?: {
    message?: {
      content?: string | null;
    };
  }[];
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    total_tokens?: number;
  };
}

export interface ProviderTokenUsage {
  inputTokens: number;
  outputTokens: number;
}

/**
 * Groq Chat Completions client using native server-side fetch and strict
 * json_schema structured outputs.
 */
export class GroqExtractionProvider implements AiExtractionProvider {
  readonly providerName = "groq";
  readonly modelName: string;
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly maxWorkloads: number;
  lastUsage: ProviderTokenUsage | null = null;

  constructor(config: AiIntakeConfig) {
    if (!config.groqApiKey) {
      throw new AiIntakeError(
        "MISSING_API_KEY",
        "AI extraction is not configured on this server. You can enter workloads manually."
      );
    }
    this.apiKey = config.groqApiKey;
    this.modelName = config.groqModel;
    this.baseUrl = config.groqBaseUrl;
    this.maxWorkloads = config.maxWorkloads;
  }

  async extractWorkloads(params: {
    systemPrompt: string;
    userPrompt: string;
    timeoutMs: number;
  }): Promise<RawAiExtractionPayload> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), params.timeoutMs);

    try {
      const response = await fetch(`${this.baseUrl}/chat/completions`, {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          model: this.modelName,
          temperature: 0,
          max_tokens: 4096,
          messages: [
            { role: "system", content: params.systemPrompt },
            { role: "user", content: params.userPrompt },
          ],
          response_format: {
            type: "json_schema",
            json_schema: GROQ_EXTRACTION_JSON_SCHEMA,
          },
        }),
      });

      if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
          throw new AiIntakeError(
            "PROVIDER_AUTH_FAILED",
            "AI extraction service authentication failed. Please use the manual calculator."
          );
        }
        if (response.status === 429) {
          throw new AiIntakeError(
            "PROVIDER_QUOTA_EXCEEDED",
            "AI extraction provider rate limit or quota reached. Please try again shortly or use the manual calculator."
          );
        }
        throw new AiIntakeError(
          "PROVIDER_UNAVAILABLE",
          "AI extraction provider returned an error. Please retry or use the manual calculator."
        );
      }

      const json = (await response.json()) as GroqChatCompletionResponse;
      if (
        json.usage &&
        typeof json.usage.prompt_tokens === "number" &&
        typeof json.usage.completion_tokens === "number" &&
        Number.isFinite(json.usage.prompt_tokens) &&
        Number.isFinite(json.usage.completion_tokens)
      ) {
        this.lastUsage = {
          inputTokens: Math.max(0, Math.round(json.usage.prompt_tokens)),
          outputTokens: Math.max(0, Math.round(json.usage.completion_tokens)),
        };
      } else {
        this.lastUsage = null;
      }

      const content = json.choices?.[0]?.message?.content;
      if (typeof content !== "string" || !content.trim()) {
        throw new AiIntakeError(
          "INVALID_STRUCTURED_RESPONSE",
          "AI extraction provider returned an empty response."
        );
      }

      let parsed: unknown;
      try {
        parsed = JSON.parse(content);
      } catch {
        throw new AiIntakeError(
          "INVALID_STRUCTURED_RESPONSE",
          "AI extraction provider returned malformed JSON."
        );
      }

      return validateRawAiExtractionPayload(parsed, this.maxWorkloads);
    } catch (error) {
      if (error instanceof AiIntakeError) {
        throw error;
      }
      if (error instanceof Error && error.name === "AbortError") {
        throw new AiIntakeError(
          "PROVIDER_TIMEOUT",
          "AI workload extraction timed out. Please try again or use the manual calculator."
        );
      }
      throw new AiIntakeError(
        "PROVIDER_UNAVAILABLE",
        "Unable to reach AI extraction service. You can configure workloads manually."
      );
    } finally {
      clearTimeout(timer);
    }
  }
}

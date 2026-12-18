import type { RawAiExtractionPayload } from "./schema";

export interface AiExtractionProvider {
  readonly providerName: string;
  readonly modelName: string;
  extractWorkloads(params: {
    systemPrompt: string;
    userPrompt: string;
    timeoutMs: number;
  }): Promise<RawAiExtractionPayload>;
}

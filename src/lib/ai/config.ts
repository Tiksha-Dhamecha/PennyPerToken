/**
 * Server-side configuration for AI-powered workload intake.
 * Never exposes secrets to client bundles or NEXT_PUBLIC_* variables.
 */

export interface AiIntakeConfig {
  enabled: boolean;
  groqApiKey: string | null;
  groqModel: string;
  groqBaseUrl: string;
  timeoutMs: number;
  maxInputChars: number;
  maxWorkloads: number;
  rateLimitMax: number;
  rateLimitWindowMs: number;
}

function parsePositiveInt(
  raw: string | undefined,
  fallback: number,
  min: number,
  max: number
): number {
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < min || parsed > max) {
    return fallback;
  }
  return parsed;
}

export function getAiIntakeConfig(): AiIntakeConfig {
  const enabledRaw = process.env.AI_INTAKE_ENABLED?.trim().toLowerCase();
  const enabled = enabledRaw !== "false" && enabledRaw !== "0";
  const groqApiKey = process.env.GROQ_API_KEY?.trim() || null;
  const groqModel = process.env.GROQ_MODEL?.trim() || "openai/gpt-oss-20b";

  return {
    enabled,
    groqApiKey,
    groqModel,
    groqBaseUrl: "https://api.groq.com/openai/v1",
    timeoutMs: parsePositiveInt(
      process.env.AI_INTAKE_TIMEOUT_MS,
      30_000,
      1_000,
      120_000
    ),
    maxInputChars: parsePositiveInt(
      process.env.AI_INTAKE_MAX_INPUT_CHARS,
      8_000,
      100,
      32_000
    ),
    maxWorkloads: parsePositiveInt(
      process.env.AI_INTAKE_MAX_WORKLOADS,
      10,
      1,
      25
    ),
    rateLimitMax: parsePositiveInt(
      process.env.AI_INTAKE_RATE_LIMIT_MAX,
      5,
      1,
      100
    ),
    rateLimitWindowMs: parsePositiveInt(
      process.env.AI_INTAKE_RATE_LIMIT_WINDOW_MS,
      60_000,
      1_000,
      3_600_000
    ),
  };
}

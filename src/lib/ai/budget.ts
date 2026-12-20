/**
 * Server-enforced global daily AI spending budget for internal Groq extraction.
 *
 * Separate from the 6-provider public model catalogue. Hard cap: $5.00 USD per UTC day.
 * Environment variable AI_DAILY_BUDGET_USD may LOWER the cap, never raise it above $5.00.
 */

export const HARD_MAX_DAILY_BUDGET_USD = 5.0;
export const MICRO_USD_PER_USD = 1_000_000;
export const HARD_MAX_DAILY_BUDGET_MICRO_USD =
  HARD_MAX_DAILY_BUDGET_USD * MICRO_USD_PER_USD;

export interface InternalModelBillingRates {
  modelId: string;
  pricingVersion: string;
  /** USD per 1M input tokens */
  inputUsdPerMillion: number;
  /** USD per 1M output tokens (including any billable reasoning tokens) */
  outputUsdPerMillion: number;
  /** Conservative upper-bound multiplier for reasoning tokens on top of max_tokens */
  maxOutputTokensHardCap: number;
  sourceUrl: string;
}

/**
 * Independently versioned Groq pricing for internal extraction models only.
 * Conservative upper-bound rates — update only after verifying official Groq pricing.
 */
export const INTERNAL_AI_MODEL_PRICING: Readonly<
  Record<string, InternalModelBillingRates>
> = Object.freeze({
  "openai/gpt-oss-20b": Object.freeze({
    modelId: "openai/gpt-oss-20b",
    pricingVersion: "2026-12-19.groq-conservative-v1",
    // Conservative ceiling well above published open-weight serverless rates
    inputUsdPerMillion: 0.15,
    outputUsdPerMillion: 0.6,
    maxOutputTokensHardCap: 4096,
    sourceUrl: "https://console.groq.com/docs/models",
  }),
});

export function getEffectiveDailyBudgetMicroUsd(): number {
  const raw = process.env.AI_DAILY_BUDGET_USD?.trim();
  if (!raw) {
    return HARD_MAX_DAILY_BUDGET_MICRO_USD;
  }
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    // Fail safely to $0 if explicitly misconfigured negative/NaN? Clamp safely to hard cap if unparseable
    return HARD_MAX_DAILY_BUDGET_MICRO_USD;
  }
  const clampedUsd = Math.min(HARD_MAX_DAILY_BUDGET_USD, parsed);
  return Math.floor(clampedUsd * MICRO_USD_PER_USD);
}

export function getVerifiedInternalModelPricing(
  modelId: string
): InternalModelBillingRates | null {
  return INTERNAL_AI_MODEL_PRICING[modelId] ?? null;
}

/**
 * Computes a demonstrably conservative UPPER-BOUND cost in integer micro-USD.
 *
 * Uses UTF-8 byte length (1 byte ≈ 1 token worst-case ceiling rather than an
 * optimistic chars/4 estimate) plus fixed JSON schema overhead and max_tokens
 * output ceiling (including safety buffer for reasoning tokens).
 */
export function estimateConservativeMaxCostMicroUsd(params: {
  pricing: InternalModelBillingRates;
  systemPrompt: string;
  userPrompt: string;
  schemaByteLength: number;
  maxOutputTokens: number;
}): number {
  const inputBytes =
    Buffer.byteLength(params.systemPrompt, "utf8") +
    Buffer.byteLength(params.userPrompt, "utf8") +
    params.schemaByteLength +
    512; // Framing/role token safety margin

  // Worst-case ceiling: 1 token per byte for input; cap output at verified limit + 25% reasoning buffer
  const maxInputTokens = inputBytes;
  const maxOutputTokens = Math.ceil(
    Math.min(params.maxOutputTokens, params.pricing.maxOutputTokensHardCap) * 1.25
  );

  const inputUsd = (maxInputTokens / 1_000_000) * params.pricing.inputUsdPerMillion;
  const outputUsd =
    (maxOutputTokens / 1_000_000) * params.pricing.outputUsdPerMillion;

  return Math.ceil((inputUsd + outputUsd) * MICRO_USD_PER_USD);
}

/**
 * Computes actual cost in integer micro-USD from provider-reported token usage.
 */
export function computeActualCostMicroUsd(params: {
  pricing: InternalModelBillingRates;
  inputTokens: number;
  outputTokens: number;
}): number {
  const safeIn = Math.max(0, Math.round(params.inputTokens));
  const safeOut = Math.max(0, Math.round(params.outputTokens));
  const inputUsd = (safeIn / 1_000_000) * params.pricing.inputUsdPerMillion;
  const outputUsd = (safeOut / 1_000_000) * params.pricing.outputUsdPerMillion;
  return Math.ceil((inputUsd + outputUsd) * MICRO_USD_PER_USD);
}

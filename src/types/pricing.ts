/**
 * Strongly typed pricing contracts for PennyPerToken.
 * Supports versioned pricing, service tiers, prompt caching, batching,
 * off-peak scheduling, and context-length pricing thresholds.
 */

export type ServiceTier =
  | "standard"
  | "batch"
  | "off_peak"
  | "flex"
  | "fast"
  | "promotional";

export type FeatureSupportStatus = "supported" | "unsupported" | "unverified";

export type CacheMechanism =
  | "automatic_prefix"
  | "explicit_ephemeral"
  | "implicit"
  | "explicit_storage"
  | "shared_prefix_key"
  | "automatic_disk_kv"
  | "unknown"
  | "none";

export type WritePricingMode =
  | "replacement_rate"
  | "no_extra_write_fee"
  | "multiplier_of_input"
  | "unverified"
  | "not_applicable";

export type BatchCacheCompatibility =
  | "combinable_documented"
  | "separate_only"
  | "exempt_from_write_fee"
  | "unsupported"
  | "unverified";

export type BoundaryInterpretation =
  | "inclusive_upper_bound"
  | "exclusive_upper_bound";

export interface StandardTokenPricing {
  /** USD per 1,000,000 standard (non-cached) input tokens. */
  inputPerMillion: number;
  /** USD per 1,000,000 output tokens. */
  outputPerMillion: number;
}

export interface CachePricing {
  mechanism: CacheMechanism;
  supportStatus: FeatureSupportStatus;
  /**
   * USD per 1M cache-read tokens.
   * null when unsupported or unverified; 0 only when verified zero-charge.
   */
  cacheReadPerMillion: number | null;
  /**
   * Replacement USD per 1M cache-write tokens keyed by TTL (e.g. "5m", "30m", "1h", "12h").
   * null for a TTL means unsupported or unverified.
   */
  cacheWritePerMillionByTtl: Record<string, number | null>;
  /**
   * USD per 1M cached tokens per hour of storage.
   * 0 only when verified zero storage fee; null when unsupported or unverified.
   */
  storagePerMillionTokensPerHour: number | null;
  minimumCacheableTokens: number | null;
  blockSizeTokens: number | null;
  supportedTtlValues: string[];
  eligibleServiceTiers: ServiceTier[];
  writePricingMode: WritePricingMode;
  batchCompatibility: BatchCacheCompatibility;
  notes: string | null;
  evidenceSources: string[];
}

export interface BatchPricing {
  supportStatus: FeatureSupportStatus;
  /** Whether a batch price discount applies (separate from API availability). */
  discountAvailable: boolean;
  inputPerMillion: number | null;
  outputPerMillion: number | null;
  cacheReadPerMillion: number | null;
  cacheWritePerMillionByTtl: Record<string, number | null>;
  cacheStorageRules: string | null;
  completionWindow: string | null;
  sourceReferences: string[];
}

export interface OffPeakPricing {
  supportStatus: FeatureSupportStatus;
  inputPerMillion: number | null;
  outputPerMillion: number | null;
  cacheReadPerMillion: number | null;
  eligibleSchedule: string | null;
  timezone: string | null;
  holidayRules: string | null;
  sourceReferences: string[];
}

export interface ContextPricingTier {
  tierId: string;
  minimumInputTokens: number;
  /** null indicates unbounded up to the model's context window. */
  maximumInputTokens: number | null;
  boundaryInterpretation: BoundaryInterpretation;
  standardPricing: StandardTokenPricing;
  cachePricing: CachePricing;
  batchPricing: BatchPricing;
}

export interface PricingVersion {
  pricingVersionId: string;
  modelId: string;
  currency: "USD";
  pricingUnit: "per_1m_tokens";
  /** ISO date (YYYY-MM-DD) when official source was verified. */
  checkedAt: string;
  /** Inclusive ISO date/timestamp when version becomes active, or null if unknown. */
  effectiveFrom: string | null;
  /** Exclusive ISO date/timestamp when version expires, or null if open-ended. */
  effectiveUntil: string | null;
  isPromotional: boolean;
  sourceUrls: string[];
  serviceTier: ServiceTier;
  regionalPricingConditions: string | null;
  contextPricingTiers: ContextPricingTier[];
  standardPricing: StandardTokenPricing;
  batchPricing: BatchPricing;
  offPeakPricing: OffPeakPricing;
  cachePricing: CachePricing;
  assumptions: string[];
  limitations: string[];
}

export type PricingErrorCode =
  | "UNKNOWN_MODEL"
  | "NO_APPLICABLE_PRICING"
  | "UNSUPPORTED_SERVICE_TIER"
  | "OVERLAPPING_PRICING_VERSIONS"
  | "OVERLAPPING_CONTEXT_TIERS"
  | "INVALID_REPORT_DATE"
  | "INVALID_TOKEN_COUNT";

export interface PricingResolutionError {
  code: PricingErrorCode;
  message: string;
  modelId: string;
  reportDate?: string;
}

export type PricingResolutionResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: PricingResolutionError };

import type {
  BatchPricing,
  CachePricing,
  ContextPricingTier,
  ModelRecord,
  OffPeakPricing,
  PricingResolutionResult,
  PricingVersion,
  ServiceTier,
  StandardTokenPricing,
} from "@/types";

export interface ApplicablePricing {
  modelId: string;
  pricingVersionId: string;
  reportDate: string;
  serviceTier: ServiceTier;
  contextTierId: string | null;
  standardPricing: StandardTokenPricing;
  cachePricing: CachePricing;
  batchPricing: BatchPricing;
  offPeakPricing: OffPeakPricing;
  isPromotional: boolean;
  sourceUrls: string[];
  assumptions: string[];
  limitations: string[];
}

/**
 * Parses an ISO date (YYYY-MM-DD) or ISO datetime into a UTC epoch timestamp (ms).
 * Returns null if invalid.
 */
export function parseIsoTimestampMs(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }

  // Date-only format YYYY-MM-DD is interpreted at 00:00:00Z
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const ms = Date.parse(`${trimmed}T00:00:00Z`);
    return Number.isFinite(ms) ? ms : null;
  }

  // Full ISO timestamp with timezone
  if (/^\d{4}-\d{2}-\d{2}T/.test(trimmed)) {
    const ms = Date.parse(trimmed);
    return Number.isFinite(ms) ? ms : null;
  }

  return null;
}

function isVersionActiveAt(version: PricingVersion, reportMs: number): boolean {
  if (version.effectiveFrom === null) {
    // Unknown effective start date cannot be assumed active automatically
    return false;
  }

  const fromMs = parseIsoTimestampMs(version.effectiveFrom);
  if (fromMs === null || reportMs < fromMs) {
    return false;
  }

  if (version.effectiveUntil !== null) {
    const untilMs = parseIsoTimestampMs(version.effectiveUntil);
    if (untilMs === null || reportMs >= untilMs) {
      return false;
    }
  }

  return true;
}

/**
 * Resolves the active PricingVersion for a model at an explicit report date.
 * Rejects invalid dates, unknown models, missing pricing, and overlapping active versions.
 */
export function resolveActivePricingVersion(
  model: ModelRecord | null,
  modelId: string,
  reportDate: string,
  serviceTier: ServiceTier = "standard"
): PricingResolutionResult<PricingVersion> {
  if (!model) {
    return {
      ok: false,
      error: {
        code: "UNKNOWN_MODEL",
        message: `Unknown model "${modelId}".`,
        modelId,
        reportDate,
      },
    };
  }

  const reportMs = parseIsoTimestampMs(reportDate);
  if (reportMs === null) {
    return {
      ok: false,
      error: {
        code: "INVALID_REPORT_DATE",
        message: `Invalid ISO report date "${reportDate}". Expected YYYY-MM-DD or ISO-8601 timestamp.`,
        modelId: model.id,
        reportDate,
      },
    };
  }

  const matching = model.pricingVersions.filter(
    (v) => v.serviceTier === serviceTier && isVersionActiveAt(v, reportMs)
  );

  if (matching.length === 0) {
    return {
      ok: false,
      error: {
        code: "NO_APPLICABLE_PRICING",
        message: `No active ${serviceTier} pricing version found for "${model.id}" on "${reportDate}".`,
        modelId: model.id,
        reportDate,
      },
    };
  }

  if (matching.length > 1) {
    return {
      ok: false,
      error: {
        code: "OVERLAPPING_PRICING_VERSIONS",
        message: `Multiple overlapping ${serviceTier} pricing versions (${matching
          .map((m) => m.pricingVersionId)
          .join(", ")}) active for "${model.id}" on "${reportDate}".`,
        modelId: model.id,
        reportDate,
      },
    };
  }

  return { ok: true, value: matching[0] };
}

/**
 * Resolves the matching ContextPricingTier for a given total input token count,
 * or null if the pricing version uses flat pricing (no context tiers).
 */
export function getContextPricingTier(
  pricingVersion: PricingVersion,
  totalInputTokens: number
): PricingResolutionResult<ContextPricingTier | null> {
  if (!Number.isFinite(totalInputTokens) || totalInputTokens < 0) {
    return {
      ok: false,
      error: {
        code: "INVALID_TOKEN_COUNT",
        message: `Invalid totalInputTokens value: ${totalInputTokens}. Must be a finite non-negative number.`,
        modelId: pricingVersion.modelId,
      },
    };
  }

  if (pricingVersion.contextPricingTiers.length === 0) {
    return { ok: true, value: null };
  }

  const matched = pricingVersion.contextPricingTiers.find((tier) => {
    if (totalInputTokens < tier.minimumInputTokens) {
      return false;
    }
    if (tier.maximumInputTokens === null) {
      return true;
    }
    return tier.boundaryInterpretation === "inclusive_upper_bound"
      ? totalInputTokens <= tier.maximumInputTokens
      : totalInputTokens < tier.maximumInputTokens;
  });

  if (!matched) {
    return {
      ok: false,
      error: {
        code: "NO_APPLICABLE_PRICING",
        message: `No context pricing tier matched ${totalInputTokens} total input tokens for "${pricingVersion.modelId}".`,
        modelId: pricingVersion.modelId,
      },
    };
  }

  return { ok: true, value: matched };
}

/**
 * Resolves the complete applicable pricing (including context-length tier if any)
 * for a model at a given report date and total input token count.
 */
export function resolveApplicablePricing(
  model: ModelRecord | null,
  modelId: string,
  reportDate: string,
  totalInputTokens = 0,
  serviceTier: ServiceTier = "standard"
): PricingResolutionResult<ApplicablePricing> {
  const versionResult = resolveActivePricingVersion(
    model,
    modelId,
    reportDate,
    serviceTier
  );
  if (!versionResult.ok) {
    return versionResult;
  }

  const version = versionResult.value;
  const tierResult = getContextPricingTier(version, totalInputTokens);
  if (!tierResult.ok) {
    return tierResult;
  }

  const tier = tierResult.value;

  return {
    ok: true,
    value: {
      modelId: version.modelId,
      pricingVersionId: version.pricingVersionId,
      reportDate,
      serviceTier: version.serviceTier,
      contextTierId: tier ? tier.tierId : null,
      standardPricing: tier ? tier.standardPricing : version.standardPricing,
      cachePricing: tier ? tier.cachePricing : version.cachePricing,
      batchPricing: tier ? tier.batchPricing : version.batchPricing,
      offPeakPricing: version.offPeakPricing,
      isPromotional: version.isPromotional,
      sourceUrls: version.sourceUrls,
      assumptions: version.assumptions,
      limitations: version.limitations,
    },
  };
}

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
  /** Resolved input/output rates for the requested serviceTier (standard, batch, or off_peak). */
  effectivePricing: StandardTokenPricing;
  effectiveCacheReadPerMillion: number | null;
  effectiveCacheWritePerMillionByTtl: Record<string, number | null>;
  standardPricing: StandardTokenPricing;
  cachePricing: CachePricing;
  batchPricing: BatchPricing;
  offPeakPricing: OffPeakPricing;
  isPromotional: boolean;
  checkedAt: string;
  effectiveFrom: string | null;
  effectiveUntil: string | null;
  sourceUrls: string[];
  assumptions: string[];
  limitations: string[];
}

/**
 * Parses an ISO date (YYYY-MM-DD) or ISO datetime into a UTC epoch timestamp (ms).
 * Rejects invalid calendar dates such as 2026-02-30 or 2026-13-01.
 */
export function parseIsoTimestampMs(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }

  const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (dateOnlyMatch) {
    const year = Number(dateOnlyMatch[1]);
    const month = Number(dateOnlyMatch[2]);
    const day = Number(dateOnlyMatch[3]);
    const ms = Date.UTC(year, month - 1, day);
    const check = new Date(ms);
    if (
      check.getUTCFullYear() !== year ||
      check.getUTCMonth() + 1 !== month ||
      check.getUTCDate() !== day
    ) {
      return null;
    }
    return ms;
  }

  if (
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(
      trimmed
    )
  ) {
    const ms = Date.parse(trimmed);
    return Number.isFinite(ms) ? ms : null;
  }

  return null;
}

function isVersionActiveAt(version: PricingVersion, reportMs: number): boolean {
  if (version.effectiveFrom === null) {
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
 * For "batch" or "off_peak", falls back to the active "standard" version when
 * those tiers are modeled as nested properties on the standard version.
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

  const directMatches = model.pricingVersions.filter(
    (v) => v.serviceTier === serviceTier && isVersionActiveAt(v, reportMs)
  );

  let matching = directMatches;
  if (
    matching.length === 0 &&
    (serviceTier === "batch" || serviceTier === "off_peak")
  ) {
    matching = model.pricingVersions.filter(
      (v) => v.serviceTier === "standard" && isVersionActiveAt(v, reportMs)
    );
  }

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

  const version = matching[0];

  if (
    serviceTier === "batch" &&
    (version.batchPricing.supportStatus !== "supported" ||
      version.batchPricing.inputPerMillion === null ||
      version.batchPricing.outputPerMillion === null)
  ) {
    return {
      ok: false,
      error: {
        code: "UNSUPPORTED_SERVICE_TIER",
        message: `Batch pricing is not supported for "${model.id}" on "${reportDate}".`,
        modelId: model.id,
        reportDate,
      },
    };
  }

  if (
    serviceTier === "off_peak" &&
    (version.offPeakPricing.supportStatus !== "supported" ||
      version.offPeakPricing.inputPerMillion === null ||
      version.offPeakPricing.outputPerMillion === null)
  ) {
    return {
      ok: false,
      error: {
        code: "UNSUPPORTED_SERVICE_TIER",
        message: `Off-peak pricing is not supported for "${model.id}" on "${reportDate}".`,
        modelId: model.id,
        reportDate,
      },
    };
  }

  return { ok: true, value: structuredClone(version) };
}

/**
 * Resolves the matching ContextPricingTier for a given total input token count,
 * or null if the pricing version uses flat pricing (no context tiers).
 */
export function getContextPricingTier(
  pricingVersion: PricingVersion,
  totalInputTokens: number,
  maxContextWindow?: number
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

  if (
    maxContextWindow !== undefined &&
    totalInputTokens > maxContextWindow
  ) {
    return {
      ok: false,
      error: {
        code: "INVALID_TOKEN_COUNT",
        message: `Input token count (${totalInputTokens}) exceeds "${pricingVersion.modelId}" context window (${maxContextWindow}).`,
        modelId: pricingVersion.modelId,
      },
    };
  }

  if (pricingVersion.contextPricingTiers.length === 0) {
    return { ok: true, value: null };
  }

  const matches = pricingVersion.contextPricingTiers.filter((tier) => {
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

  if (matches.length === 0) {
    return {
      ok: false,
      error: {
        code: "NO_APPLICABLE_PRICING",
        message: `No context pricing tier matched ${totalInputTokens} total input tokens for "${pricingVersion.modelId}".`,
        modelId: pricingVersion.modelId,
      },
    };
  }

  if (matches.length > 1) {
    return {
      ok: false,
      error: {
        code: "OVERLAPPING_CONTEXT_TIERS",
        message: `Multiple context pricing tiers (${matches
          .map((t) => t.tierId)
          .join(", ")}) matched ${totalInputTokens} input tokens for "${pricingVersion.modelId}".`,
        modelId: pricingVersion.modelId,
      },
    };
  }

  return { ok: true, value: structuredClone(matches[0]) };
}

/**
 * Resolves the complete applicable pricing (including context-length tier and
 * requested service tier) for a model at a given report date and total input token count.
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
  const tierResult = getContextPricingTier(
    version,
    totalInputTokens,
    model?.contextWindow
  );
  if (!tierResult.ok) {
    return tierResult;
  }

  const tier = tierResult.value;
  const standardPricing = tier ? tier.standardPricing : version.standardPricing;
  const cachePricing = tier ? tier.cachePricing : version.cachePricing;
  const batchPricing = tier ? tier.batchPricing : version.batchPricing;
  const offPeakPricing = version.offPeakPricing;

  let effectivePricing: StandardTokenPricing = standardPricing;
  let effectiveCacheReadPerMillion = cachePricing.cacheReadPerMillion;
  let effectiveCacheWritePerMillionByTtl = {
    ...cachePricing.cacheWritePerMillionByTtl,
  };

  if (serviceTier === "batch") {
    if (
      batchPricing.supportStatus !== "supported" ||
      batchPricing.inputPerMillion === null ||
      batchPricing.outputPerMillion === null
    ) {
      return {
        ok: false,
        error: {
          code: "UNSUPPORTED_SERVICE_TIER",
          message: `Batch pricing is not supported for "${version.modelId}" at ${totalInputTokens} input tokens.`,
          modelId: version.modelId,
          reportDate,
        },
      };
    }
    effectivePricing = {
      inputPerMillion: batchPricing.inputPerMillion,
      outputPerMillion: batchPricing.outputPerMillion,
    };
    effectiveCacheReadPerMillion = batchPricing.cacheReadPerMillion;
    effectiveCacheWritePerMillionByTtl = {
      ...batchPricing.cacheWritePerMillionByTtl,
    };
  } else if (serviceTier === "off_peak") {
    if (
      offPeakPricing.supportStatus !== "supported" ||
      offPeakPricing.inputPerMillion === null ||
      offPeakPricing.outputPerMillion === null
    ) {
      return {
        ok: false,
        error: {
          code: "UNSUPPORTED_SERVICE_TIER",
          message: `Off-peak pricing is not supported for "${version.modelId}".`,
          modelId: version.modelId,
          reportDate,
        },
      };
    }
    effectivePricing = {
      inputPerMillion: offPeakPricing.inputPerMillion,
      outputPerMillion: offPeakPricing.outputPerMillion,
    };
    effectiveCacheReadPerMillion = offPeakPricing.cacheReadPerMillion;
    effectiveCacheWritePerMillionByTtl = {};
  }

  return {
    ok: true,
    value: {
      modelId: version.modelId,
      pricingVersionId: version.pricingVersionId,
      reportDate,
      serviceTier,
      contextTierId: tier ? tier.tierId : null,
      effectivePricing,
      effectiveCacheReadPerMillion,
      effectiveCacheWritePerMillionByTtl,
      standardPricing,
      cachePricing,
      batchPricing,
      offPeakPricing,
      isPromotional: version.isPromotional,
      checkedAt: version.checkedAt,
      effectiveFrom: version.effectiveFrom,
      effectiveUntil: version.effectiveUntil,
      sourceUrls: [...version.sourceUrls],
      assumptions: [...version.assumptions],
      limitations: [...version.limitations],
    },
  };
}

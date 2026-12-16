import { describe, expect, it } from "vitest";
import {
  getActivePricingVersion,
  getAllModels,
  getApplicablePricing,
  getModelById,
  supportsBatchDiscount,
  supportsBatchProcessing,
} from "@/lib/models";
import type { ModelRecord } from "@/types";

const BASE_DATE = "2026-12-15";

describe("Pricing Intelligence & Versioned Resolution", () => {
  it.each<[string, number, number, number]>([
    ["gpt-6.3-astra", 0.4, 10.0, 20.0],
    ["gpt-6.2-sol", 0.1, 2.5, 5.0],
    ["gpt-6.1-terra", 0.05, 1.25, 2.5],
    ["gpt-6-luna", 0.01, 0.125, 0.25],
  ])(
    "11. resolves OpenAI standard cache-write rates for %s",
    (modelId, read, write30m, write12h) => {
      const res = getApplicablePricing(modelId, BASE_DATE);
      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.value.cachePricing.cacheReadPerMillion).toBe(read);
        expect(res.value.cachePricing.cacheWritePerMillionByTtl["30m"]).toBe(write30m);
        expect(res.value.cachePricing.cacheWritePerMillionByTtl["12h"]).toBe(write12h);
        expect(res.value.cachePricing.writePricingMode).toBe("replacement_rate");
      }
    }
  );

  it.each<[string, number, number, number, number, number]>([
    ["gpt-6.3-astra", 4.0, 20.0, 0.2, 5.0, 10.0],
    ["gpt-6.2-sol", 1.0, 5.0, 0.05, 1.25, 2.5],
    ["gpt-6.1-terra", 0.5, 2.5, 0.025, 0.625, 1.25],
    ["gpt-6-luna", 0.05, 0.25, 0.005, 0.0625, 0.125],
  ])(
    "12. resolves OpenAI batch rates for %s",
    (modelId, input, output, read, write30m, write12h) => {
      const res = getApplicablePricing(modelId, BASE_DATE);
      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.value.batchPricing.inputPerMillion).toBe(input);
        expect(res.value.batchPricing.outputPerMillion).toBe(output);
        expect(res.value.batchPricing.cacheReadPerMillion).toBe(read);
        expect(res.value.batchPricing.cacheWritePerMillionByTtl["30m"]).toBe(write30m);
        expect(res.value.batchPricing.cacheWritePerMillionByTtl["12h"]).toBe(write12h);
      }
    }
  );

  it.each<[string, number, number, number]>([
    ["claude-fable-5-2", 0.2, 10.0, 16.0],
    ["claude-opus-5-5", 0.2, 5.0, 8.0],
    ["claude-sonnet-5-5", 0.1, 2.5, 4.0],
    ["claude-haiku-5-5", 0.01, 0.125, 0.2],
  ])(
    "13. resolves Anthropic 5m and 1h cache-write rates for %s",
    (modelId, read, write5m, write1h) => {
      const res = getApplicablePricing(modelId, BASE_DATE, 50_000);
      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.value.cachePricing.cacheReadPerMillion).toBe(read);
        expect(res.value.cachePricing.cacheWritePerMillionByTtl["5m"]).toBe(write5m);
        expect(res.value.cachePricing.cacheWritePerMillionByTtl["1h"]).toBe(write1h);
      }
    }
  );

  it("14. keeps Claude Haiku 5.5 at lower pricing tier at exactly 100,000 input tokens", () => {
    const res = getApplicablePricing("claude-haiku-5-5", BASE_DATE, 100_000);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value.standardPricing.inputPerMillion).toBe(0.1);
      expect(res.value.standardPricing.outputPerMillion).toBe(0.5);
      expect(res.value.cachePricing.cacheReadPerMillion).toBe(0.01);
      expect(res.value.cachePricing.cacheWritePerMillionByTtl["5m"]).toBe(0.125);
      expect(res.value.cachePricing.cacheWritePerMillionByTtl["1h"]).toBe(0.2);
    }
  });

  it("15. moves Claude Haiku 5.5 to long-context pricing above 100,000 input tokens", () => {
    const res = getApplicablePricing("claude-haiku-5-5", BASE_DATE, 100_001);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value.standardPricing.inputPerMillion).toBe(0.5);
      expect(res.value.standardPricing.outputPerMillion).toBe(2.5);
      expect(res.value.cachePricing.cacheReadPerMillion).toBe(0.05);
      expect(res.value.cachePricing.cacheWritePerMillionByTtl["5m"]).toBe(0.625);
      expect(res.value.cachePricing.cacheWritePerMillionByTtl["1h"]).toBe(1.0);
    }
  });

  it("16. resolves Haiku batch pricing for both context tiers", () => {
    const shortRes = getApplicablePricing("claude-haiku-5-5", BASE_DATE, 100_000);
    const longRes = getApplicablePricing("claude-haiku-5-5", BASE_DATE, 100_001);

    expect(shortRes.ok && longRes.ok).toBe(true);
    if (shortRes.ok && longRes.ok) {
      expect(shortRes.value.batchPricing.inputPerMillion).toBe(0.05);
      expect(shortRes.value.batchPricing.outputPerMillion).toBe(0.25);
      expect(longRes.value.batchPricing.inputPerMillion).toBe(0.25);
      expect(longRes.value.batchPricing.outputPerMillion).toBe(1.25);
    }
  });

  it("17. resolves Gemini 4 pricing before January 12, 2027 without cache-write fee", () => {
    const res = getApplicablePricing("gemini-4-carbon", "2027-01-11");
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value.pricingVersionId).toBe("gemini-4-carbon-pre-2027-01-12");
      expect(res.value.cachePricing.writePricingMode).toBe("no_extra_write_fee");
      expect(res.value.cachePricing.cacheWritePerMillionByTtl["5m"]).toBeUndefined();
    }
  });

  it("18. resolves Gemini 4 pricing on or after January 12, 2027 with 1.25x cache-write fee", () => {
    const carbon = getApplicablePricing("gemini-4-carbon", "2027-01-12");
    const neon = getApplicablePricing("gemini-4-neon", "2027-01-12");

    expect(carbon.ok && neon.ok).toBe(true);
    if (carbon.ok && neon.ok) {
      expect(carbon.value.cachePricing.cacheWritePerMillionByTtl["5m"]).toBe(5.0);
      expect(neon.value.cachePricing.cacheWritePerMillionByTtl["5m"]).toBe(3.75);
      expect(carbon.value.cachePricing.cacheReadPerMillion).toBe(0.2);
    }
  });

  it("19. exempts Gemini 4 batch requests from the announced cache-write change", () => {
    const carbon = getApplicablePricing("gemini-4-carbon", "2027-02-01");
    expect(carbon.ok).toBe(true);
    if (carbon.ok) {
      expect(carbon.value.cachePricing.batchCompatibility).toBe("exempt_from_write_fee");
      expect(carbon.value.batchPricing.cacheWritePerMillionByTtl).toEqual({});
      expect(carbon.value.batchPricing.cacheReadPerMillion).toBe(0.1);
    }
  });

  it("20. models Gemini 3.5 Flash-Lite explicit cache storage separately", () => {
    const flashLite = getApplicablePricing("gemini-3.5-flash-lite", "2027-02-01");
    expect(flashLite.ok).toBe(true);
    if (flashLite.ok) {
      expect(flashLite.value.cachePricing.mechanism).toBe("explicit_storage");
      expect(flashLite.value.cachePricing.storagePerMillionTokensPerHour).toBe(1.0);
      expect(flashLite.value.cachePricing.writePricingMode).toBe("no_extra_write_fee");
    }
  });

  it("21. separates DeepSeek peak and off-peak rates", () => {
    const pro = getApplicablePricing("deepseek-v4-pro", BASE_DATE);
    expect(pro.ok).toBe(true);
    if (pro.ok) {
      expect(pro.value.standardPricing.inputPerMillion).toBe(1.32);
      expect(pro.value.standardPricing.outputPerMillion).toBe(3.96);
      expect(pro.value.offPeakPricing.supportStatus).toBe("supported");
      expect(pro.value.offPeakPricing.inputPerMillion).toBe(0.66);
      expect(pro.value.offPeakPricing.outputPerMillion).toBe(1.98);
      expect(pro.value.offPeakPricing.cacheReadPerMillion).toBe(0.022);
    }
  });

  it("22. marks DeepSeek direct batch pricing as unsupported", () => {
    expect(supportsBatchProcessing("deepseek-v4-pro", BASE_DATE)).toBe(false);
    expect(supportsBatchDiscount("deepseek-v4-pro", BASE_DATE)).toBe(false);
    expect(supportsBatchProcessing("deepseek-v4.1-flash", BASE_DATE)).toBe(false);
  });

  it.each(["glm-5.3", "muse-glimmer-30b", "qwen3.5-9b"])(
    "23. does not apply unsupported batch discounts to Together AI model %s (uses standard rates)",
    (modelId) => {
      expect(supportsBatchProcessing(modelId, BASE_DATE)).toBe(true);
      expect(supportsBatchDiscount(modelId, BASE_DATE)).toBe(false);
      const res = getApplicablePricing(modelId, BASE_DATE);
      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.value.batchPricing.inputPerMillion).toBe(
          res.value.standardPricing.inputPerMillion
        );
        expect(res.value.batchPricing.outputPerMillion).toBe(
          res.value.standardPricing.outputPerMillion
        );
      }
    }
  );

  it("24. does not activate future pricing records early", () => {
    const res = getActivePricingVersion("gemini-4-carbon", "2026-12-20");
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value.pricingVersionId).toBe("gemini-4-carbon-pre-2027-01-12");
    }
  });

  it("25. rejects expired promotional pricing versions after effectiveUntil", () => {
    const baseModel = getModelById("gpt-6-luna")!;
    const promoModel: ModelRecord = {
      ...baseModel,
      id: "promo-test-model",
      aliases: [],
      pricingVersions: [
        {
          ...baseModel.pricingVersions[0],
          pricingVersionId: "promo-dec-only",
          modelId: "promo-test-model",
          isPromotional: true,
          effectiveFrom: "2026-12-01",
          effectiveUntil: "2026-12-10",
        },
      ],
    };

    const expired = getActivePricingVersion(
      "promo-test-model",
      "2026-12-15",
      "standard",
      [...getAllModels(), promoModel]
    );
    expect(expired.ok).toBe(false);
    if (!expired.ok) {
      expect(expired.error.code).toBe("NO_APPLICABLE_PRICING");
    }
  });

  it("26. detects ambiguous or overlapping active pricing versions", () => {
    const baseModel = getModelById("gpt-6-luna")!;
    const overlappingModel: ModelRecord = {
      ...baseModel,
      id: "overlap-test-model",
      aliases: [],
      pricingVersions: [
        {
          ...baseModel.pricingVersions[0],
          pricingVersionId: "v1",
          modelId: "overlap-test-model",
          effectiveFrom: "2026-12-01",
          effectiveUntil: "2027-01-01",
        },
        {
          ...baseModel.pricingVersions[0],
          pricingVersionId: "v2",
          modelId: "overlap-test-model",
          effectiveFrom: "2026-12-10",
          effectiveUntil: null,
        },
      ],
    };

    const overlap = getActivePricingVersion(
      "overlap-test-model",
      "2026-12-15",
      "standard",
      [...getAllModels(), overlappingModel]
    );
    expect(overlap.ok).toBe(false);
    if (!overlap.ok) {
      expect(overlap.error.code).toBe("OVERLAPPING_PRICING_VERSIONS");
    }
  });

  it("27. returns a typed error when no applicable pricing exists or model is unknown", () => {
    const unknown = getApplicablePricing("does-not-exist", BASE_DATE);
    expect(unknown.ok).toBe(false);
    if (!unknown.ok) {
      expect(unknown.error.code).toBe("UNKNOWN_MODEL");
    }

    const beforeHistory = getApplicablePricing("gpt-6.3-astra", "2025-01-01");
    expect(beforeHistory.ok).toBe(false);
    if (!beforeHistory.ok) {
      expect(beforeHistory.error.code).toBe("NO_APPLICABLE_PRICING");
    }
  });

  it("28. resolves GPT-6.3 Astra long-context pricing at >272,000 input tokens", () => {
    const shortRes = getApplicablePricing("gpt-6.3-astra", BASE_DATE, 272_000);
    const longRes = getApplicablePricing("gpt-6.3-astra", BASE_DATE, 272_001);

    expect(shortRes.ok && longRes.ok).toBe(true);
    if (shortRes.ok && longRes.ok) {
      expect(shortRes.value.effectivePricing).toEqual({
        inputPerMillion: 8.0,
        outputPerMillion: 40.0,
      });
      expect(longRes.value.effectivePricing).toEqual({
        inputPerMillion: 16.0,
        outputPerMillion: 60.0,
      });
      expect(longRes.value.effectiveCacheReadPerMillion).toBe(0.8);
      expect(longRes.value.effectiveCacheWritePerMillionByTtl["30m"]).toBe(20.0);
      expect(longRes.value.effectiveCacheWritePerMillionByTtl["12h"]).toBe(40.0);
    }

    const longBatchRes = getApplicablePricing(
      "gpt-6.3-astra",
      BASE_DATE,
      272_001,
      "batch"
    );
    expect(longBatchRes.ok).toBe(true);
    if (longBatchRes.ok) {
      expect(longBatchRes.value.effectivePricing).toEqual({
        inputPerMillion: 8.0,
        outputPerMillion: 30.0,
      });
      expect(longBatchRes.value.effectiveCacheReadPerMillion).toBe(0.4);
      expect(longBatchRes.value.effectiveCacheWritePerMillionByTtl["30m"]).toBeNull();
    }
  });

  it("29. resolves batch and off_peak service tiers consistently without double-discounting", () => {
    const openaiBatch = getApplicablePricing("gpt-6.2-sol", BASE_DATE, 10_000, "batch");
    expect(openaiBatch.ok).toBe(true);
    if (openaiBatch.ok) {
      expect(openaiBatch.value.effectivePricing).toEqual({
        inputPerMillion: 1.0,
        outputPerMillion: 5.0,
      });
      expect(openaiBatch.value.effectiveCacheReadPerMillion).toBe(0.05);
    }

    const togetherBatch = getApplicablePricing("glm-5.3", BASE_DATE, 10_000, "batch");
    expect(togetherBatch.ok).toBe(true);
    if (togetherBatch.ok) {
      expect(togetherBatch.value.batchPricing.discountAvailable).toBe(false);
      expect(togetherBatch.value.effectivePricing).toEqual({
        inputPerMillion: 1.26,
        outputPerMillion: 3.96,
      });
    }

    const deepseekOffPeak = getApplicablePricing(
      "deepseek-v4-pro",
      BASE_DATE,
      10_000,
      "off_peak"
    );
    expect(deepseekOffPeak.ok).toBe(true);
    if (deepseekOffPeak.ok) {
      expect(deepseekOffPeak.value.effectivePricing).toEqual({
        inputPerMillion: 0.66,
        outputPerMillion: 1.98,
      });
      expect(deepseekOffPeak.value.effectiveCacheReadPerMillion).toBe(0.022);
    }

    const unsupportedOffPeak = getApplicablePricing(
      "gpt-6.3-astra",
      BASE_DATE,
      10_000,
      "off_peak"
    );
    expect(unsupportedOffPeak.ok).toBe(false);
    if (!unsupportedOffPeak.ok) {
      expect(unsupportedOffPeak.error.code).toBe("UNSUPPORTED_SERVICE_TIER");
    }
  });

  it.each(["2026-02-30", "2026-13-01", "not-a-date", ""])(
    "30. rejects invalid report date %s",
    (badDate) => {
      const res = getApplicablePricing("gpt-6.3-astra", badDate);
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error.code).toBe("INVALID_REPORT_DATE");
      }
    }
  );

  it("31. rejects unsupported context sizes and overlapping context tiers", () => {
    const oversized = getApplicablePricing("mistral-small-4", BASE_DATE, 300_000);
    expect(oversized.ok).toBe(false);
    if (!oversized.ok) {
      expect(oversized.error.code).toBe("INVALID_TOKEN_COUNT");
    }

    const baseModel = getModelById("claude-haiku-5-5")!;
    const overlappingContextModel: ModelRecord = {
      ...baseModel,
      id: "overlap-ctx-model",
      aliases: [],
      pricingVersions: [
        {
          ...baseModel.pricingVersions[0],
          modelId: "overlap-ctx-model",
          contextPricingTiers: [
            baseModel.pricingVersions[0].contextPricingTiers[0],
            {
              ...baseModel.pricingVersions[0].contextPricingTiers[1],
              minimumInputTokens: 50_000,
            },
          ],
        },
      ],
    };

    const overlapRes = getApplicablePricing(
      "overlap-ctx-model",
      BASE_DATE,
      75_000,
      "standard",
      [...getAllModels(), overlappingContextModel]
    );
    expect(overlapRes.ok).toBe(false);
    if (!overlapRes.ok) {
      expect(overlapRes.error.code).toBe("OVERLAPPING_CONTEXT_TIERS");
    }
  });
});

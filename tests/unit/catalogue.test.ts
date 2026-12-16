import { describe, expect, it } from "vitest";
import {
  checkCatalogueIntegrity,
  getAllModels,
  getAllProviders,
  getModelById,
  getModelCapabilities,
  getModelsByProvider,
  getPricingSources,
  resolveModelAlias,
  toLegacyModelSpecification,
  validateCatalogueIntegrity,
} from "@/lib/models";
import type { ProviderId } from "@/types";

function collectNumericPrices(value: unknown): number[] {
  if (typeof value === "number") {
    return [value];
  }
  if (Array.isArray(value)) {
    return value.flatMap(collectNumericPrices);
  }
  if (value && typeof value === "object") {
    return Object.values(value).flatMap(collectNumericPrices);
  }
  return [];
}

describe("Model Catalogue", () => {
  const models = getAllModels();

  it("1. has unique model identifiers", () => {
    const ids = models.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("2. includes all six required providers", () => {
    const providers = getAllProviders().map((p) => p.id);
    const expected: ProviderId[] = [
      "openai",
      "anthropic",
      "google",
      "mistral",
      "deepseek",
      "together",
    ];
    expect(providers).toEqual(expect.arrayContaining(expected));
    expect(providers).toHaveLength(6);
  });

  it("3. contains at least 19 initial model offerings", () => {
    expect(models.length).toBeGreaterThanOrEqual(19);
  });

  it("4. looks up known models by canonical ID", () => {
    const astra = getModelById("gpt-6.3-astra");
    expect(astra).not.toBeNull();
    expect(astra?.displayName).toBe("GPT-6.3 Astra");
  });

  it.each<[ProviderId, number]>([
    ["openai", 4],
    ["anthropic", 4],
    ["google", 3],
    ["mistral", 3],
    ["deepseek", 2],
    ["together", 3],
  ])("5. filters %s models accurately (%i models)", (provider, expectedCount) => {
    const filtered = getModelsByProvider(provider);
    expect(filtered).toHaveLength(expectedCount);
    expect(filtered.every((m) => m.provider === provider)).toBe(true);
  });

  it("6. handles unknown models safely without throwing", () => {
    expect(getModelById("non-existent-model")).toBeNull();
    expect(resolveModelAlias("non-existent-alias")).toBeNull();
    expect(getPricingSources("non-existent-model")).toEqual([]);
  });

  it.each<[string, string]>([
    ["gpt-6.3-astra-latest", "gpt-6.3-astra"],
    ["claude-haiku-5.5", "claude-haiku-5-5"],
    ["mistral-large-latest", "mistral-large-4"],
    ["deepseek-flash", "deepseek-v4.1-flash"],
    ["zai-org/GLM-5.3", "glm-5.3"],
  ])("7. resolves alias %s to %s", (alias, expectedId) => {
    const resolved = resolveModelAlias(alias);
    expect(resolved?.id).toBe(expectedId);
  });

  it("8. ensures every model has official pricing sources", () => {
    for (const model of models) {
      expect(model.pricingSourceUrls.length).toBeGreaterThan(0);
      for (const version of model.pricingVersions) {
        expect(version.sourceUrls.length).toBeGreaterThan(0);
      }
    }
  });

  it("9. ensures all known prices are finite and non-negative", () => {
    for (const model of models) {
      for (const version of model.pricingVersions) {
        const prices = collectNumericPrices({
          standard: version.standardPricing,
          cacheRead: version.cachePricing.cacheReadPerMillion,
          cacheWrite: version.cachePricing.cacheWritePerMillionByTtl,
          storage: version.cachePricing.storagePerMillionTokensPerHour,
          batch: {
            in: version.batchPricing.inputPerMillion,
            out: version.batchPricing.outputPerMillion,
            cr: version.batchPricing.cacheReadPerMillion,
            cw: version.batchPricing.cacheWritePerMillionByTtl,
          },
          offPeak: {
            in: version.offPeakPricing.inputPerMillion,
            out: version.offPeakPricing.outputPerMillion,
            cr: version.offPeakPricing.cacheReadPerMillion,
          },
        });
        for (const price of prices) {
          expect(Number.isFinite(price)).toBe(true);
          expect(price).toBeGreaterThanOrEqual(0);
        }
      }
    }
  });

  it("10. distinguishes null (unverified/unsupported) prices from verified zero-price values", () => {
    const small4 = getModelById("mistral-small-4");
    expect(small4?.pricingVersions[0].cachePricing.cacheReadPerMillion).toBeNull();
    expect(small4?.pricingVersions[0].cachePricing.supportStatus).toBe("unverified");

    const astra = getModelById("gpt-6.3-astra");
    expect(astra?.pricingVersions[0].cachePricing.storagePerMillionTokensPerHour).toBe(0);
  });

  it("11. enforces catalogue immutability across returned copies", () => {
    const astra = getModelById("gpt-6.3-astra")!;
    astra.displayName = "Mutated Name";
    astra.pricingVersions[0].standardPricing.inputPerMillion = 999;

    const caps = getModelCapabilities("gpt-6.3-astra")!;
    caps.toolCalling = "unsupported";

    const freshAstra = getModelById("gpt-6.3-astra")!;
    expect(freshAstra.displayName).toBe("GPT-6.3 Astra");
    expect(freshAstra.pricingVersions[0].standardPricing.inputPerMillion).toBe(8.0);
    expect(freshAstra.capabilities.toolCalling).toBe("supported");
  });

  it("12. passes integrity validation and detects duplicate IDs and alias collisions", () => {
    expect(checkCatalogueIntegrity()).toEqual({ valid: true, errors: [] });

    const astra = getModelById("gpt-6.3-astra")!;
    const sol = getModelById("gpt-6.2-sol")!;
    const colliding = {
      ...sol,
      aliases: [...sol.aliases, "astra"],
    };

    const result = validateCatalogueIntegrity([astra, colliding]);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.includes("astra"))).toBe(true);
  });

  it("13. maps rag_qa to rag-qa rather than classification in legacy conversion", () => {
    const legacy = toLegacyModelSpecification(getModelById("gpt-6.3-astra")!);
    expect(legacy?.supportedTasks).toContain("rag-qa");
    expect(legacy?.supportedTasks).not.toContain("classification");
  });
});

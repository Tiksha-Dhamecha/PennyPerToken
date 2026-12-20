import { describe, expect, it } from "vitest";
import { computeCalculationIdentity } from "@/lib/reports/calculation-identity";
import type { CostEngineWorkloadInput } from "@/types";

const BASE: CostEngineWorkloadInput = {
  id: "w-1",
  name: "Support Chat",
  taskType: "chat",
  currentModelId: "gpt-6.2-sol",
  monthlyRequests: 1_200_000,
  avgInputTokens: 1_000,
  avgOutputTokens: 500,
  qualityRequirement: "good_enough",
  reportPricingDate: "2026-12-15",
  acknowledgeConstantTokens: true,
};

describe("computeCalculationIdentity", () => {
  it("produces identical identity for identical financial inputs (idempotency)", () => {
    const a = computeCalculationIdentity([BASE], "2026-12-15");
    const b = computeCalculationIdentity(
      [{ ...BASE, id: "different-local-id", name: "Renamed" }],
      "2026-12-15"
    );
    expect(a).toBe(b);
  });

  it("produces distinct identities for Test 4 (1.2M reqs) vs Test 5 (5k reqs)", () => {
    const test4 = computeCalculationIdentity([BASE], "2026-12-15");
    const test5 = computeCalculationIdentity(
      [{ ...BASE, monthlyRequests: 5_000 }],
      "2026-12-15"
    );
    expect(test4).not.toBe(test5);
  });

  it("produces distinct identities when pricing date, tokens, model, or provider restrictions change", () => {
    const base = computeCalculationIdentity([BASE], "2026-12-15");
    expect(
      computeCalculationIdentity([BASE], "2026-12-16")
    ).not.toBe(base);
    expect(
      computeCalculationIdentity([{ ...BASE, avgInputTokens: 1_200 }], "2026-12-15")
    ).not.toBe(base);
    expect(
      computeCalculationIdentity([{ ...BASE, currentModelId: "gpt-6.3-astra" }], "2026-12-15")
    ).not.toBe(base);
    expect(
      computeCalculationIdentity([{ ...BASE, allowedProviders: ["openai"] }], "2026-12-15")
    ).not.toBe(base);
  });

  it("normalizes allowedProviders ordering deterministically", () => {
    const a = computeCalculationIdentity(
      [{ ...BASE, allowedProviders: ["openai", "anthropic"] }],
      "2026-12-15"
    );
    const b = computeCalculationIdentity(
      [{ ...BASE, allowedProviders: ["anthropic", "openai"] }],
      "2026-12-15"
    );
    expect(a).toBe(b);
  });
});

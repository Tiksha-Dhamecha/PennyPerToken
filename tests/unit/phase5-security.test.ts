import { describe, expect, it } from "vitest";
import {
  computeActualCostMicroUsd,
  estimateConservativeMaxCostMicroUsd,
  getEffectiveDailyBudgetMicroUsd,
  getVerifiedInternalModelPricing,
  HARD_MAX_DAILY_BUDGET_MICRO_USD,
} from "@/lib/ai/budget";
import { generateMultiWorkloadReport } from "@/lib/cost-engine";
import {
  computeReportIdempotencyKey,
  isValidUuid,
  sanitizeReportForPublic,
  sanitizeWorkloadsForPublic,
} from "@/lib/reports/public-snapshot";
import { buildPublicReportUrl } from "@/lib/security/app-url";
import { hashClientIdentity } from "@/lib/security/rate-limit-server";
import type { CostEngineWorkloadInput } from "@/types";

describe("Phase 5 public snapshot sanitization & security", () => {
  it("validates strict UUIDs and rejects malformed identifiers", () => {
    expect(isValidUuid("550e8400-e29b-41d4-a716-446655440000")).toBe(true);
    expect(isValidUuid("not-a-uuid")).toBe(false);
    expect(isValidUuid("550e8400-e29b-41d4-a716-44665544000Z")).toBe(false);
    expect(isValidUuid("")).toBe(false);
  });

  it("strips private workload names and unknown client fields from public snapshots", () => {
    const raw = [
      {
        id: "secret-id",
        name: "Acme Payroll Bot — Confidential",
        taskType: "chat" as const,
        currentModelId: "gpt-6.2-sol",
        monthlyRequests: 100_000,
        avgInputTokens: 1_000,
        avgOutputTokens: 500,
        qualityRequirement: "good_enough" as const,
        reportPricingDate: "2026-12-15",
        acknowledgeConstantTokens: true,
        // Simulated extra/forged properties sent by an untrusted client
        email: "ceo@acme.example",
        forgedSavingsUsd: 999_999,
      } as unknown as CostEngineWorkloadInput,
    ];

    const sanitizedWorkloads = sanitizeWorkloadsForPublic(raw);
    expect(sanitizedWorkloads[0].id).toBe("workload-1");
    expect(sanitizedWorkloads[0].name).toBe("Workload 1");
    expect(JSON.stringify(sanitizedWorkloads)).not.toContain("Acme Payroll");
    expect(JSON.stringify(sanitizedWorkloads)).not.toContain("ceo@acme.example");
    expect(JSON.stringify(sanitizedWorkloads)).not.toContain("forgedSavingsUsd");

    const engineResult = generateMultiWorkloadReport(sanitizedWorkloads, {
      includeHypotheticalCommitmentDiscount: false,
    });
    expect(engineResult.ok).toBe(true);
    if (!engineResult.ok) return;

    const publicReport = sanitizeReportForPublic(
      engineResult.value,
      "550e8400-e29b-41d4-a716-446655440000"
    );
    expect(publicReport.reportId).toBe("550e8400-e29b-41d4-a716-446655440000");
    expect(publicReport.workloadReports[0].workloadName).toBe("Workload 1");
    expect(JSON.stringify(publicReport)).not.toContain("Acme Payroll");
  });

  it("produces deterministic idempotency keys for identical workloads", () => {
    const workloads = sanitizeWorkloadsForPublic([
      {
        id: "w1",
        name: "Bot",
        taskType: "chat",
        currentModelId: "gpt-6.2-sol",
        monthlyRequests: 100_000,
        avgInputTokens: 1_000,
        avgOutputTokens: 500,
        qualityRequirement: "good_enough",
        reportPricingDate: "2026-12-15",
      },
    ]);
    const k1 = computeReportIdempotencyKey(workloads, "req-1");
    const k2 = computeReportIdempotencyKey(workloads, "req-1");
    const k3 = computeReportIdempotencyKey(workloads, "req-2");
    expect(k1).toBe(k2);
    expect(k1).not.toBe(k3);
  });

  it("never derives public URLs from untrusted Host headers and hashes IPs with HMAC", () => {
    const url = buildPublicReportUrl("550e8400-e29b-41d4-a716-446655440000");
    expect(url).toContain("/reports/550e8400-e29b-41d4-a716-446655440000");

    const h1 = hashClientIdentity(
      new Headers({ "x-forwarded-for": "198.51.100.1, 203.0.113.9" })
    );
    const h2 = hashClientIdentity(
      new Headers({ "x-forwarded-for": "spoofed-left, 203.0.113.9" })
    );
    expect(h1).toBe(h2); // Uses rightmost hop appended by trusted edge proxy
    expect(h1).not.toContain("203.0.113.9"); // Raw IP is never exposed
    expect(h1).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe("Phase 5D daily AI budget enforcement math", () => {
  it("never allows AI_DAILY_BUDGET_USD to exceed the $5.00 hard cap", () => {
    const prev = process.env.AI_DAILY_BUDGET_USD;
    try {
      process.env.AI_DAILY_BUDGET_USD = "50.00";
      expect(getEffectiveDailyBudgetMicroUsd()).toBe(
        HARD_MAX_DAILY_BUDGET_MICRO_USD
      );

      process.env.AI_DAILY_BUDGET_USD = "2.50";
      expect(getEffectiveDailyBudgetMicroUsd()).toBe(2_500_000);

      // Zero, negative, or invalid values must fail closed to $0 (never reopen $5 cap)
      process.env.AI_DAILY_BUDGET_USD = "0";
      expect(getEffectiveDailyBudgetMicroUsd()).toBe(0);
      process.env.AI_DAILY_BUDGET_USD = "-10";
      expect(getEffectiveDailyBudgetMicroUsd()).toBe(0);
      process.env.AI_DAILY_BUDGET_USD = "not-a-number";
      expect(getEffectiveDailyBudgetMicroUsd()).toBe(0);
    } finally {
      if (prev === undefined) delete process.env.AI_DAILY_BUDGET_USD;
      else process.env.AI_DAILY_BUDGET_USD = prev;
    }
  });

  it("computes conservative upper-bound request cost strictly >= actual token cost", () => {
    const pricing = getVerifiedInternalModelPricing("openai/gpt-oss-20b");
    expect(pricing).not.toBeNull();
    expect(getVerifiedInternalModelPricing("unknown/unverified-model")).toBeNull();

    const maxCost = estimateConservativeMaxCostMicroUsd({
      pricing: pricing!,
      systemPrompt: "You are an extractor.",
      userPrompt: "We run 100k requests/mo on GPT-6.2 Sol.",
      schemaByteLength: 4000,
      maxOutputTokens: 4096,
    });
    const realisticActualCost = computeActualCostMicroUsd({
      pricing: pricing!,
      inputTokens: 1200,
      outputTokens: 600,
    });

    expect(maxCost).toBeGreaterThan(realisticActualCost);
    expect(Number.isInteger(maxCost)).toBe(true);
    expect(Number.isInteger(realisticActualCost)).toBe(true);
  });
});

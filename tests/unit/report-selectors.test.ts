import { describe, expect, it } from "vitest";
import { generateMultiWorkloadReport } from "@/lib/cost-engine";
import {
  buildShareSummaryText,
  selectAggregatedContributions,
  selectAllWorkloadScenarios,
  selectCommitmentSimulation,
  selectPricingSnapshotsForWorkload,
  selectRelevantRisks,
  selectTopAlternativeModels,
} from "@/lib/reports/selectors";
import type { CostEngineWorkloadInput } from "@/types";

const PRICING_DATE = "2026-12-16";

function requireReport(workloads: CostEngineWorkloadInput[]) {
  const result = generateMultiWorkloadReport(workloads, {
    includeHypotheticalCommitmentDiscount: false,
  });
  expect(result.ok).toBe(true);
  if (!result.ok) {
    throw new Error(result.error.message);
  }
  return result.value;
}

describe("report selectors and Phase 4C financial regressions", () => {
  it("reconciles aggregated contribution steps across multiple workloads", () => {
    const report = requireReport([
      {
        id: "w-chat",
        name: "Support Chat",
        taskType: "chat",
        currentModelId: "gpt-6.2-sol",
        monthlyRequests: 40_000,
        avgInputTokens: 2_000,
        avgOutputTokens: 500,
        qualityRequirement: "good_enough",
        reportPricingDate: PRICING_DATE,
        repeatedInputPrefixPercent: 50,
        cacheHitRatePercent: 80,
        cacheWriteRatePercent: 20,
        cacheTtl: "30m",
        acknowledgeConstantTokens: true,
      },
      {
        id: "w-classify",
        name: "Nightly Classifier",
        taskType: "classification_extraction",
        currentModelId: "gpt-6.2-sol",
        monthlyRequests: 50_000,
        avgInputTokens: 1_000,
        avgOutputTokens: 100,
        qualityRequirement: "cheapest_that_works",
        reportPricingDate: PRICING_DATE,
        batchEligibleRequestPercent: 100,
        acknowledgeConstantTokens: true,
      },
    ]);

    expect(report.completenessStatus).toBe("complete");
    const steps = selectAggregatedContributions(report);
    expect(steps.length).toBeGreaterThan(0);

    const sumSavings = steps.reduce((acc, s) => acc + s.savingsUsd, 0);
    expect(sumSavings).toBeCloseTo(report.totals.totalMonthlySavingsUsd!, 2);
  });

  it("deduplicates top alternative models and respects allowedProviders restriction", () => {
    const report = requireReport([
      {
        id: "w-openai-only",
        name: "OpenAI Restricted Workload",
        taskType: "summarization",
        currentModelId: "gpt-6.3-astra",
        monthlyRequests: 50_000,
        avgInputTokens: 1_500,
        avgOutputTokens: 400,
        qualityRequirement: "good_enough",
        allowedProviders: ["openai"],
        reportPricingDate: PRICING_DATE,
        repeatedInputPrefixPercent: 40,
        cacheHitRatePercent: 80,
        cacheWriteRatePercent: 20,
        cacheTtl: "30m",
        batchEligibleRequestPercent: 50,
        acknowledgeConstantTokens: true,
      },
    ]);

    const wReport = report.workloadReports[0];
    const alternatives = selectTopAlternativeModels(wReport, 3, "summarization");

    expect(alternatives.length).toBeLessThanOrEqual(3);
    const ids = alternatives.map((a) => a.modelId);
    expect(new Set(ids).size).toBe(ids.length);
    for (const alt of alternatives) {
      expect(alt.provider).toBe("openai");
      expect(alt.qualityTier).not.toBeNull();
    }
  });

  it("handles Astra-to-Luna 70% request routing and exposes routing risks", () => {
    const report = requireReport([
      {
        id: "w-route",
        name: "Mixed Complexity Assistant",
        taskType: "chat",
        currentModelId: "gpt-6.3-astra",
        monthlyRequests: 100_000,
        avgInputTokens: 1_000,
        avgOutputTokens: 500,
        qualityRequirement: "must_stay_frontier",
        easyRequestPercent: 70,
        easyRequestQualityRequirement: "cheapest_that_works",
        allowedProviders: ["openai"],
        reportPricingDate: PRICING_DATE,
        acknowledgeConstantTokens: true,
      },
    ]);

    const wReport = report.workloadReports[0];
    expect(wReport.baseline.currentMonthlyCostUsd).toBeCloseTo(2_800, 2);

    const allScenarios = selectAllWorkloadScenarios(wReport);
    const routingScenario = allScenarios.find(
      (s) => s.strategyType === "routing"
    );
    expect(routingScenario).toBeDefined();
    expect(routingScenario!.monthlySavingsUsd).toBeGreaterThan(0);

    const risks = selectRelevantRisks(wReport);
    expect(risks.some((r) => /routing/i.test(r) || /quality/i.test(r))).toBe(
      true
    );
  });

  it("collects unique pricing snapshots with official source URLs", () => {
    const report = requireReport([
      {
        id: "w-snap",
        name: "Snapshot Check",
        taskType: "chat",
        currentModelId: "gpt-6.2-sol",
        monthlyRequests: 100_000,
        avgInputTokens: 1_000,
        avgOutputTokens: 500,
        qualityRequirement: "good_enough",
        reportPricingDate: PRICING_DATE,
        acknowledgeConstantTokens: true,
      },
    ]);

    const wReport = report.workloadReports[0];
    expect(wReport.baseline.currentMonthlyCostUsd).toBeCloseTo(700, 2);

    const snapshots = selectPricingSnapshotsForWorkload(wReport);
    expect(snapshots.length).toBeGreaterThanOrEqual(1);
    const keys = snapshots.map((s) => s.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const snap of snapshots) {
      expect(snap.reportDate).toBe(PRICING_DATE);
      expect(snap.sourceUrls.length).toBeGreaterThan(0);
    }
  });

  it("keeps hypothetical 20% commitment simulation isolated from totals", () => {
    const report = requireReport([
      {
        id: "w-commit",
        name: "Enterprise Chat",
        taskType: "chat",
        currentModelId: "gpt-6.2-sol",
        monthlyRequests: 100_000,
        avgInputTokens: 1_000,
        avgOutputTokens: 500,
        qualityRequirement: "must_stay_frontier",
        reportPricingDate: PRICING_DATE,
      },
    ]);

    const sim = selectCommitmentSimulation(report);
    expect(sim).not.toBeNull();
    expect(sim!.isHypothetical).toBe(true);
    expect(sim!.discountPercent).toBe(20);
    expect(sim!.baseMonthlyCostUsd).toBeCloseTo(
      report.totals.recommendedTotalMonthlyCostUsd!,
      4
    );
    expect(sim!.discountedMonthlyCostUsd).toBeCloseTo(
      sim!.baseMonthlyCostUsd * 0.8,
      4
    );

    const summary = buildShareSummaryText(report);
    expect(summary).toContain("PennyPerToken");
    expect(summary).toContain(PRICING_DATE);
    expect(summary).not.toContain("Enterprise Chat");
  });

  it("matches baseline math for gpt-6.2-sol multi-workload scenario", () => {
    const report = requireReport([
      {
        id: "w1",
        name: "Core Sol",
        taskType: "chat",
        currentModelId: "gpt-6.2-sol",
        monthlyRequests: 100_000,
        avgInputTokens: 2_560,
        avgOutputTokens: 500,
        qualityRequirement: "good_enough",
        reportPricingDate: PRICING_DATE,
        repeatedInputPrefixPercent: 50,
        cacheHitRatePercent: 80,
        cacheWriteRatePercent: 20,
        cacheTtl: "30m",
        batchEligibleRequestPercent: 50,
        acknowledgeConstantTokens: true,
      },
    ]);

    const wReport = report.workloadReports[0];
    // Standard baseline: (256M/1M)*$2 + (50M/1M)*$10 = $512 + $500 = $1,012
    expect(wReport.baseline.currentMonthlyCostUsd).toBeCloseTo(1_012, 2);
    expect(wReport.primaryRecommendation).not.toBeNull();
    const rec = wReport.primaryRecommendation!;
    const sum = rec.contributionBreakdown.reduce(
      (acc, s) => acc + s.incrementalSavingsUsd,
      0
    );
    expect(sum).toBeCloseTo(rec.monthlySavingsUsd, 2);
  });
});

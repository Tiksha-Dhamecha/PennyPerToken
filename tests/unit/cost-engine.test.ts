import { describe, expect, it } from "vitest";
import {
  calculateWorkloadBaseline,
  computeTrafficSegment,
  evaluateBatchScenario,
  evaluateCachingScenario,
  evaluateCombinedCachingAndBatch,
  evaluateOffPeakScenario,
  evaluateRoutingScenario,
  evaluateWorkloadOptimization,
  generateMultiWorkloadReport,
  validateWorkloadInput,
} from "@/lib/cost-engine";
import { getModelById } from "@/lib/models";
import type { CostEngineWorkloadInput } from "@/types";

const BASE_DATE = "2026-12-15";

function makeWorkload(
  overrides: Partial<CostEngineWorkloadInput> = {}
): CostEngineWorkloadInput {
  return {
    id: "w-1",
    name: "Primary Workload",
    taskType: "summarization",
    currentModelId: "gpt-6.2-sol",
    monthlyRequests: 1_000_000,
    avgInputTokens: 1_000,
    avgOutputTokens: 500,
    qualityRequirement: "good_enough",
    reportPricingDate: BASE_DATE,
    ...overrides,
  };
}

describe("Phase 3 Deterministic Cost Engine", () => {
  it("1. computes hand-calculated standard baseline cost", () => {
    // 1M reqs * 1,000 in = 1,000M in * $2.00/M = $2,000
    // 1M reqs * 500 out = 500M out * $10.00/M = $5,000
    // Total = $7,000.00
    const validated = validateWorkloadInput(makeWorkload());
    expect(validated.ok).toBe(true);
    if (!validated.ok) return;

    const baseline = calculateWorkloadBaseline(validated.value);
    expect(baseline.status).toBe("complete");
    expect(baseline.currentMonthlyCostUsd).toBeCloseTo(7000, 6);
    expect(baseline.unoptimizedStandardMonthlyCostUsd).toBeCloseTo(7000, 6);
  });

  it("2 & 25. aggregates multiple workloads and computes aggregate savings percentage", () => {
    // Workload A: gpt-6.3-astra, 100,000 reqs, 1,000 in ($8/M), 500 out ($40/M)
    //   = $800 + $2,000 = $2,800
    // Workload B: gpt-6-luna, 100,000 reqs, 1,000 in ($0.10/M), 500 out ($0.50/M)
    //   = $10 + $25 = $35
    const wA = makeWorkload({
      id: "w-a",
      name: "Heavy Summarizer",
      currentModelId: "gpt-6.3-astra",
      monthlyRequests: 100_000,
      qualityRequirement: "good_enough",
      batchEligibleRequestPercent: 50,
    });
    const wB = makeWorkload({
      id: "w-b",
      name: "Cheap Classifier",
      taskType: "classification_extraction",
      currentModelId: "gpt-6-luna",
      monthlyRequests: 100_000,
      qualityRequirement: "cheapest_that_works",
    });

    const reportRes = generateMultiWorkloadReport([wA, wB]);
    expect(reportRes.ok).toBe(true);
    if (!reportRes.ok) return;

    const report = reportRes.value;
    expect(report.completenessStatus).toBe("complete");
    expect(report.totals.totalMonthlyRequests).toBe(200_000);
    expect(report.totals.existingTotalMonthlyCostUsd).toBeCloseTo(2835, 6);

    const expectedSavingsPct =
      ((report.totals.totalMonthlySavingsUsd ?? 0) / 2835) * 100;
    expect(report.totals.overallSavingsPercent).toBeCloseTo(
      expectedSavingsPct,
      6
    );
  });

  it("3. computes partial batch eligibility (60% batch, 40% standard)", () => {
    // gpt-6.2-sol: baseline = $7,000
    // 60% batch (50% off): 0.6 * $7,000 * 0.5 = $2,100
    // 40% standard: 0.4 * $7,000 = $2,800
    // Optimized = $4,900, savings = $2,100 (30%)
    const validated = validateWorkloadInput(
      makeWorkload({ batchEligibleRequestPercent: 60 })
    );
    expect(validated.ok).toBe(true);
    if (!validated.ok) return;

    const res = evaluateBatchScenario({
      validated: validated.value,
      targetModel: validated.value.model,
      originalMonthlyCostUsd: 7000,
    });
    expect(res.eligibilityStatus).toBe("eligible");
    expect(res.optimizedMonthlyCostUsd).toBeCloseTo(4900, 6);
    expect(res.monthlySavingsUsd).toBeCloseTo(2100, 6);
    expect(res.savingsPercent).toBeCloseTo(30, 6);
  });

  it("4. charges replacement cache-write pricing once and aligns OpenAI 128-token blocks", () => {
    // Exact 128-token multiple: 1536 tokens (12 * 128)
    // 100,000 reqs, 2,000 in, 0 out, 80% hit, 20% write (30m TTL = $2.50/M)
    // Ordinary: 46.4M * $2.00/M = $92.80
    // Read: 122.88M * $0.10/M = $12.288
    // Write: 30.72M * $2.50/M = $76.80
    // Total = $181.888
    const alignedValidated = validateWorkloadInput(
      makeWorkload({
        avgInputTokens: 2000,
        avgOutputTokens: 0,
        monthlyRequests: 100_000,
        cachedPrefixTokens: 1536,
        cacheHitRatePercent: 80,
        cacheWriteRatePercent: 20,
        cacheTtl: "30m",
      })
    );
    expect(alignedValidated.ok).toBe(true);
    if (!alignedValidated.ok) return;

    const alignedCaching = evaluateCachingScenario({
      validated: alignedValidated.value,
      targetModel: alignedValidated.value.model,
      originalMonthlyCostUsd: 400,
    });
    expect(alignedCaching.eligibilityStatus).toBe("eligible");
    expect(alignedCaching.optimizedMonthlyCostUsd).toBeCloseTo(181.888, 6);

    // Non-multiple: 1500 tokens -> aligned to 1408, trailing 92 tokens billed as ordinary input -> $200.064
    const unalignedValidated = validateWorkloadInput(
      makeWorkload({
        avgInputTokens: 2000,
        avgOutputTokens: 0,
        monthlyRequests: 100_000,
        repeatedInputPrefixPercent: 75, // 1500 tokens
        cacheHitRatePercent: 80,
        cacheWriteRatePercent: 20,
        cacheTtl: "30m",
      })
    );
    expect(unalignedValidated.ok).toBe(true);
    if (!unalignedValidated.ok) return;

    const unalignedCaching = evaluateCachingScenario({
      validated: unalignedValidated.value,
      targetModel: unalignedValidated.value.model,
      originalMonthlyCostUsd: 400,
    });
    expect(unalignedCaching.optimizedMonthlyCostUsd).toBeCloseTo(200.064, 6);
  });

  it("5. applies standard input + surcharge for surcharge-based write pricing", () => {
    const baseModel = getModelById("gpt-6.2-sol")!;
    const surchargeModel = {
      ...baseModel,
      pricingVersions: [
        {
          ...baseModel.pricingVersions[0],
          contextPricingTiers: [],
          cachePricing: {
            ...baseModel.pricingVersions[0].cachePricing,
            blockSizeTokens: null,
            writePricingMode: "no_extra_write_fee" as const,
          },
        },
      ],
    };

    const seg = computeTrafficSegment({
      segmentLabel: "Surcharge/Zero-Fee Test",
      model: surchargeModel,
      reportDate: BASE_DATE,
      serviceTier: "standard",
      requests: 100_000,
      avgInputTokens: 2000,
      avgOutputTokens: 0,
      perRequestContextTokens: 2000,
      cacheUsageFraction: 1,
      cachedPrefixTokensPerRequest: 1500,
      cacheHitRateFraction: 0.8,
      cacheWriteRateFraction: 0.2,
    });
    expect(seg.ok).toBe(true);
    if (seg.ok) {
      // 50M ord * $2 ($100) + 120M read * $0.10 ($12) + 30M write * ($2 + $0 = $2) ($60) = $172
      expect(seg.trace.costs.totalMonthlyCostUsd).toBeCloseTo(172, 6);
    }
  });

  it("6. includes explicit cache storage pricing for Gemini 3.5 Flash-Lite", () => {
    // 100,000 reqs, 10,000 in (5,000 repeated prefix >= 4,096 min), 0 out
    // 100% hit, 0% write, 720 storage hours/month at $1.00/M tokens/hr
    // Ordinary: 500M * $0.30/M = $150
    // Cache read: 500M * $0.03/M = $15
    // Storage: (5,000 * 720) / 1M * $1.00 = $3.60
    // Total = $168.60 (vs $300 baseline)
    const validated = validateWorkloadInput(
      makeWorkload({
        currentModelId: "gemini-3.5-flash-lite",
        monthlyRequests: 100_000,
        avgInputTokens: 10_000,
        avgOutputTokens: 0,
        repeatedInputPrefixPercent: 50,
        cacheHitRatePercent: 100,
        cacheWriteRatePercent: 0,
        cacheStorageHoursPerMonth: 720,
      })
    );
    expect(validated.ok).toBe(true);
    if (!validated.ok) return;

    const caching = evaluateCachingScenario({
      validated: validated.value,
      targetModel: validated.value.model,
      originalMonthlyCostUsd: 300,
    });
    expect(caching.eligibilityStatus).toBe("eligible");
    expect(caching.traces[0].costs.cacheStorageCostUsd).toBeCloseTo(3.6, 6);
    expect(caching.optimizedMonthlyCostUsd).toBeCloseTo(168.6, 6);
  });

  it("7. rejects caching below minimum cacheable-token threshold", () => {
    // Claude Sonnet 5.5 minimum is 512 tokens; 400 tokens prefix is ineligible
    const validated = validateWorkloadInput(
      makeWorkload({
        currentModelId: "claude-sonnet-5-5",
        avgInputTokens: 1000,
        repeatedInputPrefixPercent: 40, // 400 tokens
        cacheHitRatePercent: 90,
      })
    );
    expect(validated.ok).toBe(true);
    if (!validated.ok) return;

    const caching = evaluateCachingScenario({
      validated: validated.value,
      targetModel: validated.value.model,
      originalMonthlyCostUsd: 7000,
    });
    expect(caching.eligibilityStatus).toBe("ineligible");
  });

  it("8. marks unverified cache costs as unavailable rather than 0", () => {
    const validated = validateWorkloadInput(
      makeWorkload({
        currentModelId: "mistral-small-4",
        avgInputTokens: 1000,
        repeatedInputPrefixPercent: 50,
        cacheHitRatePercent: 90,
      })
    );
    expect(validated.ok).toBe(true);
    if (!validated.ok) return;

    const caching = evaluateCachingScenario({
      validated: validated.value,
      targetModel: validated.value.model,
      originalMonthlyCostUsd: 450,
    });
    expect(caching.eligibilityStatus).toBe("unavailable");
  });

  it("9. resolves long-context pricing using conservative Math.ceil(avgInputTokens)", () => {
    // avgInputTokens = 272000.4 -> Math.ceil = 272001 -> Astra >272k tier ($16/M in, $60/M out)
    const validated = validateWorkloadInput(
      makeWorkload({
        currentModelId: "gpt-6.3-astra",
        monthlyRequests: 1000,
        avgInputTokens: 272_000.4,
        avgOutputTokens: 1000,
      })
    );
    expect(validated.ok).toBe(true);
    if (!validated.ok) return;

    const baseline = calculateWorkloadBaseline(validated.value);
    expect(baseline.traces[0].contextTierId).toBe("astra-long-context");
    expect(baseline.traces[0].rates.inputRatePerMillion).toBe(16.0);
    expect(baseline.traces[0].rates.outputRatePerMillion).toBe(60.0);
  });

  it("10 & 18. respects existing batch/cache usage and prevents double-discounting", () => {
    // Already running 50% batch on gpt-6.2-sol; batchEligibleRequestPercent = 50% -> 0 additional savings
    const validated = validateWorkloadInput(
      makeWorkload({
        existingBatchUsagePercent: 50,
        batchEligibleRequestPercent: 50,
      })
    );
    expect(validated.ok).toBe(true);
    if (!validated.ok) return;

    const baseline = calculateWorkloadBaseline(validated.value);
    // 50% batch ($3,500 * 0.5 = $1,750) + 50% std ($3,500) = $5,250
    expect(baseline.currentMonthlyCostUsd).toBeCloseTo(5250, 6);
    expect(baseline.unoptimizedStandardMonthlyCostUsd).toBeCloseTo(7000, 6);

    const batch = evaluateBatchScenario({
      validated: validated.value,
      targetModel: validated.value.model,
      originalMonthlyCostUsd: baseline.currentMonthlyCostUsd!,
    });
    expect(batch.eligibilityStatus).toBe("ineligible");
  });

  it("11, 12 & 13. enforces quality, context capacity, and provider restrictions in model substitution", () => {
    const validated = validateWorkloadInput(
      makeWorkload({
        currentModelId: "gpt-6.3-astra",
        taskType: "code_generation",
        qualityRequirement: "must_stay_frontier",
        avgInputTokens: 500_000,
        avgOutputTokens: 0,
        requireToolCalling: true,
        allowedProviders: ["anthropic", "google"],
      })
    );
    expect(validated.ok).toBe(true);
    if (!validated.ok) return;

    const report = evaluateWorkloadOptimization(validated.value);
    const recommendedIds = report.rankedScenarios.map((s) => s.targetModelId);
    expect(recommendedIds).not.toContain("gpt-6-luna");
    expect(recommendedIds).not.toContain("claude-sonnet-5-5"); // Tier 2 on must_stay_frontier
    expect(recommendedIds).not.toContain("mistral-small-4"); // disallowed + 256k ctx
    expect(recommendedIds).toContain("gemini-4-neon"); // Tier 3, 1M ctx, Google

    // With explicit avgOutputTokens > 0, models with unverified maxOutputTokens (null) are conservatively excluded
    const withOutputCap = validateWorkloadInput(
      makeWorkload({
        currentModelId: "gpt-6.3-astra",
        taskType: "code_generation",
        qualityRequirement: "must_stay_frontier",
        avgInputTokens: 500_000,
        avgOutputTokens: 500,
        allowedProviders: ["google"],
      })
    );
    expect(withOutputCap.ok).toBe(true);
    if (!withOutputCap.ok) return;
    const outputReport = evaluateWorkloadOptimization(withOutputCap.value);
    expect(
      outputReport.excludedCandidates.some((c) => c.modelId === "gemini-4-neon")
    ).toBe(true);
  });

  it("14. rejects batch discount savings on Together AI non-discounted models", () => {
    const validated = validateWorkloadInput(
      makeWorkload({
        currentModelId: "glm-5.3",
        batchEligibleRequestPercent: 80,
      })
    );
    expect(validated.ok).toBe(true);
    if (!validated.ok) return;

    const batch = evaluateBatchScenario({
      validated: validated.value,
      targetModel: validated.value.model,
      originalMonthlyCostUsd: 3240,
    });
    expect(batch.eligibilityStatus).toBe("ineligible");
  });

  it("15. evaluates DeepSeek off-peak scheduling independently from batch", () => {
    // DeepSeek V4 Pro: 1M reqs, 1000 in ($1.32/M), 500 out ($3.96/M) -> peak = $1,320 + $1,980 = $3,300
    // 50% off-peak (50% off): 0.5 * $3,300 * 0.5 + 0.5 * $3,300 = $2,475 -> savings $825 (25%)
    const validated = validateWorkloadInput(
      makeWorkload({
        currentModelId: "deepseek-v4-pro",
        offPeakEligibleRequestPercent: 50,
      })
    );
    expect(validated.ok).toBe(true);
    if (!validated.ok) return;

    const offPeak = evaluateOffPeakScenario({
      validated: validated.value,
      targetModel: validated.value.model,
      originalMonthlyCostUsd: 3300,
    });
    expect(offPeak.eligibilityStatus).toBe("eligible");
    expect(offPeak.optimizedMonthlyCostUsd).toBeCloseTo(2475, 6);
    expect(offPeak.monthlySavingsUsd).toBeCloseTo(825, 6);
  });

  it("16. computes valid combined caching + batch optimization independently on Claude Sonnet 5.5", () => {
    // 100,000 reqs, 2,000 in (1,000 repeated prefix >= 512), 500 out
    // Standard baseline: 200M * $2/M ($400) + 50M * $10/M ($500) = $900
    // 100% batch (50% off) + 100% hit on 1,000 prefix:
    //   100M ord * $1/M ($100) + 100M batch cache read * $0.05/M ($5) + 50M batch out * $5/M ($250) = $355
    const validated = validateWorkloadInput(
      makeWorkload({
        currentModelId: "claude-sonnet-5-5",
        monthlyRequests: 100_000,
        avgInputTokens: 2000,
        avgOutputTokens: 500,
        repeatedInputPrefixPercent: 50,
        cacheHitRatePercent: 100,
        cacheWriteRatePercent: 0,
        batchEligibleRequestPercent: 100,
      })
    );
    expect(validated.ok).toBe(true);
    if (!validated.ok) return;

    const combined = evaluateCombinedCachingAndBatch({
      validated: validated.value,
      targetModel: validated.value.model,
      originalMonthlyCostUsd: 900,
      strategyType: "caching_plus_batch",
      strategiesUsed: ["Prompt Caching", "Batch Processing"],
      scenarioId: "caching-batch-claude-sonnet-5-5",
    });
    expect(combined.eligibilityStatus).toBe("eligible");
    expect(combined.optimizedMonthlyCostUsd).toBeCloseTo(355, 6);
    expect(combined.monthlySavingsUsd).toBeCloseTo(545, 6);
  });

  it("17. rejects incompatible caching + batch combination on Mistral Large 4", () => {
    const validated = validateWorkloadInput(
      makeWorkload({
        currentModelId: "mistral-large-4",
        avgInputTokens: 1000,
        repeatedInputPrefixPercent: 50,
        cacheHitRatePercent: 90,
        batchEligibleRequestPercent: 50,
      })
    );
    expect(validated.ok).toBe(true);
    if (!validated.ok) return;

    const combined = evaluateCombinedCachingAndBatch({
      validated: validated.value,
      targetModel: validated.value.model,
      originalMonthlyCostUsd: 1750,
      strategyType: "caching_plus_batch",
      strategiesUsed: ["Prompt Caching", "Batch Processing"],
      scenarioId: "caching-batch-mistral-large-4",
    });
    expect(combined.eligibilityStatus).toBe("ineligible");
  });

  it("19. uses future Gemini 4 cache-write pricing on or after Jan 12, 2027", () => {
    const pre = validateWorkloadInput(
      makeWorkload({
        currentModelId: "gemini-4-carbon",
        reportPricingDate: "2027-01-11",
        monthlyRequests: 100_000,
        avgInputTokens: 10_000,
        avgOutputTokens: 0,
        repeatedInputPrefixPercent: 50,
        cacheHitRatePercent: 80,
        cacheWriteRatePercent: 20,
      })
    );
    const post = validateWorkloadInput(
      makeWorkload({
        currentModelId: "gemini-4-carbon",
        reportPricingDate: "2027-01-12",
        monthlyRequests: 100_000,
        avgInputTokens: 10_000,
        avgOutputTokens: 0,
        repeatedInputPrefixPercent: 50,
        cacheHitRatePercent: 80,
        cacheWriteRatePercent: 20,
      })
    );
    expect(pre.ok && post.ok).toBe(true);
    if (!pre.ok || !post.ok) return;

    const preCaching = evaluateCachingScenario({
      validated: pre.value,
      targetModel: pre.value.model,
      originalMonthlyCostUsd: 4000,
    });
    const postCaching = evaluateCachingScenario({
      validated: post.value,
      targetModel: post.value.model,
      originalMonthlyCostUsd: 4000,
    });

    // Post-Jan 12 writes cost 1.25x ($5.00/M) vs pre-Jan 12 ($4.00/M) on 100M write tokens -> $100 more expensive
    expect(postCaching.optimizedMonthlyCostUsd - preCaching.optimizedMonthlyCostUsd).toBeCloseTo(
      100,
      6
    );
  });

  it("20 & 22. rejects negative/invalid inputs, duplicate IDs, and unknown models", () => {
    expect(
      validateWorkloadInput(makeWorkload({ monthlyRequests: -1 })).ok
    ).toBe(false);
    expect(
      validateWorkloadInput(makeWorkload({ batchEligibleRequestPercent: 120 })).ok
    ).toBe(false);
    expect(
      validateWorkloadInput(makeWorkload({ currentModelId: "unknown-llm" })).ok
    ).toBe(false);

    const dup = generateMultiWorkloadReport([
      makeWorkload({ id: "dup" }),
      makeWorkload({ id: "dup" }),
    ]);
    expect(dup.ok).toBe(false);
    if (!dup.ok) {
      expect(dup.error.code).toBe("DUPLICATE_WORKLOAD_ID");
    }
  });

  it("21. handles zero-request workloads without division by zero", () => {
    const reportRes = generateMultiWorkloadReport([
      makeWorkload({ monthlyRequests: 0 }),
    ]);
    expect(reportRes.ok).toBe(true);
    if (!reportRes.ok) return;

    expect(reportRes.value.totals.existingTotalMonthlyCostUsd).toBe(0);
    expect(reportRes.value.totals.overallSavingsPercent).toBe(0);
  });

  it("23. rejects caching when net savings are negative", () => {
    // 0% cache hit rate, 100% cache write at 12h TTL ($5.00/M vs $2.00/M input) -> negative savings!
    const validated = validateWorkloadInput(
      makeWorkload({
        currentModelId: "gpt-6.2-sol",
        avgInputTokens: 2000,
        avgOutputTokens: 0,
        repeatedInputPrefixPercent: 75,
        cacheHitRatePercent: 0,
        cacheWriteRatePercent: 100,
        cacheTtl: "12h",
      })
    );
    expect(validated.ok).toBe(true);
    if (!validated.ok) return;

    const caching = evaluateCachingScenario({
      validated: validated.value,
      targetModel: validated.value.model,
      originalMonthlyCostUsd: 4000,
    });
    expect(caching.eligibilityStatus).toBe("ineligible");
    expect(caching.monthlySavingsUsd).toBeLessThan(0);
  });

  it("24 & 27. orders recommendations deterministically and includes full calculation traces", () => {
    const validated = validateWorkloadInput(
      makeWorkload({
        currentModelId: "gpt-6.3-astra",
        batchEligibleRequestPercent: 50,
      })
    );
    expect(validated.ok).toBe(true);
    if (!validated.ok) return;

    const report = evaluateWorkloadOptimization(validated.value);
    expect(report.rankedScenarios.length).toBeGreaterThan(1);
    for (let i = 1; i < report.rankedScenarios.length; i++) {
      expect(report.rankedScenarios[i - 1].monthlySavingsUsd).toBeGreaterThanOrEqual(
        report.rankedScenarios[i].monthlySavingsUsd
      );
    }

    const trace = report.baseline.traces[0];
    expect(trace.modelId).toBe("gpt-6.3-astra");
    expect(trace.pricingVersionId).toBeTruthy();
    expect(trace.contextTierId).toBe("astra-short-context");
    expect(trace.sourceUrls.length).toBeGreaterThan(0);
  });

  it("26. reports partial completeness when one workload cannot be calculated", () => {
    // Gemini 3.5 Flash-Lite with existingCacheUsagePercent > 0 but missing cacheStorageHoursPerMonth -> incomplete
    const completeW = makeWorkload({ id: "w-ok" });
    const incompleteW = makeWorkload({
      id: "w-incomplete",
      currentModelId: "gemini-3.5-flash-lite",
      avgInputTokens: 10_000,
      repeatedInputPrefixPercent: 50,
      existingCacheUsagePercent: 100,
      cacheHitRatePercent: 100,
    });

    const reportRes = generateMultiWorkloadReport([completeW, incompleteW]);
    expect(reportRes.ok).toBe(true);
    if (!reportRes.ok) return;

    expect(reportRes.value.completenessStatus).toBe("partial");
    expect(reportRes.value.incompleteOrUnavailableWorkloads).toHaveLength(1);
    expect(reportRes.value.totals.existingTotalMonthlyCostUsd).toBeNull();
  });

  it("28. isolates hypothetical 20% commitment discount from verified totals", () => {
    const reportRes = generateMultiWorkloadReport([makeWorkload()], {
      includeHypotheticalCommitmentDiscount: true,
    });
    expect(reportRes.ok).toBe(true);
    if (!reportRes.ok) return;

    const sim = reportRes.value.hypotheticalCommitmentSimulation;
    expect(sim).not.toBeNull();
    expect(sim?.isHypothetical).toBe(true);
    expect(sim?.discountPercent).toBe(20);
    expect(sim?.discountedMonthlyCostUsd).toBeCloseTo(
      (reportRes.value.totals.recommendedTotalMonthlyCostUsd ?? 0) * 0.8,
      6
    );
  });

  it("29. computes partial, 0%, and 100% request-level routing accurately", () => {
    // Astra baseline: 100,000 reqs, 1,000 in ($8/M), 500 out ($40/M) = $2,800
    // 70% routed to Luna ($0.10/M in, $0.50/M out):
    //   30% Astra = $840.00; 70% Luna = $24.50; Total = $864.50; Savings = $1,935.50
    const luna = getModelById("gpt-6-luna")!;
    const partialValidated = validateWorkloadInput(
      makeWorkload({
        currentModelId: "gpt-6.3-astra",
        monthlyRequests: 100_000,
        easyRequestPercent: 70,
        easyRequestQualityRequirement: "cheapest_that_works",
      })
    );
    expect(partialValidated.ok).toBe(true);
    if (!partialValidated.ok) return;

    const routedPartial = evaluateRoutingScenario({
      validated: partialValidated.value,
      easyModel: luna,
      originalMonthlyCostUsd: 2800,
    });
    expect(routedPartial.eligibilityStatus).toBe("eligible");
    expect(routedPartial.optimizedMonthlyCostUsd).toBeCloseTo(864.5, 6);
    expect(routedPartial.monthlySavingsUsd).toBeCloseTo(1935.5, 6);
    expect(routedPartial.traces).toHaveLength(2);

    // 0% routing -> ineligible
    const zeroValidated = validateWorkloadInput(
      makeWorkload({
        currentModelId: "gpt-6.3-astra",
        monthlyRequests: 100_000,
        easyRequestPercent: 0,
      })
    );
    expect(zeroValidated.ok).toBe(true);
    if (zeroValidated.ok) {
      const zeroRouted = evaluateRoutingScenario({
        validated: zeroValidated.value,
        easyModel: luna,
        originalMonthlyCostUsd: 2800,
      });
      expect(zeroRouted.eligibilityStatus).toBe("ineligible");
    }

    // 100% routing -> only 1 trace (easyModel)
    const fullValidated = validateWorkloadInput(
      makeWorkload({
        currentModelId: "gpt-6.3-astra",
        monthlyRequests: 100_000,
        easyRequestPercent: 100,
      })
    );
    expect(fullValidated.ok).toBe(true);
    if (fullValidated.ok) {
      const fullRouted = evaluateRoutingScenario({
        validated: fullValidated.value,
        easyModel: luna,
        originalMonthlyCostUsd: 2800,
      });
      expect(fullRouted.eligibilityStatus).toBe("eligible");
      expect(fullRouted.traces).toHaveLength(1);
      expect(fullRouted.optimizedMonthlyCostUsd).toBeCloseTo(35, 6);
    }
  });

  it("30. rejects inconsistent derived cache-write partition (90% hit + 50% refreshes = 140%)", () => {
    // 100,000 reqs, 2,000 in (200M total input), 90% hit, 50,000 refreshes (50% write)
    const validated = validateWorkloadInput(
      makeWorkload({
        currentModelId: "gpt-6.2-sol",
        monthlyRequests: 100_000,
        avgInputTokens: 2000,
        avgOutputTokens: 0,
        repeatedInputPrefixPercent: 75,
        cacheHitRatePercent: 90,
        cacheRefreshesPerMonth: 50_000,
      })
    );
    expect(validated.ok).toBe(true);
    if (!validated.ok) return;

    const caching = evaluateCachingScenario({
      validated: validated.value,
      targetModel: validated.value.model,
      originalMonthlyCostUsd: 400,
    });
    expect(caching.eligibilityStatus).toBe("ineligible");
    expect(caching.exclusionReasons[0]).toContain("exceeds 100%");
  });

  it("31. applies cacheRefreshesPerMonth in existing baseline and rejects missing cache assumptions", () => {
    const withRefreshes = validateWorkloadInput(
      makeWorkload({
        currentModelId: "gpt-6.2-sol",
        monthlyRequests: 100_000,
        avgInputTokens: 2000,
        avgOutputTokens: 0,
        existingCacheUsagePercent: 100,
        cachedPrefixTokens: 1536,
        cacheHitRatePercent: 80,
        cacheRefreshesPerMonth: 20_000, // 20%
        cacheTtl: "30m",
      })
    );
    expect(withRefreshes.ok).toBe(true);
    if (withRefreshes.ok) {
      const baseline = calculateWorkloadBaseline(withRefreshes.value);
      expect(baseline.status).toBe("complete");
      expect(baseline.currentMonthlyCostUsd).toBeCloseTo(181.888, 6);
    }

    // Missing cacheHitRatePercent in existing baseline -> incomplete
    const missingHit = validateWorkloadInput(
      makeWorkload({
        currentModelId: "gpt-6.2-sol",
        existingCacheUsagePercent: 50,
        repeatedInputPrefixPercent: 50,
      })
    );
    expect(missingHit.ok).toBe(true);
    if (missingHit.ok) {
      const baseline = calculateWorkloadBaseline(missingHit.value);
      expect(baseline.status).toBe("incomplete");
    }
  });

  it("32. distinguishes shared vs separate cache storage across traffic segments", () => {
    const sharedValidated = validateWorkloadInput(
      makeWorkload({
        currentModelId: "gemini-3.5-flash-lite",
        monthlyRequests: 100_000,
        avgInputTokens: 10_000,
        avgOutputTokens: 0,
        repeatedInputPrefixPercent: 50,
        existingCacheUsagePercent: 100,
        existingBatchUsagePercent: 50,
        cacheHitRatePercent: 100,
        cacheWriteRatePercent: 0,
        cacheStorageHoursPerMonth: 720,
        cacheInstanceMode: "shared",
      })
    );
    const separateValidated = validateWorkloadInput(
      makeWorkload({
        currentModelId: "gemini-3.5-flash-lite",
        monthlyRequests: 100_000,
        avgInputTokens: 10_000,
        avgOutputTokens: 0,
        repeatedInputPrefixPercent: 50,
        existingCacheUsagePercent: 100,
        existingBatchUsagePercent: 50,
        cacheHitRatePercent: 100,
        cacheWriteRatePercent: 0,
        cacheStorageHoursPerMonth: 720,
        cacheInstanceMode: "separate",
      })
    );
    expect(sharedValidated.ok && separateValidated.ok).toBe(true);
    if (!sharedValidated.ok || !separateValidated.ok) return;

    const sharedBaseline = calculateWorkloadBaseline(sharedValidated.value);
    const separateBaseline = calculateWorkloadBaseline(separateValidated.value);

    // Shared bills $3.60 once; separate bills $3.60 on both batch and standard ($7.20)
    expect(
      (separateBaseline.currentMonthlyCostUsd ?? 0) -
        (sharedBaseline.currentMonthlyCostUsd ?? 0)
    ).toBeCloseTo(3.6, 6);
  });

  it("33. validates combined context capacity, non-finite overflow, booleans, providers, and mixed report dates", () => {
    // 950k in + 100k out > 1M shared context on Claude Sonnet 5.5
    expect(
      validateWorkloadInput(
        makeWorkload({
          currentModelId: "claude-sonnet-5-5",
          avgInputTokens: 950_000,
          avgOutputTokens: 100_000,
        })
      ).ok
    ).toBe(false);

    // Overflow product
    expect(
      validateWorkloadInput(
        makeWorkload({
          monthlyRequests: 1e308,
          avgInputTokens: 100,
        })
      ).ok
    ).toBe(false);

    // Invalid boolean and invalid provider
    expect(
      validateWorkloadInput(
        makeWorkload({
          requireToolCalling: "yes" as unknown as boolean,
        })
      ).ok
    ).toBe(false);

    expect(
      validateWorkloadInput(
        makeWorkload({
          allowedProviders: ["invalid-provider"] as unknown as ("openai")[],
        })
      ).ok
    ).toBe(false);

    // Mixed report dates rejected by default
    const mixedRes = generateMultiWorkloadReport([
      makeWorkload({ id: "w-1", reportPricingDate: "2026-12-15" }),
      makeWorkload({ id: "w-2", reportPricingDate: "2027-01-15" }),
    ]);
    expect(mixedRes.ok).toBe(false);
  });

  it("34. reconciles optimization contributionBreakdown sum to total monthlySavingsUsd", () => {
    const validated = validateWorkloadInput(
      makeWorkload({
        currentModelId: "gpt-6.3-astra",
        monthlyRequests: 100_000,
        avgInputTokens: 2000,
        avgOutputTokens: 500,
        cachedPrefixTokens: 1024,
        cacheHitRatePercent: 80,
        cacheWriteRatePercent: 20,
        batchEligibleRequestPercent: 50,
      })
    );
    expect(validated.ok).toBe(true);
    if (!validated.ok) return;

    const report = evaluateWorkloadOptimization(validated.value);
    for (const scenario of report.rankedScenarios) {
      expect(scenario.contributionBreakdown.length).toBeGreaterThan(0);
      const sumIncremental = scenario.contributionBreakdown.reduce(
        (acc, step) => acc + step.incrementalSavingsUsd,
        0
      );
      expect(sumIncremental).toBeCloseTo(scenario.monthlySavingsUsd, 6);
    }
  });
});

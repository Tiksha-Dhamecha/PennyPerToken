import { simulateHypotheticalCommitmentDiscount } from "@/lib/cost-engine";
import { getModelById } from "@/lib/models";
import { formatCurrency } from "@/lib/utils/format";
import type {
  CalculationTrace,
  CommitmentDiscountSimulation,
  CommercialTier,
  EvidenceStatus,
  MultiWorkloadCostReport,
  OptimizationScenarioResult,
  ProviderId,
  QualityTier,
  TaskType,
  WorkloadOptimizationReport,
} from "@/types";
import { PROVIDER_LABELS, QUALITY_TIER_SHORT_LABELS } from "./presentation";

export interface AggregatedContributionStep {
  strategyName: string;
  savingsUsd: number;
}

export interface AlternativeModelSummary {
  modelId: string;
  displayName: string;
  provider: ProviderId;
  providerLabel: string;
  commercialTier: CommercialTier;
  qualityTier: QualityTier | null;
  qualityTierLabel: string;
  bestScenario: OptimizationScenarioResult;
  contextWindow: number | null;
  maxOutputTokens: number | null;
  toolCalling: string;
  structuredOutputs: string;
  evidenceStatus: EvidenceStatus;
  tradeOffs: string[];
  pricingSourceUrls: string[];
}

export interface PricingSnapshotEntry {
  key: string;
  modelId: string;
  provider: ProviderId;
  providerLabel: string;
  pricingVersionId: string;
  contextTierId: string | null;
  serviceTier: CalculationTrace["serviceTier"];
  reportDate: string;
  inputRatePerMillion: number;
  outputRatePerMillion: number;
  cacheReadRatePerMillion: number | null;
  cacheWriteRatePerMillion: number | null;
  storageRatePerMillionPerHour: number | null;
  sourceUrls: string[];
  effectiveFrom: string | null;
  effectiveUntil: string | null;
}

/**
 * Aggregates incremental contribution steps across all primary recommendations,
 * preserving first-seen step order without double-counting.
 */
export function selectAggregatedContributions(
  report: MultiWorkloadCostReport
): AggregatedContributionStep[] {
  const ordered = new Map<string, number>();

  for (const w of report.workloadReports) {
    const rec = w.primaryRecommendation;
    if (!rec) continue;
    for (const step of rec.contributionBreakdown) {
      ordered.set(
        step.strategyName,
        (ordered.get(step.strategyName) ?? 0) + step.incrementalSavingsUsd
      );
    }
  }

  return Array.from(ordered.entries()).map(([strategyName, savingsUsd]) => ({
    strategyName,
    savingsUsd,
  }));
}

/**
 * Selects up to `limit` distinct alternative models for a workload, deduplicated
 * by targetModelId (choosing each distinct model's highest-savings eligible scenario).
 */
export function selectTopAlternativeModels(
  workloadReport: WorkloadOptimizationReport,
  limit = 3,
  taskType?: TaskType
): AlternativeModelSummary[] {
  const currentModelId =
    workloadReport.baseline.traces[0]?.modelId ?? null;
  const bestByModel = new Map<string, OptimizationScenarioResult>();

  for (const scenario of workloadReport.rankedScenarios) {
    if (scenario.eligibilityStatus !== "eligible") continue;
    if (scenario.monthlySavingsUsd <= 0) continue;
    if (scenario.strategyType === "routing") continue;
    if (currentModelId && scenario.targetModelId === currentModelId) continue;

    const existing = bestByModel.get(scenario.targetModelId);
    if (!existing || scenario.monthlySavingsUsd > existing.monthlySavingsUsd) {
      bestByModel.set(scenario.targetModelId, scenario);
    }
  }

  return Array.from(bestByModel.values())
    .sort((a, b) => {
      const diff = b.monthlySavingsUsd - a.monthlySavingsUsd;
      if (Math.abs(diff) > 1e-9) return diff;
      return a.targetModelId.localeCompare(b.targetModelId);
    })
    .slice(0, limit)
    .map((scenario) => {
      const model = getModelById(scenario.targetModelId);
      const qualityTier: QualityTier | null =
        model && taskType
          ? (model.taskQualityProfiles[taskType]?.qualityTier ?? null)
          : null;

      return {
        modelId: scenario.targetModelId,
        displayName: scenario.targetDisplayName,
        provider: scenario.targetProvider,
        providerLabel:
          PROVIDER_LABELS[scenario.targetProvider] ?? scenario.targetProvider,
        commercialTier: model?.commercialTier ?? "balanced",
        qualityTier,
        qualityTierLabel: qualityTier
          ? QUALITY_TIER_SHORT_LABELS[qualityTier]
          : "See task tier",
        bestScenario: scenario,
        contextWindow: model?.contextWindow ?? null,
        maxOutputTokens: model?.maxOutputTokens ?? null,
        toolCalling: model?.capabilities.toolCalling ?? "unverified",
        structuredOutputs: model?.capabilities.structuredOutputs ?? "unverified",
        evidenceStatus: scenario.evidenceStatus,
        tradeOffs: scenario.risksAndTradeOffs,
        pricingSourceUrls: scenario.sourceUrls,
      };
    });
}

/**
 * Combines eligible ranked scenarios with conditional/unavailable scenarios
 * for transparent scenario comparison without altering engine ranking order.
 */
export function selectAllWorkloadScenarios(
  workloadReport: WorkloadOptimizationReport
): OptimizationScenarioResult[] {
  return [
    ...workloadReport.rankedScenarios,
    ...workloadReport.conditionalOrUnavailableScenarios,
  ];
}

/**
 * Collects unique pricing snapshots referenced by baseline and primary
 * recommendation traces, enriched with effective dates from the catalogue.
 */
export function selectPricingSnapshotsForWorkload(
  workloadReport: WorkloadOptimizationReport
): PricingSnapshotEntry[] {
  const seen = new Map<string, PricingSnapshotEntry>();
  const allTraces: CalculationTrace[] = [
    ...workloadReport.baseline.traces,
    ...(workloadReport.primaryRecommendation?.traces ?? []),
  ];

  for (const trace of allTraces) {
    const key = `${trace.modelId}|${trace.pricingVersionId}|${trace.contextTierId ?? "flat"}|${trace.serviceTier}`;
    if (seen.has(key)) continue;

    const model = getModelById(trace.modelId);
    const version = model?.pricingVersions.find(
      (v) => v.pricingVersionId === trace.pricingVersionId
    );

    seen.set(key, {
      key,
      modelId: trace.modelId,
      provider: trace.provider,
      providerLabel: PROVIDER_LABELS[trace.provider] ?? trace.provider,
      pricingVersionId: trace.pricingVersionId,
      contextTierId: trace.contextTierId,
      serviceTier: trace.serviceTier,
      reportDate: trace.reportDate,
      inputRatePerMillion: trace.rates.inputRatePerMillion,
      outputRatePerMillion: trace.rates.outputRatePerMillion,
      cacheReadRatePerMillion: trace.rates.cacheReadRatePerMillion,
      cacheWriteRatePerMillion: trace.rates.cacheWriteRatePerMillion,
      storageRatePerMillionPerHour: trace.rates.storageRatePerMillionPerHour,
      sourceUrls: trace.sourceUrls,
      effectiveFrom: version?.effectiveFrom ?? null,
      effectiveUntil: version?.effectiveUntil ?? null,
    });
  }

  return Array.from(seen.values());
}

/**
 * Returns concise, strategy-relevant operational and quality risk notes
 * for a workload's primary recommendation.
 */
export function selectRelevantRisks(
  workloadReport: WorkloadOptimizationReport
): string[] {
  const rec = workloadReport.primaryRecommendation;
  if (!rec) return [];

  const risks: string[] = [];
  const strategies = rec.strategyType;

  if (
    strategies.includes("model_switch") ||
    strategies.includes("routing")
  ) {
    risks.push(
      "Models in the same quality tier do not guarantee identical output quality; evaluate on representative production prompts before migrating."
    );
    risks.push(
      "Different tokenizers can shift actual input and output token counts across providers."
    );
  }
  if (strategies.includes("caching")) {
    risks.push(
      "Prompt cache savings depend on prefix stability, request ordering, and retention/TTL windows."
    );
  }
  if (strategies.includes("batch")) {
    risks.push(
      "Batch API processing introduces asynchronous completion latency (typically up to 24 hours)."
    );
  }
  if (strategies.includes("routing")) {
    risks.push(
      "Request-level routing requires a reliable classifier or heuristic to separate easy requests from complex ones."
    );
  }
  if (strategies.includes("off_peak")) {
    risks.push(
      "Off-peak savings depend on traffic actually running within provider-defined off-peak UTC windows."
    );
  }
  risks.push(
    "Verify tool calling and structured output compatibility in staging before switching production traffic."
  );

  return risks;
}

/**
 * Uses the existing deterministic cost-engine helper to produce the optional,
 * isolated hypothetical 20% commitment-discount simulation.
 */
export function selectCommitmentSimulation(
  report: MultiWorkloadCostReport
): CommitmentDiscountSimulation | null {
  if (report.hypotheticalCommitmentSimulation) {
    return report.hypotheticalCommitmentSimulation;
  }
  if (
    report.completenessStatus !== "complete" ||
    report.totals.recommendedTotalMonthlyCostUsd === null ||
    report.totals.recommendedTotalMonthlyCostUsd <= 0
  ) {
    return null;
  }
  return simulateHypotheticalCommitmentDiscount(
    report.totals.recommendedTotalMonthlyCostUsd
  );
}

/**
 * Builds a concise, non-sensitive summary string suitable for clipboard copy.
 */
export function buildShareSummaryText(report: MultiWorkloadCostReport): string {
  const count = report.workloadReports.length;
  const word = count === 1 ? "workload" : "workloads";
  if (
    report.completenessStatus !== "complete" ||
    report.totals.existingTotalMonthlyCostUsd === null ||
    report.totals.recommendedTotalMonthlyCostUsd === null ||
    report.totals.totalMonthlySavingsUsd === null ||
    report.totals.totalAnnualizedSavingsUsd === null ||
    report.totals.overallSavingsPercent === null
  ) {
    return `PennyPerToken LLM Cost Report (${report.reportPricingDate}): ${count} ${word} analyzed (status: ${report.completenessStatus}).`;
  }

  return [
    `PennyPerToken — Estimated LLM Cost Savings (${report.reportPricingDate})`,
    `Workloads analyzed: ${count}`,
    `Current spend: ${formatCurrency(report.totals.existingTotalMonthlyCostUsd)}/mo`,
    `Estimated optimized spend: ${formatCurrency(report.totals.recommendedTotalMonthlyCostUsd)}/mo`,
    `Estimated monthly savings: ${formatCurrency(report.totals.totalMonthlySavingsUsd)}/mo (${report.totals.overallSavingsPercent.toFixed(1)}%)`,
    `Estimated annual savings: ${formatCurrency(report.totals.totalAnnualizedSavingsUsd, 0)}/yr`,
    `Every token counts. https://pennypertoken.onrender.com`,
  ].join("\n");
}

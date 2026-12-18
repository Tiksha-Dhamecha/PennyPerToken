import type {
  CommitmentDiscountSimulation,
  CostEngineResult,
  CostEngineWorkloadInput,
  MultiWorkloadCostReport,
  WorkloadOptimizationReport,
} from "@/types";
import {
  annualizeMonthlyUsd,
  calculateSavingsPercent,
  percentToFraction,
  sumNumbers,
} from "./arithmetic";
import { HYPOTHETICAL_COMMITMENT_DISCOUNT_PERCENT } from "./constants";
import { evaluateWorkloadOptimization } from "./recommendations";
import { validateWorkloadList } from "./validation";

export interface ReportGenerationOptions {
  reportId?: string;
  generatedAt?: string;
  includeHypotheticalCommitmentDiscount?: boolean;
  allowMixedPricingDates?: boolean;
}

/**
 * Simulates Meterline's hypothetical 20% committed-use discount independently.
 * Never combined into verified provider totals.
 */
export function simulateHypotheticalCommitmentDiscount(
  baseMonthlyCostUsd: number
): CommitmentDiscountSimulation {
  const discountFrac = percentToFraction(
    HYPOTHETICAL_COMMITMENT_DISCOUNT_PERCENT
  );
  const hypotheticalMonthlySavingsUsd = baseMonthlyCostUsd * discountFrac;
  const discountedMonthlyCostUsd =
    baseMonthlyCostUsd - hypotheticalMonthlySavingsUsd;

  return {
    label: "Meterline Hypothetical Committed-Use Discount (20%)",
    isHypothetical: true,
    discountPercent: HYPOTHETICAL_COMMITMENT_DISCOUNT_PERCENT,
    baseMonthlyCostUsd,
    discountedMonthlyCostUsd,
    hypotheticalMonthlySavingsUsd,
    hypotheticalAnnualizedSavingsUsd: annualizeMonthlyUsd(
      hypotheticalMonthlySavingsUsd
    ),
    disclaimer:
      "Hypothetical simulation only — applied as a 20% committed-capacity discount on the recommended monthly spend; not a verified provider offer and excluded from verified optimization totals.",
  };
}

/**
 * Evaluates and aggregates a multi-workload cost optimization report.
 * Enforces consistent reportPricingDate across workloads unless allowMixedPricingDates is true.
 */
export function generateMultiWorkloadReport(
  workloads: readonly CostEngineWorkloadInput[],
  options: ReportGenerationOptions = {}
): CostEngineResult<MultiWorkloadCostReport> {
  if (
    options.includeHypotheticalCommitmentDiscount !== undefined &&
    typeof options.includeHypotheticalCommitmentDiscount !== "boolean"
  ) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "includeHypotheticalCommitmentDiscount must be a boolean.",
      },
    };
  }

  if (
    options.allowMixedPricingDates !== undefined &&
    typeof options.allowMixedPricingDates !== "boolean"
  ) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "allowMixedPricingDates must be a boolean.",
      },
    };
  }

  const validatedRes = validateWorkloadList(workloads);
  if (!validatedRes.ok) {
    return validatedRes;
  }

  const validatedList = validatedRes.value;

  const uniqueDates = new Set(
    validatedList.map((w) => w.input.reportPricingDate)
  );
  if (uniqueDates.size > 1 && !options.allowMixedPricingDates) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: `Inconsistent reportPricingDate values across workloads (${Array.from(uniqueDates).join(", ")}). Set allowMixedPricingDates: true to allow mixed dates.`,
      },
    };
  }

  const workloadReports: WorkloadOptimizationReport[] = validatedList.map((w) =>
    evaluateWorkloadOptimization(w)
  );

  const totalMonthlyRequests = sumNumbers(
    validatedList.map((w) => w.input.monthlyRequests)
  );
  const totalMonthlyInputTokens = sumNumbers(
    validatedList.map((w) => w.input.monthlyRequests * w.input.avgInputTokens)
  );
  const totalMonthlyOutputTokens = sumNumbers(
    validatedList.map((w) => w.input.monthlyRequests * w.input.avgOutputTokens)
  );

  const incompleteOrUnavailableWorkloads = workloadReports
    .filter((r) => r.status !== "complete")
    .map((r) => ({
      workloadId: r.workloadId,
      reasons: r.baseline.missingRequirements,
    }));

  const completeReports = workloadReports.filter(
    (r) => r.status === "complete"
  );

  let completenessStatus: MultiWorkloadCostReport["completenessStatus"] =
    "complete";
  if (incompleteOrUnavailableWorkloads.length > 0) {
    completenessStatus =
      completeReports.length === 0 ? "unavailable" : "partial";
  }

  let existingTotalMonthlyCostUsd: number | null = null;
  let recommendedTotalMonthlyCostUsd: number | null = null;
  let totalMonthlySavingsUsd: number | null = null;
  let totalAnnualizedSavingsUsd: number | null = null;
  let overallSavingsPercent: number | null = null;

  if (completenessStatus === "complete") {
    const existingSum = sumNumbers(
      workloadReports.map((r) => r.baseline.currentMonthlyCostUsd ?? 0)
    );
    const recommendedSum = sumNumbers(
      workloadReports.map(
        (r) =>
          r.primaryRecommendation?.optimizedMonthlyCostUsd ??
          r.baseline.currentMonthlyCostUsd ??
          0
      )
    );

    if (!Number.isFinite(existingSum) || !Number.isFinite(recommendedSum)) {
      return {
        ok: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "Non-finite financial totals encountered during report aggregation.",
        },
      };
    }

    existingTotalMonthlyCostUsd = existingSum;
    recommendedTotalMonthlyCostUsd = recommendedSum;
    totalMonthlySavingsUsd =
      existingTotalMonthlyCostUsd - recommendedTotalMonthlyCostUsd;
    totalAnnualizedSavingsUsd = annualizeMonthlyUsd(totalMonthlySavingsUsd);
    overallSavingsPercent = calculateSavingsPercent(
      existingTotalMonthlyCostUsd,
      totalMonthlySavingsUsd
    );
  }

  const hypotheticalCommitmentSimulation =
    options.includeHypotheticalCommitmentDiscount &&
      recommendedTotalMonthlyCostUsd !== null
      ? simulateHypotheticalCommitmentDiscount(recommendedTotalMonthlyCostUsd)
      : null;

  return {
    ok: true,
    value: {
      reportId: options.reportId ?? "report-deterministic",
      generatedAt:
        options.generatedAt ?? validatedList[0].input.reportPricingDate,
      reportPricingDate: validatedList[0].input.reportPricingDate,
      completenessStatus,
      workloadReports,
      incompleteOrUnavailableWorkloads,
      totals: {
        totalMonthlyRequests,
        totalMonthlyInputTokens,
        totalMonthlyOutputTokens,
        existingTotalMonthlyCostUsd,
        recommendedTotalMonthlyCostUsd,
        totalMonthlySavingsUsd,
        totalAnnualizedSavingsUsd,
        overallSavingsPercent,
      },
      hypotheticalCommitmentSimulation,
    },
  };
}

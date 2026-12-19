import { formatCurrency } from "@/lib/utils/format";
import type { MultiWorkloadCostReport } from "@/types";
import { formatPercent } from "@/lib/reports/presentation";

interface CostSummaryProps {
  report: MultiWorkloadCostReport;
}

/**
 * Top financial overview cards showing current spend, optimized spend,
 * estimated monthly & annual savings, and overall cost reduction.
 */
export function CostSummary({ report }: CostSummaryProps) {
  const { totals, completenessStatus, workloadReports } = report;
  const isComplete = completenessStatus === "complete";
  const current = totals.existingTotalMonthlyCostUsd;
  const optimized = totals.recommendedTotalMonthlyCostUsd;
  const monthlySavings = totals.totalMonthlySavingsUsd;
  const annualSavings = totals.totalAnnualizedSavingsUsd;
  const savingsPct = totals.overallSavingsPercent;

  // Distinguish current actual spend from hypothetical undiscounted standard baseline
  const undiscountedTotal = workloadReports.reduce(
    (acc, w) => acc + (w.baseline.unoptimizedStandardMonthlyCostUsd ?? 0),
    0
  );
  const hasExistingDiscounts =
    isComplete &&
    current !== null &&
    undiscountedTotal > 0 &&
    undiscountedTotal - current > 0.01;

  return (
    <div className="space-y-3">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-border bg-card p-5 shadow-md shadow-black/25">
          <p className="text-xs font-medium text-text-secondary">
            Current monthly spend
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-foreground tabular-nums sm:text-3xl">
            {isComplete && current !== null ? formatCurrency(current) : "Incomplete"}
            {isComplete && current !== null && (
              <span className="text-sm font-normal text-text-secondary">/mo</span>
            )}
          </p>
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            {totals.totalMonthlyRequests.toLocaleString("en-US")} requests/mo
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 shadow-md shadow-black/25">
          <p className="text-xs font-medium text-text-secondary">
            Optimized monthly spend
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-primary tabular-nums sm:text-3xl">
            {isComplete && optimized !== null
              ? formatCurrency(optimized)
              : "Incomplete"}
            {isComplete && optimized !== null && (
              <span className="text-sm font-normal text-primary/75">/mo</span>
            )}
          </p>
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            {isComplete && savingsPct !== null
              ? `${formatPercent(savingsPct)} estimated reduction`
              : "Pending complete pricing"}
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 shadow-md shadow-black/25">
          <p className="text-xs font-medium text-text-secondary">
            Estimated monthly savings
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-success tabular-nums sm:text-3xl">
            {isComplete && monthlySavings !== null
              ? formatCurrency(monthlySavings)
              : "Incomplete"}
            {isComplete && monthlySavings !== null && (
              <span className="text-sm font-normal text-success/75">/mo</span>
            )}
          </p>
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            Calculated using official provider pricing
          </p>
        </div>

        <div className="rounded-2xl border border-gold/50 bg-gradient-to-b from-surface-elevated to-card p-5 shadow-md shadow-black/30">
          <p className="text-xs font-medium text-gold">
            Estimated annual savings
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-gold tabular-nums sm:text-3xl">
            {isComplete && annualSavings !== null
              ? formatCurrency(annualSavings, 0)
              : "Incomplete"}
          </p>
          <p className="mt-1.5 text-[11px] text-text-secondary">
            12 &times; estimated monthly savings
          </p>
        </div>
      </div>

      {hasExistingDiscounts && (
        <p className="rounded-xl border border-border/80 bg-background-secondary/60 px-4 py-2.5 text-xs text-text-secondary">
          <strong className="text-foreground">Existing discounts respected:</strong>{" "}
          Undiscounted standard-rate baseline would be{" "}
          <span className="font-mono text-foreground tabular-nums">
            {formatCurrency(undiscountedTotal)}/mo
          </span>
          . Estimated savings above are measured strictly against your current
          actual spend ({formatCurrency(current!)}/mo).
        </p>
      )}
    </div>
  );
}

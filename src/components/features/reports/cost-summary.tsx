import { formatCurrency } from "@/lib/utils/format";
import type { MultiWorkloadTotals } from "@/types";

interface CostSummaryProps {
  totals: MultiWorkloadTotals;
  completenessStatus: "complete" | "partial" | "unavailable";
}

/**
 * Top 3 financial summary cards matching the midnight-lavender-gold design board.
 */
export function CostSummary({ totals, completenessStatus }: CostSummaryProps) {
  const isComplete = completenessStatus === "complete";
  const current = totals.existingTotalMonthlyCostUsd;
  const optimized = totals.recommendedTotalMonthlyCostUsd;
  const monthlySavings = totals.totalMonthlySavingsUsd;
  const annualSavings = totals.totalAnnualizedSavingsUsd;
  const savingsPct = totals.overallSavingsPercent;

  return (
    <div className="grid gap-4 md:grid-cols-3">
      <div className="rounded-2xl border border-border bg-card p-6 shadow-md shadow-black/25">
        <p className="text-xs font-medium text-text-secondary">
          Current monthly spend
        </p>
        <p className="mt-2 font-mono text-3xl font-semibold tracking-tight text-foreground tabular-nums sm:text-4xl">
          {isComplete && current !== null ? formatCurrency(current) : "Incomplete"}
          {isComplete && current !== null && (
            <span className="text-base font-normal text-text-secondary">/mo</span>
          )}
        </p>
        <p className="mt-2 text-xs text-muted-foreground">
          Actual baseline across {totals.totalMonthlyRequests.toLocaleString("en-US")}{" "}
          requests/mo
        </p>
      </div>

      <div className="rounded-2xl border border-border bg-card p-6 shadow-md shadow-black/25">
        <p className="text-xs font-medium text-text-secondary">
          Optimized monthly spend
        </p>
        <p className="mt-2 font-mono text-3xl font-semibold tracking-tight text-primary tabular-nums sm:text-4xl">
          {isComplete && optimized !== null
            ? formatCurrency(optimized)
            : "Incomplete"}
          {isComplete && optimized !== null && (
            <span className="text-base font-normal text-primary/75">/mo</span>
          )}
        </p>
        <p className="mt-2 text-xs text-muted-foreground">
          {isComplete && savingsPct !== null
            ? `${savingsPct.toFixed(1)}% overall cost reduction`
            : "Resolve incomplete workloads for aggregate total"}
        </p>
      </div>

      <div className="rounded-2xl border border-gold/50 bg-gradient-to-b from-surface-elevated to-card p-6 shadow-md shadow-black/30">
        <p className="text-xs font-medium text-gold">Annual savings</p>
        <p className="mt-2 font-mono text-3xl font-semibold tracking-tight text-gold tabular-nums sm:text-4xl">
          {isComplete && annualSavings !== null
            ? formatCurrency(annualSavings, 0)
            : "Incomplete"}
        </p>
        <p className="mt-2 font-mono text-xs text-text-secondary tabular-nums">
          {isComplete && monthlySavings !== null
            ? `${formatCurrency(monthlySavings)}/mo estimated savings calculated using provider pricing`
            : "Requires complete pricing for all workloads"}
        </p>
      </div>
    </div>
  );
}

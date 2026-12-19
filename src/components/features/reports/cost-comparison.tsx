import { formatCurrency, formatTokenCount } from "@/lib/utils/format";
import type { MultiWorkloadCostReport } from "@/types";

interface CostComparisonProps {
  report: MultiWorkloadCostReport;
}

/**
 * Compact before-vs-after monthly spend comparison paired with aggregate
 * monthly token volume. Incremental lever contributions live exclusively
 * in SavingsWaterfall to avoid duplicated financial charts.
 */
export function CostComparison({ report }: CostComparisonProps) {
  const { totals, completenessStatus } = report;
  const existing = totals.existingTotalMonthlyCostUsd;
  const optimized = totals.recommendedTotalMonthlyCostUsd;

  const maxSpend =
    existing !== null && optimized !== null ? Math.max(existing, optimized, 1) : 1;

  return (
    <section
      aria-label="Before versus after monthly spend"
      className="grid gap-6 lg:grid-cols-3"
    >
      <div className="rounded-2xl border border-border bg-card p-6 shadow-md shadow-black/25 lg:col-span-2">
        <h2 className="text-sm font-semibold text-foreground">
          Before vs. after monthly spend
        </h2>
        {completenessStatus === "complete" &&
        existing !== null &&
        optimized !== null ? (
          <div className="mt-5 space-y-4">
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-text-secondary">Current spend</span>
                <span className="font-mono font-medium text-foreground tabular-nums">
                  {formatCurrency(existing)}/mo
                </span>
              </div>
              <div className="h-3 w-full overflow-hidden rounded-full bg-background">
                <div
                  className="h-full rounded-full bg-text-secondary/60"
                  style={{ width: `${Math.round((existing / maxSpend) * 100)}%` }}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-primary">Estimated optimized spend</span>
                <span className="font-mono font-medium text-primary tabular-nums">
                  {formatCurrency(optimized)}/mo
                </span>
              </div>
              <div className="h-3 w-full overflow-hidden rounded-full bg-background">
                <div
                  className="h-full rounded-full bg-primary"
                  style={{
                    width: `${Math.max(
                      existing > 0 ? 4 : 0,
                      Math.round((optimized / maxSpend) * 100)
                    )}%`,
                  }}
                />
              </div>
            </div>
          </div>
        ) : (
          <p className="mt-4 text-xs text-text-secondary">
            Aggregate comparison is unavailable while one or more workloads have
            incomplete pricing.
          </p>
        )}
      </div>

      <div className="rounded-2xl border border-border bg-card p-6 shadow-md shadow-black/25">
        <h2 className="text-sm font-semibold text-foreground">
          Monthly volume analyzed
        </h2>
        <dl className="mt-4 space-y-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <dt className="text-text-secondary">Requests</dt>
            <dd className="font-mono font-medium text-foreground tabular-nums">
              {totals.totalMonthlyRequests.toLocaleString("en-US")}/mo
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="text-text-secondary">Input tokens</dt>
            <dd className="font-mono font-medium text-foreground tabular-nums">
              {formatTokenCount(totals.totalMonthlyInputTokens)}/mo
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="text-text-secondary">Output tokens</dt>
            <dd className="font-mono font-medium text-foreground tabular-nums">
              {formatTokenCount(totals.totalMonthlyOutputTokens)}/mo
            </dd>
          </div>
        </dl>
      </div>
    </section>
  );
}

import { formatCurrency } from "@/lib/utils/format";
import type { MultiWorkloadCostReport } from "@/types";

interface CostComparisonProps {
  report: MultiWorkloadCostReport;
}

/**
 * Lightweight CSS before-vs-after comparison and incremental lever
 * contribution breakdown derived strictly from engine output.
 */
export function CostComparison({ report }: CostComparisonProps) {
  const { totals, workloadReports, completenessStatus } = report;
  const existing = totals.existingTotalMonthlyCostUsd;
  const optimized = totals.recommendedTotalMonthlyCostUsd;
  const monthlySavings = totals.totalMonthlySavingsUsd ?? 0;

  // Aggregate incremental contribution steps from primary recommendations
  const leverMap = new Map<string, number>();
  for (const w of workloadReports) {
    const rec = w.primaryRecommendation;
    if (!rec) continue;
    for (const step of rec.contributionBreakdown) {
      leverMap.set(
        step.strategyName,
        (leverMap.get(step.strategyName) ?? 0) + step.incrementalSavingsUsd
      );
    }
  }
  const levers = Array.from(leverMap.entries());

  const maxSpend =
    existing !== null && optimized !== null ? Math.max(existing, optimized, 1) : 1;

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="rounded-2xl border border-border bg-card p-6 shadow-md shadow-black/25">
        <h2 className="text-sm font-semibold text-foreground">
          Before vs. after monthly spend
        </h2>
        {completenessStatus === "complete" &&
        existing !== null &&
        optimized !== null ? (
          <div className="mt-5 space-y-4">
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-text-secondary">Current baseline</span>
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
                <span className="text-primary">Optimized spend</span>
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
          Incremental lever contribution
        </h2>
        {levers.length > 0 ? (
          <div className="mt-5 space-y-3.5">
            {levers.map(([name, amount], idx) => {
              const widthPct =
                monthlySavings > 0
                  ? Math.max(6, Math.min(100, Math.round((amount / monthlySavings) * 100)))
                  : 0;
              return (
                <div key={name} className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-foreground">{name}</span>
                    <span className="font-mono text-text-secondary tabular-nums">
                      {formatCurrency(amount)}/mo
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-background">
                    <div
                      className={
                        idx % 2 === 1
                          ? "h-full rounded-full bg-gold"
                          : "h-full rounded-full bg-primary"
                      }
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
            <div className="flex justify-between border-t border-border/80 pt-3 text-xs font-semibold">
              <span className="text-text-secondary">Total monthly savings</span>
              <span className="font-mono text-gold tabular-nums">
                {formatCurrency(monthlySavings)}/mo
              </span>
            </div>
          </div>
        ) : (
          <p className="mt-4 text-xs text-text-secondary">
            No qualifying optimization levers produced verified savings for this
            configuration.
          </p>
        )}
      </div>
    </div>
  );
}

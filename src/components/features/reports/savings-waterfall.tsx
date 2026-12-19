import { selectAggregatedContributions } from "@/lib/reports/selectors";
import { formatCurrency } from "@/lib/utils/format";
import type { MultiWorkloadCostReport } from "@/types";

interface SavingsWaterfallProps {
  report: MultiWorkloadCostReport;
}

/**
 * Accessible step-by-step waterfall visualization reconciling current monthly
 * spend -> each incremental optimization step -> final optimized spend.
 */
export function SavingsWaterfall({ report }: SavingsWaterfallProps) {
  const { totals, completenessStatus } = report;
  const current = totals.existingTotalMonthlyCostUsd;
  const optimized = totals.recommendedTotalMonthlyCostUsd;
  const totalSavings = totals.totalMonthlySavingsUsd ?? 0;
  const steps = selectAggregatedContributions(report);

  if (completenessStatus !== "complete" || current === null || optimized === null) {
    return (
      <div className="rounded-2xl border border-border bg-card p-6">
        <h2 className="text-sm font-semibold text-foreground">
          Savings contribution waterfall
        </h2>
        <p className="mt-3 text-xs text-text-secondary">
          Waterfall breakdown is unavailable while one or more workloads have
          incomplete pricing or missing assumptions.
        </p>
      </div>
    );
  }

  const maxVal = Math.max(current, optimized, 1);

  // Build sequential waterfall rows without mutating outer render variables
  const waterfallRows = steps.reduce<
    Array<{
      name: string;
      savingsUsd: number;
      leftPct: number;
      widthPct: number;
      isPositive: boolean;
      end: number;
    }>
  >((acc, step) => {
    const start = acc.length > 0 ? acc[acc.length - 1].end : current;
    const end = start - step.savingsUsd;
    const leftPct = Math.max(0, Math.min(100, (Math.min(start, end) / maxVal) * 100));
    const widthPct = Math.max(
      step.savingsUsd !== 0 ? 1.5 : 0,
      Math.min(100, (Math.abs(step.savingsUsd) / maxVal) * 100)
    );
    acc.push({
      name: step.strategyName,
      savingsUsd: step.savingsUsd,
      leftPct,
      widthPct,
      isPositive: step.savingsUsd > 0,
      end,
    });
    return acc;
  }, []);

  return (
    <section
      aria-label="Savings contribution waterfall"
      className="rounded-2xl border border-border bg-card p-6 shadow-md shadow-black/25"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold text-foreground">
          Savings contribution waterfall
        </h2>
        <span className="font-mono text-xs text-text-secondary tabular-nums">
          Total estimated savings:{" "}
          <strong className="text-gold">{formatCurrency(totalSavings)}/mo</strong>
        </span>
      </div>

      <p className="sr-only">
        Current monthly spend is {formatCurrency(current)}. After{" "}
        {steps.length} optimization steps totaling{" "}
        {formatCurrency(totalSavings)} in estimated monthly savings, final
        optimized monthly spend is {formatCurrency(optimized)}.
      </p>

      <div className="mt-5 space-y-3">
        {/* Starting bar: Current monthly spend */}
        <div className="grid grid-cols-12 items-center gap-3 text-xs">
          <span className="col-span-5 truncate font-medium text-foreground sm:col-span-4">
            Current monthly spend
          </span>
          <div className="col-span-4 h-4 overflow-hidden rounded bg-background sm:col-span-6">
            <div
              className="h-full rounded bg-text-secondary/60"
              style={{ width: `${Math.round((current / maxVal) * 100)}%` }}
            />
          </div>
          <span className="col-span-3 text-right font-mono font-medium text-foreground tabular-nums sm:col-span-2">
            {formatCurrency(current)}
          </span>
        </div>

        {/* Incremental optimization steps */}
        {waterfallRows.map((row) => (
          <div
            key={row.name}
            className="grid grid-cols-12 items-center gap-3 text-xs"
          >
            <span className="col-span-5 truncate text-text-secondary sm:col-span-4">
              {row.name}
            </span>
            <div className="relative col-span-4 h-4 overflow-hidden rounded bg-background sm:col-span-6">
              <div
                className={
                  row.isPositive
                    ? "absolute top-0 h-full rounded bg-gold"
                    : "absolute top-0 h-full rounded bg-destructive"
                }
                style={{
                  left: `${row.leftPct}%`,
                  width: `${row.widthPct}%`,
                }}
              />
            </div>
            <span
              className={
                row.isPositive
                  ? "col-span-3 text-right font-mono text-gold tabular-nums sm:col-span-2"
                  : "col-span-3 text-right font-mono text-destructive tabular-nums sm:col-span-2"
              }
            >
              {row.isPositive ? "-" : "+"}
              {formatCurrency(Math.abs(row.savingsUsd))}
            </span>
          </div>
        ))}

        {/* Ending bar: Final optimized spend */}
        <div className="grid grid-cols-12 items-center gap-3 border-t border-border/80 pt-3 text-xs">
          <span className="col-span-5 truncate font-semibold text-primary sm:col-span-4">
            Optimized monthly spend
          </span>
          <div className="col-span-4 h-4 overflow-hidden rounded bg-background sm:col-span-6">
            <div
              className="h-full rounded bg-primary"
              style={{
                width: `${Math.max(
                  current > 0 ? 1.5 : 0,
                  Math.round((optimized / maxVal) * 100)
                )}%`,
              }}
            />
          </div>
          <span className="col-span-3 text-right font-mono font-semibold text-primary tabular-nums sm:col-span-2">
            {formatCurrency(optimized)}
          </span>
        </div>
      </div>
    </section>
  );
}

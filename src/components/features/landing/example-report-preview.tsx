import { generateMultiWorkloadReport } from "@/lib/cost-engine";
import { EXAMPLE_WORKLOADS } from "@/lib/calculator/presets";
import { formatCurrency } from "@/lib/utils/format";

/**
 * Server-rendered financial preview card powered directly by the
 * deterministic Phase 3.1 cost engine using EXAMPLE_WORKLOADS.
 */
export function ExampleReportPreview() {
  const result = generateMultiWorkloadReport(EXAMPLE_WORKLOADS, {
    reportId: "landing-example",
  });

  if (!result.ok || result.value.completenessStatus !== "complete") {
    return null;
  }

  const report = result.value;
  const existing = report.totals.existingTotalMonthlyCostUsd ?? 0;
  const optimized = report.totals.recommendedTotalMonthlyCostUsd ?? 0;
  const monthlySavings = report.totals.totalMonthlySavingsUsd ?? 0;
  const annualizedSavings = report.totals.totalAnnualizedSavingsUsd ?? 0;
  const savingsPct = Math.round(report.totals.overallSavingsPercent ?? 0);

  // Aggregate contribution breakdown across example workloads
  const strategyTotals = new Map<string, number>();
  for (const wReport of report.workloadReports) {
    const rec = wReport.primaryRecommendation;
    if (!rec) continue;
    for (const step of rec.contributionBreakdown) {
      const label = step.strategyName.startsWith("Request Routing")
        ? "Routing"
        : step.strategyName;
      strategyTotals.set(
        label,
        (strategyTotals.get(label) ?? 0) + step.incrementalSavingsUsd
      );
    }
  }

  const bars = Array.from(strategyTotals.entries()).map(([name, amount], idx) => {
    const shareOfSavings =
      monthlySavings > 0 ? Math.round((amount / monthlySavings) * 100) : 0;
    return {
      name,
      amount,
      widthPct: Math.max(4, Math.min(100, shareOfSavings)),
      sharePct: shareOfSavings,
      isGold: idx % 2 === 1,
    };
  });

  return (
    <div className="relative overflow-hidden rounded-2xl border border-border bg-gradient-to-b from-surface-elevated/90 to-surface p-6 shadow-2xl shadow-black/40 sm:p-7">
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-medium uppercase tracking-wider text-text-secondary">
          Example workload
        </span>
        <span className="rounded-full border border-border bg-background/60 px-2.5 py-0.5 font-mono text-[11px] text-text-secondary">
          Illustrative example
        </span>
      </div>

      <div className="mt-3 flex items-baseline gap-1.5">
        <span className="font-mono text-4xl font-semibold tracking-tight text-gold tabular-nums sm:text-5xl">
          {formatCurrency(monthlySavings, 0)}
        </span>
        <span className="text-base font-medium text-gold/80">/mo</span>
      </div>

      <p className="mt-1.5 text-sm text-text-secondary tabular-nums">
        Sample result &mdash; {savingsPct}% off an{" "}
        <span className="font-medium text-foreground">
          {formatCurrency(existing, 0)}
        </span>{" "}
        monthly bill ({formatCurrency(optimized, 0)}/mo optimized &middot;{" "}
        {formatCurrency(annualizedSavings, 0)}/yr saved)
      </p>

      <div className="mt-6 border-t border-border/80 pt-5">
        <h3 className="text-xs font-medium uppercase tracking-wider text-text-secondary">
          Where the savings come from
        </h3>
        <div className="mt-4 space-y-3.5">
          {bars.map((bar) => (
            <div key={bar.name} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-foreground">{bar.name}</span>
                <span className="font-mono text-text-secondary tabular-nums">
                  {formatCurrency(bar.amount, 0)} ({bar.sharePct}%)
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-background/80">
                <div
                  className={
                    bar.isGold
                      ? "h-full rounded-full bg-gold"
                      : "h-full rounded-full bg-primary"
                  }
                  style={{ width: `${bar.widthPct}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-6 rounded-xl border border-border/80 bg-background/60 px-4 py-3 text-xs leading-relaxed text-text-secondary">
        Illustrative 2-workload example evaluated deterministically against
        official OpenAI, Anthropic, Google, Mistral, DeepSeek, and Together AI
        pricing.
      </div>
    </div>
  );
}

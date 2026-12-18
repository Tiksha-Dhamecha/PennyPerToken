import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { formatCurrency } from "@/lib/utils/format";
import type { WorkloadOptimizationReport } from "@/types";

interface WorkloadResultCardProps {
  report: WorkloadOptimizationReport;
}

/**
 * Per-workload baseline, primary recommendation, assumptions, and warnings.
 */
export function WorkloadResultCard({ report }: WorkloadResultCardProps) {
  const rec = report.primaryRecommendation;
  const baselineCost = report.baseline.currentMonthlyCostUsd;

  return (
    <article className="space-y-4 rounded-2xl border border-border bg-card p-6 shadow-md shadow-black/25">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border/80 pb-4">
        <div>
          <h3 className="text-base font-semibold text-foreground">
            {report.workloadName}
          </h3>
          <p className="mt-1 font-mono text-xs text-text-secondary tabular-nums">
            Baseline:{" "}
            {baselineCost !== null ? `${formatCurrency(baselineCost)}/mo` : "Incomplete"}
          </p>
        </div>

        {rec ? (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-gold/40 bg-gold/10 px-3 py-1 font-mono text-xs font-semibold text-gold tabular-nums">
            Save {formatCurrency(rec.monthlySavingsUsd)}/mo (
            {rec.savingsPercent.toFixed(1)}%)
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1 text-xs text-text-secondary">
            {report.status === "complete" ? "No savings identified" : "Incomplete"}
          </span>
        )}
      </div>

      {rec ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <CheckCircle2 className="size-4 text-success" aria-hidden="true" />
            <span className="font-medium text-foreground">
              {rec.strategiesUsed.join(" + ")}
            </span>
            <span className="text-text-secondary">&rarr;</span>
            <span className="font-mono text-xs text-primary">
              {rec.targetDisplayName}
            </span>
            {rec.routedEasyModelId && (
              <span className="rounded-md border border-border bg-background px-2 py-0.5 font-mono text-[11px] text-text-secondary">
                Easy route: {rec.routedEasyModelId}
              </span>
            )}
          </div>

          <p className="font-mono text-xs text-text-secondary tabular-nums">
            Optimized: {formatCurrency(rec.optimizedMonthlyCostUsd)}/mo &middot;
            Annualized savings: {formatCurrency(rec.annualizedSavingsUsd, 0)}/yr
            &middot; Evidence: {rec.evidenceStatus.replace("_", " ")}
          </p>

          {rec.assumptions.length > 0 && (
            <div className="rounded-xl border border-border/80 bg-background/60 p-3 text-xs text-text-secondary">
              <p className="font-semibold text-foreground">Assumptions</p>
              <ul className="mt-1 list-disc space-y-1 pl-4">
                {rec.assumptions.map((a) => (
                  <li key={a}>{a}</li>
                ))}
              </ul>
            </div>
          )}

          {rec.risksAndTradeOffs.length > 0 && (
            <div className="rounded-xl border border-border/80 bg-background/40 p-3 text-xs text-text-secondary">
              <p className="font-semibold text-foreground">
                Trade-offs &amp; evaluation notes
              </p>
              <ul className="mt-1 list-disc space-y-1 pl-4">
                {rec.risksAndTradeOffs.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      ) : (
        <div className="flex items-start gap-2.5 rounded-xl border border-border/80 bg-background/60 p-3.5 text-xs text-text-secondary">
          <AlertTriangle
            className="mt-0.5 size-4 shrink-0 text-gold"
            aria-hidden="true"
          />
          <p>{report.noQualifyingSavingsReason}</p>
        </div>
      )}

      {report.baseline.warnings.length > 0 && (
        <div className="rounded-xl border border-gold/30 bg-gold/5 p-3 text-xs text-gold">
          {report.baseline.warnings.join(" ")}
        </div>
      )}
    </article>
  );
}

import { AlertTriangle, CheckCircle2 } from "lucide-react";
import {
  EVIDENCE_STATUS_LABELS,
  PROVIDER_LABELS,
  QUALITY_REQ_LABELS,
  STRATEGY_LABELS,
  TASK_TYPE_LABELS,
  formatPercent,
} from "@/lib/reports/presentation";
import { formatCurrency } from "@/lib/utils/format";
import type { CostEngineWorkloadInput, WorkloadOptimizationReport } from "@/types";
import { AlternativeModels } from "./alternative-models";
import { CalculationDetails } from "./calculation-details";
import { PricingSources } from "./pricing-sources";
import { RecommendationRisks } from "./recommendation-risks";
import { ScenarioComparison } from "./scenario-comparison";

interface WorkloadResultCardProps {
  report: WorkloadOptimizationReport;
  workloadInput?: CostEngineWorkloadInput;
}

function formatCompactTokens(tokens: number): string {
  if (tokens >= 1_000_000_000) return `${(tokens / 1_000_000_000).toFixed(2)}B`;
  if (tokens >= 1_000_000) return `${(tokens / 1_000_000).toFixed(2)}M`;
  if (tokens >= 1_000) return `${(tokens / 1_000).toFixed(1)}K`;
  return tokens.toLocaleString("en-US");
}

/**
 * Comprehensive per-workload optimization card with scenario comparison,
 * top alternative models, calculation traces, pricing sources, and risk notes.
 */
export function WorkloadResultCard({
  report,
  workloadInput,
}: WorkloadResultCardProps) {
  const rec = report.primaryRecommendation;
  const baselineCost = report.baseline.currentMonthlyCostUsd;
  const firstTrace = report.baseline.traces[0];
  const monthlyRequests = report.baseline.traces.reduce(
    (acc, t) => acc + t.tokens.monthlyRequests,
    0
  );
  const monthlyInputTokens = report.baseline.traces.reduce(
    (acc, t) => acc + t.tokens.totalInputTokens,
    0
  );
  const monthlyOutputTokens = report.baseline.traces.reduce(
    (acc, t) => acc + t.tokens.outputTokens,
    0
  );

  return (
    <article className="space-y-5 rounded-2xl border border-border bg-card p-6 shadow-md shadow-black/25">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border/80 pb-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-lg font-semibold text-foreground">
              {report.workloadName}
            </h3>
            {workloadInput && (
              <span className="rounded-full border border-border bg-background px-2.5 py-0.5 text-[10px] font-medium text-text-secondary">
                {TASK_TYPE_LABELS[workloadInput.taskType] ?? workloadInput.taskType}
              </span>
            )}
          </div>
          <p className="font-mono text-xs text-text-secondary tabular-nums">
            {firstTrace
              ? `${PROVIDER_LABELS[firstTrace.provider] ?? firstTrace.provider} · ${firstTrace.modelId}`
              : "Model unavailable"}
            {monthlyRequests > 0
              ? ` · ${monthlyRequests.toLocaleString("en-US")} req/mo`
              : ""}
            {monthlyInputTokens > 0 || monthlyOutputTokens > 0
              ? ` · ${formatCompactTokens(monthlyInputTokens)} in / ${formatCompactTokens(monthlyOutputTokens)} out`
              : ""}
          </p>
          {workloadInput && (
            <p className="text-[11px] text-muted-foreground">
              Quality floor:{" "}
              {QUALITY_REQ_LABELS[workloadInput.qualityRequirement] ??
                workloadInput.qualityRequirement}
            </p>
          )}
        </div>

        <div className="flex flex-col items-end gap-1.5">
          {rec ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-gold/40 bg-gold/10 px-3 py-1 font-mono text-xs font-semibold text-gold tabular-nums">
              Save {formatCurrency(rec.monthlySavingsUsd)}/mo (
              {formatPercent(rec.savingsPercent)})
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1 text-xs text-text-secondary">
              {report.status === "complete" ? "No additional savings" : "Incomplete"}
            </span>
          )}
          <span className="font-mono text-[11px] text-text-secondary tabular-nums">
            Current:{" "}
            {baselineCost !== null ? `${formatCurrency(baselineCost)}/mo` : "Incomplete"}
            {rec ? ` → ${formatCurrency(rec.optimizedMonthlyCostUsd)}/mo` : ""}
          </span>
        </div>
      </div>

      {rec ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <CheckCircle2 className="size-4 shrink-0 text-success" aria-hidden="true" />
            <span className="font-medium text-foreground">
              {STRATEGY_LABELS[rec.strategyType] ?? rec.strategiesUsed.join(" + ")}
            </span>
            <span className="text-text-secondary">&rarr;</span>
            <span className="font-mono text-xs text-primary">
              {PROVIDER_LABELS[rec.targetProvider] ?? rec.targetProvider} &middot;{" "}
              {rec.targetDisplayName}
            </span>
            {rec.routedEasyModelId && (
              <span className="rounded-md border border-border bg-background px-2 py-0.5 font-mono text-[11px] text-text-secondary">
                Easy route: {rec.routedEasyModelId}
              </span>
            )}
          </div>

          <p className="font-mono text-xs text-text-secondary tabular-nums">
            Est. annual savings: {formatCurrency(rec.annualizedSavingsUsd, 0)}/yr
            &middot; Evidence:{" "}
            {EVIDENCE_STATUS_LABELS[rec.evidenceStatus] ??
              rec.evidenceStatus.replace("_", " ")}
          </p>

          {rec.assumptions.length > 0 && (
            <div className="rounded-xl border border-border/80 bg-background/60 p-3.5 text-xs text-text-secondary">
              <p className="font-semibold text-foreground">Key assumptions</p>
              <ul className="mt-1 list-disc space-y-1 pl-4 text-[11px]">
                {rec.assumptions.map((a) => (
                  <li key={a}>{a}</li>
                ))}
              </ul>
            </div>
          )}

          <RecommendationRisks workloadReport={report} />
        </div>
      ) : (
        <div className="flex items-start gap-2.5 rounded-xl border border-border/80 bg-background/60 p-3.5 text-xs text-text-secondary">
          <AlertTriangle
            className="mt-0.5 size-4 shrink-0 text-gold"
            aria-hidden="true"
          />
          <p>
            {report.noQualifyingSavingsReason ??
              "No qualifying lower-cost scenario was identified within your quality and capability constraints."}
          </p>
        </div>
      )}

      {report.baseline.warnings.length > 0 && (
        <div className="rounded-xl border border-gold/30 bg-gold/5 p-3 text-xs text-gold">
          {report.baseline.warnings.join(" ")}
        </div>
      )}

      <AlternativeModels
        workloadReport={report}
        taskType={workloadInput?.taskType}
      />

      <div className="space-y-2.5 pt-1">
        <ScenarioComparison workloadReport={report} />
        <CalculationDetails workloadReport={report} />
        <PricingSources workloadReport={report} />
      </div>
    </article>
  );
}

import { Sparkles } from "lucide-react";
import {
  COMMERCIAL_TIER_LABELS,
  EVIDENCE_STATUS_LABELS,
  formatPercent,
} from "@/lib/reports/presentation";
import { selectTopAlternativeModels } from "@/lib/reports/selectors";
import { formatCurrency } from "@/lib/utils/format";
import type { TaskType, WorkloadOptimizationReport } from "@/types";

interface AlternativeModelsProps {
  workloadReport: WorkloadOptimizationReport;
  taskType?: TaskType;
}

function formatTokenCap(tokens: number | null): string {
  if (tokens === null || !Number.isFinite(tokens)) return "Unverified";
  if (tokens >= 1_000_000) return `${(tokens / 1_000_000).toFixed(tokens % 1_000_000 === 0 ? 0 : 1)}M`;
  if (tokens >= 1_000) return `${Math.round(tokens / 1_000)}K`;
  return tokens.toLocaleString("en-US");
}

export function AlternativeModels({
  workloadReport,
  taskType,
}: AlternativeModelsProps) {
  const alternatives = selectTopAlternativeModels(workloadReport, 3, taskType);

  if (alternatives.length === 0) {
    return null;
  }

  return (
    <div className="space-y-2.5">
      <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
        <Sparkles className="size-3.5 text-gold" aria-hidden="true" />
        Top eligible alternative models
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {alternatives.map((alt) => (
          <div
            key={alt.modelId}
            className="flex flex-col justify-between gap-2 rounded-xl border border-border/80 bg-background/60 p-3.5"
          >
            <div className="space-y-1">
              <p className="text-xs font-semibold text-foreground">
                {alt.displayName}
              </p>
              <p className="text-[11px] text-text-secondary">
                {alt.providerLabel} &middot;{" "}
                {COMMERCIAL_TIER_LABELS[alt.commercialTier] ?? alt.commercialTier}
              </p>
              <p className="font-mono text-[10px] text-primary">
                {alt.qualityTierLabel}
              </p>
            </div>

            <div className="space-y-1 border-t border-border/60 pt-2">
              <p className="font-mono text-xs font-semibold text-foreground tabular-nums">
                Est. {formatCurrency(alt.bestScenario.optimizedMonthlyCostUsd)}/mo
              </p>
              <p className="font-mono text-[11px] text-success tabular-nums">
                Save {formatCurrency(alt.bestScenario.monthlySavingsUsd)}/mo (
                {formatPercent(alt.bestScenario.savingsPercent)})
              </p>
            </div>

            <dl className="grid grid-cols-2 gap-x-2 gap-y-1 border-t border-border/60 pt-2 text-[10px] text-muted-foreground">
              <div>
                <dt className="sr-only">Context window</dt>
                <dd>Ctx: {formatTokenCap(alt.contextWindow)}</dd>
              </div>
              <div>
                <dt className="sr-only">Max output tokens</dt>
                <dd>Out: {formatTokenCap(alt.maxOutputTokens)}</dd>
              </div>
              <div>
                <dt className="sr-only">Tool calling</dt>
                <dd>Tools: {alt.toolCalling}</dd>
              </div>
              <div>
                <dt className="sr-only">Structured outputs</dt>
                <dd>JSON: {alt.structuredOutputs}</dd>
              </div>
            </dl>

            <p className="text-[10px] text-muted-foreground">
              Evidence: {EVIDENCE_STATUS_LABELS[alt.evidenceStatus]}
            </p>
          </div>
        ))}
      </div>

      <p className="text-[11px] text-muted-foreground">
        Models within the same quality tier are not guaranteed to produce
        identical outputs; evaluate on representative prompts before migrating.
      </p>
    </div>
  );
}

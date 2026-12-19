"use client";

import { useState } from "react";
import { Calculator, ChevronDown, ChevronUp } from "lucide-react";
import { SERVICE_TIER_LABELS } from "@/lib/reports/presentation";
import { formatCurrency } from "@/lib/utils/format";
import type { CalculationTrace, WorkloadOptimizationReport } from "@/types";

interface CalculationDetailsProps {
  workloadReport: WorkloadOptimizationReport;
}

function formatTokens(value: number): string {
  return Math.round(value).toLocaleString("en-US");
}

function formatRate(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return "N/A";
  return `$${value.toFixed(value < 0.1 ? 4 : 3)}/1M`;
}

function TraceCard({ trace }: { trace: CalculationTrace }) {
  const tokenSum =
    trace.tokens.ordinaryInputTokens +
    trace.tokens.cacheReadTokens +
    trace.tokens.cacheWriteTokens;
  const isPartitionReconciled =
    Math.abs(tokenSum - trace.tokens.totalInputTokens) <= 1;

  return (
    <div className="space-y-2.5 rounded-xl border border-border/70 bg-card/60 p-3.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-2">
        <div>
          <p className="font-semibold text-foreground">{trace.segmentLabel}</p>
          <p className="font-mono text-[10px] text-text-secondary">
            {trace.modelId} &middot;{" "}
            {SERVICE_TIER_LABELS[trace.serviceTier] ?? trace.serviceTier}
            {trace.contextTierId ? ` · Tier: ${trace.contextTierId}` : ""}
            {" · "}Version: {trace.pricingVersionId}
          </p>
        </div>
        <p className="font-mono text-xs font-semibold text-foreground tabular-nums">
          {formatCurrency(trace.costs.totalMonthlyCostUsd, 4)}/mo
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1 text-[11px] text-text-secondary">
          <p className="font-medium text-foreground">Token partition</p>
          <p className="font-mono tabular-nums">
            Requests: {formatTokens(trace.tokens.monthlyRequests)}
          </p>
          <p className="font-mono tabular-nums">
            Per-request context: {formatTokens(trace.tokens.perRequestContextTokens)}
          </p>
          <p className="font-mono tabular-nums">
            Total input: {formatTokens(trace.tokens.totalInputTokens)}
          </p>
          <p className="font-mono tabular-nums">
            Ordinary input: {formatTokens(trace.tokens.ordinaryInputTokens)}
          </p>
          {trace.tokens.cacheReadTokens > 0 && (
            <p className="font-mono tabular-nums">
              Cache read: {formatTokens(trace.tokens.cacheReadTokens)}
            </p>
          )}
          {trace.tokens.cacheWriteTokens > 0 && (
            <p className="font-mono tabular-nums">
              Cache write: {formatTokens(trace.tokens.cacheWriteTokens)}
            </p>
          )}
          <p className="font-mono tabular-nums">
            Output: {formatTokens(trace.tokens.outputTokens)}
          </p>
          {trace.tokens.cachedStorageTokenHours > 0 && (
            <p className="font-mono tabular-nums">
              Storage token-hours: {formatTokens(trace.tokens.cachedStorageTokenHours)}
            </p>
          )}
          <p className="text-[10px] text-muted-foreground">
            Input partition check:{" "}
            {isPartitionReconciled ? "Reconciled" : "Check trace rounding"}
          </p>
        </div>

        <div className="space-y-1 text-[11px] text-text-secondary">
          <p className="font-medium text-foreground">Rates &amp; component costs</p>
          <p className="font-mono tabular-nums">
            Input ({formatRate(trace.rates.inputRatePerMillion)}):{" "}
            {formatCurrency(trace.costs.ordinaryInputCostUsd, 4)}
          </p>
          {trace.costs.cacheReadCostUsd > 0 && (
            <p className="font-mono tabular-nums">
              Cache read ({formatRate(trace.rates.cacheReadRatePerMillion)}):{" "}
              {formatCurrency(trace.costs.cacheReadCostUsd, 4)}
            </p>
          )}
          {trace.costs.cacheWriteCostUsd > 0 && (
            <p className="font-mono tabular-nums">
              Cache write ({formatRate(trace.rates.cacheWriteRatePerMillion)}):{" "}
              {formatCurrency(trace.costs.cacheWriteCostUsd, 4)}
            </p>
          )}
          {trace.costs.cacheStorageCostUsd > 0 && (
            <p className="font-mono tabular-nums">
              Storage ({formatRate(trace.rates.storageRatePerMillionPerHour)}/hr):{" "}
              {formatCurrency(trace.costs.cacheStorageCostUsd, 4)}
            </p>
          )}
          <p className="font-mono tabular-nums">
            Output ({formatRate(trace.rates.outputRatePerMillion)}):{" "}
            {formatCurrency(trace.costs.outputCostUsd, 4)}
          </p>
        </div>
      </div>

      {trace.assumptions.length > 0 && (
        <ul className="list-disc space-y-0.5 pl-4 text-[11px] text-muted-foreground">
          {trace.assumptions.map((assumption) => (
            <li key={assumption}>{assumption}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function CalculationDetails({
  workloadReport,
}: CalculationDetailsProps) {
  const [expanded, setExpanded] = useState(false);
  const baselineTraces = workloadReport.baseline.traces;
  const recTraces = workloadReport.primaryRecommendation?.traces ?? [];

  if (baselineTraces.length === 0 && recTraces.length === 0) {
    return null;
  }

  return (
    <div className="rounded-xl border border-border/80 bg-background/40">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        className="flex w-full cursor-pointer items-center justify-between gap-2 px-4 py-3 text-left text-xs font-medium text-foreground transition-colors hover:bg-surface-elevated/50"
      >
        <span className="inline-flex items-center gap-2">
          <Calculator className="size-3.5 text-primary" aria-hidden="true" />
          How we calculated this
        </span>
        {expanded ? (
          <ChevronUp className="size-4 text-text-secondary" aria-hidden="true" />
        ) : (
          <ChevronDown className="size-4 text-text-secondary" aria-hidden="true" />
        )}
      </button>

      {expanded && (
        <div className="space-y-4 border-t border-border/80 p-4">
          {baselineTraces.length > 0 && (
            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Baseline calculation traces
              </p>
              <div className="space-y-2">
                {baselineTraces.map((trace) => (
                  <TraceCard
                    key={`base-${trace.segmentLabel}-${trace.modelId}-${trace.serviceTier}`}
                    trace={trace}
                  />
                ))}
              </div>
            </div>
          )}

          {recTraces.length > 0 && (
            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Recommended scenario traces
              </p>
              <div className="space-y-2">
                {recTraces.map((trace) => (
                  <TraceCard
                    key={`rec-${trace.segmentLabel}-${trace.modelId}-${trace.serviceTier}`}
                    trace={trace}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

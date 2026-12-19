"use client";

import { ArrowRight, Layers } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { formatNumber, formatTokenCount } from "@/lib/utils/format";
import { cn } from "@/lib/utils";
import type { CostEngineWorkloadInput } from "@/types";

interface WorkloadSummaryProps {
  workloads: readonly CostEngineWorkloadInput[];
  isSubmitting: boolean;
  disabled?: boolean;
  onAnalyze: () => void;
}

/**
 * Live aggregate summary of configured workloads without running full
 * scenario generation on every keystroke.
 */
export function WorkloadSummary({
  workloads,
  isSubmitting,
  disabled = false,
  onAnalyze,
}: WorkloadSummaryProps) {
  const totalRequests = workloads.reduce(
    (acc, w) => acc + (Number.isFinite(w.monthlyRequests) ? w.monthlyRequests : 0),
    0
  );
  const totalInputTokens = workloads.reduce(
    (acc, w) =>
      acc +
      (Number.isFinite(w.monthlyRequests * w.avgInputTokens)
        ? w.monthlyRequests * w.avgInputTokens
        : 0),
    0
  );
  const totalOutputTokens = workloads.reduce(
    (acc, w) =>
      acc +
      (Number.isFinite(w.monthlyRequests * w.avgOutputTokens)
        ? w.monthlyRequests * w.avgOutputTokens
        : 0),
    0
  );

  return (
    <div className="z-20 flex flex-col justify-between gap-4 rounded-2xl border border-border bg-surface-elevated/95 p-5 shadow-xl shadow-black/40 backdrop-blur-md sm:sticky sm:bottom-4 sm:flex-row sm:items-center">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs">
        <div className="flex items-center gap-2 text-foreground">
          <Layers className="size-4 text-primary" aria-hidden="true" />
          <span className="font-semibold">
            {workloads.length} {workloads.length === 1 ? "workload" : "workloads"}
          </span>
        </div>

        <div className="font-mono text-text-secondary tabular-nums">
          Requests:{" "}
          <strong className="text-foreground">
            {formatNumber(totalRequests)}
          </strong>
          /mo
        </div>

        <div className="font-mono text-text-secondary tabular-nums">
          Input:{" "}
          <strong className="text-foreground">
            {formatTokenCount(totalInputTokens)}
          </strong>
          /mo
        </div>

        <div className="font-mono text-text-secondary tabular-nums">
          Output:{" "}
          <strong className="text-foreground">
            {formatTokenCount(totalOutputTokens)}
          </strong>
          /mo
        </div>
      </div>

      <button
        type="button"
        disabled={isSubmitting || disabled}
        onClick={onAnalyze}
        className={cn(
          buttonVariants({ size: "lg" }),
          "h-11 shrink-0 gap-2 rounded-full bg-primary px-6 font-semibold text-primary-foreground shadow-md shadow-primary/20 hover:bg-[#C4B5FD] cursor-pointer"
        )}
      >
        {isSubmitting ? "Analyzing..." : "Analyze costs"}
        <ArrowRight className="size-4" aria-hidden="true" />
      </button>
    </div>
  );
}

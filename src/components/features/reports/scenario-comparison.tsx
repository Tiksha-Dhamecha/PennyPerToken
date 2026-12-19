"use client";

import { useMemo, useState } from "react";
import { ChevronDown, ChevronUp, Layers } from "lucide-react";
import {
  EVIDENCE_STATUS_LABELS,
  PROVIDER_LABELS,
  SCENARIO_STATUS_LABELS,
  STRATEGY_LABELS,
  formatPercent,
} from "@/lib/reports/presentation";
import { selectAllWorkloadScenarios } from "@/lib/reports/selectors";
import { cn } from "@/lib/utils";
import { formatCurrency } from "@/lib/utils/format";
import type { ScenarioEligibilityStatus, WorkloadOptimizationReport } from "@/types";

interface ScenarioComparisonProps {
  workloadReport: WorkloadOptimizationReport;
}

type StatusFilter = "all" | ScenarioEligibilityStatus;
type SortMode = "engine" | "cost_asc" | "savings_desc";

function statusBadgeClass(status: ScenarioEligibilityStatus): string {
  switch (status) {
    case "eligible":
      return "border-success/40 bg-success/10 text-success";
    case "conditional":
      return "border-gold/40 bg-gold/10 text-gold";
    case "ineligible":
      return "border-border bg-background text-muted-foreground";
    case "unavailable":
      return "border-destructive/40 bg-destructive/10 text-destructive";
  }
}

export function ScenarioComparison({ workloadReport }: ScenarioComparisonProps) {
  const [expanded, setExpanded] = useState(false);
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [sortMode, setSortMode] = useState<SortMode>("engine");

  const allScenarios = useMemo(
    () => selectAllWorkloadScenarios(workloadReport),
    [workloadReport]
  );

  const primaryId = workloadReport.primaryRecommendation?.scenarioId ?? null;

  const visibleScenarios = useMemo(() => {
    const filtered =
      filter === "all"
        ? allScenarios
        : allScenarios.filter((s) => s.eligibilityStatus === filter);

    if (sortMode === "engine") {
      return filtered;
    }

    return [...filtered].sort((a, b) => {
      if (sortMode === "cost_asc") {
        return a.optimizedMonthlyCostUsd - b.optimizedMonthlyCostUsd;
      }
      return b.monthlySavingsUsd - a.monthlySavingsUsd;
    });
  }, [allScenarios, filter, sortMode]);

  if (allScenarios.length === 0) {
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
          <Layers className="size-3.5 text-primary" aria-hidden="true" />
          Compare optimization scenarios
          <span className="rounded-full border border-border bg-card px-2 py-0.5 font-mono text-[10px] text-text-secondary">
            {allScenarios.length}
          </span>
        </span>
        {expanded ? (
          <ChevronUp className="size-4 text-text-secondary" aria-hidden="true" />
        ) : (
          <ChevronDown className="size-4 text-text-secondary" aria-hidden="true" />
        )}
      </button>

      {expanded && (
        <div className="space-y-3 border-t border-border/80 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter scenarios by status">
              {(["all", "eligible", "conditional", "ineligible", "unavailable"] as const).map(
                (status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setFilter(status)}
                    className={cn(
                      "cursor-pointer rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors",
                      filter === status
                        ? "border-primary/60 bg-primary/15 text-primary"
                        : "border-border bg-card text-text-secondary hover:text-foreground"
                    )}
                  >
                    {status === "all" ? "All" : SCENARIO_STATUS_LABELS[status]}
                  </button>
                )
              )}
            </div>

            <label className="inline-flex items-center gap-2 text-[11px] text-text-secondary">
              Sort
              <select
                value={sortMode}
                onChange={(e) => setSortMode(e.target.value as SortMode)}
                className="rounded-lg border border-border bg-card px-2 py-1 text-[11px] text-foreground focus:border-primary focus:outline-none"
              >
                <option value="engine">Engine ranking</option>
                <option value="savings_desc">Highest savings</option>
                <option value="cost_asc">Lowest cost</option>
              </select>
            </label>
          </div>

          {visibleScenarios.length === 0 ? (
            <p className="py-4 text-center text-xs text-muted-foreground">
              No scenarios match the selected filter.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-border/80 text-[10px] uppercase tracking-wider text-muted-foreground">
                    <th className="py-2 pr-3 font-medium">Scenario</th>
                    <th className="py-2 pr-3 font-medium">Model</th>
                    <th className="py-2 pr-3 font-medium">Status</th>
                    <th className="py-2 pr-3 text-right font-medium">Monthly cost</th>
                    <th className="py-2 pr-3 text-right font-medium">Savings / mo</th>
                    <th className="py-2 pr-3 text-right font-medium">Reduction</th>
                    <th className="py-2 font-medium">Evidence</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/50">
                  {visibleScenarios.map((scenario) => {
                    const isPrimary = scenario.scenarioId === primaryId;
                    const isUnavailable =
                      scenario.eligibilityStatus === "unavailable" ||
                      scenario.eligibilityStatus === "ineligible";
                    return (
                      <tr
                        key={scenario.scenarioId}
                        className={cn(
                          "align-top transition-colors",
                          isPrimary ? "bg-gold/5" : "hover:bg-surface-elevated/30"
                        )}
                      >
                        <td className="py-2.5 pr-3">
                          <div className="font-medium text-foreground">
                            {STRATEGY_LABELS[scenario.strategyType] ??
                              scenario.strategiesUsed.join(" + ")}
                            {isPrimary && (
                              <span className="ml-2 rounded-full border border-gold/40 bg-gold/10 px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase text-gold">
                                Recommended
                              </span>
                            )}
                          </div>
                          {scenario.routedEasyModelId && (
                            <p className="mt-0.5 font-mono text-[10px] text-text-secondary">
                              Easy route: {scenario.routedEasyModelId}
                            </p>
                          )}
                          {scenario.exclusionReasons.length > 0 && (
                            <p className="mt-1 text-[11px] text-muted-foreground">
                              {scenario.exclusionReasons.join(" ")}
                            </p>
                          )}
                        </td>
                        <td className="py-2.5 pr-3">
                          <p className="text-foreground">{scenario.targetDisplayName}</p>
                          <p className="text-[10px] text-muted-foreground">
                            {PROVIDER_LABELS[scenario.targetProvider] ??
                              scenario.targetProvider}
                          </p>
                        </td>
                        <td className="py-2.5 pr-3">
                          <span
                            className={cn(
                              "inline-flex rounded-full border px-2 py-0.5 text-[10px] font-medium",
                              statusBadgeClass(scenario.eligibilityStatus)
                            )}
                          >
                            {SCENARIO_STATUS_LABELS[scenario.eligibilityStatus]}
                          </span>
                        </td>
                        <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-foreground">
                          {isUnavailable
                            ? "Unavailable"
                            : formatCurrency(scenario.optimizedMonthlyCostUsd)}
                        </td>
                        <td
                          className={cn(
                            "py-2.5 pr-3 text-right font-mono tabular-nums",
                            isUnavailable
                              ? "text-muted-foreground"
                              : scenario.monthlySavingsUsd > 0
                                ? "text-success"
                                : "text-text-secondary"
                          )}
                        >
                          {isUnavailable
                            ? "—"
                            : formatCurrency(scenario.monthlySavingsUsd)}
                        </td>
                        <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-text-secondary">
                          {isUnavailable ? "—" : formatPercent(scenario.savingsPercent)}
                        </td>
                        <td className="py-2.5 text-[11px] text-text-secondary">
                          {EVIDENCE_STATUS_LABELS[scenario.evidenceStatus] ??
                            scenario.evidenceStatus}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

"use client";

import { useId } from "react";
import { Copy, Trash2 } from "lucide-react";
import { TASK_TYPE_OPTIONS } from "@/lib/calculator/presets";
import type { CostEngineWorkloadInput, TaskType } from "@/types";
import { AdvancedSettings } from "./advanced-settings";
import { ModelSelector } from "./model-selector";
import { PercentageControl } from "./percentage-control";
import { QualitySelector } from "./quality-selector";

interface WorkloadCardProps {
  workload: CostEngineWorkloadInput;
  index: number;
  canRemove: boolean;
  errors: string[];
  onChange: (patch: Partial<CostEngineWorkloadInput>) => void;
  onDuplicate: () => void;
  onRemove: () => void;
}

/**
 * Editable workload card bound directly to CostEngineWorkloadInput.
 */
export function WorkloadCard({
  workload,
  index,
  canRemove,
  errors,
  onChange,
  onDuplicate,
  onRemove,
}: WorkloadCardProps) {
  const id = useId();

  return (
    <article
      aria-label={`Workload ${index + 1}: ${workload.name}`}
      className="space-y-5 rounded-2xl border border-border bg-card p-5 shadow-md shadow-black/25 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/80 pb-4">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <span className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-gold/30 bg-gold/10 font-mono text-xs font-semibold text-gold">
            {index + 1}
          </span>
          <div className="min-w-0 flex-1">
            <label htmlFor={`${id}-name`} className="sr-only">
              Workload name
            </label>
            <input
              id={`${id}-name`}
              type="text"
              value={workload.name}
              onChange={(e) => onChange({ name: e.target.value })}
              placeholder="Workload name (e.g. Support chatbot)"
              className="w-full rounded-md border border-transparent bg-transparent px-2 py-1 text-base font-semibold text-foreground hover:border-border focus:border-primary focus:bg-background focus:outline-none"
            />
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onDuplicate}
            aria-label={`Duplicate ${workload.name}`}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-background/70 px-2.5 text-xs text-text-secondary transition-colors hover:text-foreground cursor-pointer"
          >
            <Copy className="size-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Duplicate</span>
          </button>

          <button
            type="button"
            onClick={onRemove}
            disabled={!canRemove}
            aria-label={`Remove ${workload.name}`}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-background/70 px-2.5 text-xs text-text-secondary transition-colors hover:border-destructive/50 hover:text-destructive disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
          >
            <Trash2 className="size-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Remove</span>
          </button>
        </div>
      </div>

      {errors.length > 0 && (
        <div
          role="alert"
          className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-xs text-destructive"
        >
          <ul className="list-disc space-y-1 pl-4">
            {errors.map((err) => (
              <li key={err}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      <ModelSelector
        modelId={workload.currentModelId}
        reportPricingDate={workload.reportPricingDate}
        avgInputTokens={workload.avgInputTokens}
        onSelectModel={(modelId) => onChange({ currentModelId: modelId })}
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-1.5">
          <label
            htmlFor={`${id}-task`}
            className="text-xs font-medium text-foreground"
          >
            Task type
          </label>
          <select
            id={`${id}-task`}
            value={workload.taskType}
            onChange={(e) => onChange({ taskType: e.target.value as TaskType })}
            className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/40"
          >
            {TASK_TYPE_OPTIONS.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor={`${id}-reqs`}
            className="text-xs font-medium text-foreground"
          >
            Monthly requests
          </label>
          <input
            id={`${id}-reqs`}
            type="number"
            min={0}
            step={1000}
            value={workload.monthlyRequests}
            onChange={(e) =>
              onChange({
                monthlyRequests: Number.isFinite(Number(e.target.value))
                  ? Number(e.target.value)
                  : 0,
              })
            }
            className="h-10 w-full rounded-lg border border-border bg-background px-3 font-mono text-sm text-foreground tabular-nums focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/40"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor={`${id}-in`}
            className="text-xs font-medium text-foreground"
          >
            Avg input tokens / req
          </label>
          <input
            id={`${id}-in`}
            type="number"
            min={0}
            step={50}
            value={workload.avgInputTokens}
            onChange={(e) =>
              onChange({
                avgInputTokens: Number.isFinite(Number(e.target.value))
                  ? Number(e.target.value)
                  : 0,
              })
            }
            className="h-10 w-full rounded-lg border border-border bg-background px-3 font-mono text-sm text-foreground tabular-nums focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/40"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor={`${id}-out`}
            className="text-xs font-medium text-foreground"
          >
            Avg output tokens / req
          </label>
          <input
            id={`${id}-out`}
            type="number"
            min={0}
            step={50}
            value={workload.avgOutputTokens}
            onChange={(e) =>
              onChange({
                avgOutputTokens: Number.isFinite(Number(e.target.value))
                  ? Number(e.target.value)
                  : 0,
              })
            }
            className="h-10 w-full rounded-lg border border-border bg-background px-3 font-mono text-sm text-foreground tabular-nums focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/40"
          />
        </div>
      </div>

      <QualitySelector
        name={`quality-${workload.id}`}
        value={workload.qualityRequirement}
        onChange={(qualityRequirement) => onChange({ qualityRequirement })}
      />

      <div className="grid gap-5 border-t border-border/80 pt-4 sm:grid-cols-3">
        <PercentageControl
          label="Repeated input prefix"
          helper="Share of avg input tokens that is static across requests."
          value={workload.repeatedInputPrefixPercent ?? 0}
          onChange={(repeatedInputPrefixPercent) =>
            onChange({ repeatedInputPrefixPercent })
          }
        />

        <PercentageControl
          label="Batch-eligible requests"
          helper="Share of requests tolerant of asynchronous 24h batching."
          value={workload.batchEligibleRequestPercent ?? 0}
          onChange={(batchEligibleRequestPercent) =>
            onChange({ batchEligibleRequestPercent })
          }
        />

        <PercentageControl
          label="Easy-request routing"
          helper="Share of routine requests routable to a smaller model."
          value={workload.easyRequestPercent ?? 0}
          onChange={(easyRequestPercent) => onChange({ easyRequestPercent })}
        />
      </div>

      <AdvancedSettings workload={workload} onChange={onChange} />
    </article>
  );
}

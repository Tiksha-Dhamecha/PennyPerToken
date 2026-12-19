"use client";

import { useId } from "react";
import { AlertTriangle, CheckCircle2, Copy, Trash2 } from "lucide-react";
import { TASK_TYPE_OPTIONS } from "@/lib/calculator/presets";
import type {
  CostEngineWorkloadInput,
  ExtractedWorkloadDraft,
  FieldProvenanceStatus,
  TaskType,
} from "@/types";
import { AdvancedSettings } from "./advanced-settings";
import { ModelSelector } from "./model-selector";
import { PercentageControl } from "./percentage-control";
import { QualitySelector } from "./quality-selector";

interface WorkloadCardProps {
  workload: CostEngineWorkloadInput;
  index: number;
  canRemove: boolean;
  errors: string[];
  extractionDraft?: ExtractedWorkloadDraft;
  onConfirmAssumptions?: () => void;
  onChange: (patch: Partial<CostEngineWorkloadInput>) => void;
  onDuplicate: () => void;
  onRemove: () => void;
}

const PROVENANCE_LABEL: Record<FieldProvenanceStatus, string> = {
  explicit: "Provided",
  derived: "Derived",
  inferred: "Inferred",
  suggested: "Suggested",
  missing: "Missing",
};

const FIELD_DISPLAY_LABELS: Record<string, string> = {
  name: "Workload name",
  description: "Description",
  model: "Model",
  currentModelId: "Model",
  rawModelName: "Model name",
  rawProviderName: "Provider name",
  provider: "Provider",
  allowedProviders: "Allowed providers",
  taskType: "Task type",
  requestCount: "Request count",
  rawRequestCount: "Request count",
  requestCadence: "Request cadence",
  monthlyRequests: "Monthly requests",
  avgInputTokens: "Avg input tokens",
  avgOutputTokens: "Avg output tokens",
  qualityRequirement: "Quality requirement",
  repeatedInputPrefixPercent: "Repeated prefix",
  batchEligibleRequestPercent: "Batch eligibility",
  easyRequestPercent: "Easy-request routing",
  existingCacheUsagePercent: "Existing cache usage",
  existingBatchUsagePercent: "Existing batch usage",
  existingOffPeakUsagePercent: "Existing off-peak usage",
  cacheHitRatePercent: "Expected cache hit rate",
  cacheWriteRatePercent: "Cache write rate",
  cacheRefreshesPerMonth: "Cache refreshes per month",
  cacheTtl: "Cache retention (TTL)",
  cacheStorageHoursPerMonth: "Cache storage hours",
  latencySensitive: "Latency sensitivity",
  requireToolCalling: "Tool calling",
  requireStructuredOutputs: "Structured outputs",
};

function formatHumanFieldName(field: string): string {
  const mapped = FIELD_DISPLAY_LABELS[field];
  if (mapped) return mapped;
  const spaced = field
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .trim();
  return spaced.charAt(0).toUpperCase() + spaced.slice(1).toLowerCase();
}

function formatWorkloadFieldValue(
  workload: CostEngineWorkloadInput,
  field: string
): string | null {
  switch (field) {
    case "taskType": {
      const found = TASK_TYPE_OPTIONS.find((t) => t.value === workload.taskType);
      return found ? found.label : workload.taskType;
    }
    case "monthlyRequests":
      return `${workload.monthlyRequests.toLocaleString("en-US")}/mo`;
    case "avgInputTokens":
      return `${workload.avgInputTokens.toLocaleString("en-US")} tokens`;
    case "avgOutputTokens":
      return `${workload.avgOutputTokens.toLocaleString("en-US")} tokens`;
    case "qualityRequirement":
      return workload.qualityRequirement.replace(/_/g, " ");
    case "repeatedInputPrefixPercent":
      return `${workload.repeatedInputPrefixPercent ?? 0}%`;
    case "batchEligibleRequestPercent":
      return `${workload.batchEligibleRequestPercent ?? 0}%`;
    case "easyRequestPercent":
      return `${workload.easyRequestPercent ?? 0}%`;
    case "model":
    case "currentModelId":
      return workload.currentModelId;
    default:
      return null;
  }
}

/**
 * Editable workload card bound directly to CostEngineWorkloadInput, with
 * optional AI extraction provenance, clarification prompts, and assumption confirmation.
 */
export function WorkloadCard({
  workload,
  index,
  canRemove,
  errors,
  extractionDraft,
  onConfirmAssumptions,
  onChange,
  onDuplicate,
  onRemove,
}: WorkloadCardProps) {
  const id = useId();

  const unconfirmedEntries = extractionDraft
    ? Object.entries(extractionDraft.provenance).filter(
        ([, entry]) =>
          (entry.status === "inferred" || entry.status === "suggested") &&
          !entry.confirmed
      )
    : [];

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

      {extractionDraft && (
        <div className="space-y-3 rounded-xl border border-primary/30 bg-surface-elevated/60 p-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-foreground">
              AI-extracted workload review
            </span>
            <div className="flex flex-wrap gap-1.5">
              {Object.entries(extractionDraft.provenance)
                .slice(0, 6)
                .map(([field, entry]) => (
                  <span
                    key={field}
                    title={entry.explanation ?? undefined}
                    className={
                      entry.status === "missing"
                        ? "rounded-full border border-destructive/40 bg-destructive/10 px-2 py-0.5 font-mono text-[10px] text-destructive"
                        : entry.status === "inferred" ||
                            entry.status === "suggested"
                          ? "rounded-full border border-gold/40 bg-gold/10 px-2 py-0.5 font-mono text-[10px] text-gold"
                          : "rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 font-mono text-[10px] text-primary"
                    }
                  >
                    {formatHumanFieldName(field)}: {PROVENANCE_LABEL[entry.status]}
                  </span>
                ))}
            </div>
          </div>

          {extractionDraft.warnings.length > 0 && (
            <div className="flex items-start gap-2 rounded-lg border border-gold/40 bg-gold/10 p-2.5 text-gold">
              <AlertTriangle
                className="mt-0.5 size-3.5 shrink-0"
                aria-hidden="true"
              />
              <ul className="list-disc space-y-0.5 pl-4">
                {extractionDraft.warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </div>
          )}

          {extractionDraft.assumptions.length > 0 && (
            <div className="text-text-secondary">
              <span className="font-medium text-foreground">Assumptions: </span>
              {extractionDraft.assumptions.join(" ")}
            </div>
          )}

          {extractionDraft.clarificationQuestions.length > 0 && (
            <div className="text-text-secondary">
              <span className="font-medium text-foreground">
                Needs clarification:{" "}
              </span>
              {extractionDraft.clarificationQuestions.join(" ")}
            </div>
          )}

          {unconfirmedEntries.length > 0 && onConfirmAssumptions && (
            <div className="space-y-2.5 border-t border-border/60 pt-3">
              <p className="font-medium text-gold">
                Review {unconfirmedEntries.length} inferred/suggested{" "}
                {unconfirmedEntries.length === 1 ? "assumption" : "assumptions"}{" "}
                before analyzing:
              </p>
              <ul className="space-y-1.5 text-xs text-text-secondary">
                {unconfirmedEntries.map(([field, entry]) => {
                  const val = formatWorkloadFieldValue(workload, field);
                  return (
                    <li
                      key={field}
                      className="rounded-lg border border-gold/25 bg-background/60 px-3 py-2"
                    >
                      <span className="font-semibold text-foreground">
                        {formatHumanFieldName(field)}
                      </span>
                      {val && (
                        <span className="ml-1.5 font-mono text-gold">
                          ({val})
                        </span>
                      )}
                      {entry.explanation && (
                        <span className="text-text-secondary">
                          {" "}
                          &mdash; {entry.explanation}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={onConfirmAssumptions}
                  className="inline-flex h-8 items-center gap-1.5 rounded-full border border-gold/50 bg-gold/15 px-3.5 text-xs font-semibold text-gold hover:bg-gold/25 cursor-pointer"
                >
                  <CheckCircle2 className="size-3.5" aria-hidden="true" />
                  Confirm assumptions
                </button>
              </div>
            </div>
          )}
        </div>
      )}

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

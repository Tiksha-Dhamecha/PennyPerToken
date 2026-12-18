"use client";

import { useEffect } from "react";
import { Sparkles, X } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { formatNumber, formatTokenCount } from "@/lib/utils/format";
import { cn } from "@/lib/utils";
import type { ExtractedWorkloadDraft } from "@/types";

interface ExtractionDecisionDialogProps {
  pendingWorkloads: ExtractedWorkloadDraft[];
  existingCount: number;
  onReplace: () => void;
  onAppend: () => void;
  onCancel: () => void;
}

/**
 * Accessible confirmation dialog shown when AI extraction succeeds while
 * meaningful existing workloads are present in the calculator.
 */
export function ExtractionDecisionDialog({
  pendingWorkloads,
  existingCount,
  onReplace,
  onAppend,
  onCancel,
}: ExtractionDecisionDialogProps) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onCancel();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onCancel]);

  const count = pendingWorkloads.length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-4 backdrop-blur-sm"
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="extraction-dialog-title"
        aria-describedby="extraction-dialog-desc"
        className="w-full max-w-lg rounded-2xl border border-border bg-surface-elevated p-6 shadow-2xl shadow-black/60"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <span className="flex size-8 items-center justify-center rounded-lg border border-gold/30 bg-gold/10 text-gold">
              <Sparkles className="size-4" aria-hidden="true" />
            </span>
            <h2
              id="extraction-dialog-title"
              className="text-lg font-semibold text-foreground"
            >
              Apply extracted {count === 1 ? "workload" : `${count} workloads`}?
            </h2>
          </div>

          <button
            type="button"
            onClick={onCancel}
            aria-label="Close extraction dialog"
            className="inline-flex size-8 items-center justify-center rounded-lg border border-border bg-card text-text-secondary transition-colors hover:text-foreground cursor-pointer"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        <p
          id="extraction-dialog-desc"
          className="mt-2 text-xs leading-relaxed text-text-secondary"
        >
          You currently have {existingCount}{" "}
          {existingCount === 1 ? "workload" : "workloads"} in your draft. Choose
          how to apply the pending extraction below without losing your work.
        </p>

        <div className="mt-4 max-h-56 space-y-2.5 overflow-y-auto pr-1">
          {pendingWorkloads.map((draft) => (
            <div
              key={draft.draftId}
              className="rounded-xl border border-primary/30 bg-card/90 p-3 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-foreground">
                  {draft.name}
                </span>
                <span className="font-mono text-[11px] text-primary">
                  {draft.modelResolution.resolvedModelId ??
                    draft.modelResolution.rawModelName ??
                    "Model needs selection"}
                </span>
              </div>
              <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 font-mono text-[11px] text-text-secondary tabular-nums">
                <span>
                  Requests:{" "}
                  {draft.monthlyRequests !== null
                    ? `${formatNumber(draft.monthlyRequests)}/mo`
                    : "Missing"}
                </span>
                <span>
                  In:{" "}
                  {draft.avgInputTokens !== null
                    ? formatTokenCount(draft.avgInputTokens)
                    : "Missing"}
                </span>
                <span>
                  Out:{" "}
                  {draft.avgOutputTokens !== null
                    ? formatTokenCount(draft.avgOutputTokens)
                    : "Missing"}
                </span>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row-reverse sm:flex-wrap">
          <button
            type="button"
            autoFocus
            onClick={onReplace}
            className={cn(
              buttonVariants({ size: "default" }),
              "h-10 rounded-full bg-primary px-5 text-xs font-semibold text-primary-foreground hover:bg-[#C4B5FD] cursor-pointer"
            )}
          >
            {count === 1
              ? "Start with the new workload"
              : "Start with the new workloads"}
          </button>

          <button
            type="button"
            onClick={onAppend}
            className={cn(
              buttonVariants({ variant: "outline", size: "default" }),
              "h-10 rounded-full border-border bg-card px-5 text-xs font-medium text-foreground hover:bg-surface cursor-pointer"
            )}
          >
            Add to existing workloads
          </button>

          <button
            type="button"
            onClick={onCancel}
            className="inline-flex h-10 items-center justify-center rounded-full px-4 text-xs font-medium text-text-secondary transition-colors hover:text-foreground cursor-pointer sm:mr-auto"
          >
            Cancel and keep current draft
          </button>
        </div>
      </div>
    </div>
  );
}

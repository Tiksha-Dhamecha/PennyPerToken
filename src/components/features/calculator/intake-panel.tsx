"use client";

import { AlertCircle, CheckCircle2, Loader2, RefreshCw, Sparkles } from "lucide-react";
import { EXAMPLE_INTAKE_TEXT } from "@/lib/calculator/presets";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";

const MAX_DISPLAY_CHARS = 8000;

interface IntakePanelProps {
  intakeText: string;
  isExtracting: boolean;
  extractionError: string | null;
  extractionSuccessMessage: string | null;
  onChangeText: (text: string) => void;
  onExtract: () => void;
  onSwitchToManual: () => void;
  onLoadExampleDescription: () => void;
}

/**
 * Natural-language AI intake panel connected to POST /api/intake.
 * Maintains an independent loading state from cost calculation.
 */
export function IntakePanel({
  intakeText,
  isExtracting,
  extractionError,
  extractionSuccessMessage,
  onChangeText,
  onExtract,
  onSwitchToManual,
  onLoadExampleDescription,
}: IntakePanelProps) {
  const charCount = intakeText.length;
  const overLimit = charCount > MAX_DISPLAY_CHARS;

  return (
    <aside className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-md shadow-black/25">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <Sparkles className="size-4 text-gold" aria-hidden="true" />
          1. Describe it
        </div>
        <span
          className={cn(
            "font-mono text-[11px] tabular-nums",
            overLimit ? "text-destructive" : "text-muted-foreground"
          )}
        >
          {charCount.toLocaleString("en-US")} / {MAX_DISPLAY_CHARS.toLocaleString("en-US")}
        </span>
      </div>

      <div className="space-y-2">
        <label htmlFor="calculator-intake-notes" className="sr-only">
          Workload description notes
        </label>
        <textarea
          id="calculator-intake-notes"
          rows={5}
          value={intakeText}
          onChange={(e) => onChangeText(e.target.value)}
          placeholder={EXAMPLE_INTAKE_TEXT}
          className="w-full resize-y rounded-xl border border-border bg-background px-3.5 py-3 text-sm leading-relaxed text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/40"
        />
      </div>

      <div className="flex flex-col gap-2">
        <button
          type="button"
          disabled={isExtracting || !intakeText.trim() || overLimit}
          onClick={onExtract}
          className={cn(
            buttonVariants({ size: "default" }),
            "h-10 w-full gap-2 rounded-full bg-primary font-semibold text-primary-foreground hover:bg-[#C4B5FD] disabled:opacity-50 cursor-pointer"
          )}
        >
          {isExtracting ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              Extracting your workloads...
            </>
          ) : (
            <>
              <Sparkles className="size-4" aria-hidden="true" />
              Extract workloads
            </>
          )}
        </button>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={isExtracting}
            onClick={onLoadExampleDescription}
            className="inline-flex h-8 flex-1 items-center justify-center rounded-full border border-border bg-background px-3 text-xs font-medium text-text-secondary transition-colors hover:text-foreground disabled:opacity-50 cursor-pointer"
          >
            Load example text
          </button>

          <button
            type="button"
            onClick={onSwitchToManual}
            className="inline-flex h-8 flex-1 items-center justify-center rounded-full border border-border bg-background px-3 text-xs font-medium text-text-secondary transition-colors hover:text-foreground cursor-pointer"
          >
            Manual editor
          </button>
        </div>
      </div>

      {extractionSuccessMessage && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-xl border border-success/40 bg-success/10 p-3 text-xs text-success"
        >
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{extractionSuccessMessage}</span>
        </div>
      )}

      {extractionError && (
        <div
          role="alert"
          className="space-y-2 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>{extractionError}</span>
          </div>
          <button
            type="button"
            disabled={isExtracting}
            onClick={onExtract}
            className="inline-flex items-center gap-1.5 rounded-md border border-destructive/40 bg-background/60 px-2.5 py-1 text-[11px] font-medium text-foreground hover:bg-background cursor-pointer"
          >
            <RefreshCw className="size-3" aria-hidden="true" />
            Retry extraction
          </button>
        </div>
      )}

      <p className="text-[11px] leading-relaxed text-muted-foreground">
        Privacy notice: descriptions are sent to an external AI provider (Groq)
        for structured parsing and are not stored on our servers. Do not submit
        API keys, credentials, or sensitive customer data.
      </p>
    </aside>
  );
}

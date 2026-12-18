"use client";

import { Sparkles } from "lucide-react";
import { EXAMPLE_INTAKE_TEXT } from "@/lib/calculator/presets";

interface IntakePanelProps {
  intakeText: string;
  onChangeText: (text: string) => void;
  onSwitchToManual: () => void;
  onLoadExample: () => void;
}

/**
 * Natural-language intake panel clearly marked as unavailable until Phase 4B,
 * with direct manual fallback and example-workload loader.
 */
export function IntakePanel({
  intakeText,
  onChangeText,
  onSwitchToManual,
  onLoadExample,
}: IntakePanelProps) {
  return (
    <aside className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-md shadow-black/25">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <Sparkles className="size-4 text-gold" aria-hidden="true" />
          1. Describe it (AI Intake)
        </div>
        <span className="rounded-full border border-gold/30 bg-gold/10 px-2.5 py-0.5 font-mono text-[10px] font-medium text-gold">
          Phase 4B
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

      <div className="rounded-xl border border-border/80 bg-background/60 p-3 text-xs leading-relaxed text-text-secondary">
        Automated AI extraction is scheduled for Phase 4B and is not active yet.
        Use the manual workload editor to configure exact parameters, or load
        the pre-built 2-workload example.
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onLoadExample}
          className="inline-flex h-9 items-center justify-center rounded-full border border-primary/40 bg-primary/10 px-4 text-xs font-medium text-foreground transition-colors hover:bg-primary/20 cursor-pointer"
        >
          Load example workload
        </button>

        <button
          type="button"
          onClick={onSwitchToManual}
          className="inline-flex h-9 items-center justify-center rounded-full border border-border bg-background px-4 text-xs font-medium text-text-secondary transition-colors hover:text-foreground cursor-pointer"
        >
          Focus manual editor
        </button>
      </div>
    </aside>
  );
}

"use client";

import { QUALITY_REQUIREMENT_OPTIONS } from "@/lib/calculator/presets";
import { cn } from "@/lib/utils";
import type { UserQualityRequirement } from "@/types";

interface QualitySelectorProps {
  name: string;
  value: UserQualityRequirement;
  onChange: (value: UserQualityRequirement) => void;
  label?: string;
}

/**
 * Compact radio-card selector for task quality requirements.
 */
export function QualitySelector({
  name,
  value,
  onChange,
  label = "Minimum acceptable quality",
}: QualitySelectorProps) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-xs font-medium text-foreground">{label}</legend>
      <div className="grid gap-2 sm:grid-cols-3">
        {QUALITY_REQUIREMENT_OPTIONS.map((opt) => {
          const selected = value === opt.value;
          return (
            <label
              key={opt.value}
              className={cn(
                "flex cursor-pointer flex-col gap-1 rounded-xl border p-3 text-left transition-colors focus-within:ring-2 focus-within:ring-ring",
                selected
                  ? "border-primary bg-primary/10 text-foreground"
                  : "border-border bg-background/60 text-text-secondary hover:border-primary/40 hover:text-foreground"
              )}
            >
              <input
                type="radio"
                name={name}
                value={opt.value}
                checked={selected}
                onChange={() => onChange(opt.value)}
                className="sr-only"
              />
              <span className="text-xs font-semibold text-foreground">
                {opt.label}
              </span>
              <span className="text-[11px] leading-snug text-muted-foreground">
                {opt.helper}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

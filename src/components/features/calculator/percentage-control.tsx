"use client";

import { useId } from "react";

interface PercentageControlProps {
  label: string;
  helper?: string;
  value: number;
  onChange: (value: number) => void;
  error?: string;
}

/**
 * Accessible 0–100 percentage slider paired with a synchronized numeric input.
 */
export function PercentageControl({
  label,
  helper,
  value,
  onChange,
  error,
}: PercentageControlProps) {
  const id = useId();
  const safeVal = Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : 0;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={`${id}-num`} className="text-xs font-medium text-foreground">
          {label}
        </label>
        <div className="flex items-center gap-1">
          <input
            id={`${id}-num`}
            type="number"
            min={0}
            max={100}
            step={1}
            value={safeVal}
            onChange={(e) => {
              const parsed = Number(e.target.value);
              if (Number.isNaN(parsed)) {
                onChange(0);
              } else {
                onChange(Math.min(100, Math.max(0, parsed)));
              }
            }}
            aria-label={`${label} percentage`}
            className="h-8 w-16 rounded-md border border-border bg-background px-2 text-right font-mono text-xs text-foreground tabular-nums focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/40"
          />
          <span className="text-xs text-text-secondary">%</span>
        </div>
      </div>

      <input
        id={`${id}-range`}
        type="range"
        min={0}
        max={100}
        step={1}
        value={safeVal}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-label={`${label} slider`}
        className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-surface-elevated accent-primary"
      />

      {helper && <p className="text-[11px] text-muted-foreground">{helper}</p>}
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, SlidersHorizontal } from "lucide-react";
import { getAllProviders } from "@/lib/models";
import type {
  CostEngineWorkloadInput,
  ProviderId,
  UserQualityRequirement,
} from "@/types";
import { QUALITY_REQUIREMENT_OPTIONS } from "@/lib/calculator/presets";

interface AdvancedSettingsProps {
  workload: CostEngineWorkloadInput;
  onChange: (patch: Partial<CostEngineWorkloadInput>) => void;
}

/**
 * Expandable panel for Phase 3.1 advanced cache, existing-usage, off-peak,
 * capability, and routing assumptions.
 */
export function AdvancedSettings({ workload, onChange }: AdvancedSettingsProps) {
  const [open, setOpen] = useState(false);
  const providers = getAllProviders();

  const toggleProvider = (providerId: ProviderId) => {
    const current = workload.allowedProviders ?? [];
    if (current.includes(providerId)) {
      const next = current.filter((p) => p !== providerId);
      onChange({ allowedProviders: next.length > 0 ? next : undefined });
    } else {
      onChange({ allowedProviders: [...current, providerId] });
    }
  };

  return (
    <div className="rounded-xl border border-border/80 bg-background/40">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="flex w-full items-center justify-between px-4 py-3 text-left text-xs font-medium text-text-secondary transition-colors hover:text-foreground cursor-pointer"
      >
        <span className="flex items-center gap-2">
          <SlidersHorizontal className="size-3.5 text-primary" aria-hidden="true" />
          Advanced caching, existing usage &amp; capability constraints
        </span>
        {open ? (
          <ChevronUp className="size-4" aria-hidden="true" />
        ) : (
          <ChevronDown className="size-4" aria-hidden="true" />
        )}
      </button>

      {open && (
        <div className="space-y-5 border-t border-border/80 p-4">
          <div className="space-y-2">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-gold">
              Existing optimizations already in place (%)
            </h4>
            <p className="text-[11px] text-muted-foreground">
              Prevents double-counting savings you already capture today.
            </p>
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="space-y-1 text-xs">
                <span className="text-text-secondary">Existing cache usage %</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={workload.existingCacheUsagePercent ?? 0}
                  onChange={(e) =>
                    onChange({
                      existingCacheUsagePercent: Math.max(
                        0,
                        Math.min(100, Number(e.target.value) || 0)
                      ),
                    })
                  }
                  className="h-9 w-full rounded-lg border border-border bg-background px-3 font-mono text-xs text-foreground"
                />
              </label>

              <label className="space-y-1 text-xs">
                <span className="text-text-secondary">Existing batch usage %</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={workload.existingBatchUsagePercent ?? 0}
                  onChange={(e) =>
                    onChange({
                      existingBatchUsagePercent: Math.max(
                        0,
                        Math.min(100, Number(e.target.value) || 0)
                      ),
                    })
                  }
                  className="h-9 w-full rounded-lg border border-border bg-background px-3 font-mono text-xs text-foreground"
                />
              </label>

              <label className="space-y-1 text-xs">
                <span className="text-text-secondary">Existing off-peak %</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={workload.existingOffPeakUsagePercent ?? 0}
                  onChange={(e) =>
                    onChange({
                      existingOffPeakUsagePercent: Math.max(
                        0,
                        Math.min(100, Number(e.target.value) || 0)
                      ),
                    })
                  }
                  className="h-9 w-full rounded-lg border border-border bg-background px-3 font-mono text-xs text-foreground"
                />
              </label>
            </div>
          </div>

          <div className="space-y-2 border-t border-border/60 pt-4">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-primary">
              Prompt caching assumptions
            </h4>
            <p className="text-[11px] text-muted-foreground">
              Leave blank if unknown to receive a conditional estimate rather than
              fabricated savings.
            </p>
            <div className="grid gap-3 sm:grid-cols-4">
              <label className="space-y-1 text-xs">
                <span className="text-text-secondary">Expected hit rate %</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  placeholder="e.g. 85"
                  value={workload.cacheHitRatePercent ?? ""}
                  onChange={(e) =>
                    onChange({
                      cacheHitRatePercent:
                        e.target.value === ""
                          ? undefined
                          : Number(e.target.value),
                    })
                  }
                  className="h-9 w-full rounded-lg border border-border bg-background px-3 font-mono text-xs text-foreground"
                />
              </label>

              <label className="space-y-1 text-xs">
                <span className="text-text-secondary">Cache write rate %</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  placeholder="e.g. 15"
                  value={workload.cacheWriteRatePercent ?? ""}
                  onChange={(e) =>
                    onChange({
                      cacheWriteRatePercent:
                        e.target.value === ""
                          ? undefined
                          : Number(e.target.value),
                    })
                  }
                  className="h-9 w-full rounded-lg border border-border bg-background px-3 font-mono text-xs text-foreground"
                />
              </label>

              <label className="space-y-1 text-xs">
                <span className="text-text-secondary">Cache storage hrs/mo</span>
                <input
                  type="number"
                  min={0}
                  placeholder="e.g. 720"
                  value={workload.cacheStorageHoursPerMonth ?? ""}
                  onChange={(e) =>
                    onChange({
                      cacheStorageHoursPerMonth:
                        e.target.value === ""
                          ? undefined
                          : Number(e.target.value),
                    })
                  }
                  className="h-9 w-full rounded-lg border border-border bg-background px-3 font-mono text-xs text-foreground"
                />
              </label>

              <label className="space-y-1 text-xs">
                <span className="text-text-secondary">Cache instances</span>
                <select
                  value={workload.cacheInstanceMode ?? "shared"}
                  onChange={(e) =>
                    onChange({
                      cacheInstanceMode: e.target.value as "shared" | "separate",
                    })
                  }
                  className="h-9 w-full rounded-lg border border-border bg-background px-2 text-xs text-foreground"
                >
                  <option value="shared">Shared across segments</option>
                  <option value="separate">Separate per segment</option>
                </select>
              </label>
            </div>
          </div>

          <div className="grid gap-4 border-t border-border/60 pt-4 sm:grid-cols-2">
            <label className="space-y-1 text-xs">
              <span className="text-text-secondary">
                Off-peak eligible requests % (e.g. DeepSeek UTC windows)
              </span>
              <input
                type="number"
                min={0}
                max={100}
                value={workload.offPeakEligibleRequestPercent ?? 0}
                onChange={(e) =>
                  onChange({
                    offPeakEligibleRequestPercent: Math.max(
                      0,
                      Math.min(100, Number(e.target.value) || 0)
                    ),
                  })
                }
                className="h-9 w-full rounded-lg border border-border bg-background px-3 font-mono text-xs text-foreground"
              />
            </label>

            <label className="space-y-1 text-xs">
              <span className="text-text-secondary">
                Routed easy-request quality tier
              </span>
              <select
                value={
                  workload.easyRequestQualityRequirement ?? "cheapest_that_works"
                }
                onChange={(e) =>
                  onChange({
                    easyRequestQualityRequirement: e.target
                      .value as UserQualityRequirement,
                  })
                }
                className="h-9 w-full rounded-lg border border-border bg-background px-3 text-xs text-foreground"
              >
                {QUALITY_REQUIREMENT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="flex flex-wrap gap-5 border-t border-border/60 pt-4 text-xs">
            <label className="flex cursor-pointer items-center gap-2 text-text-secondary">
              <input
                type="checkbox"
                checked={workload.latencySensitive ?? false}
                onChange={(e) =>
                  onChange({ latencySensitive: e.target.checked })
                }
                className="size-4 rounded border-border accent-primary"
              />
              Latency sensitive (excludes async batching)
            </label>

            <label className="flex cursor-pointer items-center gap-2 text-text-secondary">
              <input
                type="checkbox"
                checked={workload.requireToolCalling ?? false}
                onChange={(e) =>
                  onChange({ requireToolCalling: e.target.checked })
                }
                className="size-4 rounded border-border accent-primary"
              />
              Require tool calling
            </label>

            <label className="flex cursor-pointer items-center gap-2 text-text-secondary">
              <input
                type="checkbox"
                checked={workload.requireStructuredOutputs ?? false}
                onChange={(e) =>
                  onChange({ requireStructuredOutputs: e.target.checked })
                }
                className="size-4 rounded border-border accent-primary"
              />
              Require structured outputs
            </label>
          </div>

          <div className="space-y-2 border-t border-border/60 pt-4">
            <span className="text-xs font-medium text-text-secondary">
              Restrict alternative providers (leave all unchecked to allow all 6)
            </span>
            <div className="flex flex-wrap gap-2">
              {providers.map((p) => {
                const checked =
                  workload.allowedProviders?.includes(p.id) ?? false;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => toggleProvider(p.id)}
                    className={`rounded-full border px-3 py-1 text-xs transition-colors cursor-pointer ${
                      checked
                        ? "border-primary bg-primary/15 text-foreground"
                        : "border-border bg-background text-text-secondary hover:text-foreground"
                    }`}
                  >
                    {p.displayName}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

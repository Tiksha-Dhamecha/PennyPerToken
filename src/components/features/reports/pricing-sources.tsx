"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronUp, ExternalLink, FileText } from "lucide-react";
import { SERVICE_TIER_LABELS } from "@/lib/reports/presentation";
import { selectPricingSnapshotsForWorkload } from "@/lib/reports/selectors";
import type { WorkloadOptimizationReport } from "@/types";

interface PricingSourcesProps {
  workloadReport: WorkloadOptimizationReport;
}

function formatRate(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return "N/A";
  return `$${value.toFixed(value < 0.1 ? 4 : 2)}`;
}

export function PricingSources({ workloadReport }: PricingSourcesProps) {
  const [expanded, setExpanded] = useState(false);
  const snapshots = selectPricingSnapshotsForWorkload(workloadReport);

  if (snapshots.length === 0) {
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
          <FileText className="size-3.5 text-primary" aria-hidden="true" />
          Pricing and sources
          <span className="rounded-full border border-border bg-card px-2 py-0.5 font-mono text-[10px] text-text-secondary">
            {snapshots.length}
          </span>
        </span>
        {expanded ? (
          <ChevronUp className="size-4 text-text-secondary" aria-hidden="true" />
        ) : (
          <ChevronDown className="size-4 text-text-secondary" aria-hidden="true" />
        )}
      </button>

      {expanded && (
        <div className="space-y-3 border-t border-border/80 p-4 text-xs">
          {snapshots.map((snap) => (
            <div
              key={snap.key}
              className="space-y-2 rounded-xl border border-border/70 bg-card/60 p-3.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-semibold text-foreground">
                    {snap.providerLabel} &middot; {snap.modelId}
                  </p>
                  <p className="font-mono text-[10px] text-text-secondary">
                    Snapshot {snap.reportDate} &middot; Version{" "}
                    {snap.pricingVersionId} &middot;{" "}
                    {SERVICE_TIER_LABELS[snap.serviceTier] ?? snap.serviceTier}
                  </p>
                </div>
                {snap.effectiveFrom && (
                  <p className="font-mono text-[10px] text-muted-foreground">
                    Effective {snap.effectiveFrom}
                    {snap.effectiveUntil ? ` to ${snap.effectiveUntil}` : "+"}
                  </p>
                )}
              </div>

              <p className="font-mono text-[11px] text-text-secondary tabular-nums">
                Input: {formatRate(snap.inputRatePerMillion)}/1M &middot; Output:{" "}
                {formatRate(snap.outputRatePerMillion)}/1M
                {snap.cacheReadRatePerMillion !== null
                  ? ` · Cache read: ${formatRate(snap.cacheReadRatePerMillion)}/1M`
                  : ""}
                {snap.cacheWriteRatePerMillion !== null
                  ? ` · Cache write: ${formatRate(snap.cacheWriteRatePerMillion)}/1M`
                  : ""}
                {snap.storageRatePerMillionPerHour !== null
                  ? ` · Storage: ${formatRate(snap.storageRatePerMillionPerHour)}/1M·hr`
                  : ""}
              </p>

              {snap.sourceUrls.length > 0 && (
                <div className="flex flex-wrap gap-3">
                  {snap.sourceUrls.map((url) => (
                    <a
                      key={url}
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] text-primary hover:underline"
                    >
                      {url.replace(/^https?:\/\//, "").split("/")[0]}
                      <ExternalLink className="size-3" aria-hidden="true" />
                    </a>
                  ))}
                </div>
              )}
            </div>
          ))}

          <p className="text-[11px] text-muted-foreground">
            Reports remain pinned to their original pricing snapshot date.{" "}
            <Link href="/methodology" className="text-primary hover:underline">
              Read full pricing methodology
            </Link>
            .
          </p>
        </div>
      )}
    </div>
  );
}

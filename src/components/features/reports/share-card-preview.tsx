"use client";

import { useMemo, useState } from "react";
import { ImageDown } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { getReportExportFilename } from "@/lib/reports/export-json";
import {
  buildShareCardData,
  downloadShareCardPng,
  renderShareCardSvg,
} from "@/lib/reports/share-card";
import { cn } from "@/lib/utils";
import type { MultiWorkloadCostReport } from "@/types";

interface ShareCardPreviewProps {
  report: MultiWorkloadCostReport;
}

export function ShareCardPreview({ report }: ShareCardPreviewProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const data = useMemo(() => buildShareCardData(report), [report]);
  const svgMarkup = useMemo(() => renderShareCardSvg(data), [data]);

  const handleDownload = async () => {
    setError(null);
    setBusy(true);
    try {
      await downloadShareCardPng(data, getReportExportFilename(report, "png"));
    } catch {
      setError("Unable to export PNG share card in this browser.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section
      aria-label="Social sharing card preview"
      className="space-y-4 rounded-2xl border border-border bg-card p-6 shadow-md shadow-black/25 print:hidden"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-foreground">
            Shareable savings card (1200 &times; 630)
          </h2>
          <p className="mt-0.5 text-xs text-text-secondary">
            Aggregate estimated savings only &mdash; private workload names and
            model identifiers are intentionally excluded.
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownload}
          disabled={busy}
          className={cn(
            buttonVariants({ size: "sm" }),
            "h-9 cursor-pointer gap-1.5 rounded-full bg-primary px-4 font-medium text-primary-foreground hover:bg-[#C4B5FD] disabled:opacity-60"
          )}
        >
          <ImageDown className="size-3.5" aria-hidden="true" />
          {busy ? "Rendering PNG..." : "Download PNG"}
        </button>
      </div>

      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}

      <div className="overflow-hidden rounded-xl border border-border/80 bg-background">
        <div
          className="aspect-[1200/630] w-full [&>svg]:block [&>svg]:h-full [&>svg]:w-full"
          // Safe: SVG markup is generated deterministically with XML-escaped fields.
          dangerouslySetInnerHTML={{ __html: svgMarkup }}
        />
      </div>
    </section>
  );
}

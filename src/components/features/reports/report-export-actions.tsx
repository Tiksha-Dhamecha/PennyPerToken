"use client";

import { useState } from "react";
import { Check, Copy, Download, FileSpreadsheet, ImageDown } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { buildReportCsvExport } from "@/lib/reports/export-csv";
import {
  buildReportJsonExport,
  getReportExportFilename,
} from "@/lib/reports/export-json";
import { buildShareSummaryText } from "@/lib/reports/selectors";
import {
  buildShareCardData,
  downloadShareCardPng,
} from "@/lib/reports/share-card";
import { cn } from "@/lib/utils";
import type { MultiWorkloadCostReport } from "@/types";

interface ReportExportActionsProps {
  report: MultiWorkloadCostReport;
}

function triggerTextDownload(
  content: string,
  mimeType: string,
  filename: string
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function ReportExportActions({ report }: ReportExportActionsProps) {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);
  const [pngBusy, setPngBusy] = useState(false);
  const [pngError, setPngError] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const handleDownloadJson = () => {
    setExportError(null);
    try {
      const json = buildReportJsonExport(report);
      triggerTextDownload(
        json,
        "application/json;charset=utf-8",
        getReportExportFilename(report, "json")
      );
    } catch {
      setExportError("Unable to export JSON report.");
    }
  };

  const handleDownloadCsv = () => {
    setExportError(null);
    try {
      const csv = buildReportCsvExport(report);
      triggerTextDownload(
        csv,
        "text/csv;charset=utf-8",
        getReportExportFilename(report, "csv")
      );
    } catch {
      setExportError("Unable to export CSV report.");
    }
  };

  const handleCopySummary = async () => {
    setCopyError(null);
    try {
      const summary = buildShareSummaryText(report);
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopyError("Clipboard access denied.");
    }
  };

  const handleDownloadShareCard = async () => {
    setPngError(null);
    setPngBusy(true);
    try {
      const data = buildShareCardData(report);
      await downloadShareCardPng(data, getReportExportFilename(report, "png"));
    } catch {
      setPngError("Unable to generate share card PNG.");
    } finally {
      setPngBusy(false);
    }
  };

  return (
    <div className="space-y-2 print:hidden">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleDownloadJson}
          className={cn(
            buttonVariants({ variant: "outline", size: "sm" }),
            "h-8 cursor-pointer gap-1.5 rounded-full border-border bg-background px-3 text-xs text-foreground hover:bg-surface-elevated"
          )}
        >
          <Download className="size-3.5 text-primary" aria-hidden="true" />
          Download JSON
        </button>

        <button
          type="button"
          onClick={handleDownloadCsv}
          className={cn(
            buttonVariants({ variant: "outline", size: "sm" }),
            "h-8 cursor-pointer gap-1.5 rounded-full border-border bg-background px-3 text-xs text-foreground hover:bg-surface-elevated"
          )}
        >
          <FileSpreadsheet className="size-3.5 text-primary" aria-hidden="true" />
          Download CSV
        </button>

        <button
          type="button"
          onClick={handleCopySummary}
          className={cn(
            buttonVariants({ variant: "outline", size: "sm" }),
            "h-8 cursor-pointer gap-1.5 rounded-full border-border bg-background px-3 text-xs text-foreground hover:bg-surface-elevated"
          )}
        >
          {copied ? (
            <Check className="size-3.5 text-success" aria-hidden="true" />
          ) : (
            <Copy className="size-3.5 text-primary" aria-hidden="true" />
          )}
          {copied ? "Summary copied" : "Copy summary"}
        </button>

        <button
          type="button"
          onClick={handleDownloadShareCard}
          disabled={pngBusy}
          className={cn(
            buttonVariants({ variant: "outline", size: "sm" }),
            "h-8 cursor-pointer gap-1.5 rounded-full border-gold/40 bg-gold/10 px-3 text-xs text-gold hover:bg-gold/15 disabled:opacity-60"
          )}
        >
          <ImageDown className="size-3.5" aria-hidden="true" />
          {pngBusy ? "Rendering PNG..." : "Download share card"}
        </button>
      </div>

      {(copyError || pngError || exportError) && (
        <p role="alert" className="text-xs text-destructive">
          {copyError || pngError || exportError}
        </p>
      )}
    </div>
  );
}

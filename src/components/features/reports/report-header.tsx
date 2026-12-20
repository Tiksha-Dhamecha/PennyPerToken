"use client";

import Link from "next/link";
import { ArrowLeft, Pencil } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { MultiWorkloadCostReport } from "@/types";
import { ReportExportActions } from "./report-export-actions";

interface ReportHeaderProps {
  report: MultiWorkloadCostReport;
  onEditWorkloads: () => void;
  onNewCalculation: () => void;
}

export function ReportHeader({
  report,
  onEditWorkloads,
  onNewCalculation,
}: ReportHeaderProps) {
  const count = report.workloadReports.length;
  const generatedLabel = report.generatedAt
    ? report.generatedAt.slice(0, 10)
    : null;

  return (
    <header className="space-y-4 border-b border-border/80 pb-6">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div className="space-y-1.5">
          <p className="font-mono text-xs uppercase tracking-wider text-primary">
            Cost Optimization Report &middot; Pricing Snapshot{" "}
            {report.reportPricingDate}
          </p>
          <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            Cost Optimization Summary
          </h1>
          <p className="text-xs text-text-secondary">
            {count} {count === 1 ? "workload" : "workloads"} analyzed
            {generatedLabel ? ` · Generated ${generatedLabel}` : ""} &middot;
            Active state held in browser session; shareable links use a sanitized snapshot.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 print:hidden">
          <button
            type="button"
            onClick={onEditWorkloads}
            className={cn(
              buttonVariants({ variant: "outline", size: "sm" }),
              "h-9 gap-1.5 rounded-full border-border bg-card px-4 text-foreground hover:bg-surface-elevated cursor-pointer"
            )}
          >
            <Pencil className="size-3.5 text-primary" aria-hidden="true" />
            Edit workload
          </button>

          <Link
            href="/calculator"
            onClick={onNewCalculation}
            className={cn(
              buttonVariants({ size: "sm" }),
              "h-9 gap-1.5 rounded-full bg-primary px-4 font-medium text-primary-foreground hover:bg-[#C4B5FD]"
            )}
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            New calculation
          </Link>
        </div>
      </div>

      <ReportExportActions report={report} />
    </header>
  );
}

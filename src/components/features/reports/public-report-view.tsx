"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, Link2 } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { PageContainer } from "@/components/ui/page-container";
import {
  clearCalculatorDraft,
  clearLatestReport,
  markFreshCalculatorRequested,
} from "@/lib/calculator/storage";
import { selectCommitmentSimulation } from "@/lib/reports/selectors";
import { cn } from "@/lib/utils";
import type { CostEngineWorkloadInput, MultiWorkloadCostReport } from "@/types";
import { CommitmentSimulation } from "./commitment-simulation";
import { CostComparison } from "./cost-comparison";
import { CostSummary } from "./cost-summary";
import { LeadCaptureCard } from "./lead-capture-card";
import { ReportExportActions } from "./report-export-actions";
import { SavingsWaterfall } from "./savings-waterfall";
import { ShareCardPreview } from "./share-card-preview";
import { WorkloadResultCard } from "./workload-result-card";

interface PublicReportViewProps {
  reportId: string;
  publicUrl: string;
  report: MultiWorkloadCostReport;
  workloads: CostEngineWorkloadInput[];
}

/**
 * Public, immutable report snapshot rendered strictly from persisted JSONB data.
 * Never exposes email addresses, company names, private roles, or raw prompts.
 */
export function PublicReportView({
  reportId,
  publicUrl,
  report,
  workloads,
}: PublicReportViewProps) {
  const [copiedLink, setCopiedLink] = useState(false);
  const workloadInputById = new Map(workloads.map((w) => [w.id, w]));
  const commitmentSimulation = selectCommitmentSimulation(report);
  const count = report.workloadReports.length;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      // Clipboard unavailable in restricted browser context
    }
  };

  return (
    <PageContainer className="space-y-8 py-10 sm:py-14">
      <header className="space-y-4 border-b border-border/80 pb-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div className="space-y-1.5">
            <p className="font-mono text-xs uppercase tracking-wider text-primary">
              Public Report Snapshot &middot; Pricing {report.reportPricingDate}
            </p>
            <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
              Cost Optimization Summary
            </h1>
            <p className="text-xs text-text-secondary">
              {count} {count === 1 ? "workload" : "workloads"} &middot; Immutable
              historical snapshot pinned to {report.reportPricingDate} pricing.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 print:hidden">
            <button
              type="button"
              onClick={handleCopyLink}
              className={cn(
                buttonVariants({ variant: "outline", size: "sm" }),
                "h-9 cursor-pointer gap-1.5 rounded-full border-border bg-card px-4 text-foreground hover:bg-surface-elevated"
              )}
            >
              {copiedLink ? (
                <Check className="size-3.5 text-success" aria-hidden="true" />
              ) : (
                <Link2 className="size-3.5 text-primary" aria-hidden="true" />
              )}
              {copiedLink ? "Link copied" : "Copy report link"}
            </button>

            <Link
              href="/calculator"
              onClick={() => {
                clearCalculatorDraft();
                clearLatestReport();
                markFreshCalculatorRequested();
              }}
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

      <CostSummary report={report} />
      <SavingsWaterfall report={report} />
      <CostComparison report={report} />

      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-foreground">
          Per-workload recommendations
        </h2>
        <div className="space-y-6">
          {report.workloadReports.map((wReport) => (
            <WorkloadResultCard
              key={wReport.workloadId}
              report={wReport}
              workloadInput={workloadInputById.get(wReport.workloadId)}
            />
          ))}
        </div>
      </section>

      <LeadCaptureCard
        key={reportId}
        reportId={reportId}
        reportUrl={publicUrl}
        monthlySavingsUsd={report.totals.totalMonthlySavingsUsd}
        persistenceStatus="saved"
      />

      <CommitmentSimulation simulation={commitmentSimulation} />
      <ShareCardPreview report={report} />
    </PageContainer>
  );
}

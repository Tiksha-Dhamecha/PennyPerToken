"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Calculator, Pencil } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { PageContainer } from "@/components/ui/page-container";
import {
  clearCalculatorDraft,
  loadLatestReport,
  saveCalculatorDraft,
  type StoredReportSession,
} from "@/lib/calculator/storage";
import { cn } from "@/lib/utils";
import { CostComparison } from "./cost-comparison";
import { CostSummary } from "./cost-summary";
import { WorkloadResultCard } from "./workload-result-card";

const subscribeNoop = () => () => {};
let cachedRawSession: string | null = null;
let cachedParsedSession: StoredReportSession | null = null;

function getClientSnapshot(): StoredReportSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem("pennypertoken:latest-report:v1");
    if (raw === cachedRawSession) {
      return cachedParsedSession;
    }
    cachedRawSession = raw;
    cachedParsedSession = loadLatestReport();
    return cachedParsedSession;
  } catch {
    return null;
  }
}

function getServerSnapshot(): StoredReportSession | null {
  return null;
}

/**
 * Interactive Phase 4A results preview shell backed by sessionStorage.
 * Public shareable report URLs and DB persistence arrive in Phase 5.
 */
export function ResultsShell() {
  const router = useRouter();
  const isClient = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false
  );
  const session = useSyncExternalStore(
    subscribeNoop,
    getClientSnapshot,
    getServerSnapshot
  );

  const handleEditWorkloads = () => {
    if (session?.workloads) {
      saveCalculatorDraft(session.workloads, "");
    }
    router.push("/calculator");
  };

  if (!isClient) {
    return (
      <PageContainer className="py-14">
        <div className="space-y-4">
          <div className="h-8 w-64 animate-pulse rounded-lg bg-surface-elevated" />
          <div className="grid gap-4 md:grid-cols-3">
            <div className="h-32 animate-pulse rounded-2xl bg-card" />
            <div className="h-32 animate-pulse rounded-2xl bg-card" />
            <div className="h-32 animate-pulse rounded-2xl bg-card" />
          </div>
        </div>
      </PageContainer>
    );
  }

  if (!session) {
    return (
      <PageContainer className="flex min-h-[55vh] flex-col items-center justify-center py-16 text-center">
        <p className="font-mono text-xs uppercase tracking-wider text-primary">
          Temporary Session Preview
        </p>
        <h1 className="mt-2 text-2xl font-semibold text-foreground sm:text-3xl">
          No analysis report in this browser session
        </h1>
        <p className="mt-3 max-w-md text-sm leading-relaxed text-text-secondary">
          Configure one or more workloads in the calculator and run an analysis
          to inspect deterministic savings here.
        </p>
        <Link
          href="/calculator"
          className={cn(
            buttonVariants({ size: "lg" }),
            "mt-7 gap-2 rounded-full bg-primary px-6 font-semibold text-primary-foreground hover:bg-[#C4B5FD]"
          )}
        >
          <Calculator className="size-4" aria-hidden="true" />
          Go to calculator
        </Link>
      </PageContainer>
    );
  }

  const { report } = session;

  return (
    <PageContainer className="space-y-8 py-10 sm:py-14">
      <div className="flex flex-col justify-between gap-4 border-b border-border/80 pb-6 sm:flex-row sm:items-end">
        <div className="space-y-1.5">
          <p className="font-mono text-xs uppercase tracking-wider text-primary">
            Deterministic Optimization Results &middot; Pricing{" "}
            {report.reportPricingDate}
          </p>
          <h1 className="text-3xl font-semibold tracking-tight text-foreground">
            Cost Optimization Summary
          </h1>
          <p className="text-xs text-text-secondary">
            Stored temporarily in your browser session (persistent shareable
            reports arrive in Phase 5).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleEditWorkloads}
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
            onClick={() => {
              clearCalculatorDraft();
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

      {report.completenessStatus !== "complete" && (
        <div
          role="alert"
          className="rounded-2xl border border-gold/40 bg-gold/10 p-4 text-xs text-gold"
        >
          <p className="font-semibold">
            Report status: {report.completenessStatus.toUpperCase()}
          </p>
          <p className="mt-1 text-text-secondary">
            One or more workloads have missing pricing or cache assumptions, so
            aggregate totals are withheld rather than fabricated.
          </p>
        </div>
      )}

      <CostSummary
        totals={report.totals}
        completenessStatus={report.completenessStatus}
      />

      <CostComparison report={report} />

      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-foreground">
          Per-workload recommendations
        </h2>
        <div className="grid gap-6 lg:grid-cols-2">
          {report.workloadReports.map((wReport) => (
            <WorkloadResultCard key={wReport.workloadId} report={wReport} />
          ))}
        </div>
      </section>
    </PageContainer>
  );
}

"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, Calculator } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { PageContainer } from "@/components/ui/page-container";
import {
  clearCalculatorDraft,
  clearLatestReport,
  loadLatestReport,
  saveCalculatorDraft,
  type StoredReportSession,
} from "@/lib/calculator/storage";
import { selectCommitmentSimulation } from "@/lib/reports/selectors";
import { cn } from "@/lib/utils";
import { CommitmentSimulation } from "./commitment-simulation";
import { CostComparison } from "./cost-comparison";
import { CostSummary } from "./cost-summary";
import { ReportHeader } from "./report-header";
import { SavingsWaterfall } from "./savings-waterfall";
import { ShareCardPreview } from "./share-card-preview";
import { WorkloadResultCard } from "./workload-result-card";

const REPORT_STORAGE_KEY = "pennypertoken:latest-report:v1";

interface SessionReadResult {
  status: "empty" | "corrupted" | "ready";
  session: StoredReportSession | null;
}

const subscribeNoop = () => () => {};
let cachedRawSession: string | null = null;
let cachedResult: SessionReadResult = { status: "empty", session: null };

function getClientSnapshot(): SessionReadResult {
  if (typeof window === "undefined") {
    return { status: "empty", session: null };
  }
  try {
    const raw = window.sessionStorage.getItem(REPORT_STORAGE_KEY);
    if (raw === cachedRawSession) {
      return cachedResult;
    }
    cachedRawSession = raw;
    if (raw === null) {
      cachedResult = { status: "empty", session: null };
      return cachedResult;
    }
    const parsed = loadLatestReport();
    if (!parsed) {
      cachedResult = { status: "corrupted", session: null };
      return cachedResult;
    }
    cachedResult = { status: "ready", session: parsed };
    return cachedResult;
  } catch {
    return { status: "empty", session: null };
  }
}

const SERVER_SNAPSHOT: SessionReadResult = { status: "empty", session: null };

function getServerSnapshot(): SessionReadResult {
  return SERVER_SNAPSHOT;
}

/**
 * Interactive Phase 4C financial reporting dashboard backed by sessionStorage.
 * Persistent shareable report URLs and DB storage are out of scope for this phase.
 */
export function ResultsShell() {
  const router = useRouter();
  const isClient = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false
  );
  const readResult = useSyncExternalStore(
    subscribeNoop,
    getClientSnapshot,
    getServerSnapshot
  );

  const handleEditWorkloads = () => {
    if (readResult.session?.workloads) {
      saveCalculatorDraft(readResult.session.workloads, "");
    }
    router.push("/calculator");
  };

  const handleNewCalculation = () => {
    clearCalculatorDraft();
  };

  if (!isClient) {
    return (
      <PageContainer className="py-14">
        <div className="space-y-4">
          <div className="h-8 w-64 animate-pulse rounded-lg bg-surface-elevated" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="h-32 animate-pulse rounded-2xl bg-card" />
            <div className="h-32 animate-pulse rounded-2xl bg-card" />
            <div className="h-32 animate-pulse rounded-2xl bg-card" />
            <div className="h-32 animate-pulse rounded-2xl bg-card" />
          </div>
        </div>
      </PageContainer>
    );
  }

  if (readResult.status === "corrupted") {
    return (
      <PageContainer className="flex min-h-[55vh] flex-col items-center justify-center py-16 text-center">
        <AlertTriangle className="size-8 text-gold" aria-hidden="true" />
        <h1 className="mt-3 text-2xl font-semibold text-foreground sm:text-3xl">
          Stored report could not be read
        </h1>
        <p className="mt-3 max-w-md text-sm leading-relaxed text-text-secondary">
          The report data saved in this browser session appears malformed or from
          an unsupported format. Clear it and run a fresh analysis in the
          calculator.
        </p>
        <Link
          href="/calculator"
          onClick={() => {
            clearLatestReport();
          }}
          className={cn(
            buttonVariants({ size: "lg" }),
            "mt-7 gap-2 rounded-full bg-primary px-6 font-semibold text-primary-foreground hover:bg-[#C4B5FD]"
          )}
        >
          <Calculator className="size-4" aria-hidden="true" />
          Return to calculator
        </Link>
      </PageContainer>
    );
  }

  if (readResult.status === "empty" || !readResult.session) {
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

  const { report, workloads } = readResult.session;
  const workloadInputById = new Map(workloads.map((w) => [w.id, w]));
  const commitmentSimulation = selectCommitmentSimulation(report);

  return (
    <PageContainer className="space-y-8 py-10 sm:py-14">
      <ReportHeader
        report={report}
        onEditWorkloads={handleEditWorkloads}
        onNewCalculation={handleNewCalculation}
      />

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
          {report.incompleteOrUnavailableWorkloads.length > 0 && (
            <ul className="mt-2 list-disc space-y-1 pl-4 text-text-secondary">
              {report.incompleteOrUnavailableWorkloads.map((item) => (
                <li key={item.workloadId}>
                  <span className="font-mono text-foreground">
                    {item.workloadId}
                  </span>
                  : {item.reasons.join(" ")}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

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

      <CommitmentSimulation simulation={commitmentSimulation} />

      <ShareCardPreview report={report} />
    </PageContainer>
  );
}

"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, Calculator, Check, CloudUpload, Link2 } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { PageContainer } from "@/components/ui/page-container";
import {
  clearCalculatorDraft,
  clearLatestReport,
  loadLatestReport,
  markFreshCalculatorRequested,
  saveCalculatorDraft,
  type StoredReportSession,
} from "@/lib/calculator/storage";
import { computeCalculationIdentity } from "@/lib/reports/calculation-identity";
import { selectCommitmentSimulation } from "@/lib/reports/selectors";
import { cn } from "@/lib/utils";
import { CommitmentSimulation } from "./commitment-simulation";
import { CostComparison } from "./cost-comparison";
import { CostSummary } from "./cost-summary";
import { LeadCaptureCard } from "./lead-capture-card";
import { ReportHeader } from "./report-header";
import { SavingsWaterfall } from "./savings-waterfall";
import { ShareCardPreview } from "./share-card-preview";
import { WorkloadResultCard } from "./workload-result-card";

const REPORT_STORAGE_KEY = "pennypertoken:latest-report:v1";
const PERSIST_TIMEOUT_MS = 15_000;

interface SessionReadResult {
  status: "empty" | "corrupted" | "ready";
  session: StoredReportSession | null;
}

interface PersistenceRecord {
  identity: string;
  status: "saving" | "saved" | "failed";
  reportId: string | null;
  publicUrl: string | null;
  error: string | null;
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
 * Interactive Phase 5 financial reporting dashboard backed immediately by
 * sessionStorage, with identity-scoped PostgreSQL persistence that is safe
 * under React Strict Mode double-effects, rapid calculation switches, and
 * bounded 15-second timeouts.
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

  const currentIdentity = useMemo(() => {
    if (readResult.status !== "ready" || !readResult.session) {
      return null;
    }
    return computeCalculationIdentity(
      readResult.session.workloads,
      readResult.session.report.reportPricingDate
    );
  }, [readResult]);

  const isMountedRef = useRef(false);
  const activeIdentityRef = useRef<string | null>(null);
  const activeRequestSeqRef = useRef(0);
  const persistedIdentityRef = useRef<string | null>(null);

  const [persistenceRecord, setPersistenceRecord] =
    useState<PersistenceRecord | null>(null);
  const [copiedForIdentity, setCopiedForIdentity] = useState<string | null>(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Derive active persistence state synchronously by identity so a previous
  // calculation's reportId/publicUrl/error can never flash or leak across navigations.
  const activePersistence =
    currentIdentity && persistenceRecord?.identity === currentIdentity
      ? persistenceRecord
      : {
          identity: currentIdentity ?? "",
          status: currentIdentity ? ("saving" as const) : ("idle" as const),
          reportId: null,
          publicUrl: null,
          error: null,
        };

  const persistenceStatus = activePersistence.status;
  const persistedReportId = activePersistence.reportId;
  const publicUrl = activePersistence.publicUrl;
  const persistenceError = activePersistence.error;
  const copiedLink =
    Boolean(currentIdentity) && copiedForIdentity === currentIdentity;

  const startPersistenceRequest = useCallback(
    async (session: StoredReportSession, identity: string, showSaving: boolean) => {
      persistedIdentityRef.current = identity;
      activeIdentityRef.current = identity;
      const requestSeq = activeRequestSeqRef.current + 1;
      activeRequestSeqRef.current = requestSeq;

      if (showSaving) {
        setPersistenceRecord({
          identity,
          status: "saving",
          reportId: null,
          publicUrl: null,
          error: null,
        });
      }

      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => {
        controller.abort();
      }, PERSIST_TIMEOUT_MS);

      try {
        const response = await fetch("/api/reports", {
          method: "POST",
          signal: controller.signal,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            idempotencyKey: identity,
            workloads: session.workloads,
          }),
        });
        const data = await response.json();
        if (
          !isMountedRef.current ||
          requestSeq !== activeRequestSeqRef.current ||
          identity !== activeIdentityRef.current
        ) {
          return;
        }
        if (!response.ok) {
          setPersistenceRecord({
            identity,
            status: "failed",
            reportId: null,
            publicUrl: null,
            error:
              data?.error?.message ??
              "Could not save a shareable report link. Local exports remain available.",
          });
          return;
        }
        setPersistenceRecord({
          identity,
          status: "saved",
          reportId: data.reportId,
          publicUrl: data.publicUrl,
          error: null,
        });
      } catch (err) {
        if (
          !isMountedRef.current ||
          requestSeq !== activeRequestSeqRef.current ||
          identity !== activeIdentityRef.current
        ) {
          return;
        }
        const isTimeout = err instanceof Error && err.name === "AbortError";
        setPersistenceRecord({
          identity,
          status: "failed",
          reportId: null,
          publicUrl: null,
          error: isTimeout
            ? "Saving the shareable report link timed out after 15 seconds. Local exports remain available."
            : "Network error while saving public report link. Local exports remain available.",
        });
      } finally {
        window.clearTimeout(timeoutId);
      }
    },
    []
  );

  // Trigger persistence when a new calculation identity becomes active.
  // Safe under React Strict Mode because we guard completion using isMountedRef +
  // activeIdentityRef + activeRequestSeqRef rather than a per-effect `active` flag
  // that Strict Mode flips to false before the in-flight HTTP 201 returns.
  useEffect(() => {
    activeIdentityRef.current = currentIdentity;
    if (readResult.status !== "ready" || !readResult.session || !currentIdentity) {
      return;
    }
    if (persistedIdentityRef.current === currentIdentity) {
      return;
    }
    void startPersistenceRequest(readResult.session, currentIdentity, false);
  }, [readResult, currentIdentity, startPersistenceRequest]);

  const handleRetrySave = () => {
    if (!readResult.session || !currentIdentity) return;
    void startPersistenceRequest(readResult.session, currentIdentity, true);
  };

  const handleEditWorkloads = () => {
    if (readResult.session?.workloads) {
      saveCalculatorDraft(readResult.session.workloads, "");
    }
    router.push("/calculator");
  };

  const handleNewCalculation = () => {
    clearCalculatorDraft();
    clearLatestReport();
    markFreshCalculatorRequested();
  };

  const handleCopyPublicLink = async () => {
    if (!publicUrl || !currentIdentity) return;
    try {
      await navigator.clipboard.writeText(publicUrl);
      const copiedId = currentIdentity;
      setCopiedForIdentity(copiedId);
      window.setTimeout(() => {
        setCopiedForIdentity((prev) => (prev === copiedId ? null : prev));
      }, 2500);
    } catch {
      // Clipboard unavailable
    }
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

  if (readResult.status === "empty" || !readResult.session || !currentIdentity) {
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

      {/* Persistence & shareable link bar */}
      <div
        role="status"
        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-background-secondary/80 px-4 py-3 text-xs print:hidden"
      >
        <div className="flex items-center gap-2 text-text-secondary">
          <CloudUpload
            className={cn(
              "size-4 shrink-0",
              persistenceStatus === "saved"
                ? "text-success"
                : persistenceStatus === "failed"
                  ? "text-gold"
                  : "text-primary"
            )}
            aria-hidden="true"
          />
          {persistenceStatus === "saving" && (
            <span>
              Saving sanitized public snapshot (neutral workload labels, no
              personal data)...
            </span>
          )}
          {persistenceStatus === "saved" && publicUrl && persistedReportId && (
            <span>
              Public snapshot saved:{" "}
              <Link
                href={`/reports/${persistedReportId}`}
                className="font-mono text-primary hover:underline"
              >
                {publicUrl}
              </Link>
            </span>
          )}
          {persistenceStatus === "failed" && (
            <span>
              {persistenceError ??
                "Public link unavailable. Local JSON, CSV, and PNG exports still work."}
            </span>
          )}
          {persistenceStatus === "idle" && (
            <span>Preparing sanitized public snapshot...</span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {persistenceStatus === "saved" && publicUrl && (
            <button
              type="button"
              onClick={handleCopyPublicLink}
              className={cn(
                buttonVariants({ variant: "outline", size: "sm" }),
                "h-8 cursor-pointer gap-1.5 rounded-full border-border bg-card px-3 text-xs text-foreground hover:bg-surface-elevated"
              )}
            >
              {copiedLink ? (
                <Check className="size-3.5 text-success" aria-hidden="true" />
              ) : (
                <Link2 className="size-3.5 text-primary" aria-hidden="true" />
              )}
              {copiedLink ? "Link copied" : "Copy report link"}
            </button>
          )}
          {persistenceStatus === "failed" && (
            <button
              type="button"
              onClick={handleRetrySave}
              className="cursor-pointer rounded-full border border-gold/40 bg-gold/10 px-3 py-1 text-xs font-medium text-gold hover:bg-gold/15"
            >
              Retry save
            </button>
          )}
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

      <LeadCaptureCard
        key={`${currentIdentity}:${persistedReportId ?? "pending"}`}
        reportId={persistedReportId}
        reportUrl={publicUrl}
        monthlySavingsUsd={report.totals.totalMonthlySavingsUsd}
        persistenceStatus={persistenceStatus}
        onRetrySave={handleRetrySave}
      />

      <CommitmentSimulation simulation={commitmentSimulation} />

      <ShareCardPreview report={report} />
    </PageContainer>
  );
}
